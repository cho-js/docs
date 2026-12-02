---
description: "在消息契约中一次性声明主题及其请求和回复，用 @Subscribe 处理它，并用类型化客户端在内存中或通过 NATS 调用它。"
---

# 在服务之间共享消息契约

消息契约定义主题以及请求和回复的类型。两个服务导入同一个契约。本页为 [从订阅返回回复](/zh/message/replies) 中的书架查询加上契约：同样的主题 `books.locate`，同样是传入副本 ID、传出书架标签，未知副本同样得到 `ReplyError`。客户端先在本地发送器上运行，然后通过 NATS 运行，契约和订阅者都不用改。

这些文件放在装有 `@chojs/message` 的项目中，例如[快速开始](/zh/message/quick-start)的项目。

## 定义查询 {#define-the-lookup}

把契约保存为 `contracts.ts`。它不导入应用的任何东西，所以两个服务都可以把它作为文件或作为包导入。这个查询接受一个副本 ID，返回一个书架标签。两者都是编码为 JSON 的非空字符串，在线上传输时带有引号。

<<< @/examples/message/contracts.ts

`nonemptyText.parse` 接受未知输入，拒绝空白值，并返回去除两端空白的文本。`request` 和 `reply` 都使用它，就定义了两个方向上的线上格式。接收方的处理函数和请求方的客户端各自运行自己的检查。

Standard Schema 可以描述不同的输入和输出类型。对于只有 parse 的校验器，chō 从 await 之后的结果推断两者。对于事件，省略 `reply` 并使用 `client.publish`。如果你只需要编译期类型，使用 `contract<Request, Reply>({ topic })`。仅有类型参数不会执行任何运行时检查。

契约在两个方向上都使用 JSON。与上一页的查询相比，线上只有这一处变化：用主题字符串声明的处理函数读取文本 `copy-17` 并回答文本 `B2`，而这里的处理函数接收 `"copy-17"` 并回答 `"B2"`，带有引号。

## 实现订阅者 {#implement-the-subscriber}

把订阅者保存为 `shelves.ts`，放在契约旁边。

<<< @/examples/message/shelves.ts

`@Subscribe(LocateCopy)` 提供解码后的请求，后面是可选的投递上下文。它已经声明了如何读取负载，所以在同一个方法上再加 [`@Args`](/api/message#symbol-Args) 是错误的。[`validate()`](/api/message#symbol-validate) 在接收路由上运行请求校验器。客户端在读取回答时检查回复校验器。

在契约中使用完整的主题。声明它的功能模块和控制器的主题必须与它开头的各段一致。如果应用使用 `staging` 这样的部署前缀，就把这个前缀放在应用的选项和客户端的选项中。这样两者使用同一个契约，都指向 `staging.books.locate`。

要告诉请求方查询失败，处理函数抛出带有错误码和一行描述的 [`ReplyError`](/api/message#symbol-ReplyError)。本节的每一页都遵循这条规则。错误处理函数返回的内容则是普通的回复，客户端会试图把它当作书架标签来读取。

## 在内存中试验两种结果 {#try-both-outcomes-in-memory}

把调用方保存为 `lookup.ts`。[`localSender(app)`](/api/message#symbol-localSender) 是一个向同一进程中的应用投递的发送器，所以类型化客户端不需要消息代理就能运行。

<<< @/examples/message/lookup.ts

::: code-group

```sh [Deno]
deno run --allow-env lookup.ts
```

```sh [Node.js]
npx tsx lookup.ts
```

```sh [Bun]
bun run lookup.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

这次运行经过了 JSON 编码、校验、处理函数和回复解码。使用本地发送器时，失败的投递会以错误本身拒绝请求：这里是 `ReplyError`，处理函数抛出的其他错误则是原始错误。在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量，而不弹出权限提示。

## 通过消息代理发送 {#send-through-a-broker}

通过消息代理时，客户端建立在链接器的发送器之上。链接器一构造出来，`linker.sender` 就存在。在 NATS 上，调用 `app.start()` 之后它才能发送，在此之前会以 [`CHO_NATS_NOT_STARTED`](/zh/reference/error-codes#CHO_NATS_NOT_STARTED) reject。只发起请求的进程没有处理函数：它仍然要用链接器创建一个 `ChoMessage` 并启动它，因为连接归应用所有。

把这个文件保存为 `client.ts`。它就是整个请求方服务。

<<< @/examples/message/nats-client.ts

`contracts.ts` 就是本页的那个文件，没有改动，`shelves.ts` 中的订阅者也一样。`transport.ts` 和负责回答的工作进程来自 [通过 NATS 向服务请求回复](/zh/message/nats)：先完成它的第 1 到第 4 步，让 NATS 服务器和工作进程运行起来。然后在第二个终端中运行 `client.ts`。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env client.ts
```

```sh [Node.js]
npx tsx client.ts
```

```sh [Bun]
bun run client.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

在客户端上提供 `prefix` 和默认的请求超时。单次调用接受 `headers` 和 `key`，请求还可以覆盖以毫秒为单位的 `timeout`。没有设置时，NATS 发送器等待 1000 ms。Kafka 保留键，并支持 `publish`。Core NATS 同时支持 `publish` 和 `request`，并忽略键。要在 NATS 上获得存储确认，使用 [JetStream 发布者](/zh/message/jetstream#publish-with-a-storage-acknowledgment)。

| 请求方观察到的情况 | 如何处理 |
| --- | --- |
| 处理函数抛出了 `ReplyError` | 用 `isReplyError(error, 404)` 匹配，或读取它公开的 `code` 和 `description` |
| 处理函数抛出了其他错误 | 通过消息代理时，是错误码为 `500` 的 `ReplyError`，不含原始错误的细节。使用 `localSender` 时，是原始错误 |
| 请求没有通过订阅者的校验器 | 通过消息代理时，是错误码为 `400` 的 `ReplyError`。使用 `localSender` 时，是 `CHO_MESSAGE_INVALID_MESSAGE` |
| 没有 Core NATS 订阅者，或请求超时 | 用 `isChoError` 匹配 [`CHO_MESSAGE_NO_RESPONDERS`](/zh/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS) 或 [`CHO_MESSAGE_REQUEST_TIMEOUT`](/zh/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) |
| 发送器只支持发布 | `request` 以 [`CHO_MESSAGE_NO_REPLIES`](/zh/reference/error-codes#CHO_MESSAGE_NO_REPLIES) reject |
| 回答是格式错误的 JSON，或被回复校验器拒绝 | 检查 [`CHO_MESSAGE_UNEXPECTED_REPLY`](/zh/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) 及其 cause |

空的回答会在回复校验器运行之前解码为 `undefined`。如果调用方需要原始字节或回复标头，使用 [NATS 连接](/zh/message/nats#use-the-connection-directly)。要看到第四行的情况，停止工作进程并再次运行 `client.ts`：两行都以 `CHO_MESSAGE_NO_RESPONDERS` 结尾。

## 线上与处理函数中使用不同的类型 {#use-different-types-on-the-wire-and-in-the-handler}

对于接受十进制 ID 的 RPC，使用输入为字符串、输出为数字的模式。两端导入同一个契约。这里回复在线上也是以字符串传输的。这个例子使用 Zod 4，它是一个 Standard Schema 库。把它添加到项目中。

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

把这个文件保存为 `next-id.ts`，并用 `deno run --allow-env next-id.ts`、`npx tsx next-id.ts` 或 `bun run next-id.ts` 运行它。

<<< @/examples/message/next-id.ts

它打印 `number 42`：调用方发送了字符串 `"41"`，收到了一个数字。

契约的四个类型参数是 `Contract<Request, Reply, Sent, Returned>`。这里它们是 `number, number, string, string`。客户端序列化发送的值；订阅者校验解码后的请求。处理函数返回回复模式的输入；调用方校验并转换解码后的回复。回复值被拒绝时得到 `CHO_MESSAGE_UNEXPECTED_REPLY`。Standard Schema 校验函数内部抛出的异常会传播给调用方。对于只有 parse 的校验器或未指定的输入类型，契约推断把输出用作线上类型。
