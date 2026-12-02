---
description: "ChoWebContext 包含什么（req、url、params、state、native），以及中间件如何把每个请求独有的值传给处理函数。"
---

# 读取请求上下文

没有 [`@Args`](/api/web#symbol-Args) 的处理函数会收到一个 [`ChoWebContext`](/api/web#symbol-ChoWebContext)。同一个上下文会依次经过路由的中间件、处理函数及其错误处理函数。当决策取决于请求的多个部分时使用它；当一个具名字段就够用时，使用[处理函数参数](/zh/web/arguments)。

| 成员 | 可以读取或存储的内容 |
| --- | --- |
| `req` | 标准的 `Request`，包括它的方法、请求头、请求体和中止信号 |
| `url` | 首次访问时构建的 `URL` |
| `params` | 由匹配的路径捕获并解码后的字符串 |
| `state` | 一个全新的 `Map<PropertyKey, unknown>`，用于存放请求内的值 |
| `native` | 路由器底层 HTTP 库的上下文（Hono 的 `Context`、Fastify 的 request 和 reply），使用内置路由器时为 `undefined` |

## 读取请求的多个部分，并从中间件传递一个值 {#read-several-parts-of-a-request-and-pass-a-value-from-middleware}

这个示例是一个完整的文件。它只需要一个带有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 中的项目，并且不修改其中的 `app.ts`。把它保存为 `context.ts`。

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, Controller, Get, Middlewares, Module,
} from "@chojs/web";

const CORRELATION_ID = Symbol("correlation id");

const correlate: ChoWebMiddlewareFn = async (ctx, next) => {
  ctx.state.set(CORRELATION_ID, ctx.req.headers.get("x-correlation-id") ?? crypto.randomUUID());
  return await next();
};

@Middlewares(correlate)
@Controller()
class Diagnostics {
  @Get("search")
  search(ctx: ChoWebContext) {
    return {
      terms: ctx.url.searchParams.getAll("q"),
      language: ctx.req.headers.get("accept-language") ?? "en",
    };
  }

  @Get("trace/:step")
  async trace(ctx: ChoWebContext) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { step: ctx.params.step, correlationId: ctx.state.get(CORRELATION_ID) };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const app = await ChoWeb.create(Library);
const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers })).then((r) => r.text());

console.log(await get("/search?q=sea&q=travel"));
const both = await Promise.all([
  get("/trace/one", { "x-correlation-id": "desk-1" }),
  get("/trace/two", { "x-correlation-id": "desk-2" }),
]);
console.log(both.join("\n"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env context.ts
```

```sh [Node.js]
npx tsx context.ts
```

```sh [Bun]
bun run context.ts
```

:::

```text
{"terms":["sea","travel"],"language":"en"}
{"step":"one","correlationId":"desk-1"}
{"step":"two","correlationId":"desk-2"}
```

对于 `GET /search?q=sea&q=travel`，`terms` 按顺序包含两个值：`search` 从同一个上下文中读取 URL 和一个请求头。

`correlate` 中间件把 `x-correlation-id` 请求头复制到 `ctx.state` 中，`trace` 在等待之后读取它。两个 `trace` 请求同时运行，各自看到自己的 ID，因为每个请求都会得到一个全新的 `state` 映射。控制器上的字段做不到这一点：控制器只创建一次，因此它的字段由并发的请求共享。

使用 symbol 作为键，可以避免各自独立编写的中间件覆盖同一个条目。`@chojs/vendor-cho` 的 [`requestId`](/zh/adapters/middlewares#requestid) 中间件就是这样处理请求 ID 的，并在响应中把它发送回去。

## 请求体只读取一次 {#read-a-body-once}

`ctx.req` 遵循 Fetch 的请求体消费规则。中间件消费了 `req.text()` 之后，处理函数就不能再独立地从该请求读取 `req.json()`。选择一个读取方，并通过 `state` 传递它的结果，或者使用 chō 带缓存的[请求体参数](/zh/web/arguments)。
