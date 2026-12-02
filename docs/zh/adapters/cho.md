---
description: "用 ChoLinker 配置 @chojs/web 内置的路由器，设置未找到时的响应和中间件，并检查某个路径匹配到哪条路由。"
---

# 配置内置路由器

`ChoWeb.create(Library)` 默认使用 [`ChoLinker`](/api/web#symbol-ChoLinker)：`@chojs/web` 内置路由器的链接器。它在应用创建时把每条路由编译成一个 `URLPattern`，不需要其他包。只要 `URLPattern` 是全局可用的，它就能运行：Deno、Node.js 24、Bun 1.3.4 和 Cloudflare Workers。在其他宿主环境上，创建会以 `CHO_WEB_NO_URL_PATTERN` 失败；在那里请使用 [Hono](/zh/adapters/hono)。

要给路由器传选项，就自己创建链接器。选项有两个：`notFound` 和 `middlewares`。

## 自定义未匹配的请求、包裹每个请求、检查匹配结果 {#customize-unmatched-requests-wrap-every-request-inspect-a-match}

这个示例基于 [以 JSON 返回一本书](/zh/web/quick-start) 的 `app.ts`。把它保存为 `router.ts`，放在 `app.ts` 旁边。

```ts
import { ChoLinker, ChoWeb, type ChoWebMiddlewareFn } from "@chojs/web";
import { Library } from "./app.ts";

const showParams: ChoWebMiddlewareFn = async (ctx, next) => {
  const response = await next();
  response.headers.set("x-route-params", JSON.stringify(ctx.params));
  return response;
};

const app = await ChoWeb.create(Library, {
  prefix: "api",
  linker: new ChoLinker({
    middlewares: [showParams],
    notFound: (request) =>
      Response.json(
        { error: "No route", path: new URL(request.url).pathname },
        { status: 404 },
      ),
  }),
});

const match = app.linked.instance.match("GET", "/api/books/42");
console.log(match?.route.name, JSON.stringify(match?.params));
console.log(app.linked.instance.match("POST", "/api/books/42"));

for (const path of ["/api/books/42", "/missing"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text(), response.headers.get("x-route-params"));
}
const head = await app.handler(new Request("http://library/api/books/42", { method: "HEAD" }));
console.log("HEAD ->", head.status, JSON.stringify(await head.text()));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env router.ts
```

```sh [Node.js]
npx tsx router.ts
```

```sh [Bun]
bun run router.ts
```

:::

```text
Books.find {"id":"42"}
undefined
/api/books/42 -> 200 {"id":"42","title":"The Odyssey"} {"id":"42"}
/missing -> 404 {"error":"No route","path":"/missing"} {}
HEAD -> 200 ""
```

- **`notFound`** 响应所有没有路由匹配的请求，路径存在但动词不同时也是如此。没有它时，未匹配的响应是纯文本的 `404 Not Found`。
- **`middlewares`** 是形如 `(ctx, next)` 的函数，包裹每个请求，包括未找到时的响应。路由器先找到路由，再让这些函数围绕它运行，所以 `ctx.params` 保存的是匹配到的路由的参数，未匹配时为空，正如响应头所示。`ctx.state` 就是路由自身的中间件和处理函数看到的那个对象：路由器中间件放进去的东西，例如请求 ID，会传到它们那里。CORS 预检、请求 ID 和访问日志适合放在这个作用域。[内置中间件（`@chojs/vendor-cho`）](/zh/adapters/middlewares)
- **`app.linked.instance`** 就是 `ChoRouter`。它的 `match(method, path)` 测试一个确切的动词和路径名，不运行中间件，也不运行方法：上面的 `POST` 什么也没匹配到。`router.routes` 按声明顺序列出路由。
- 没有 `@Head` 路由时，**`HEAD`** 由 `@Get` 方法响应，但不带响应体。`match` 不应用这个回退；`router.fetch` 和 `app.handler` 会应用。

`app.handler` 等于 `router.fetch` 加上应用的关闭状态：`app.close()` 之后它响应 `503`。在测试中使用 `app.handler`。

## 未匹配、`HttpError` 和失败是三条不同的路径 {#a-miss-an-httperror-and-a-failure-are-three-paths}

未匹配时的响应由链接器决定。匹配到的路由抛出的错误永远不会到达 `notFound`：它走的是[路由错误处理](/zh/web/error-handling)。把下面这个完整的文件保存为 `miss-or-error.ts`；它不使用 `app.ts`。

```ts
import { ChoLinker, ChoWeb, Controller, Get, HttpError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get("lost")
  lost() { throw new HttpError(410, "Withdrawn from the catalog"); }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, {
  linker: new ChoLinker({ notFound: () => new Response("No such page", { status: 404 }) }),
  onError: (error) =>
    error instanceof Error && error.message.includes("corrupt")
      ? Response.json({ error: "Try again later" }, { status: 503 })
      : undefined,
});
for (const path of ["/books/missing", "/books/lost", "/books/broken"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text());
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env miss-or-error.ts
```

```sh [Node.js]
npx tsx miss-or-error.ts
```

```sh [Bun]
bun run miss-or-error.ts
```

:::

```text
/books/missing -> 404 No such page
/books/lost -> 410 {"error":"Withdrawn from the catalog"}
/books/broken -> 503 {"error":"Try again later"}
```

| 请求 | 由谁响应 |
| --- | --- |
| 没有路由匹配 | 链接器的 `notFound` |
| 方法抛出 [`HttpError`](/api/web#symbol-HttpError) | 最近的 `@Catch`，或应用的 `onError`，前提是它存在并返回了值。否则路由用该错误的状态码和消息响应 |
| 方法抛出其他任何东西 | 最近的 `@Catch`，或应用的 `onError`。两者都没有，或者该错误处理函数什么也没返回时，路由器用 `console.error` 记录错误并响应 `500` |
| 路由器中间件或 `notFound` 抛出 | `HttpError` 以它的状态码响应。其他任何东西用 `console.error` 记录，并响应 `500` |

## 这个路由器的其他规则 {#other-rules-of-this-router}

| 主题 | 行为 |
| --- | --- |
| 匹配顺序 | 声明顺序：把 `@Get("featured")` 声明在 `@Get(":id")` 之前 |
| 路径 | 按书写的原样匹配：大小写和末尾斜杠都算数。一个参数匹配一个路径段，绝不匹配空段 |
| 路径参数 | 做一次百分号解码。无法解码的参数（`/books/%`）会得到 `400`，路由不会运行。[百分号编码的路径参数](/zh/web/routing#percent-encoded-path-parameters) |
| `ctx.native` | `undefined`：这个路由器上没有运行时上下文 |
| 挂载路由 | `app.mount` 可以随时添加路由，路由器处理过请求之后也可以。它排在其他路由之后匹配 |
| 多个应用 | 同一个 `ChoLinker` 可以传给多次 `ChoWeb.create` 调用：每次都创建一个新的路由器 |
