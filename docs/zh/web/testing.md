---
description: "不占用端口测试 chō HTTP 应用：把 Request 发送给 app.handler，在 Deno、Node.js 和 Bun 上使用 node:test。"
---

# 在内存中测试 HTTP 应用

把标准的 `Request` 直接发送给 `app.handler`。这会经过路由、中间件、参数校验、依赖注入和响应转换。测试可以检查网络客户端会收到的同样的状态、响应头和响应体。

本页的测试使用 `node:test` 和 `node:assert/strict`，Deno、Node.js 和 Bun 都能运行它们。它们以 [构建可写入的图书目录](/zh/web/example) 的 `app.ts` 和 `catalog.ts` 为基础。

## 测试先写入再读取 {#test-a-write-followed-by-a-read}

把这个文件保存为 `catalog_test.ts`，放在 `app.ts` 旁边。

<<< @/examples/catalog/catalog_test.ts

::: code-group

```sh [Deno]
deno test catalog_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts
```

```sh [Bun]
bun test catalog_test.ts
```

:::

每个测试运行器都报告一个测试通过。在 Deno 上：

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)

ok | 1 passed | 0 failed (12ms)
```

测试通过服务器返回的 URL 读取资源。因此，即使存储已经插入了这本书，错误的 `Location` 也会让测试失败。响应体只能读取一次，所以测试保留了解析后的值。每个测试使用一个全新的应用，可以保持数据隔离；`finally` 中的 `app.close()` 在断言失败时释放它的提供者。

## 替换外部依赖 {#replace-an-external-dependency}

要替换存储或 API 客户端，在创建应用时覆盖为其令牌注册的提供者。这里，用于覆盖的工厂返回一个已经包含一本书的目录。控制器仍然请求 `Catalog`，得到的就是这个测试夹具。把这个文件保存为 `fixture_test.ts`，放在 `app.ts` 旁边。

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library } from "./app.ts";
import { Catalog } from "./catalog.ts";

test("a book of the fixture is found, another is not", async () => {
  const fixture = new Catalog();
  const book = fixture.add("The Iliad");
  const app = await ChoWeb.create(Library, {
    prefix: "api",
    overrides: [provider({ provide: Catalog, factory: () => fixture })],
  });
  try {
    const found = await app.handler(new Request("http://library/api/books/" + book.id));
    assert.equal(found.status, 200);
    assert.deepEqual(await found.json(), book);

    const missing = await app.handler(new Request("http://library/api/books/missing"));
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: "Book not found" });
  } finally {
    await app.close();
  }
});
```

同时运行两个文件：

::: code-group

```sh [Deno]
deno test catalog_test.ts fixture_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts fixture_test.ts
```

```sh [Bun]
bun test catalog_test.ts fixture_test.ts
```

:::

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)
running 1 test from ./fixture_test.ts
a book of the fixture is found, another is not ... ok (10ms)

ok | 2 passed | 0 failed (53ms)
```

`overrides` 可以替换模块图中任何位置的提供者，所以测试不需要专门用于测试的模块。

## 选择测试边界 {#select-the-test-boundary}

| 要检查的内容 | 使用 |
| --- | --- |
| 路由、中间件、校验、错误处理函数、未找到时的应答 | 如上所述的 `app.handler`。它会经过创建应用时所用的路由器 |
| WebSocket 路由 | `app.upgrade(request)` 配合一个会记录的连接：[添加 WebSocket 端点](/zh/web/websockets#test-a-socket-without-a-connection) |
| 有限的事件流 | `app.handler`，然后把响应体作为文本读取：[发送服务器发送事件](/zh/web/sse#test-individual-events) |
| Fastify 插件和钩子 | Fastify 的 `inject`：[使用 Fastify 提供 chō 路由](/zh/adapters/fastify#test-without-a-socket) |
| 客户端断开连接、连接排空、打开的事件流 | 在端口 `0` 上监听的服务器：[在释放资源之前排空 HTTP 请求](/zh/recipes/shutdown) |

要了解请求为什么没有到达你预期的方法，可以在环境中设置 `CHO_DEBUGLOG=cho:web` 来运行测试（在 Deno 上，给 `deno test` 加上 `--allow-env`）：这样 chō 会把每条已注册的路由和每个路由错误记录到 stderr。[跟踪路由、注入和投递](/zh/reference/debugging)
