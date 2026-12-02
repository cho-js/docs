---
description: "使用 ChoWeb.create 创建 chō HTTP 应用，挂载额外的路由，通过 serve(app) 及其选项提供服务，并将其关闭。"
---

# 创建并运行 HTTP 应用

`ChoWeb.create` 初始化依赖图，编译 HTTP 路由，并把它们交给**链接器**：在路由器上注册路由的对象。没有 `linker` 选项时，链接器是 `ChoLinker`，它使用 chō 内置的路由器。返回的应用已经可以接受 `Request`。启动网络监听器是另一个独立的操作。

本页的示例建立在 [以 JSON 返回一本书](/zh/web/quick-start) 的 `app.ts` 之上，它导出 `Library` 和 `createApp`。其中的 `main.ts` 是最短的完整入口：

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp(); // ChoWeb.create(Library, { prefix: "api" })
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

按给出的文件名把示例保存在 `app.ts` 旁边，并像运行 `main.ts` 那样运行它：

::: code-group

```sh [Deno]
deno run --allow-net --allow-env mount.ts
```

```sh [Node.js]
npx tsx mount.ts
```

```sh [Bun]
bun run mount.ts
```

:::

## 选项 {#options}

`ChoWeb.create(Library, options)`：

| 选项 | 默认值 | 作用 |
| --- | --- | --- |
| `prefix` | `""` | 在每个控制器路由前加上相对路径段 |
| `linker` | `new ChoLinker()` | 把编译后的路由注册到路由器上。[选择 HTTP 适配器](/zh/adapters/) |
| `onError` | 无 | 为没有 `@Catch` 覆盖的路由提供后备的错误处理函数。[把路由失败转换为 HTTP 响应](/zh/web/error-handling) |
| `overrides` | 无 | 在初始化之前替换匹配的提供者声明，用于测试 |

如果初始化或链接失败，创建会被拒绝，chō 会尝试释放已经创建的实例。只有在创建成功之后才启动监听器。

## 应用暴露的成员 {#what-the-application-exposes}

| 成员 | 说明 |
| --- | --- |
| `app.handler` | `(request: Request) => Promise<Response>`。把它交给监听器，作为 Worker 的 `fetch` 导出，或在[测试](/zh/web/testing)中调用 |
| `app.upgrade(request)` | 运行请求 WebSocket 升级的请求所对应的路由。`serve(app)` 会调用它；测试也可以调用。[添加 WebSocket 端点](/zh/web/websockets#test-a-socket-without-a-connection) |
| `app.routes` | 所有路由，包括声明的和挂载的，带有各自的 `method`、`path` 和 `name`：先是声明的路由，按声明顺序排列，然后是挂载的路由 |
| `app.mount(…)` | 向已创建的应用再添加一个路由。见下文 |
| `app.graph` | 声明的路由，组织为功能模块、控制器和方法构成的树，带有它们的参数和 `@Doc`。文档工具会读取它。挂载路由不在其中 |
| `app.linked.instance` | 链接器在其上注册路由的路由器：`ChoRouter`、Hono 应用或 Fastify 应用 |
| `app.injector` | 持有应用实例的注入器。[消息消费者](/zh/message/with-web)可以共用它 |
| `app.close()` | 关闭打开的套接字并释放实例。见[关闭](#shut-down-the-listener) |

在开发期间，`@chojs/dev` 的 `printEndpoints(app)` 会打印实际生效的路径，并标出对应的控制器方法。[使用 `@chojs/dev` 检查路由](/zh/web/mounted-routes)

## 挂载路由 {#mount-a-route}

应用的路由由它的控制器声明。`app.mount` 向已经创建的应用再添加一个路由：**挂载路由**。它用于那些无法声明的路由，因为这些路由是根据应用本身生成的，例如应用路由的文档。`openApi(app, …)` 和 `devRoutes(app)` 用它来提供各自的页面。普通的端点，包括健康检查，要声明在控制器上。

把下面的代码保存为 `mount.ts`，放在快速开始的 `app.ts` 旁边。

```ts
import { ChoWeb, type ChoWebMiddlewareFn, HttpError, isChoError } from "@chojs/web";
import { Library } from "./app.ts";

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });

app.mount("GET", "health", () => ({ status: "ok" }), { name: "health" });
app.mount("GET", "internal/routes", () => app.routes.map((route) => route.method + " " + route.path), {
  middlewares: [staffOnly],
  name: "listRoutes",
});

const show = async (path: string, headers: Record<string, string> = {}) => {
  const response = await app.handler(new Request("http://library" + path, { headers }));
  console.log(path, "->", response.status, await response.text());
};
await show("/health");
await show("/api/health");
await show("/internal/routes");
await show("/internal/routes", { "x-staff": "yes" });

try {
  app.mount("GET", "health", () => "again");
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.log(error.code + ": " + error.message);
}
await app.close();
```

```text
/health -> 200 {"status":"ok"}
/api/health -> 404 Not Found
/internal/routes -> 403 {"error":"Staff only"}
/internal/routes -> 200 ["GET /api/books/:id","GET /health","GET /internal/routes"]
CHO_WEB_DUPLICATE_ROUTE: Duplicate route "GET /health": mounted as health and mounted as mounted
```

`app.mount(method, route, handler, options?)`：

| 参数 | 说明 |
| --- | --- |
| `method` | `"GET"`、`"POST"`、`"PUT"`、`"PATCH"`、`"DELETE"`、`"HEAD"` 或 `"OPTIONS"` |
| `route` | 完整的路由，写法与装饰器的路由相同：`"internal/docs"`、`"books/:id"`、`""` |
| `handler` | 接收上下文的函数。它的返回值会像声明的处理函数的结果一样被转换 |
| `options.middlewares` | 中间件函数 `(ctx, next)`，按顺序包裹处理函数 |
| `options.name` | 路由的名称，用于日志和错误。默认值：处理函数的函数名，或 `mounted` |

挂载路由与声明的路由的不同之处：

- **它不在应用前缀之下。** 路由写出的就是它的完整路径：上面的 `health` 响应 `/health`，而 `/api/health` 不存在。
- **它是最后一个路由。** 它被添加到 `app.routes` 中其他路由的后面。在第一个声明的路由优先的路由器（内置路由器和 Hono）中，匹配同一路径的声明路由会先响应：根路径上的 `@Get(":slug")` 会响应 `/health`。
- **应用的任何东西都不会为它运行。** 没有功能模块或控制器的中间件，也没有 `@Catch`。它只有传给它的 `middlewares`，而且只能是函数：没有类、`@Args`、`@Sse` 或 `@Doc`。
- **它的错误只交给 `onError`。** 没有 `onError` 时，`HttpError` 会自行给出响应，就像上面的 `403` 那样，其他任何错误则由路由器响应 `500`。
- **已经存在的路由会抛出** `CHO_WEB_DUPLICATE_ROUTE`：即方法和路径与某个声明的或挂载的路由相同。
- **在提供服务之前挂载。** 在 `ChoWeb.create` 和 `serve` 之间调用它。在此之后，由路由器决定：内置路由器接受该路由，Hono 在响应过一个请求之后会抛出错误，Fastify 在就绪之后会抛出错误。在 `app.close()` 之后，`mount` 抛出 `CHO_WEB_CLOSED`。

## 运行应用 {#serve-the-application}

`serve(app, options?)` 从 `@chojs/web/serve` 导入，它在当前运行时的服务器上运行应用：Deno 上是 `Deno.serve`，Bun 上是 `Bun.serve`，Node.js 上是 `node:http` 服务器。因此同一个入口可以在这三个运行时上运行。

| 选项 | 默认值 | 用途 |
| --- | --- | --- |
| `port` | `3000` | 端口。`0` 表示选择一个空闲端口 |
| `hostname` | 运行时的默认值，即监听所有网络接口 | 要监听的主机名或地址 |
| `signal` | 无 | 一个 `AbortSignal`，中止时关闭服务器 |
| `closeTimeout` | 无 | 关闭时等待处理中的请求的时间，以毫秒为单位，超过后切断它们的连接。`0` 表示立即切断 |
| `maxPayload` | 1 MiB | 在 Node.js 和 Bun 上，一条 [WebSocket](/zh/web/websockets) 消息可以包含的字节数。更大的消息会以代码 `1009` 关闭套接字 |

服务器开始监听后，它解析为一个有四个成员的对象：

| 成员 | 说明 |
| --- | --- |
| `runtime` | `"deno"`、`"node"` 或 `"bun"` |
| `port` | 服务器监听的端口：请求 `0` 时，是实际的端口 |
| `hostname` | 它监听的主机名或地址 |
| `close()` | 停止接受请求，以代码 `1001` 关闭打开的套接字，并等待处理中的请求 |

把下面的代码保存为 `serve.ts`，放在 `app.ts` 旁边，并以同样的方式运行。

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
const stop = new AbortController();
const server = await serve(app, {
  hostname: "127.0.0.1",
  port: 0, // a free port
  signal: stop.signal,
  closeTimeout: 5_000,
});
console.log(server.runtime, server.hostname, server.port > 0);

const response = await fetch(`http://${server.hostname}:${server.port}/api/books/42`);
console.log(response.status, await response.text());

await server.close(); // or stop.abort()
await app.close();
const late = await app.handler(new Request("http://library/api/books/42"));
console.log(late.status, await late.text());
```

```text
deno 127.0.0.1 true
200 {"id":"42","title":"The Odyssey"}
503 Service Unavailable
```

在其他两个运行时上，第一个词是 `node` 或 `bun`。

**`serve(app)` 还是 `serve(app.handler)`。** `serve` 也接受单独的请求处理函数。只传处理函数时，服务器不会把任何连接升级为 WebSocket：在 Node.js 和 Bun 上，`@Ws` 路由会响应 `426`。像本站的每个示例那样传入应用，除非你要提供服务的不是 chō 应用。

还需要了解：

- 在调用 `serve` 之前注册开发和文档路由（`devRoutes`、`openApi`），并报告它返回的 `port`；当你请求的是 `0` 时，它与请求的端口不同。
- 在 Deno 上，`serve` 需要 `--allow-net`。
- 在 Node.js 上，`Request` 的 URL 由 `Host` 请求头构建。如果 `Host` 不是一个带可选端口的主机，例如 `localhost/admin?`，请求会在应用看到它之前得到 `400 Bad Request` 响应。
- `closeTimeout` 不是整数毫秒，或 `maxPayload` 不是正整数时，会以 `CHO_WEB_INVALID_OPTION` 拒绝。在这三个之外的运行时上，`serve` 会以 `CHO_WEB_NO_SERVER` 拒绝。
- `serve` 是一个单独的入口，因此不调用它的应用不会加载它的任何代码。在 Cloudflare Workers 上没有需要打开的监听器：入口模块是 `export default { fetch: app.handler }`。[在 Cloudflare Workers 上提供 HTTP 应用](/zh/guide/cloudflare-workers)
- 你仍然可以调用运行时自己的服务器：`Deno.serve(app.handler)` 或 `Bun.serve({ fetch: app.handler })`。要在你自己的 Bun 或 Node.js 服务器上支持 WebSocket 路由，`@chojs/web/serve` 导出了 `bunOptions(app)` 和 `nodeUpgrade(app)`。[`@chojs/web/serve`](/api/web-serve)

## 关闭监听器 {#shut-down-the-listener}

等待 `server.close()` 完成，以停止接受请求并排空活动连接。然后等待 `app.close()` 完成，按与创建相反的顺序释放注入器持有的资源。先停止监听器，这样仍在使用某个提供者的请求可以完成。在 `app.close()` 之后传给 `app.handler` 的请求会收到 `503`，如 `serve.ts` 输出的最后一行所示。

永不结束的请求，例如打开的事件流，会让 `server.close()` 一直等待。使用 `closeTimeout` 在超过这段时间后切断仍在处理中的请求。[在释放资源之前排空 HTTP 请求](/zh/recipes/shutdown)
