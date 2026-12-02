---
description: "按回复、存储、重试、顺序以及新消费者从哪里开始读取，在本地投递、Core NATS、NATS JetStream 和 Kafka 之间做选择。"
---

# 比较投递和回复的支持情况

根据两项需求选择传输方式：调用方是否需要回复，以及消费者是否必须收到它离线期间发布的事件。书架查询需要请求/回复。到货日志可能需要持久存储和重复投递。表格中的用语在 [本节使用的术语](/zh/message/#terms-used-in-this-section) 中定义。

## 选择投递模式 {#choose-a-delivery-mode}

| 模式 | 谁接收输入？ | 调用方可以等待什么？ | 消费者中断之后 |
| --- | --- | --- | --- |
| [本地投递](/zh/message/quick-start) | 本应用中匹配的处理函数 | `handle` 返回回复的字节或 `undefined`。本地的带类型请求返回解码后的回复 | 没有存储，也没有重放 |
| [Core NATS](/zh/message/nats) | 每个匹配的队列组中的一个在线订阅者 | 请求收到一个回复或一个服务错误。发布则发送一个单向事件 | 至多一次。离线的队列组会错过事件 |
| [NATS JetStream](/zh/message/jetstream) | 各副本为每个匹配的路由共享一个持久消费者 | JetStream 发布方可以等待存储确认。消费者处理事件 | 至少一次。持久消费者从它保存的位置继续 |
| [Kafka](/zh/message/kafka) | 消费者组中当前拥有该记录所在分区的那个成员 | 发布到 Kafka。chō 的 Kafka 发送器支持单向事件 | 至少一次。消费者组在保留的日志范围内从已提交的偏移量继续 |

两种 NATS 模式都使用 `NatsLinker`。它在启动时把每个路由与所配置的流的 subject 进行匹配。不在这些流之内的主题使用 Core NATS 订阅。

::: warning 不要向被流捕获的 subject 发送请求
让查询用的主题留在流的 subject 之外。发往被捕获的 subject 的请求由 JetStream 以它的**存储确认**应答，例如 `{"stream":"INVENTORY","seq":7}`，而不是由处理函数应答。发送器不会拒绝这个请求。对这些主题请使用 `publish`。
:::

## 新消费者从哪里开始 {#where-a-new-consumer-starts}

两种持久的传输方式在首次启动时表现不同，这个差别决定了在首次启动之前发布的消息是否会被处理。

| 传输方式 | 从未读过该主题的消费者组或消费者 | 重启 |
| --- | --- | --- |
| Kafka | 使用默认的 `from: "latest"` 时，它跳过在它首次加入之前发布的所有记录。使用 `from: "earliest"` 时，它从头读取保留的日志 | 从最后一个已提交的偏移量之后继续。`from` 不再生效 |
| JetStream | 从第一条消息开始读取整个流，包括在路由存在之前发布的内容。这是 JetStream 的默认行为 | 从服务器为持久消费者保存的位置继续 |
| Core NATS | 收到它订阅期间发布的内容 | 相同。什么也不保留 |

在 Kafka 上，新的 `groupId` 就是一个新的消费者组。在 JetStream 上，持久消费者以 `queue` 选项和主题命名，所以修改 `queue`，或者给已有历史的流添加一个路由，都会先处理那段历史。

## 比较处理函数的功能 {#compare-handler-features}

| 能力 | 本地 | Core NATS | JetStream | Kafka |
| --- | --- | --- | --- | --- |
| 参数、中间件、校验、契约 | 支持 | 支持 | 支持 | 支持 |
| 处理函数的回复和回复消息头 | `handle` 两者都给出 | 支持 | 丢弃 | 丢弃 |
| 上下文中的键和消息头 | 按提供的原样 | 没有键，消息头取第一个值 | 没有键，消息头取第一个值 | UTF-8 键，消息头取最后一个值 |
| 并行处理 | 由调用方控制同时进行的调用 | 按主题 | 按持久路由，包括等待重试的消息 | 跨分区并行，分区内顺序执行 |
| 普通的未处理失败 | Promise 拒绝 | 请求收到服务错误。失败的事件丢失 | 延迟后重复投递 | 在同一分区内重试 |
| 重试用尽 | 只尝试一次 | 只尝试一次 | 如果已配置，发布死信，然后终止这次投递。死信发布失败时，它仍可再次尝试 | 发布死信，然后提交。缺少目标或死信发布失败会让消费者停止 |
| 原生的投递细节 | 使用 `app.handle` 时没有 | NATS 消息，包括回复地址 | 流消息和尝试次数 | 分区、偏移量、原始记录和尝试次数 |

默认的并发度是：Core NATS 每个主题一个，JetStream 每个路由一个，Kafka 一次一个分区。对于未处理的 [`CHO_MESSAGE_INVALID_MESSAGE`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE)，Kafka 和 JetStream 跳过普通的重试。应用代码抛出的普通异常遵循普通的失败策略。校验见 [读取并校验消息参数](/zh/message/arguments)，失败规则见 [决定失败的投递是否已结算](/zh/message/error-handling)。

## 比较生产者的调用 {#compare-the-producer-calls}

带类型的客户端发送[契约](/zh/message/contracts)的消息。契约和调用在每种传输方式上都相同，变化的是客户端所基于的发送器。最小的发送器在同一个进程中运行，其中 `LocateCopy` 来自契约页面的 `contracts.ts`，`app` 是一个已创建并订阅了它的应用。

```ts
import { ChoMessageClient, localSender } from "@chojs/message";
import { LocateCopy } from "./contracts.ts";

const client = new ChoMessageClient(localSender(app));
const shelf = await client.request(LocateCopy, "copy-17");
```

`localSender(app)` 通过调用应用的 `handle` 方法来实现发送接口。`request` 把副本 ID 编码为 JSON，并按契约解码回复。本地投递直接等待处理函数，没有传输层的期限。完整的文件见 [在服务之间共享消息契约](/zh/message/contracts#try-both-outcomes-in-memory)。

| 传输方式 | 发送器何时可用 | 调用什么 | 完整的文件 |
| --- | --- | --- | --- |
| Core NATS | 在 `await app.start()` 之后。在此之前，它以 `CHO_NATS_NOT_STARTED` 拒绝 | 使用 `new ChoMessageClient(linker.sender)` 并调用 `request(LocateCopy, "copy-17", { timeout: 2000 })`。超时以毫秒为单位。单向事件请使用 `publish` | [`client.ts`](/zh/message/contracts#send-through-a-broker) |
| JetStream | 在 `await app.start()` 之后，因为它是同一个 NATS 发送器 | NATS 发送器在连接上发布，不报告存储情况。要得到存储的凭证，请使用 `await jetstream(nc).publish(topic, bytes)`，并读取确认中的流和序号 | [`publish.ts`](/zh/message/jetstream#publish-with-a-storage-acknowledgment) |
| Kafka | 在 `await ChoMessage.create(Root, { linker })` 之后。在此之前，它以 `CHO_KAFKA_NOT_LINKED` 拒绝 | 使用 `client.publish(contract, value, { key })`。生产者在首次发送时建立连接。请求会以 `CHO_MESSAGE_NO_REPLIES` 拒绝 | [`publish.ts`](/zh/message/kafka#publish-with-the-linked-producer) |

要在任何受支持的运行时上检验路由和处理函数，请选择本地投递。对于已连接的 NATS 消费者，请提供 Deno 的传输包，或者 Node.js 和 Bun 共用的那个传输包。Kafka 客户端面向 Node.js，chō 在 Deno 和 Bun 上针对消息代理测试过这个适配器。版本见 [运行时兼容性](/zh/reference/compatibility)。
