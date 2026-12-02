---
description: "chō 应用由哪些部分组成、本站使用的术语，以及三种应用各自从哪里开始。"
---

# chō 应用的组成方式

chō 把 HTTP 请求、命令行参数和消息连接到带装饰器的控制器方法。**控制器**是一个类，它的方法是应用的入口。**模块**是一个类，它注册控制器，并声明哪些依赖可供它们使用。

**令牌**标识一个依赖。**提供者**告诉注入器如何取得该令牌对应的值。**注入器**是每个应用背后的对象，它在启动时检查这些声明，并且每个值只创建一次。例如，`providers: [Catalog]` 把 `Catalog` 类同时注册为查找键和构造函数。声明了 `dependencies: [Catalog]` 的控制器会在构造函数中收到该实例。本页末尾的[术语表](#glossary)用一行说明每个术语。

![HTTP 的 @Get 方法、CLI 的 @Action 和消息的 @Subscribe 方法各自通过声明的依赖调用 Catalog.shelf。每个独立创建的应用拥有自己的 catalog 实例。](/diagrams/catalog.svg)

在图中，每个控制器调用同一个服务方法 `catalog.shelf(id)`。服务负责查找书架。HTTP 控制器返回 HTTP 响应，命令返回退出状态，订阅者返回回复。每个独立创建的应用都有自己的 catalog 实例。

注册和注入的代码见 [模块、依赖与分发](/zh/guide/architecture)。

## 跟随一次图书查询，从声明到响应 {#follow-a-book-lookup-from-declaration-to-response}

这是第一个 HTTP 教程的 `app.ts`。[以 JSON 返回一本书](/zh/web/quick-start) 会保存它，在 Deno、Node.js 或 Bun 上启动它，并发送请求。

<<< @/examples/web/app.ts

1. `@Controller({ route: "books" })` 设置基础路径。`@Get(":id")` 把 `find` 注册为处理多出一个路径段的 GET 请求。
2. `@Args(Param("id"))` 把匹配到的路径段作为字符串传给 `find`。该方法返回一个包含这个 ID 和固定书名的对象。
3. `@Module({ controllers: [Books] })` 注册控制器。调用 `createApp()` 会根据该模块构建 HTTP 应用，并加上 `api` 前缀。
4. 对 `GET /api/books/42` 的请求返回 JSON 响应体 `{"id":"42","title":"The Odyssey"}`。在所有者[关闭它](/zh/recipes/shutdown)之前，应用可以继续处理后续请求。

要查出真实的书名，请在模块中注册一个 catalog 服务，把 `Catalog` 声明为 `Books` 的构造函数依赖，并在 `find` 中调用该服务。catalog 可以在多个请求之间共享。把图书 ID 作为方法参数传入，这样每次查询都使用当前请求的 ID。[把服务注入控制器](/zh/di/overview)

## 按输入选择应用 {#choose-the-application-by-its-input}

| 应用 | 由什么选择处理函数 | 调用方观察到什么 | 第一篇指南 |
| --- | --- | --- | --- |
| Web | HTTP 方法和路径，用 `@Get` 等装饰器声明 | 带有状态、响应头和响应体的 Fetch `Response` | [以 JSON 返回一本书](/zh/web/quick-start) |
| 命令 | 参数列表选择 `@Main` 或某个具名的 `@Action` | 动作的输出，以及 `run` 返回的数字退出状态 | [构建一个书架标签 CLI](/zh/command/quick-start) |
| 消息 | 精确的主题选择一个 `@Subscribe` 方法 | 完成、回复，或按传输方式处理的投递失败 | [接收一条库存消息](/zh/message/quick-start) |

跟随[同一个 catalog 经过全部三个入口](/zh/guide/three-entry-points)，看一本不存在的书如何变成 HTTP 状态、CLI 退出码或服务回复。

在连接宿主之前，先试用每个入口。把一个 `Request` 传给 `web.handler`，把 `["label", "Odyssey"]` 这样的数组传给 `command.run`，或者把主题和投递传给 `messages.handle`。这些调用都会经过 chō 的分发管线。要在一个进程中同时处理 HTTP 和消息，先创建 Web 应用，再用 `ChoMessage.from(web.injector)` 挂接消费者。[在 HTTP 和消息之间共享存储](/zh/message/with-web) 演示了一次投递如何改变 HTTP 请求的结果。

## 选择输入的来源 {#choose-where-the-input-comes-from}

Deno、Node.js、Bun 和 Cloudflare Workers 是四个官方支持的运行时。服务器进程会打开监听器。Worker 从它的宿主接收 Fetch 事件。CLI 参数来自进程，而消息代理的消费者需要一个能维持连接的传输层。[在你的平台上运行 chō](/zh/guide/runtimes)

- **HTTP。** 内置路由器和 Hono 处理 Fetch 请求，在 Cloudflare Workers 上也一样。要复用 Hono 的中间件，选择 Hono。如果 Node.js 服务需要 Fastify 的插件、钩子或原生监听器，选择 Fastify。这三者都是适配器，适配器交给 `ChoWeb.create` 的对象就是它的链接器。[选择 HTTP 适配器](/zh/adapters/)
- **消息。** 在本地从手动投递开始，或者使用由 [`localSender`](/api/message#symbol-localSender) 支撑的类型化客户端。请求/回复使用 Core NATS，持久的 NATS 订阅使用 JetStream，分区事件和消费者组使用 Kafka。Kafka 以 Node.js 为目标，在 Deno 和 Bun 上也通过它们的 Node 兼容层通过了消息代理测试。[消息契约](/zh/message/contracts) · [NATS](/zh/message/nats) · [JetStream](/zh/message/jetstream) · [Kafka](/zh/message/kafka)
- **命令行。** 把可执行文件和脚本之后的参数传给 `run`。进程的退出状态由启动器负责。嵌入式调用方可以调用同一个命令并检查结果。[嵌入或启动命令应用](/zh/command/application)

新项目从 [用 chō CLI 创建工作区](/zh/guide/create-workspace) 开始；要手动把 chō 加入某个目录，则从 [搭建 chō 项目](/zh/guide/getting-started) 开始。阅读现有代码时，可以根据导入路径找到它的[公共 API 和用法示例](/api/)。

对于现有的 NestJS 应用，[从 NestJS 迁移到 chō](/zh/guide/migration-from-nestjs) 跟随一条路由，从它在 NestJS 中的声明一直到在 chō 中完成验证。

## 术语表 {#glossary}

第一组适用于所有应用。

| 术语 | 含义 |
| --- | --- |
| 模块 | 用 `@Module` 装饰的类。它把提供者和控制器组织在一起，可以注入它自己声明的内容，以及它的 `imports` 中的模块所导出的内容。 |
| 功能模块 | 声明了控制器的模块。在 Web 应用中，它的 `route` 选项为控制器的路径加前缀。在消息应用中，它的 `topic` 选项为控制器的主题加前缀。 |
| 控制器 | 用 `@Controller` 装饰并列在模块的 `controllers` 中的类。它带装饰器的方法就是入口：一条 HTTP 路由、一个命令或一个订阅。 |
| 令牌 | 用来标识依赖的东西：一个类、由 `token<T>()` 创建的值，或一个 symbol。字符串不是令牌。 |
| 提供者 | 令牌的值如何创建：一个 `@Injectable` 类，或一个 `provider({ provide, deps, factory })` 对象。 |
| 注入器 | 每个应用根据其根模块创建的对象。它在启动时检查声明，为每个提供者声明创建一个值，并在应用关闭时释放它们。 |
| 适配器 | 把 chō 连接到某个 HTTP 库或消息代理的包，例如 `@chojs/vendor-hono` 或 `@chojs/vendor-kafka`。 |
| 链接器 | 适配器交给 `ChoWeb.create` 或 `ChoMessage.create` 的 `linker` 选项的对象。没有它时，Web 应用使用内置路由器，消息应用不连接任何消息代理。 |

消息相关的页面还会用到消息代理的术语。

| 术语 | 含义 |
| --- | --- |
| 主题 | `@Subscribe` 方法所处理的精确名称。NATS 称之为 subject。 |
| 结算 | 把一次投递以已处理或失败结束。处理函数正常返回，就把它结算为已处理，消息代理不会再次投递。处理函数抛出错误，就把它结算为失败，除非错误处理函数返回 `true`。 |
| 队列组 | NATS：同一应用的各个实例共用的名称。每条消息只发给其中一个实例。 |
| 持久消费者 | JetStream：服务器为某个流保存的具名读取位置，使应用的每个实例都从同一位置继续。 |
| 消费者组 | Kafka：共用同一个 `groupId` 的实例。Kafka 把主题的分区分配给它们。 |
| 分区 | Kafka：主题中有序的一部分。同一分区的消息按顺序逐条处理。 |
| 偏移量 | Kafka：消息在其分区中的位置。适配器在消息结算后提交它。 |
| 死信 | 持续失败的消息的副本，发布到单独的主题或 subject，使消费者可以继续处理。 |
