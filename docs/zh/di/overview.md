---
description: "在模块中注册服务，把它注入控制器，运行结果，并读懂装配出错时 chō 报告的错误。"
---

# 把服务注入控制器

依赖注入让控制器在构造函数中声明自己需要什么。在这个例子中，模块为 `Catalog` 注册了一个提供者。注入器是创建应用实例的对象，它构造一个目录并把它传给 `Books`。每当有匹配的 HTTP 请求，`Books.find` 就在目录中查找请求的 ID。

本节的页面使用 `@chojs/web`。在[已安装该包的项目](/zh/guide/getting-started)中，把这个文件保存为 `app.ts`。

```ts
import { Args, ChoWeb, Controller, Get, Injectable, Module, Param } from "@chojs/web";

@Injectable()
class Catalog {
  readonly titles = new Map([["42", "The Odyssey"]]);
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const title = this.catalog.titles.get(id);
    return title === undefined
      ? new Response("Unknown book", { status: 404 })
      : { id, title };
  }
}

@Module({ providers: [Catalog], controllers: [Books] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

在它旁边保存这个文件，命名为 `check.ts`。它创建应用，并把两个请求交给应用的处理函数，不打开端口。

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  for (const id of ["42", "99"]) {
    const response = await app.handler(new Request("http://library/books/" + id));
    console.log(response.status, await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

```text
200 {"id":"42","title":"The Odyssey"}
404 Unknown book
```

在 Deno 上，`--allow-env` 让 chō 在创建注入器时读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。没有这个标志，Deno 会停下来请求权限。本节其他页面也用这三条命令运行各自的文件。

## 追踪依赖 {#trace-the-dependency}

- `providers: [Catalog]` 把这个类注册在 `Catalog` 令牌下。[`@Injectable()`](/api/core#symbol-Injectable) 声明构造函数不需要依赖。
- `dependencies: [Catalog]` 告诉 chō 第一个构造函数参数要解析哪个令牌。编译器会对照这个列表检查构造函数。
- `controllers: [Books]` 注册 HTTP 入口。创建 `Books` 时，chō 在声明 `Books` 的模块中查找 `Catalog`。

在同一个注入器内，同一个类注册的所有使用者得到同一个实例。目录可以保存跨请求共享的书名。与单个请求相关的数据放在[请求上下文](/zh/web/context)上。

## 解读装配错误 {#read-a-wiring-error}

chō 在创建应用时检查每一个声明，此时还没有任何实例。要看看出错是什么样子，把 `app.ts` 中模块的提供者删掉：

```ts
@Module({ controllers: [Books] })
export class Library {}
```

再次运行 `check.ts`。`createApp()` 现在会拒绝，运行时报告这个未捕获的错误。在 Deno 上，第一行是：

```text
error: Uncaught (in promise) ChoError: Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.
```

Node.js 和 Bun 打印同样的 `ChoError` 消息，后面跟着堆栈跟踪。从左到右读这条消息：

| 部分 | 含义 |
| --- | --- |
| `Cannot resolve Catalog` | 没有任何提供者的令牌。由 `token("branch")` 创建的令牌在这里显示为 `InjectionToken(branch)`。 |
| `(argument #0) of Books` | 使用者，以及它在依赖列表中的位置。位置从零开始计数。 |
| `in module Library` | 声明使用者的模块。chō 只在这个模块及其导入模块的导出中查找令牌，不看别处。 |
| `Provide it there or import a module that exports it.` | 两种修复方法：把 `Catalog` 加到 `Library` 的 `providers` 中，或者导入一个在 `exports` 中列出它的模块。 |

每个依赖都是必需的，所以缺少依赖总会让应用在启动时停止。下面是新应用最先遇到的装配错误。消息是 chō 针对目录示例打印的内容：

| 错误 | 代码 | 消息 |
| --- | --- | --- |
| 没有任何提供者的依赖 | `CHO_CORE_UNRESOLVED_DEPENDENCY` | `Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.` |
| `providers` 中的类没有 `@Injectable` | `CHO_CORE_NOT_INJECTABLE` | `Class Catalog is not injectable. Did you forget @Injectable?` |
| 控制器被列在 `providers` 中 | `CHO_CORE_MISPLACED_PROVIDER` | `Class Books is a controller: declare it in "controllers", not in "providers".` |
| 同一个令牌在一个模块中列出两次 | `CHO_CORE_DUPLICATE_TOKEN` | `Catalog is declared more than once in module Library (as a provider and as a provider). Declare each token once.` |
| 两个提供者互相依赖 | `CHO_CORE_CIRCULAR_DEPENDENCY` | `Circular dependency detected in module Library: Catalog → InjectionToken(loans) → Loans → Catalog` |

chō 抛出的每个错误都是带有稳定 `code` 的 `ChoError`。消息是给人看的，可能在某个版本中改写，所以需要对错误作出反应的代码应该用 `isChoError` 检查代码：

```ts
import { isChoError } from "@chojs/web";
import { createApp } from "./app.ts";

try {
  await createApp();
} catch (error) {
  if (isChoError(error, "CHO_CORE_UNRESOLVED_DEPENDENCY")) {
    console.error("Wiring:", error.message);
  } else {
    throw error;
  }
}
```

在提供者仍被删掉的情况下，这段代码打印 `Wiring:`，后面是上面的消息。继续之前先恢复 `providers: [Catalog]`。[诊断应用故障](/zh/reference/errors) 按包列出了错误代码。

## 选择下一步 {#choose-the-next-step}

| 需求 | 机制 |
| --- | --- |
| 注入字符串、接口或异步构造的客户端 | [用令牌和工厂提供值](/zh/di/providers) |
| 提供固定值、选择实现，或为已有服务起别名 | [提供值、类、别名或工厂](/zh/di/recipes/bindings) |
| 每次操作创建一个新对象，或在一个请求内共享它 | [共享实例或每次操作创建一个](/zh/di/recipes/lifetimes) |
| 在多个模块中使用同一个目录 | [跨模块共享提供者](/zh/di/modules) |
| 释放客户端，或在测试中替换它 | [依赖的初始化与释放](/zh/di/lifecycle) |
| 在 HTTP 处理函数和消息处理函数之间共享实例 | [在 HTTP 和消息之间共享存储](/zh/message/with-web) |
