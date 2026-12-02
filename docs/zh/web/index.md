---
description: "chō web 应用如何逐层把 HTTP 请求变成一次控制器方法调用和一个 Response，以及 HTTP 各页面使用的术语。"
---

# HTTP 请求的生命周期

HTTP 调用方提供方法、URL、请求头，有时还有请求体。chō web 应用把这些输入转换为对控制器方法的一次调用，并返回一个 Fetch `Response`。服务器进程可以通过监听器调用应用的处理函数，Worker 可以把它作为 `fetch` 导出，本地调用方可以直接向它传入一个 `Request`。

## 这些页面使用的术语 {#the-terms-these-pages-use}

| 术语 | 含义 |
| --- | --- |
| **路由器** | 把请求的动词和路径匹配到路由的组件。`@chojs/web` 内置了一个；Hono 和 Fastify 可以取代它 |
| **链接器** | 传给 `ChoWeb.create` 的对象，它把编译后的路由注册到路由器上。默认是 `ChoLinker` |
| **适配器** | 为某个 HTTP 库提供链接器的包：`@chojs/vendor-hono`、`@chojs/vendor-fastify` |
| **功能模块** | 在其 `controllers` 中声明控制器的模块。它的 `route` 和中间件作用于这些控制器 |
| **路由中间件** | 用 `@Middlewares` 声明在功能模块、控制器或方法上的函数 `(ctx, next)`。它只为匹配的路由运行 |
| **路由器中间件** | 传给路由器本身的函数。它为每个请求运行，无论是否匹配 |
| **挂载路由** | 用 `app.mount` 添加到已创建应用上的路由，不由控制器声明：`@chojs/openapi` 和 `@chojs/dev` 的页面就是挂载的 |

[术语表](/zh/guide/introduction#glossary)列出了与其他应用类型共用的术语。

## 跟踪一个匹配的请求 {#follow-a-matched-request}

![沿请求一列向下读，依次经过路由匹配、路由器中间件、功能模块中间件、控制器中间件、方法中间件、参数读取器和 Books.find。沿响应一列向上读，中间件的顺序相反。](/diagrams/http.svg)

以 `GET /api/books/42` 为例，**沿左列向下**读。内置路由器首先根据动词和路径找到路由。然后，如果它有自己的中间件，这些中间件会围绕匹配的路由运行，在没有匹配时则围绕未找到的响应运行。匹配会创建路由上下文。声明在**功能模块**上的中间件、然后是**控制器**上的、然后是**方法**上的，依次运行。每次调用 `next()` 都会进入下一个已注册的层。没有装饰的作用域不贡献任何中间件。在最内层的边界上，`@Args(Param("id"))` 把 `"42"` 提供给 `Books.find`。带有模式（schema）的读取器在被 `validate()` 覆盖时会校验它的输入。

对于成功的返回，**沿右列向上**读。处理函数返回的图书变成一个 Fetch 响应。`await next()` 之后的代码先在方法中间件中恢复执行，然后是控制器中间件，再然后是功能模块的中间件。如果某个守卫提前返回了响应，内层会被跳过，只有委托给它的外层中间件会恢复执行。[将方法映射到 URL](/zh/web/routing) · [把请求数据绑定到方法参数](/zh/web/arguments) · [围绕路由运行中间件](/zh/web/middlewares)

对于未匹配的请求或预检请求也必须生效的关注点，放在路由器上。使用功能模块、控制器或方法，把关注点限定在匹配的路由上。使用 `@Catch` 或后备的 `onError`，把异常映射为调用方预期的状态码和响应体。[内置中间件（`@chojs/vendor-cho`）](/zh/adapters/middlewares) · [把路由失败转换为 HTTP 响应](/zh/web/error-handling)

## 当请求没有到达你的方法时 {#when-a-request-does-not-reach-your-method}

在环境中设置 `CHO_DEBUGLOG=cho:web`。此后 chō 会在应用创建时把每个已注册的路由写到 stderr，并写出错误处理函数收到的每个错误。把这份列表与请求对照，是找出错误的前缀、动词或路由顺序的最快方法。[找出从不运行的路由](/zh/web/routing#find-a-route-that-never-runs) · [跟踪路由、注入和投递](/zh/reference/debugging)

## 选择接下来读什么 {#choose-what-to-read-next}

| 如果你需要… | 从这里开始 |
| --- | --- |
| 实现并调用第一个端点 | [以 JSON 返回一本书](/zh/web/quick-start)，然后是 [构建可写入的图书目录](/zh/web/example) |
| 选择路由器或宿主 | [选择 HTTP 适配器](/zh/adapters/) |
| 理解响应体或保持连接打开 | [设置响应状态、响应体和响应头](/zh/web/responses)、[发送服务器发送事件](/zh/web/sse)、[添加 WebSocket 端点](/zh/web/websockets) |
| 运维或描述 API | [创建并运行 HTTP 应用](/zh/web/application)、[在释放资源之前排空 HTTP 请求](/zh/recipes/shutdown)、[发布 OpenAPI 文档](/zh/web/openapi) |
