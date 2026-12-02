---
description: "注入器何时创建值，关闭时如何按相反顺序释放它们，以及测试如何用 overrides 替换提供者。"
---

# 依赖的初始化与释放

注入器为每个提供者声明缓存一个结果。并发的查找共享同一次初始化。注入器先解析声明的依赖，再调用工厂或构造函数。它也会缓存初始化失败。要在失败后重试初始化，创建一个新的应用。

| 入口 | chō 何时检查依赖图 | 注入器何时构造值 |
| --- | --- | --- |
| `await ChoWeb.create(App)` | 创建期间 | 初始化期间，开始服务之前 |
| `ChoCommand.create(App)` | 创建期间 | 按需为选中的命令构造 |
| `await ChoMessage.create(App)` | 创建期间 | 初始化期间，连接消息代理之前 |
| `await ChoMessage.from(injector)` | 使用传入的依赖图 | 使用已有的注入器及其实例 |

## 为资源提供释放方法 {#give-resources-a-disposer}

一个值只要实现标准释放方法 `[Symbol.asyncDispose]()` 或 `[Symbol.dispose]()` 之一，就会参与关闭过程。不需要实现任何 chō 接口，也不需要注册什么。应用关闭时，注入器会在它创建的每个带有该方法的值上调用它。常见的情况是一个可注入的类：

```ts
import { Injectable } from "@chojs/web";

@Injectable()
export class Pool {
  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}
```

对于必须在关闭前完成的清理，使用异步方法。当一个值同时实现两者时，chō 优先使用异步方法。

工厂返回的值以同样的方式释放。这里工厂返回一个 promise，解析为 `node:fs/promises` 打开的文件，Deno、Node.js 和 Bun 都提供这个模块。`AUDIT` 的使用者得到文件句柄。注入器关闭时，调用句柄自己的 `[Symbol.asyncDispose]()`，由它关闭文件。

```ts
import { type FileHandle, open } from "node:fs/promises";
import { provider, token } from "@chojs/web";

const AUDIT = token<FileHandle>("audit file");
const auditProvider = provider({
  provide: AUDIT,
  factory: () => open("audit.log", "a"),
});
```

在拥有它的模块中注册 `auditProvider`。在 Deno 上，用 `--allow-read` 和 `--allow-write` 授予进程访问该文件的权限。

## 按依赖顺序关闭 {#close-in-dependency-order}

先停止外部的工作来源，让进行中的操作完成，然后释放注入器。chō 按创建的相反顺序释放值，共享的对象只释放一次。如果某次释放失败，它会继续处理剩余的值，并在一个 `AggregateError` 中报告这些失败。检查 `error.errors` 中每一项是否为 `CHO_CORE_DISPOSE_FAILED`。它的 `cause` 指出释放方法抛出了什么。[诊断应用故障](/zh/reference/errors) 另见 [在释放资源之前排空 HTTP 请求](/zh/recipes/shutdown) 和 [在 HTTP 和消息之间共享存储](/zh/message/with-web)。

要观察这个顺序，给一个服务各加一个依赖和一个释放方法。在[已安装 `@chojs/web` 的项目](/zh/guide/getting-started)中，把这个文件保存为 `app.ts`。

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
export class Pool {
  constructor() {
    console.log("open pool");
  }

  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}

@Injectable([Pool])
class Loans {
  constructor(readonly pool: Pool) {
    console.log("open loans");
  }

  list() {
    return this.pool.loans();
  }

  async [Symbol.asyncDispose]() {
    console.log("flush loans");
  }
}

@Controller({ route: "loans", dependencies: [Loans] })
class Desk {
  constructor(readonly loans: Loans) {}

  @Get("")
  list() {
    return this.loans.list();
  }
}

@Module({ providers: [Pool, Loans], controllers: [Desk] })
export class Library {}
```

在它旁边保存这个文件，命名为 `main.ts`。

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const response = await app.handler(new Request("http://library/loans"));
console.log(await response.text());
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```text
open pool
open loans
["The Odyssey"]
flush loans
close pool
```

`Loans` 依赖 `Pool`，所以连接池最先创建、最后释放。`Loans` 在刷新数据时仍然可以使用连接池。在 Deno 上，`--allow-env` 让 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。没有这个标志，Deno 会停下来请求权限。

注入器从不自行释放。对三种应用来说，都由 `app.close()` 来做这件事。让注入器负责清理它的提供者创建的资源，而启动器创建的东西在启动器中关闭。

## 用于测试的 overrides {#overrides-for-tests}

在创建应用时传入 `overrides: [provider({ provide: TOKEN, factory: () => fake })]`。这会替换该令牌的每一个提供者声明。override 的依赖在原声明的作用域中解析。没有匹配提供者的令牌属于配置错误 `CHO_CORE_UNKNOWN_OVERRIDE`，因此过时的测试会明确地失败。只有提供者可以被覆盖：控制器和模块不行。共享注入器时，把 overrides 应用到拥有该注入器的应用上。

这个测试替换 `app.ts` 中的连接池。把它保存在该文件旁边，命名为 `app_test.ts`。它使用 `node:test` 和 `node:assert/strict`，两者在 Deno、Node.js 和 Bun 上都能运行。

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library, Pool } from "./app.ts";

test("lists the loans of a fake pool", async () => {
  const fake = {
    loans: () => ["Ulysses"],
    [Symbol.asyncDispose]: async () => {},
  };
  const app = await ChoWeb.create(Library, {
    overrides: [provider({ provide: Pool, factory: () => fake })],
  });
  try {
    const response = await app.handler(new Request("http://library/loans"));
    assert.deepEqual(await response.json(), ["Ulysses"]);
  } finally {
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test --allow-env
```

```sh [Node.js]
npx tsx --test
```

```sh [Bun]
bun test
```

:::

每个测试运行器都报告一个通过的测试。输出中有 `open loans` 和 `flush loans`，但没有 `open pool`：真正的连接池从未被构造。

每个测试使用一个新的应用，可以隔离缓存的实例。在 `finally` 中关闭它，这样断言失败时也会释放资源。
