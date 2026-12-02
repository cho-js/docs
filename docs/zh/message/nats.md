---
description: "在 Core NATS 上运行 chō 消息 worker，向它发布事件，用带类型的客户端请求回复，并为请求方映射失败。"
---

# 通过 NATS 向服务请求回复

当调用方需要从运行中的消息服务得到答复时，使用 `@chojs/vendor-nats`。每个完整的 chō 主题成为一个同名的 NATS subject。如果多个实例在同一个队列组中订阅，NATS 会为每条消息选出一个实例来处理。

本页在一个 worker 中运行[快速开始](/zh/message/quick-start)的库存处理函数和 [在服务之间共享消息契约](/zh/message/contracts) 的书架查询。然后向这个 worker 发布一条到货记录，并向它查询一个书架。这些步骤需要 Docker，或者一个你自己的、位于 4222 端口的 NATS 服务器。

## 1. 安装适配器和传输包 {#_1-install-the-adapter-and-a-transport}

适配器不导入任何传输包。应用把一个连接交给它，连接由所在运行时的传输包创建：Deno 上是 `@nats-io/transport-deno`，Node.js 和 Bun 上是 `@nats-io/transport-node`。

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-nats jsr:@nats-io/transport-deno
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-nats
npm install @nats-io/transport-node
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-nats
bun add @nats-io/transport-node
```

:::

## 2. 启动 NATS 服务器 {#_2-start-a-nats-server}

在单独的终端中运行一个服务器，并让它保持运行。这条命令把它绑定到本地接口。当它的日志显示 `Server is ready` 时，它就绪了。

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2
```

Core NATS 没有流，也没有需要在 worker 启动前创建的主题。

## 3. 保存 worker {#_3-save-the-worker}

不同运行时之间只有传输这一行不同。把它保存为 `transport.ts`，本页的其他文件都从它导入 `connect`。

::: code-group

<<< @/examples/message/transport.deno.ts [Deno]

<<< @/examples/message/transport.ts [Node.js]

<<< @/examples/message/transport.ts [Bun]

:::

把 worker 保存为 `worker.ts`。如果项目里有快速开始的 `worker.ts`（它使用 Kafka），这个文件会取代它。

<<< @/examples/message/nats-worker.ts

1. `Worker` 导入两个功能模块，所以应用有两个主题：`books.received` 是一个事件，`books.locate` 是一个带回复的请求。
2. `connect` 是一个函数，适配器在 `start()` 时调用它一次。服务器、凭据、TLS 和重连策略都是传输包的 `connect` 的选项。
3. `queue: "library"` 是队列组。给这个 worker 的每个实例起同一个名字，NATS 就把每条消息交给其中一个。
4. `await app.start()` 建立连接，并在服务器收到订阅后兑现。如果无法连接到服务器，它以传输包的错误拒绝，`catch` 块随后关闭应用。

::: details `worker.ts` 导入的三个文件
快速开始中的 `app.ts`：

<<< @/examples/message/app.ts

契约页面中的 `contracts.ts` 和 `shelves.ts`：

<<< @/examples/message/contracts.ts

<<< @/examples/message/shelves.ts
:::

## 4. 运行 worker {#_4-run-the-worker}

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

连接会让进程一直运行，直到按下 Ctrl+C。在 Deno 上，`--allow-net` 允许建立连接，`--allow-env` 让 chō 无需权限提示就能读取它的两个调试变量。

## 5. 发布一条测试消息 {#_5-publish-a-test-message}

把这个文件保存为 `publish.ts`。它是一个普通的 NATS 客户端，里面没有 chō，就像用另一种语言编写的发布方那样。

<<< @/examples/message/nats-publish.ts

在第二个终端中运行它。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env publish.ts
```

```sh [Node.js]
npx tsx publish.ts
```

```sh [Bun]
bun run publish.ts
```

:::

发布方打印下面的第一行，worker 的终端打印第二行。

```text
Published {"isbn":"9780140268867"}
```

```text
Received 9780140268867 on books.received
```

如果安装了 `nats` 命令行工具，`nats pub books.received '{"isbn":"9780140268867"}'` 会发布同样的消息。

现在发布一条处理函数拒绝的到货记录：在命令后加上 `'{"isbn":17}'`，例如 `npx tsx publish.ts '{"isbn":17}'`。发布方打印它的那一行，worker 什么也不打印。处理函数抛出了错误，没有人请求回复，Core NATS 也没有可以再次投递的东西：这条消息丢失了。用 `CHO_DEBUGLOG=cho:nats` 启动 worker，就能在它的日志中看到这样的失败。对于不能丢失的事件，请继续阅读 [用 NATS JetStream 投递库存事件](/zh/message/jetstream)。

## 6. 请求回复 {#_6-ask-for-a-reply}

把这个文件保存为 `client.ts`。它是第二个应用，没有自己的处理函数，拥有一个连接，并通过 `linker.sender` 发送。

<<< @/examples/message/nats-client.ts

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

`shelves.ts` 中的处理函数对第一个请求返回了 `"B2"`，对第二个请求抛出了 `new ReplyError(404, "Unknown copy")`。适配器发送了这个代码和这段描述，客户端以同样的 `ReplyError` 拒绝。[在服务之间共享消息契约](/zh/message/contracts#send-through-a-broker) 列出了请求方能观察到的其他所有情况。

### 试一试：无人应答 {#try-it-nobody-answers}

用 Ctrl+C 停止 worker，再运行一次 `client.ts`。

```text
copy-17 CHO_MESSAGE_NO_RESPONDERS
copy-99 CHO_MESSAGE_NO_RESPONDERS
```

NATS 立即告诉请求方没有订阅在监听这个 subject，发送器以 [`CHO_MESSAGE_NO_RESPONDERS`](/zh/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS) 拒绝。如果订阅者存在但没有及时应答，代码是 [`CHO_MESSAGE_REQUEST_TIMEOUT`](/zh/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT)。请求等待 1000 ms，除非请求或客户端设置了 `timeout`。为了完成本页余下的内容，请重新启动 worker。

## 在请求和事件之间选择 {#choose-between-a-request-and-an-event}

处理函数不知道它的调用方是否在等待。同一个处理函数既服务于 `publish`，也服务于 `request`。

| 订阅的结果 | 消息请求了回复 | 消息没有请求回复 |
| --- | --- | --- |
| 返回一个值 | 请求方收到编码后的载荷和所有[回复消息头](/zh/message/replies#attach-headers-to-a-reply) | 适配器丢弃这个值。`cho:nats` 日志会为该处理函数记录一次 |
| 什么也不返回 | 请求方收到一个空回复，所以不必等到超时 | 处理结束 |
| 经过 chō 的错误处理后仍然失败 | 请求方收到一个错误回复 | 事件丢失。失败记录在 `cho:nats` 日志中 |

Core NATS 的投递是至多一次。在没有实例监听时或连接断开时发布的消息不会被收到。当调用方需要知道结果时，请使用请求。

## 配置链接器 {#configure-the-linker}

| 选项 | 默认值 | 它控制什么 |
| --- | --- | --- |
| `connect` | 必填 | 在 `start()` 时打开连接的函数。链接器拥有这个连接，并在应用关闭时关闭它 |
| `queue` | 必填 | 队列组。给同一个服务的各个实例起同一个名字，以分担工作 |
| `concurrency` | `1` | **每个主题**同时在处理的处理函数数量。`1` 保持主题内的顺序。主题之间互不等待 |
| `errorReply` | `500 Internal Error` | 对于不是 `ReplyError` 的错误，告诉请求方什么：`(error, message) => ({ code, description, value? })` |
| `onFatal` | 抛出该错误 | 在适配器自行停止之后调用 |
| `jetstream` | 无 | 应用的流。它的选项见 [用 NATS JetStream 投递库存事件](/zh/message/jetstream) |

缺少选项或选项有误时，构造函数抛出 [`CHO_NATS_INVALID_OPTION`](/zh/reference/error-codes#CHO_NATS_INVALID_OPTION)，未知的选项则抛出 `CHO_CORE_UNKNOWN_OPTION`。如果 `connect` 返回的不是 NATS 连接，`start()` 以 `CHO_NATS_INVALID_CONNECTION` 拒绝。

`@nats-io/nats-core` 还提供 `wsconnect`，它在任何运行时上都通过 WebSocket 连接。适配器接受它的连接，但 chō 的测试没有覆盖它。

## 为调用方映射失败 {#map-a-failure-for-the-caller}

失败的请求会得到一个错误回复：空的载荷，加上 NATS 服务应答时使用的两个消息头 `Nats-Service-Error-Code` 和 `Nats-Service-Error`。它们的内容取决于错误。

| 投递失败的原因 | 代码 | 描述 |
| --- | --- | --- |
| 处理函数抛出的 [`ReplyError`](/api/message#symbol-ReplyError) | 它的 `code` | 它的 `description` |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE)，即被 `validate()` 拒绝的请求 | `400` | `Bad Request` |
| 其他任何错误 | `500` | `Internal Error` |

原始错误的消息只记入日志，绝不发送，因为它可能向请求方透露不该让它知道的内容。处理函数的规则见 [从订阅返回回复](/zh/message/replies#tell-the-requester-what-failed)：在处理函数知道该说什么的地方抛出 `ReplyError`。`errorReply` 用于其他所有错误。遇到 `ReplyError` 时不会调用它。它接收错误和 NATS 消息，返回一个代码、一段描述和一个可选的载荷。它什么也不返回时，发送表中的默认值。

```ts
class IndexOffline extends Error {}

new NatsLinker({
  connect: () => connect({ servers: "127.0.0.1:4222" }),
  queue: "library",
  errorReply: (error) =>
    error instanceof IndexOffline
      ? { code: 503, description: "Shelf index offline" }
      : undefined, // the default answer
});
```

返回一个值的 [`@Catch`](/api/message#symbol-Catch) 不是错误回复。它的值作为普通的成功回复发送，不带错误消息头。无法发送的回复，例如超过服务器接受的大小，或者带有 NATS 拒绝的消息头，会记录为 `CHO_NATS_REPLY_FAILED`，请求方会为此收到一个错误回复。

## 直接使用连接 {#use-the-connection-directly}

请求方不需要 chō。任何 NATS 客户端都可以向这个 worker 发出请求，并从那两个消息头中读取错误，它们的名字由 `@chojs/vendor-nats` 以 `ERROR_HEADERS` 导出。把这个文件保存为 `request.ts`，用运行 `publish.ts` 的命令运行它，只是换成新的文件名。

<<< @/examples/message/nats-request.ts

```text
copy-17 B2
copy-99 404 Unknown copy
```

请求以 JSON 携带 `"copy-17"`，包括引号，因为订阅者是用契约声明的。用 `nats` 工具发出同样的请求是 `nats request books.locate '"copy-17"'`。在解码载荷之前先读取错误消息头：错误回复的载荷是空的。

在 chō 应用内部，`start()` 兑现之后，同一个连接就是 `app.linked.instance`。它的类型就是你的 `connect` 返回值的类型。

```ts
await app.start();
const nc = app.linked.instance;

nc.publish("books.received", JSON.stringify({ isbn: "9780140268867" }));
const reply = await nc.request("books.locate", JSON.stringify("copy-17"));
```

在 `start()` 兑现之前读取 `app.linked.instance` 会抛出 [`CHO_NATS_NOT_STARTED`](/zh/reference/error-codes#CHO_NATS_NOT_STARTED)。在调用 `start()` 之前使用 `linker.sender`，它会以同一个代码拒绝。

## 读取原生的 NATS 消息 {#read-the-native-nats-message}

在处理函数中，`ctx.headers` 保存每个消息头的第一个值，`ctx.key` 为 `undefined`，因为 NATS 没有键。传给 `client.publish` 的键不会被发送。要读取重复的消息头或回复地址，请从 `ctx.native` 中读取客户端库的消息。

```ts
import type { NatsNative } from "@chojs/vendor-nats";

@Subscribe("audited")
audited(ctx: ChoMessageContext) {
  const { message } = ctx.native as NatsNative;
  message.subject; //                   "books.audited"
  message.reply; //                     where a reply goes, when one was asked
  message.headers?.values("Branch"); // every value of a repeated header
}
```

读取 `ctx.native` 的处理函数只能在这个适配器上运行。使用 `app.handle` 时没有原生消息。

## 处理连接关闭或订阅被拒绝 {#handle-a-closed-connection-or-a-refused-subscription}

适配器在两种情况下自行停止。连接已关闭，而客户端不再重连：`CHO_NATS_CONNECTION_CLOSED`。或者某个订阅失败，例如被服务器拒绝：`CHO_NATS_SUBSCRIPTION_FAILED`。此时它完成手头的消息，关闭仍然打开的资源，并以该错误调用 `onFatal`，错误的 `cause` 是客户端的错误。

没有 `onFatal` 时，这个错误作为未捕获的异常抛出，进程随之结束，这样运行 worker 的系统会重新启动它。要做别的处理，把 `onFatal` 交给 `worker.ts` 的链接器。

```ts
new NatsLinker({
  connect: () =>
    connect({ servers: "127.0.0.1:4222", maxReconnectAttempts: -1 }),
  queue: "library",
  onFatal: async (error) => {
    console.error("The NATS adapter stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

nats.js 会自行重连，默认重试 10 次，每次间隔 2 秒。`maxReconnectAttempts: -1` 让它永不放弃。连接断开期间发布的消息不会被收到。

## 须知 {#things-to-know}

- **发往流的 subject 的请求不会由处理函数应答。** 使用 `jetstream` 选项时，发往被某个流捕获的 subject 的请求，会以 JetStream 的存储确认兑现，例如 `{"stream":"INVENTORY","seq":7}`。发送器不会拒绝它。让你要请求的主题留在流之外，对其他主题使用 `publish`。
- **一个链接器服务于一个应用。** 把同一个 `NatsLinker` 传给第二个 `ChoMessage.create` 会抛出 `CHO_NATS_ALREADY_LINKED`。
- **缓慢的处理函数会在内存中积压消息。** NATS 按消息发布的速度发送，客户端把等待中的消息保存在 worker 的内存里。如果处理函数一直比发布方慢，它需要一个[流](/zh/message/jetstream)，把消息保存在服务器上。
- **关闭时会应答已收到的消息。** `app.close()` 告诉服务器不要再发送，处理并应答每一条已收到的消息，然后关闭连接。此后发送的请求会交给队列组的另一个实例，或者因无人应答而立即失败。
- **没有载荷的消息**以空值到达它的处理函数：`ctx.text()` 为 `""`，`ctx.json()` 为 `undefined`。

要查一个代码的含义，请参阅 [诊断应用故障](/zh/reference/errors)。`CHO_DEBUGLOG=cho:nats,cho:message` 会跟踪订阅和投递，如 [跟踪路由、注入和投递](/zh/reference/debugging) 所述。
