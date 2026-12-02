---
description: "用 @chojs/message 把方法订阅到主题，在 Deno、Node.js 或 Bun 上于内存中投递一条消息，再给同一个应用接上消息代理。"
---

# 接收一条库存消息

把一条到货通知投递给处理函数，查看它的 JSON 载荷，然后关闭应用。前三步在一个进程中运行，不需要消息代理。最后一步给同一个应用接上消息代理。请从一个项目目录开始：[搭建 chō 项目](/zh/guide/getting-started) 为每个运行时创建一个。本教程只需要 `@chojs/message` 这一个包：

::: code-group

```sh [Deno]
deno add jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/message
```

:::

在 Node.js 上，项目还必须是 ES 模块（`package.json` 中有 `"type": "module"`）并安装了 `tsx`，就像项目搭建页面所做的那样：下面的入口使用顶层 `await`，而 `tsx` 负责运行 TypeScript 装饰器。

## 1. 订阅一个主题 {#_1-subscribe-to-a-topic}

把下面的内容保存为 `app.ts`。装饰器中的主题片段组合成字面主题 `books.received`。处理函数在使用传入的数据之前先检查它。

<<< @/examples/message/app.ts

1. `@Controller({ topic: "books" })` 和 `@Subscribe("received")` 拼接成 `books.received`。方法可以改名，而不会改变这个公开的地址。
2. `ctx.json<unknown>()` 解码消息体。类型检查把它收窄为带有字符串 ISBN 的对象，然后处理函数才记录它。抛出的异常会让这次投递失败。
3. `@Module({ controllers: [Inventory] })` 让订阅可以被发现。调用导出的工厂会构建它的路由表。

## 2. 投递一条消息 {#_2-deliver-a-message}

把入口保存为 `main.ts`，放在 `app.ts` 旁边。主题决定选中哪个处理函数。

<<< @/examples/message/main.ts

`value` 以 JSON 文本携带到货记录。一次投递还可以有 `key` 和 `headers`：这个处理函数两者都不读取。`await app.handle(...)` 等待处理函数完成。即使投递被拒绝，`finally` 块也会释放应用。

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

每条命令都打印：

```text
Received 9780140268867 on books.received
```

在 Deno 上需要 `--allow-env`，因为 chō 在创建应用时读取 `CHO_DEBUG` 和 `CHO_DEBUGLOG` 变量；没有这个标志，Deno 会停下来请求权限。`handle` 返回的 promise 兑现为 `undefined`，因为这个订阅什么也不返回。要应答一次查询，请[从订阅返回回复](/zh/message/replies)。

## 3. 试一试：两种失败 {#_3-try-it-two-failures}

下面的每个改动都会让 `handle` 拒绝。`main.ts` 不捕获这个错误，所以运行时会连同堆栈跟踪一起打印它，进程以非零状态结束。到那时 `finally` 块已经释放了应用。

| `main.ts` 中的改动 | 运行结束时的输出 |
| --- | --- |
| 值改为 `'{"isbn":17}'` | `TypeError: Expected a string isbn`，由处理函数抛出 |
| 主题改为 `"books.missing"` | `ChoError: ChoMessage.handle(): no handler for the topic "books.missing"`。它的代码是 [`CHO_MESSAGE_UNKNOWN_TOPIC`](/zh/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC)，没有处理函数运行 |

因此，等待 `handle` 的调用方知道一次投递是否被处理了。消息代理适配器用同一个答案来确认消息，或者应用它的失败策略。在下一步之前，请恢复有效的到货记录。

## 4. 连接消息代理 {#_4-connect-a-broker}

`main.ts` 是手工投递的。worker 把这项工作交给链接器，它是消息代理适配器的对象，负责订阅应用的主题。把这个文件保存为 `worker.ts`，放在 `app.ts` 旁边。它使用 Kafka 适配器。

<<< @/examples/message/worker.ts

1. `Library` 是 `app.ts` 的模块，没有改动。`linker` 选项是消息代理给 `ChoMessage.create` 添加的唯一内容，创建应用时仍然不连接任何东西。
2. `await app.start()` 建立连接并订阅 `books.received`。如果无法连接到消息代理，它会拒绝，`catch` 块在错误结束进程之前关闭应用。
3. 连接让进程保持运行。`SIGINT`（Ctrl+C）和 `SIGTERM` 会调用 `app.close()`，它停止接收，等待手头的投递，然后断开连接。

这个文件需要适配器包和一个运行中的消息代理。[从 Kafka 消费库存事件](/zh/message/kafka) 安装 `@chojs/vendor-kafka`，启动消息代理，创建两个主题，运行这个 `worker.ts`，并发布第 2 步的到货记录。然后 worker 打印出同样的 `Received 9780140268867 on books.received`。

换用其他消息代理只需改动 `linker` 那几行，`app.ts` 完全不变：

| 我需要 | 请阅读 |
| --- | --- |
| 在消息代理之间做选择 | [比较投递和回复的支持情况](/zh/message/transports) |
| 等待答复的调用方 | [通过 NATS 向服务请求回复](/zh/message/nats) |
| 在 NATS 上，worker 离线期间保留事件 | [用 NATS JetStream 投递库存事件](/zh/message/jetstream) |
| 带重试和死信的消费者组 | [从 Kafka 消费库存事件](/zh/message/kafka) |

在 [Cloudflare Workers](/zh/guide/cloudflare-workers) 上不运行任何适配器：请用 `app.handle` 投递。要在处理函数运行之前校验每条到货记录，请继续阅读 [读取并校验消息参数](/zh/message/arguments)。要在测试中检查处理函数，请参阅 [不经消息代理测试订阅](/zh/message/testing)。
