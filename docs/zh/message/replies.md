---
description: "把 @Subscribe 方法的返回值作为消息的回复，给回复附加消息头，并用 ReplyError 把失败告知请求方。"
---

# 从订阅返回回复

订阅可以向它的调用方返回一个值。对于本地投递，`await app.handle(topic, delivery)` 返回编码后的回复；如果处理函数完成时没有回复，则返回 `undefined`。下面的例子是主题 `books.locate` 上的书架查询。后面的页面沿用这个查询并加以扩展：先加上带类型客户端的[契约](/zh/message/contracts)，再加上 [NATS 连接](/zh/message/nats)。

## 运行书架查询 {#run-a-shelf-lookup}

在装有 `@chojs/message` 的项目中，例如[快速开始](/zh/message/quick-start)的项目，把这个例子保存为 `replies.ts`。请求以纯文本携带一个副本 ID，回复是纯文本的书架标签。未知的副本是一种应当让请求方知道的失败，所以处理函数抛出一个带有代码和描述的 `ReplyError`。

<<< @/examples/message/replies.ts

`ctx.text()` 读取不带引号的副本 ID。成功路径返回一个字符串，chō 把它作为 UTF-8 字节发送。调用方先检查是否有回复，再解码它的字节。对于未知的副本，`handle` 以这个 `ReplyError` 本身拒绝，调用方读取它的 `code` 和 `description`。

::: code-group

```sh [Deno]
deno run --allow-env replies.ts
```

```sh [Node.js]
npx tsx replies.ts
```

```sh [Bun]
bun run replies.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

在 Deno 上，`--allow-env` 让 chō 无需权限提示就能读取它的两个调试变量。

## 选择回复的格式 {#choose-the-reply-format}

这些规则适用于用主题字符串声明的订阅。[契约订阅](/zh/message/contracts)把处理函数的返回值编码为 JSON，字符串也不例外。它的带类型客户端解码这段 JSON，并在提供了回复校验器时运行它。

| 订阅返回 | 调用方收到 |
| --- | --- |
| 什么也不返回，或 `undefined` | `undefined`。处理成功，没有回复 |
| 字符串 | 它的 UTF-8 字节。用 `new TextDecoder().decode(reply.value)` 读取 |
| `ArrayBuffer`、类型化数组或 `DataView` | 二进制数据。对于视图，只包含其范围内的字节 |
| JSON 值，例如对象、数组、布尔值、数字或 `null` | UTF-8 编码的 JSON。用 `JSON.parse(new TextDecoder().decode(reply.value))` 读取 |

[`Reply`](/api/message#symbol-Reply) 在 `value` 中携带编码后的字节，并带有可选的字符串 `headers`。长度为零的字节数组或空字符串产生一个零字节的回复。需要区分这两种情况时，请检查 `reply === undefined`。如果序列化失败，例如返回的对象含有循环引用，chō 会把 [`CHO_MESSAGE_INVALID_REPLY`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) 交给选中的[错误处理函数](/zh/message/error-handling)。

## 给回复附加消息头 {#attach-headers-to-a-reply}

当调用方还需要元数据时，从 `@chojs/message` 导入 [`ChoMessageReply`](/api/message#symbol-ChoMessageReply)。在 `replies.ts` 中，把 `return shelf;` 替换为下面的内容。

```ts
return new ChoMessageReply(shelf, {
  headers: { "Content-Type": "text/plain" },
});
```

调用方读取 `reply.headers?.["Content-Type"]`，并像之前一样解码 `reply.value`。把这个表达式加到成功查询的 `console.log` 中，运行结果的第一行就变成 `copy-17 B2 text/plain`。这个包装器在订阅和 [`@Catch`](/api/message#symbol-Catch) 处理函数中都可以使用。对于只有消息头的确认，返回 `new ChoMessageReply(undefined, { headers: { "X-Result": "accepted" } })`。调用方收到一个存在的回复，载荷为零字节。像 `{ value, headers }` 这样的普通对象会被编码为普通的 JSON。

## 告诉请求方什么失败了 {#tell-the-requester-what-failed}

对于应当告知请求方的失败，在处理函数中抛出 [`ReplyError`](/api/message#symbol-ReplyError)：`new ReplyError(404, "Unknown copy")`。如果适配器的消息代理支持回复，它就用这个代码和这段描述应答，带类型的客户端以同样的 `ReplyError` 拒绝。这个类的规则：

- `code` 是一个不小于 1 的整数。请求方预期的是 HTTP 状态码，但没有任何东西强制这一点。
- `description` 是一个单行的非空字符串。它会被发送。第三个参数中给出的 `cause` 只记入日志，绝不发送。
- 其他任何取值都会在构造这个错误时抛出 [`CHO_MESSAGE_INVALID_REPLY_ERROR`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_REPLY_ERROR)。
- 它不是 `ChoError`。用 `isReplyError(error)` 或 `isReplyError(error, 404)` 来匹配它。
- 和任何错误一样，它先交给选中的 `@Catch`。对于不请求回复的消息，以及在 Kafka 上，它和其他失败的投递没有区别。

其他任何错误本身都不会向请求方透露什么：原始消息留在服务的日志中。在 NATS 上，请求方收到默认的 `500`，被校验拒绝的请求则收到 `400`，链接器的 `errorReply` 选项可以为这些错误选择别的应答。所以，在处理函数知道该说什么的地方抛出 `ReplyError`，把 `errorReply` 留给它没有预见到的错误。

返回一个值的 [`@Catch`](/api/message#symbol-Catch) 做的是另一件事：它用这个值作为普通的成功回复来结算投递。在 `replies.ts` 中，导入 `Catch`，并在 `@Subscribe("locate")` 和方法之间加上这一行。

```ts
@Catch((error) => isReplyError(error, 404) ? "unshelved" : false)
```

运行结果的第二行变成 `copy-99 unshelved`，请求方除了文本之外，再也无法区分失败和书架。返回 `false` 让其他所有失败对调用方保持可见。

## 通过消息代理接收回复 {#receive-the-reply-through-a-broker}

直接投递把回复返回给本地调用方。使用 [NATS 适配器](/zh/message/nats)时，远程调用方既收到字节也收到消息头。[Kafka 适配器](/zh/message/kafka)和从 [JetStream 流](/zh/message/jetstream)消费的路由会忽略返回的回复。当另一个消费者需要结果时，请发布一个后续事件：做法见 [读取并处理一次投递](/zh/message/handlers#publish-a-follow-up-event-from-a-handler)。

当调用方只需要解码后的结果时，返回一个普通值。需要传输元数据时，返回带消息头的 `ChoMessageReply`。带类型客户端的 `request` 只返回解码后的载荷，所以需要消息头的调用方要读取消息代理的原始回复。
