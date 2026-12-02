---
description: "创建 ChoMessage 应用，手动向它投递消息或在消息代理上启动它，并在关闭时让处理中的投递先完成。"
---

# 启动消费者、向它投递并关闭它

`await ChoMessage.create(Root, options)` 校验声明、解析依赖并编译订阅。如果提供了链接器，创建过程会准备好适配器。连接和订阅在你调用 `start` 时才发生。

| 选项 | 作用 |
| --- | --- |
| `prefix` | 在每个主题前加上一个命名空间 |
| `linker` | 挂接一个消息代理适配器 |
| `onError` | 设置兜底的投递错误处理函数 |
| `overrides` | 在拥有自己注入器的应用上替换已声明的提供者 |

不在此表中的选项会以 `CHO_CORE_UNKNOWN_OPTION` 被拒绝。错误或重复的主题、缺失的提供者、无法创建的中间件也会使创建被拒绝，此前已创建的内容会被释放。应用暴露 `start()`、`handle()` 和 `close()`，以及四个只读属性：`routes`（每个完整主题及其处理函数的名称）、`graph`（以树的形式表示的同一批订阅）、`linked`（适配器自己的对象）和 `injector`。

## 手动投递一条消息 {#deliver-a-message-by-hand}

[快速开始](/zh/message/quick-start)的 `main.ts` 就是完整的例子：它从 `app.ts` 导入 `createApp`，投递一批到货，然后关闭。

<<< @/examples/message/main.ts

`handle` 选中精确匹配的主题，并等待它的管道完成。成功时它返回一个[回复](/zh/message/replies)或 `undefined`。未知的主题会在处理函数运行之前以 [`CHO_MESSAGE_UNKNOWN_TOPIC`](/zh/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) reject，既不是字节也不是字符串的值则以 `CHO_MESSAGE_INVALID_VALUE` reject。这条路径不需要 `start`，也不需要消息代理。

## 关闭，以及关闭后拒绝什么 {#close-and-what-closing-refuses}

把这个文件保存为 `lifecycle.ts`，放在 `app.ts` 旁边。它展示了不按顺序使用应用时出现的两个错误码。

<<< @/examples/message/lifecycle.ts

::: code-group

```sh [Deno]
deno run --allow-env lifecycle.ts
```

```sh [Node.js]
npx tsx lifecycle.ts
```

```sh [Bun]
bun run lifecycle.ts
```

:::

```text
Received 9780140268867 on books.received
start: CHO_MESSAGE_NO_LINKER
handle after close: CHO_MESSAGE_CLOSED
```

- 在没有链接器的应用上调用 `start()` 会以 [`CHO_MESSAGE_NO_LINKER`](/zh/reference/error-codes#CHO_MESSAGE_NO_LINKER) reject。手动投递不需要启动。
- 一旦调用了 `close()`，`start()` 和 `handle()` 就会以 [`CHO_MESSAGE_CLOSED`](/zh/reference/error-codes#CHO_MESSAGE_CLOSED) reject。
- `await using app = …` 在代码块结束时关闭应用，代码块抛出错误时也一样。它等同于在 `finally` 中调用 `await app.close()`。

在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量，而不弹出权限提示。

## 管理已连接的应用 {#manage-a-connected-application}

工作进程用链接器创建应用，启动它，并在收到信号时关闭它。这是快速开始的 `worker.ts`，使用 Kafka 适配器。[从 Kafka 消费库存事件](/zh/message/kafka) 让它对接一个消息代理运行。

<<< @/examples/message/worker.ts

先等待 `start()`，再报告消费者已就绪：应用完成订阅后它才 resolve，无法连接消息代理时它会 reject。消息可能在它 resolve 之前就到达。重复启动共享第一次启动的 promise，包括它的失败。启动失败的实例要先关闭，再为下一次连接尝试创建新的实例。

`close()` 会等待尚未完成的启动，并且即使消费者从未启动，也会调用链接器的 `stop()`。例如，Kafka 生产者可能在第一次发布时就已经打开了连接。在链接器停止期间，它仍然交来的投递会被处理。之后应用拒绝新的投递，等待已跟踪的工作结算，如果注入器归它所有，就按创建的逆序释放注入器。重复关闭共享同一个关闭 promise。如果链接器停止失败，实例照样会被释放，`close()` 以链接器的错误 reject。

`close()` 没有超时：无论处理中的处理函数要花多久，它都会等。处理函数不会收到应用正在关闭的信号。如果平台只给进程固定的停止时间，请自己限制处理函数的工作时长。

`app.linked.instance` 是适配器的客户端：NATS 连接，或 Kafka 的 `{ consumer, producer }`。没有链接器时它是 `undefined`。在 NATS 上，在 `start()` resolve 之前读取它会抛出 [`CHO_NATS_NOT_STARTED`](/zh/reference/error-codes#CHO_NATS_NOT_STARTED)，因为此时还没有连接。要列出运行中应用的主题，读取 `app.routes` 或使用 [`printEndpoints`](/zh/message/graph)。要使用另一个应用的服务实例，使用 [`ChoMessage.from`](/zh/message/with-web)。

## 接收消息代理通过 HTTP 推送的投递 {#accept-deliveries-a-broker-pushes-over-http}

有些消息代理会为每条消息调用一个 HTTP 端点。它们不需要适配器：Web 应用的一个路由调用 `messages.handle`，响应的状态码把结果告诉消息代理。把这个文件保存为 `push.ts`，放在 `app.ts` 旁边，并且还要安装 `@chojs/web`。

<<< @/examples/message/push.ts

它在内存中向自己发送两个请求并打印它们的状态码，处理函数输出的那一行夹在中间：

```text
Received 9780140268867 on books.received
204
500
```

用 `deno run --allow-env push.ts`、`npx tsx push.ts` 或 `bun run push.ts` 运行它。哪个状态码会让消息代理重新投递，由该消息代理自己的规则决定。要监听端口，请像 [在 HTTP 和消息之间共享存储](/zh/message/with-web#run-a-listener-and-a-consumer-together) 那样把 `web` 传给 `serve`。
