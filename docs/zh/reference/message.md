---
description: "@chojs/message API 的一屏概览，每个部分都附有指南页面和 API 条目的链接。"
---

# 消息 API 参考

`@chojs/message` 的一屏概览。每一行列出一项 API，并链接到讲解它的页面。签名、选项和类型见各 API 页面。

| 入口及其 API 页面 | 包含的内容 |
| --- | --- |
| [`@chojs/message`](/api/message) | 应用、装饰器、参数读取器、契约、客户端、错误 |
| [`@chojs/message/linker`](/api/message-linker) | `Linker`、`Linked`、`Route`、`Delivery`、`Reply`、`Sender`：消息代理适配器的契约 |
| [`@chojs/message/graph`](/api/message-graph) | `app.graph` 的节点 |

## 应用 {#application}

| API | 作用 | 延伸阅读 |
| --- | --- | --- |
| [`await ChoMessage.create(Root, options?)`](/api/message#symbol-ChoMessage) | 创建依赖并准备主题路由。[选项](/api/message#symbol-ChoMessageOptions)：`prefix`、`linker`、`onError`、`overrides` | [启动消费者、向它投递并关闭它](/zh/message/application) |
| [`await ChoMessage.from(injector, options?)`](/api/message#symbol-ChoMessageFromOptions) | 在另一个应用的注入器上准备路由，注入器仍归原应用所有。选项：`prefix`、`linker`、`onError` | [在 HTTP 和消息之间共享存储](/zh/message/with-web) |
| `await app.start()` | 通过链接器连接并订阅。重复调用共享第一次启动 | [启动消费者、向它投递并关闭它](/zh/message/application) |
| `await app.handle(topic, delivery?)` | 把一条消息投递到本地路由，不经过消息代理。解析为编码后的 `Reply` 或 `undefined`，投递失败时拒绝 | [不经消息代理测试订阅](/zh/message/testing) |
| `await app.close()` | 停止接收，等待正在处理的投递完成，并释放自己拥有的注入器 | [启动消费者、向它投递并关闭它](/zh/message/application) |
| `app.routes`、`app.graph` | 完整的主题及其处理函数，以及模块、控制器和方法组成的树 | [检查消息订阅](/zh/message/graph) |
| `app.linked.instance`、`app.injector` | 适配器的客户端（没有链接器时为 `undefined`），以及注入器 | [比较投递和回复的支持情况](/zh/message/transports) |

## 声明 {#declarations}

| API | 声明的内容 | 延伸阅读 |
| --- | --- | --- |
| [`@Subscribe(topic)`](/api/message#symbol-Subscribe)，以及 [`@Controller`](/api/message#symbol-Controller) 和 [`@Module`](/api/message#symbol-Module) 上的 `topic` | 一个主题的处理函数，以及它的控制器和模块添加的主题片段 | [为主题命名](/zh/message/topics) |
| [`@Args(...readers)`](/api/message#symbol-Args)，配合 `Value`、`Key`、`Header` | 处理函数的有序参数，其后是可选的上下文 | [读取并校验消息参数](/zh/message/arguments) |
| [`validate({ onInvalid? })`](/api/message#symbol-validate) | 运行读取器中校验器的中间件 | [读取并校验消息参数](/zh/message/arguments) |
| [`contract({ topic, request?, reply? })`](/api/message#symbol-contract)、`@Subscribe(contract)` | 一份共享的 JSON 契约，以及绑定到其请求和回复类型的处理函数 | [在服务之间共享消息契约](/zh/message/contracts) |
| [`@Middlewares(...items)`](/api/message#symbol-Middlewares) | 模块、控制器或方法的中间件 | [包装消息处理](/zh/message/middlewares) |
| [`@Catch(handler)`](/api/message#symbol-Catch) | 一个作用域的错误处理函数。返回 `true` 表示结算这次投递，不返回或返回 `false` 表示保持失败，返回一个值则作为后备回复 | [决定失败的投递是否已结算](/zh/message/error-handling) |
| [`@Doc(options)`](/api/message#symbol-Doc) | 供 AsyncAPI 使用的操作描述 | [为消息消费者发布 AsyncAPI 文档](/zh/message/asyncapi) |
| [`@Injectable`](/api/core#symbol-Injectable)、[`token`](/api/core#symbol-token)、[`provider`](/api/core#symbol-provider)、[`configure`](/api/core#symbol-configure) | 提供者和已配置的模块 | [把服务注入控制器](/zh/di/overview) |

## 上下文、回复与客户端 {#context-replies-and-clients}

| API | 说明 | 延伸阅读 |
| --- | --- | --- |
| [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) | `topic`、`key`、`headers`、字节形式的 `value`、`text()`、`json<T>()`、单次投递使用的 `state`、`native` | [读取并处理一次投递](/zh/message/handlers) |
| [`ChoMessageReply`](/api/message#symbol-ChoMessageReply) | `new ChoMessageReply(value?, { headers }?)`：带字符串头的回复。处理函数不返回任何内容时不发送回复 | [从订阅返回回复](/zh/message/replies) |
| [`ReplyError`](/api/message#symbol-ReplyError)、[`isReplyError(error, code?)`](/api/message#symbol-isReplyError) | 服务向请求的调用方报告的失败，以及它的守卫函数 | [在服务之间共享消息契约](/zh/message/contracts) |
| [`new ChoMessageClient(sender, { prefix?, timeout? })`](/api/message#symbol-ChoMessageClient) | `client.publish(contract, value, options?)` 发送一个事件。`client.request(contract, value, options?)` 等待一个带类型的回复 | [在服务之间共享消息契约](/zh/message/contracts) |
| [`localSender(app)`](/api/message#symbol-localSender) | 把消息投递到本地应用路由的发送器，用于客户端测试 | [不经消息代理测试订阅](/zh/message/testing) |
| `ChoMessageMiddlewareFn`、`ChoMessageMiddleware`、`ChoMessageNext`、`ChoMessageErrorHandlerFn`、`ChoMessageErrorHandler` | 中间件和错误处理函数的类型 | [包装消息处理](/zh/message/middlewares) |
| `ChoError`、`isChoError`、`ChoMessageErrorCode`、`ChoCoreErrorCode` | 框架的错误及其错误码 | [错误码](/zh/reference/error-codes#chojs-message) |
| `env`、`envNum`、`envBool`、`setEnv`、`engine` | 环境变量和运行时的名称 | [跨运行时读取配置](/zh/guide/environment) |

## 消息代理 {#brokers}

| API | 说明 | 延伸阅读 |
| --- | --- | --- |
| [`Linker<T>`](/api/message#symbol-Linker)、[`Linked<T>`](/api/message#symbol-Linked)、[`Route`](/api/message#symbol-Route) | `link(routes)` 返回一个带有 `instance`、`start()` 和 `stop()` 的 `Linked`。`Route` 有 `topic`、`name` 和 `handle(delivery, native?)` | [把消息代理连接到已编译的订阅](/zh/message/adapters) |
| [`Sender`](/api/message#symbol-Sender) | `publish(topic, delivery)` 和可选的 `request(topic, delivery, options?)`。NATS 两者都有，Kafka 只有 `publish` | [比较投递和回复的支持情况](/zh/message/transports) |
| 来自 `@chojs/vendor-nats` 的 [`NatsLinker`](/api/vendor-nats#symbol-NatsLinker) | 带请求和回复的核心 NATS。使用它的 `jetstream` 选项时，提供持久消费者 | [通过 NATS 向服务请求回复](/zh/message/nats) · [用 NATS JetStream 投递库存事件](/zh/message/jetstream) |
| 来自 `@chojs/vendor-kafka` 的 [`KafkaLinker`](/api/vendor-kafka#symbol-KafkaLinker) | 带重试和死信主题的消费者组 | [从 Kafka 消费库存事件](/zh/message/kafka) |
