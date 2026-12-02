---
description: "chō 消息应用如何把一次投递从消息代理送到 @Subscribe 方法，消息相关页面使用的术语，以及各个包的职责。"
---

# 消息如何在 chō 中流转

消息应用把每次投递分派给用 `@Subscribe` 为其主题注册的方法。事件处理函数可以更新库存且什么都不返回。请求/回复处理函数可以查找书架并返回它的位置。消息能否在故障中保留下来、回复如何到达调用方，由传输决定。

![适配器选中一个精确的主题。功能模块、控制器和方法的中间件包裹订阅者。参数读取器在调用之前运行。已结算的路由交给适配器一个可选的回复，未解决的失败则 reject。](/diagrams/delivery.svg)

## 跟踪一次库存更新 {#follow-one-inventory-update}

1. 生产者向 `books.received` 发布。由消息代理决定哪个订阅者收到它。组成员关系、保留的历史和顺序取决于传输。
2. 适配器，也就是把 chō 连接到某个消息代理的包，为这个精确的主题找到已编译的路由。它把消息代理的记录映射为 `Delivery`，并单独传递原生细节。路由为这次尝试创建一个全新的上下文。
3. 中间件在方法之前运行。处理函数可以读取原始字节、解码文本或 JSON，或接收已声明的参数。await 库存写入，存储失败就能到达路由的错误策略。
4. 成功的路由以一个回复或 `undefined` resolve。适配器可以回答 Core NATS 请求方、确认 JetStream 投递，或提交 Kafka 偏移量。如果在写入成功和确认之间崩溃，持久的工作可能再次运行。随写入一起记录的事件 ID 让处理函数能够识别重复。

对于同一进程中的同一路由，`app.handle(topic, delivery)` 从第 2 步开始，在本地查找路由，并直接返回路由的结果。[接收一条库存消息](/zh/message/quick-start) 展示了这条路径，[比较投递和回复的支持情况](/zh/message/transports) 帮你选择消息代理。

## 本节使用的术语 {#terms-used-in-this-section}

下面每个词在所有消息页面上都只有一个含义。模块、控制器、注入器以及每个 chō 应用都有的其他词，见[指南的术语表](/zh/guide/introduction#glossary)。

| 术语 | 含义 |
| --- | --- |
| 主题（topic） | 消息发布到的、由 `@Subscribe` 方法处理的精确名称，区分大小写，例如 `books.received`。NATS 把同一个名称叫作 subject。这些页面只在指 NATS 服务器匹配的对象时才说“subject”，例如流的 subject |
| 投递（delivery） | 交给处理函数一次的一条消息：一个字节形式的值、一个可选的键和可选的标头。被重试的消息是一次新的投递 |
| 处理函数（handler） | 用 `@Subscribe` 声明的控制器方法。一个主题只有一个处理函数 |
| 路由（route） | 与完整主题、中间件和错误处理函数一起编译的处理函数。适配器接收应用的路由 |
| 适配器（adapter） | 把 chō 连接到某个消息代理的包：`@chojs/vendor-nats` 或 `@chojs/vendor-kafka` |
| 链接器（linker） | 适配器中由你传给 `ChoMessage.create` 的对象，例如 `NatsLinker` 或 `KafkaLinker`。应用启动时它订阅各个路由。它的 `sender` 发布消息 |
| 结算（settle） | 把一次投递以已处理或失败告终。处理函数返回，就把它结算为已处理。处理函数抛出错误，就把它结算为失败，除非错误处理函数返回 `true` 或一个回复 |
| 确认（acknowledge） | 适配器就已处理的投递告知消息代理的内容，使消息代理不再投递它：在 JetStream 上是 `ack`，在 Kafka 上是提交偏移量。Core NATS 没有需要确认的东西 |
| 契约（contract） | 一个对象，包含消息的主题及其请求和回复的校验器。处理函数和客户端都导入它 |
| 死信（dead letter） | 一条持续失败的消息的副本，发布到单独的主题或 subject，带有说明其来源的标头，使消费者可以继续工作 |
| 队列组（queue group） | NATS：同一应用的各实例共享的名称，在 `queue` 选项中设置。每条消息只交给其中一个实例 |
| 流（stream） | JetStream：NATS 服务器上的存储，保存它所列 subject 的消息 |
| 持久消费者（durable consumer） | JetStream：服务器为一个流保存的具名读取位置。适配器为流的每个路由创建一个，应用的每个实例都从它继续读取 |
| 消费者组（consumer group） | Kafka：共享同一个 `groupId` 的实例。Kafka 在它们之间分配主题的分区，并保存该组已提交的偏移量 |
| 记录（record） | Kafka：它对消息的叫法。Kafka 相关页面把从 Kafka 主题读取或写入其中的消息称为“记录” |
| 分区（partition） | Kafka：主题中有序的一部分。同一分区的消息按顺序逐条处理 |
| 偏移量（offset） | Kafka：消息在其分区中的位置。适配器在投递结算后提交它 |

## 找到合适的包或子模块 {#find-the-right-package-or-submodule}

| 导入路径 | 职责 | 完整示例 |
| --- | --- | --- |
| [`@chojs/message`](/api/message) | 定义订阅，读取并校验投递，构造回复，使用类型化客户端。`ChoMessage` 拥有路由和应用的生命周期 | [接收一条库存消息](/zh/message/quick-start) · [在服务之间共享消息契约](/zh/message/contracts) |
| [`@chojs/message/linker`](/api/message-linker) | 把已编译的路由连接到消息代理。`Linker` 和 `Linked` 负责接收和关闭。`Sender` 负责传出的发布和可选的请求 | [把消息代理连接到已编译的订阅](/zh/message/adapters) |
| [`@chojs/message/graph`](/api/message-graph) | 检查为应用编译的功能模块、控制器和方法声明。读取路由元数据以构建工具 | [检查消息订阅](/zh/message/graph) |
| [`@chojs/vendor-nats`](/api/vendor-nats) | 挂接一个 NATS 连接。Core 订阅支持实时的请求和事件。JetStream 选项为匹配的 subject 增加持久消费 | [通过 NATS 向服务请求回复](/zh/message/nats) · [用 NATS JetStream 投递库存事件](/zh/message/jetstream) |
| [`@chojs/vendor-kafka`](/api/vendor-kafka) | 以组的方式消费，提交偏移量，在分区内重试，并发布记录 | [从 Kafka 消费库存事件](/zh/message/kafka) |
| [`@chojs/asyncapi`](/api/asyncapi) | 把消息图和可选的传出契约转换为可发布的 API 描述 | [为消息消费者发布 AsyncAPI 文档](/zh/message/asyncapi) |

## 构建订阅者 {#build-the-subscriber}

从一个[精确的主题](/zh/message/topics)开始，然后在[访问上下文](/zh/message/handlers)、[参数读取器](/zh/message/arguments)和[共享契约](/zh/message/contracts)之间选择。对于查询，指定[回复的形状](/zh/message/replies)。对于事件，决定[投递错误处理函数](/zh/message/error-handling)应当结算哪些失败。然后[启动消费者](/zh/message/application)，或[把它挂接到已有的 Web 注入器上](/zh/message/with-web)。

## 这个包不做什么 {#what-the-package-leaves-out}

- 主题就是一个名称：没有通配符，没有参数，一个主题只有一个处理函数。同一个完整主题上有两个处理函数时，`ChoMessage.create` 会以 `CHO_MESSAGE_DUPLICATE_TOPIC` 终止。
- `app.close()` 没有超时。无论处理函数要花多久，它都会等待处理中的投递。
- 契约承载的是 JSON。用主题字符串声明的处理函数读取并返回字节或文本。
- 处理函数不知道调用方是否在等待回复。无论如何它都返回自己的值，由适配器发送或丢弃。

出现失败时，chō 抛出的每个错误都有一个错误码。[诊断应用故障](/zh/reference/errors) 从症状入手，[跟踪路由、注入和投递](/zh/reference/debugging) 打开 `cho:message`、`cho:nats` 和 `cho:kafka` 日志。各个包的导出列在 [消息 API 参考](/zh/reference/message) 中。
