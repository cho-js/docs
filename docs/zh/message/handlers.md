---
description: "@Subscribe 方法从 ChoMessageContext 读取什么，如何完成一次投递或让它失败，以及如何发布后续事件。"
---

# 读取并处理一次投递

用 `@Subscribe("topic")` 声明的方法默认接收一个 [`ChoMessageContext`](/api/message#symbol-ChoMessageContext)。要把选定的字段作为参数接收，使用[参数读取器](/zh/message/arguments)。要与调用方共享类型化的负载和回复，订阅一个[契约](/zh/message/contracts)。凡是必须在持久消费者确认事件之前成功的写入，都要 await。

| 成员 | 一次投递中的值 |
| --- | --- |
| `topic` | 完整的订阅主题，包含前缀 |
| `value` | 原始的 `Uint8Array`。缺失的值和 null 值得到零字节 |
| `key` | 可选的字符串 |
| `headers` | 只读的字符串字典。没有标头时得到空对象 |
| `text()` | UTF-8 文本，惰性解码并缓存 |
| `json<T>()` | 解析后的 JSON。空消息体得到 `undefined`，无效的 JSON 会抛出错误 |
| `state` | 一个全新的 map，在中间件和处理函数之间共享 |
| `native` | 适配器提供的投递细节，手动投递时不存在 |

[快速开始](/zh/message/quick-start)的处理函数读取 `ctx.json<unknown>()` 和 `ctx.topic`。它的 `app.ts` 是一个完整的文件，可以用来试验这张表中的任何成员。

## 选择消息体的表示形式 {#pick-a-body-representation}

对于图像或已编码的负载，直接使用 `ctx.value`。对于纯文本，使用 `ctx.text()`。对于结构化数据，从 `ctx.json<unknown>()` 开始，并在持久化之前校验它的形状。提供泛型类型只是告诉 TypeScript 你期望什么。即使消息键的文本看起来像记录的标识符，也要把它当作单独的输入。

无效的 JSON 会让 `ctx.json()` 抛出 `SyntaxError`，它像处理函数的任何错误一样使投递失败。[经过校验的参数](/zh/message/arguments)则把同样的输入变成 `CHO_MESSAGE_INVALID_MESSAGE`，消息代理适配器不会重试它。

## 完成、失败或发布 {#finish-fail-or-publish}

什么都不返回以完成一个事件，或返回一个值来回答调用方。例如，从订阅中返回 `false` 会发送 JSON 值 `false`。抛出错误或 reject 以报告失败。编码方式见 [从订阅返回回复](/zh/message/replies)；[`@Catch`](/api/message#symbol-Catch) 返回的布尔值另有含义，见 [决定失败的投递是否已结算](/zh/message/error-handling)。

`app.handle` 直接调用本地的处理函数。要到达另一个应用，通过消息代理发布：像下面那样使用类型化客户端，或使用 [NATS 连接](/zh/message/nats#use-the-connection-directly)，或使用 [Kafka 生产者](/zh/message/kafka#publish-with-the-linked-producer)。

## 从处理函数发布后续事件 {#publish-a-follow-up-event-from-a-handler}

链接器从构造的那一刻起就有 `sender`，早于应用的存在。因此提供者可以基于它构建 [`ChoMessageClient`](/api/message#symbol-ChoMessageClient)，控制器可以像依赖任何服务一样依赖这个客户端。下面的文件是一个 Kafka 工作进程，它的处理函数会宣布收到的书被放到了哪个书架。把它保存为 `followup.ts`。它是完整的，不导入教程中的其他文件。

<<< @/examples/message/followup.ts

1. `BookShelved` 是一个只有类型、没有校验器的契约。`client.publish` 把它的值编码为 JSON。
2. `linker.sender` 在提供者的工厂内部读取。在 Kafka 上，`ChoMessage.create` resolve 之后它就能发送；在 NATS 上，要等调用 `app.start()` 之后。处理函数在这两者之后运行，所以它总能拿到就绪的发送器。
3. `await this.client.publish(...)` 使发布失败导致投递失败，Kafka 随后会重试这次投递。

它需要 `@chojs/vendor-kafka`、一个消息代理，以及主题 `books.received`、`books.received.failed` 和 `books.shelved`。按照 [从 Kafka 消费库存事件](/zh/message/kafka) 的前三步操作，用同样的命令创建 `books.shelved`，然后运行 `followup.ts` 代替 `worker.ts`。对于每批有效的到货，它打印 `Shelved 9780140268867`。

在测试中不需要消息代理：通过 `overrides` 把 `ChoMessageClient` 提供者替换为基于记录型发送器构建的客户端，这种发送器是一个带有 `publish(topic, delivery)` 方法的对象，它保存收到的内容。[不经消息代理测试订阅](/zh/message/testing) 展示了 `overrides` 选项。
