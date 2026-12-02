---
description: "使用 Linker、Linked、Route 和 Sender 类型为 chō 消息编写消息代理适配器，并了解启动、停止、重试和请求的规则。"
---

# 把消息代理连接到已编译的订阅

消息包负责解析、中间件和错误处理。适配器负责连接以及消息代理的确认策略。它的输入是一组带有完整主题名的路由。

## 实现生命周期 {#implement-the-lifecycle}

| 阶段 | 适配器的职责 |
| --- | --- |
| `link(routes)` | 建立主题索引，并返回带有 `instance`、`start` 和 `stop` 的 `Linked<T>`。这一步不要做任何消息代理 I/O |
| `start()` | 连接并订阅。订阅就绪后才 resolve |
| 收到记录 | 转换为 `Delivery`，调用选中的 `route.handle(delivery, native)` 并等待它完成 |
| `stop()` | 停止接收，结算进行中的操作，并关闭客户端资源 |

从 `@chojs/message/linker` 导入 [`Linker`](/api/message#symbol-Linker)、[`Linked`](/api/message#symbol-Linked)、[`Route`](/api/message#symbol-Route) 和 [`Delivery`](/api/message#symbol-Delivery)。键和标头是字符串。值可以是字节、字符串或 `null`。`native` 用来携带消息代理特有的细节，可移植的处理函数可以忽略它。

## 运行一个完整的链接器 {#run-a-complete-linker}

这个链接器是一个内存中的消息代理。它有四个阶段、一个发送器，失败的投递最多尝试三次，无效的消息不重试。把它保存为 `adapter.ts`，放在[快速开始](/zh/message/quick-start)的 `app.ts` 旁边。

<<< @/examples/message/adapter.ts

::: code-group

```sh [Deno]
deno run --allow-env adapter.ts
```

```sh [Node.js]
npx tsx adapter.ts
```

```sh [Bun]
bun run adapter.ts
```

:::

```text
Received 9780140268867 on books.received
dead after 3 attempt(s): Expected a string isbn
```

第二批到货让处理函数抛出了 `TypeError`，这是普通的失败，所以链接器尝试了三次。在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量，而不弹出权限提示。

## 遵守适配器的规则 {#follow-the-rules-of-an-adapter}

`ChoMessage` 依赖四件类型没有说明的事。

- **`start()` 没有被调用或调用失败时，`stop()` 也会被调用。** `app.close()` 总是会停止链接器，这样提前打开的客户端也会被关闭，例如为了第一次发布而连接的生产者。编写 `stop()` 时要让它在这些状态下都能工作。
- **发送器从构造时起就存在。** 应用在调用 `ChoMessage.create` 之前，就会基于 `linker.sender` 构建 [`ChoMessageClient`](/api/message#symbol-ChoMessageClient)，所以 `sender` 是由构造函数设置的属性。还不能发送时，它用适配器自己的错误码 reject：NATS 适配器用 `CHO_NATS_NOT_STARTED`，Kafka 适配器用 `CHO_KAFKA_NOT_LINKED`。
- **没有得到回答的 `request` 用 `request_error` reject。** 从 `@chojs/message/linker` 导入它。消息代理表示没有人监听时，错误是 `request_error("CHO_MESSAGE_NO_RESPONDERS", topic)`；回答没有及时到达时，错误是 `request_error("CHO_MESSAGE_REQUEST_TIMEOUT", topic)`。这样调用方在每个适配器上都匹配同样的两个错误码。
- **无效的消息不会被重新投递。** 以 [`CHO_MESSAGE_INVALID_MESSAGE`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) reject 的投递是被 `validate()` 拒绝的，下一次也同样会被拒绝。用 `isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` 识别它，并立即应用针对死消息的策略。

`link()` 只在应用创建时调用一次。chō 的两个适配器在第二次调用时会抛出错误，因此一个链接器只服务一个应用。

## 为客户端暴露发送器 {#expose-a-sender-for-clients}

传给 `link` 的路由处理传入的投递。对于传出的[契约消息](/zh/message/contracts)，要暴露一个 `sender`，它实现 `@chojs/message/linker` 中的 [`Sender`](/api/message#symbol-Sender)。它的 `publish(topic, delivery)` 发送字节，并可带上键和标头。如果消息代理支持回复，就实现 `request(topic, delivery, options?)`，并遵守调用方的超时。只发布的发送器可以省略这个方法。这时 `ChoMessageClient` 会用 [`CHO_MESSAGE_NO_REPLIES`](/zh/reference/error-codes#CHO_MESSAGE_NO_REPLIES) 拒绝请求。

请求方通过 [`ReplyError`](/api/message#symbol-ReplyError) 得知失败。当消息代理的回答表明处理函数失败时，`request` 用根据该回答构建的 `new ReplyError(code, description)` reject，NATS 发送器就是根据两个错误标头这样做的。

## 区分投递与确认 {#keep-delivery-and-acknowledgment-distinct}

下面的回调用一个暴露 `ack` 和 `retry` 操作的客户端来说明这条边界。请把这些操作换成实际消息代理的操作。

```ts
import type { Delivery, Reply, Route } from "@chojs/message/linker";

interface BrokerRecord {
  delivery: Delivery;
  sendReply?(reply: Reply): Promise<void>;
  ack(): Promise<void>;
  retry(error: unknown): Promise<void>;
}

async function dispatch(route: Route, record: BrokerRecord) {
  try {
    const reply = await route.handle(record.delivery, record);
    if (reply && record.sendReply) await record.sendReply(reply);
  } catch (error) {
    await record.retry(error);
    return;
  }
  await record.ack();
}
```

在 `dispatch` 中，`route.handle(record.delivery, record)` 把可移植的数据传给路由，并把消息代理的记录作为 `ctx.native` 传入。可选的回复已经编码好了。在 `try` 内等待 `sendReply`，发送失败就会纳入这个适配器的重试策略。`retry` 之后提前 `return`，避免这次尝试同时又被确认。最后的 `ack` 只在处理成功后运行。

对于带有回复地址的请求，把 `sendReply` 绑定到该地址，发送 `reply.value`，在支持时复制 `reply.headers`，并带上消息代理的关联 ID。只处理事件的适配器可以忽略这个结果。这个例子把发送回复失败视为可重试，所以投递可能再次运行。[Core NATS 适配器](/zh/message/nats)有自己的策略，包括请求处理函数什么都不返回时发送空响应。

确认失败发生时，处理函数可能已经写入了数据。设计这次写入时要考虑重新投递。要明确顺序、并发、重试上限，以及重试用尽后怎么办。[Kafka 适配器](/zh/message/kafka)记录了针对一个具体消息代理所做的这些决定。

## 选择公开的入口 {#choose-the-public-entry-point}

编写适配器时，从 `@chojs/message/linker` 导入 `Linker` 和 `Sender`：[Linker API](/api/message-linker) 列出了它的导出。描述订阅的工具从 `@chojs/message/graph` 导入图类型，如 [检查消息订阅](/zh/message/graph) 所示；而使用你的适配器的应用通过 `@chojs/message` 声明它的控制器。想了解现有两个适配器的取舍，请阅读 [比较投递和回复的支持情况](/zh/message/transports)。
