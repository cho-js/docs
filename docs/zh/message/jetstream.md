---
description: "从 NATS JetStream 流消费 chō 消息主题：事件被存储，使用持久消费者，延迟后重试，并有死信 subject。"
---

# 用 NATS JetStream 投递库存事件

当工作进程必须收到它离线期间发布的事件时，使用流。在同一个 chō 应用中，书架查询可以继续回答 Core NATS 请求，而库存更新则通过 JetStream 持久消费者处理。你的流捕获哪些 subject，决定了哪个路由采用哪种行为。

本页接着 [通过 NATS 向服务请求回复](/zh/message/nats) 往下讲。它使用那一页的项目：那些包，以及 `transport.ts`、`app.ts`、`contracts.ts` 和 `shelves.ts`。工作进程多了一个选项，`books.received` 变成被存储的事件。

## 1. 安装 JetStream 客户端 {#_1-install-the-jetstream-client}

适配器不导入 JetStream 客户端，正如它不导入传输一样。在 NATS 页面的包之外，再添加 nats.js 的这个客户端。

::: code-group

```sh [Deno]
deno add jsr:@nats-io/jetstream
```

```sh [Node.js]
npm install @nats-io/jetstream
```

```sh [Bun]
bun add @nats-io/jetstream
```

:::

在三个运行时上，导入的都是 `@nats-io/jetstream`。

## 2. 启动带 JetStream 的服务器 {#_2-start-a-server-with-jetstream}

停止 NATS 页面的工作进程和服务器，然后用 `-js` 标志启动一个服务器。日志中出现 `Server is ready` 时它就准备好了。

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2 -js
```

## 3. 创建流 {#_3-create-the-streams}

流由你负责：适配器不会创建任何流。把这个文件保存为 `streams.ts`。它创建 `INVENTORY`，用来存储主题 `books.received`；还创建 `INVENTORY_DEAD`，用来存储该主题的死信。

<<< @/examples/message/jetstream-streams.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env streams.ts
```

```sh [Node.js]
npx tsx streams.ts
```

```sh [Bun]
bun run streams.ts
```

:::

```text
Created INVENTORY and INVENTORY_DEAD
```

`books.locate` 不是任何流的 subject，所以这个路由仍然是 Core NATS 订阅，继续回答请求。

## 4. 保存工作进程 {#_4-save-the-worker}

用下面这个文件替换 `worker.ts`。与 NATS 页面的工作进程相比，唯一的变化是 `jetstream` 选项。

<<< @/examples/message/jetstream-worker.ts

1. `client` 用链接器打开的连接创建 JetStream 客户端。
2. `streams: ["INVENTORY"]` 指定链接器向服务器查询的流。主题是其中某个流的 subject 的路由，会从那个流消费。其他路由都是 Core NATS 订阅。
3. `retries: 2` 允许在一次失败之后再投递两次，`retryDelay: 200` 使它们间隔 200 ms。
4. `deadLetter` 计算用尽重试的消息的 subject：`dead.books.received`，由 `INVENTORY_DEAD` 存储。

## 5. 运行工作进程 {#_5-run-the-worker}

::: code-group

```sh [Deno]
deno run --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Listening on books.received, books.locate
```

在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量，而不弹出权限提示。如果 `start()` 以 [`CHO_NATS_STREAM_NOT_FOUND`](/zh/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) reject，说明 `streams` 选项中的某个流不存在，或者服务器没有启用 JetStream：重做第 2 步和第 3 步。

第一次启动时，适配器为这个路由创建了一个持久消费者，以队列组和主题命名：`library_books_received`。工作进程的每个实例共享它，每条消息只交给其中一个实例。

## 6. 发布一条测试消息 {#publish-with-a-storage-acknowledgment}

需要存储凭证的发布者使用 JetStream 客户端，它 resolve 时给出流的名称和已存储消息的序号。把这个文件保存为 `publish.ts`，替换 NATS 页面的那个文件。

<<< @/examples/message/jetstream-publish.ts

在第二个终端中用 `deno run --allow-net --allow-env publish.ts`、`npx tsx publish.ts` 或 `bun run publish.ts` 运行它。发布者打印下面的第一行，工作进程的终端打印第二行。

```text
Stored in INVENTORY as sequence 1
```

```text
Received 9780140268867 on books.received
```

`linker.sender` 以及基于它构建的 `ChoMessageClient` 在连接上发布。流同样会存储这样的消息，但调用方得不到确认。在 chō 应用内部，`start()` resolve 之后，同一连接的 JetStream 客户端是 `jetstream(app.linked.instance)`。

::: warning 不要向流的 subject 发起请求
用 `client.request` 或 `nc.request` 向流捕获的 subject 发起请求，会以 JetStream 的存储确认 resolve，例如 `{"stream":"INVENTORY","seq":7}`，而不是处理函数返回的内容。发送器不会拒绝这样的请求。对流的主题只发布；用于请求的主题，例如 `books.locate`，要放在所有流之外。
:::

## 7. 试一试：工作进程停机期间的投递 {#_7-try-it-a-delivery-while-the-worker-is-down}

用 Ctrl+C 停止工作进程。发布一批到货，然后再次启动工作进程。

```text
Stored in INVENTORY as sequence 2
```

```text
Listening on books.received, books.locate
Received 9780140268867 on books.received
```

流保留了这条消息，持久消费者从它确认的最后一条消息之后继续。在 Core NATS 上，同样的消息会丢失。

## 8. 试一试：重试与死信 {#_8-try-it-a-retry-and-a-dead-letter}

发布一批处理函数会拒绝的到货：在发布命令后加上 `'{"isbn":17}'`，例如 `npx tsx publish.ts '{"isbn":17}'`。它被存储为序号 3。处理函数在三次投递中每次都抛出错误，即第一次和两次重试，并且什么都不打印。随后适配器把消息发布到 `dead.books.received` 并终止它。

把这个文件保存为 `dead.ts`。它读取 `INVENTORY_DEAD` 的第一条消息及其诊断标头。

<<< @/examples/message/jetstream-dead.ts

用 `deno run --allow-net --allow-env dead.ts`、`npx tsx dead.ts` 或 `bun run dead.ts` 运行它。

```text
dead letter: {"isbn":17} after 3 attempts: Expected a string isbn
```

## 设置流的选项 {#set-the-stream-options}

| `jetstream` 的选项 | 默认值 | 控制什么 |
| --- | --- | --- |
| `client` | 必填 | 创建 JetStream 客户端：`(nc) => jetstream(nc)` |
| `streams` | 必填 | 应用所用流的名称，至少一个。流的 subject 可以带 NATS 通配符，例如 `books.>` |
| `retries` | `3` | 失败的消息重新投递多少次 |
| `retryDelay` | `1000` | 重试前等待的毫秒数：一个数字，或以重试次数为参数的函数，第一次重试为 `1` |
| `deadLetter` | 无 | 死信的 subject：一个名称，或以主题为参数的函数 |
| `ackWait` | `30000` | 处理函数可用的毫秒数，超过后服务器会重新投递它的消息 |

`NatsLinker` 的其他选项见[它的表格](/zh/message/nats#configure-the-linker)。对于流的路由，`concurrency` 是它尚未结算的消息数量，其中包括等待重试的消息。取默认值 `1` 时，路由按顺序处理消息，有消息失败时也一样。取更大的值时，一条消息等待重试期间，另一条消息会被处理。

## 选择失败策略 {#choose-the-failure-policy}

| 结果 | 消费者做什么 |
| --- | --- |
| 处理函数完成，或 `@Catch` 结算了投递 | 确认消息。返回的回复被丢弃：流中的消息没有可回答的对象 |
| 处理函数的普通失败 | 请求服务器在 `retryDelay` 之后重新投递，最多 `retries` 次 |
| 重试用尽，或校验失败并带有 [`CHO_MESSAGE_INVALID_MESSAGE`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) | 发布死信，然后终止投递。没有 `deadLetter` 时，终止投递并记录日志：消息留在流中，路由继续工作 |
| 死信发布失败 | 记录 `CHO_NATS_DEAD_LETTER_FAILED`，并把消息留待 `retryDelay` 之后再次投递。那次投递只发布死信：不会再次调用处理函数 |

死信就是原样的消息，包括负载和标头，另外带有说明其来源的标头：`cho-topic`、`cho-stream`、`cho-sequence`、`cho-consumer`、`cho-attempts` 和 `cho-error`。这个包把它们的名称导出为 [`DEAD_LETTER_HEADERS`](/api/vendor-nats#symbol-DEAD_LETTER_HEADERS)。

死信的 subject 必须是某个流的 subject，这样死信才会被保存。没有流包含它时，适配器在启动时记录一条错误日志，应用照样启动。`deadLetter` 指向主题本身时，`ChoMessage.create` 会以 `CHO_NATS_INVALID_DEAD_LETTER` 终止，因为死消息会被无休止地再次处理。

在处理函数中，`ctx.native` 是一个 [`NatsStreamNative`](/api/vendor-nats#symbol-NatsStreamNative)：JetStream 客户端的消息，以及这是第几次投递。

```ts
import type { NatsStreamNative } from "@chojs/vendor-nats";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as NatsStreamNative;
  attempt; //      1 the first time, 2 on the first retry
  message.seq; //  the sequence of the message in its stream
  message.time; // when the stream stored it
}
```

## 了解重启能恢复什么 {#know-what-a-restart-recovers}

- **新的持久消费者从流的第一条消息开始读取**，包括路由存在之前发布的消息。这是 JetStream 的默认行为，与新的 Kafka 组相反，后者从末尾开始。向有历史的流添加路由，或工作进程的 `queue` 发生变化时，会先处理这段历史，因为消费者的名称包含队列组。
- **队列和主题不变的重启会继续**，从服务器为该消费者保存的位置开始。适配器每次启动时都会创建消费者，或把它改成选项指定的样子。
- **投递是至少一次。** 崩溃之后，或处理函数运行时间超过 `ackWait` 时，一条消息会被处理两次：适配器不会延长这个时间，服务器会在第一个处理函数仍在运行时把消息再次投递给这个实例或另一个实例。把 `ackWait` 设置得高于正常处理的最长时间，并随写入记录一个稳定的事件 ID，使第二次投递不产生任何改变。
- **`app.close()` 等待处理中的处理函数**，它们的消息会被确认。已收到但尚未处理的消息会交还给服务器，并立即被重新投递。

有三个错误码会使消费者的 `start()` reject。[`CHO_NATS_STREAM_NOT_FOUND`](/zh/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) 表示流不存在。[`CHO_NATS_DUPLICATE_CONSUMER`](/zh/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) 表示两个主题对应同一个消费者名称，例如 `a.b_c` 和 `a_b.c`，因为主题中的 `.` 在名称中变成 `_`。`CHO_NATS_CONSUMER_FAILED` 表示服务器拒绝了某个消费者。`client` 选项返回的不是 JetStream 客户端时，以 `CHO_NATS_INVALID_JETSTREAM` reject。

要查找某个错误码的含义，参阅 [诊断应用故障](/zh/reference/errors)。`CHO_DEBUGLOG=cho:nats` 会记录每条死消息和每个被丢弃的回复，如 [跟踪路由、注入和投递](/zh/reference/debugging) 所述。
