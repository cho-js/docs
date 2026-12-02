---
description: "用 fetch 把 chō 路由收到的 GET 转发到固定的上游源，传回状态码和响应体，并在上游失败时响应 502。"
---

# 把目录查询转发到上游服务

HTTP 控制器可以暴露另一个服务的某一项操作。下面的方法把 GET 转发到一个固定的上游源，流式传输响应体，并保留上游的状态码。

这个示例是一个完整的文件，有自己的模块和监听器。它只需要一个带有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 的那个项目，但不使用该项目的 `app.ts`。把它保存为 `proxy.ts`。在教程的目录应用中，这个控制器**取代** `Books`：两者都声明了 `GET books/:id`，而同一方法和路径有两个处理函数会让应用以 `CHO_WEB_DUPLICATE_ROUTE` 停止。

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, env, Get, Module, Param,
} from "@chojs/web";
import { serve } from "@chojs/web/serve";

const catalogOrigin = env("CATALOG_ORIGIN") ?? "https://catalog.example";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  async find(id: string, ctx: ChoWebContext) {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) {
      return new Response("Invalid book ID", { status: 400 });
    }
    const target = new URL("/v1/books/" + id, catalogOrigin);
    const edition = ctx.url.searchParams.get("edition");
    if (edition !== null) target.searchParams.set("edition", edition);
    let upstream: Response;
    try {
      upstream = await fetch(target, {
        headers: { accept: "application/json" },
        signal: ctx.req.signal,
        redirect: "error",
      });
    } catch (error) {
      if (ctx.req.signal.aborted) throw error;
      return new Response("Catalog unavailable", { status: 502 });
    }
    const headers = new Headers();
    const type = upstream.headers.get("content-type");
    if (type) headers.set("content-type", type);
    return new Response(upstream.body, { status: upstream.status, headers });
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Proxy on http://127.0.0.1:" + server.port + " -> " + catalogOrigin);
```

上游源来自 `CATALOG_ORIGIN` 环境变量，在文件加载时用 `env` 读取一次。只有路径是根据请求构造的，而且只使用通过了模式匹配的 ID。

## 上游的替身 {#a-stand-in-for-the-upstream}

要在没有真实服务的情况下试用这个代理，把下面的第二个文件保存为 `upstream.ts`。它在端口 `3001` 上响应 `/v1/books/42`，对其他任何 ID 响应 `404`。

```ts
import { Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Controller({ route: "v1/books" })
class Records {
  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    console.log("upstream received", ctx.url.pathname + ctx.url.search);
    return id === "42"
      ? { id, title: "The Odyssey", edition: ctx.url.searchParams.get("edition") }
      : Response.json({ error: "No such record" }, { status: 404 });
  }
}

@Module({ controllers: [Records] })
class CatalogService {}

const app = await ChoWeb.create(CatalogService);
await serve(app, { hostname: "127.0.0.1", port: 3001 });
console.log("Catalog service on http://127.0.0.1:3001");
```

在一个终端中启动它：

::: code-group

```sh [Deno]
deno run --allow-net --allow-env upstream.ts
```

```sh [Node.js]
npx tsx upstream.ts
```

```sh [Bun]
bun run upstream.ts
```

:::

再在第二个终端中启动代理，并让它指向这个上游：

::: code-group

```sh [Deno]
CATALOG_ORIGIN=http://127.0.0.1:3001 deno run --allow-net --allow-env proxy.ts
```

```sh [Node.js]
CATALOG_ORIGIN=http://127.0.0.1:3001 npx tsx proxy.ts
```

```sh [Bun]
CATALOG_ORIGIN=http://127.0.0.1:3001 bun run proxy.ts
```

:::

```text
Proxy on http://127.0.0.1:3000 -> http://127.0.0.1:3001
```

## 检查边界 {#check-the-boundary}

在第三个终端中：

```console
$ curl 'http://127.0.0.1:3000/books/42?edition=second&debug=1'
{"id":"42","title":"The Odyssey","edition":"second"}
$ curl -i http://127.0.0.1:3000/books/7
HTTP/1.1 404 Not Found
…
{"error":"No such record"}
$ curl http://127.0.0.1:3000/books/a.b
Invalid book ID
```

上游的终端显示它收到了什么请求：

```text
upstream received /v1/books/42?edition=second
upstream received /v1/books/7
```

- **只转发选定的查询字段。** `debug=1` 没有到达上游，客户端的请求头也没有：代理发送的是它自己的 `Accept`。如果上游需要服务凭据，请在提供者中从配置读取，并在这里添加。
- **上游的状态码和响应体原样透传。** 上面的 `404` 是上游的。
- **被拒绝的 ID 不会离开进程。** `a.b` 得到了 `400`，上游的日志里没有它。
- **响应体以流的方式透传。** 发出的响应头由代理掌管。去掉上游的 `Content-Length` 和 `Content-Encoding`，可以避免描述一个 `fetch` 可能已经解码过的表示形式。

现在用 Ctrl+C 停止上游，再请求一次：

```console
$ curl -i http://127.0.0.1:3000/books/42
HTTP/1.1 502 Bad Gateway
…
Catalog unavailable
```

连接失败或意外的重定向（`redirect: "error"`）会变成 `502`。

## 取消和更大的路由 {#cancellation-and-larger-routes}

`signal: ctx.req.signal` 把发出的请求与传入的请求绑定在一起：调用方在一次缓慢的查询期间断开连接时，`fetch` 被中止，上游也可以随之停止。这种情况下 `catch` 会重新抛出，因为已经没有人可以响应了。

对于还要接受请求体的路由，在转发流之前先决定它支持哪些媒体类型、方法和大小限制。[把请求数据绑定到方法参数](/zh/web/arguments) · [内置中间件（`@chojs/vendor-cho`）](/zh/adapters/middlewares)
