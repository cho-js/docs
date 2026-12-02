---
description: "@chojs/web API 的一屏概览，每个部分都附有指南页面和 API 条目的链接。"
---

# HTTP API 参考

`@chojs/web` 的一屏概览。每一行列出一项 API，并链接到讲解它的页面。签名、选项和类型见各 API 页面。

| 入口及其 API 页面 | 包含的内容 |
| --- | --- |
| [`@chojs/web`](/api/web) | 应用、装饰器、参数读取器、错误 |
| [`@chojs/web/serve`](/api/web-serve) | `serve`、`bunOptions`、`nodeUpgrade` |
| [`@chojs/web/linker`](/api/web-linker) | `Linker`、`Linked`、`Route`：路由器适配器的契约 |
| [`@chojs/web/graph`](/api/web-graph) | `app.graph` 的节点 |

## 应用 {#application}

| API | 作用 | 延伸阅读 |
| --- | --- | --- |
| [`await ChoWeb.create(Root, options?)`](/api/web#symbol-ChoWeb) | 创建依赖并链接路由。选项：`prefix`、`linker`、`onError`、`overrides` | [创建并运行 HTTP 应用](/zh/web/application) |
| `app.handler(request)` | 用一个解析为 `Response` 的 Promise 响应 Fetch `Request` | [在内存中测试 HTTP 应用](/zh/web/testing) |
| `app.upgrade(request)` | 运行请求升级为 WebSocket 的那条路由。用于你自己的服务器集成 | [添加 WebSocket 端点](/zh/web/websockets) |
| [`app.mount(method, route, handler, options?)`](/api/web#symbol-ChoWebMountOptions) | 向已创建的应用添加一条路由。选项：`name`、`middlewares` | [使用 `@chojs/dev` 检查路由](/zh/web/mounted-routes) |
| `app.routes`、`app.graph` | 编译后的路由，以及模块、控制器和方法组成的树 | [检查应用](/zh/advanced/inspect-application) |
| `app.linked.instance`、`app.injector` | 原生路由器（默认是 [`ChoRouter`](/api/web#symbol-ChoRouter)），以及注入器 | [选择 HTTP 适配器](/zh/adapters/) |
| `await app.close()` | 关闭打开的套接字并释放依赖。之后的请求会得到 `503` | [创建并运行 HTTP 应用](/zh/web/application) |

## 监听器 {#listener}

从 `@chojs/web/serve` 导入。监听器可在 Deno、Node.js 和 Bun 上运行。

| API | 作用 |
| --- | --- |
| [`await serve(app, options?)`](/api/web-serve#symbol-serve) | 启动监听器，并解析为 `{ runtime, hostname, port, close }`。把应用传给它：这种形式还会在三个运行时上升级 WebSocket 连接 |
| `await serve(app.handler, options?)` | 同样的监听器，用于一个单独的请求处理函数。在 Node.js 和 Bun 上它不升级 WebSocket，这时 `@Ws` 路由会响应 `426` |
| [`bunOptions(app, options?)`](/api/web-serve#symbol-bunOptions) | 供你自己的 `Bun.serve` 使用的 `fetch` 和 `websocket` 选项 |
| [`nodeUpgrade(app, options?)`](/api/web-serve#symbol-nodeUpgrade) | 供你自己的 `node:http` 服务器使用的 `"upgrade"` 事件监听器 |

[`ServeOptions`](/api/web-serve#symbol-ServeOptions)：`port`（默认 `3000`，`0` 表示任选一个空闲端口）、`hostname`、`signal`、以毫秒为单位的 `closeTimeout`，以及 `maxPayload`，即一条 WebSocket 消息可以容纳的字节数（默认 1 MiB，适用于 Node.js 和 Bun）。先等待 `server.close()`，再调用 `app.close()`。在 Cloudflare Workers 上则导出 `app.handler`：见 [在 Cloudflare Workers 上提供 HTTP 应用](/zh/guide/cloudflare-workers)。

## 声明 {#declarations}

| API | 声明的内容 | 延伸阅读 |
| --- | --- | --- |
| [`@Module`](/api/web#symbol-Module)、[`@Controller`](/api/web#symbol-Controller)、[`@Injectable`](/api/core#symbol-Injectable)、[`token`](/api/core#symbol-token)、[`provider`](/api/core#symbol-provider)、[`configure`](/api/core#symbol-configure) | 模块、控制器、提供者和已配置的模块。模块或控制器上的 `route` 会添加一个路径片段 | [把服务注入控制器](/zh/di/overview) |
| [`@Get`](/api/web#symbol-Get)、`@Post`、`@Put`、`@Patch`、`@Delete`、`@Head`、`@Options` | 处理函数的一个 HTTP 方法和一条相对路由 | [将方法映射到 URL](/zh/web/routing) |
| [`@Args(...readers)`](/api/web#symbol-Args)，配合 `Param`、`Query`、`Header`、`Body`、`Form` | 处理函数的有序参数，其后是可选的上下文 | [把请求数据绑定到方法参数](/zh/web/arguments) |
| [`validate({ onInvalid? })`](/api/web#symbol-validate) | 运行读取器中校验器的中间件 | [校验并转换输入](/zh/web/validation) |
| [`@Middlewares(...items)`](/api/web#symbol-Middlewares) | 模块、控制器或方法的中间件 | [围绕路由运行中间件](/zh/web/middlewares) |
| [`@Catch(handler)`](/api/web#symbol-Catch)、[`HttpError`](/api/web#symbol-HttpError)、`isHttpError` | 一个作用域的错误处理函数，以及以某个状态码作出响应的错误 | [把路由失败转换为 HTTP 响应](/zh/web/error-handling) |
| [`@Sse(route, options?)`](/api/web#symbol-Sse) | 服务器发送事件的流。选项：`method`、`keepAlive` | [发送服务器发送事件](/zh/web/sse) |
| [`@Doc(options)`](/api/web#symbol-Doc) | 供 OpenAPI 使用的操作描述 | [为工具描述 HTTP API](/zh/web/api-docs) |

## WebSocket {#websocket}

一个控制器有一个套接字：一个 `@Ws` 方法，每种事件最多一个方法。[添加 WebSocket 端点](/zh/web/websockets)

| API | 方法签名 | 作用 |
| --- | --- | --- |
| [`@Ws(route)`](/api/web#symbol-Ws) | 一个普通的 `GET` 处理函数，可带 `@Args`、`@Middlewares` 和 `@Catch` | 接受升级。它的返回值是第一条消息。抛出 `HttpError` 可拒绝连接 |
| [`@WsOpen()`](/api/web#symbol-WsOpen) | `(socket)` | 在套接字打开时运行 |
| [`@WsMessage()`](/api/web#symbol-WsMessage) | `(data, socket)`，其中 `data` 是字符串或 `Uint8Array` | 对每条消息运行。它的返回值会被发回 |
| [`@WsClose()`](/api/web#symbol-WsClose) | `(code, reason, socket)` | 在套接字关闭时运行一次 |
| [`ChoWebSocket`](/api/web#symbol-ChoWebSocket) | `send(data)`、`close(code?, reason?)`、`open`、`ctx`、`native` | 一个连接的套接字。`ctx` 是被升级的请求的上下文 |

字符串作为文本发送，字节作为二进制消息发送，其他任何值作为 JSON 发送。Fastify 适配器不升级连接。

## 上下文、结果与类型 {#context-results-and-types}

| 方面 | 名称 | 延伸阅读 |
| --- | --- | --- |
| 请求上下文 | [`ChoWebContext`](/api/web#symbol-ChoWebContext)：`req`、`url`、`params`、`state`、`native` | [读取请求上下文](/zh/web/context) |
| 结果 | `Response` 原样发送。不返回任何内容是 `204`，字符串是文本，对象、数组或数字是 JSON。`@Sse` 方法返回一个异步可迭代对象或一个 `Response` | [设置响应状态、响应体和响应头](/zh/web/responses) |
| 中间件和错误处理函数的类型 | `ChoWebMiddlewareFn`、`ChoWebMiddleware`、`ChoWebNext`、`ChoWebErrorHandlerFn`、`ChoWebErrorHandler` | [围绕路由运行中间件](/zh/web/middlewares) |
| 校验器 | 一个 Standard Schema，或一个带 `parse` 方法的对象 | [在应用边界使用同一个模式（schema）](/zh/guide/standard-schema) |
| 框架错误 | `ChoError`、`isChoError`、`ChoWebErrorCode`、`ChoCoreErrorCode` | [错误码](/zh/reference/error-codes#chojs-web) |
| 环境 | `env`、`envNum`、`envBool`、`setEnv`、`engine` | [跨运行时读取配置](/zh/guide/environment) |
| 路由器 | 带 `notFound` 和 `middlewares` 的 [`ChoLinker`](/api/web#symbol-ChoLinker)，以及它的 `ChoRouter` | [选择 HTTP 适配器](/zh/adapters/) · [实现 HTTP 链接器](/zh/adapters/custom) |

## OpenAPI {#openapi}

从 `@chojs/openapi` 导入 `openApi(app, options)`，用来提供文档和可选的 UI。`openApiDocument(app, options)` 返回纯文档，`docsPage(options)` 返回独立页面的 HTML。[发布 OpenAPI 文档](/zh/web/openapi) · [`@chojs/openapi`](/api/openapi)
