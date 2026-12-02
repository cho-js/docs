---
description: "@Catch 和 onError 返回什么会结算一次失败的消息投递或让它保持失败，以及各消息代理适配器随后做什么。"
---

# 决定失败的投递是否已结算

处理函数抛出错误时，投递会被拒绝，除非选中的错误处理函数明确地结算它。这个决定影响消息代理适配器可以确认什么。

## 调用方观察到什么 {#what-the-caller-observes}

| 结果 | `app.handle` 或 `route.handle` | 消息代理适配器可以…… |
| --- | --- | --- |
| 订阅正常完成 | 以它的[已编码回复](/zh/message/replies) resolve，没有回复时为 `undefined` | 在支持时转发回复，然后确认 |
| `@Catch` 返回 `true` | 以 `undefined` resolve | 确认，不回复 |
| `@Catch` 返回 `true`、`false`、`undefined` 以外的可编码值 | 以兜底回复 resolve，`0`、`null` 或 `""` 也算 | 在支持时转发回复，然后确认 |
| `@Catch` 返回 `false` 或 `undefined`，或没有配置错误处理函数 | 以原始错误 reject | 应用它的失败策略 |
| `@Catch` 抛出错误，或返回无法编码的值 | 以原始错误 reject。次生的失败会记入日志 | 应用它的失败策略 |

因此，只记录日志的处理函数会保留失败，消息不会因它而丢失。中间件不在这张表中：它[不能结算失败](/zh/message/middlewares#a-middleware-cannot-settle-a-failure)。

## 运行三种结果 {#run-the-three-outcomes}

已停用的模式也许可以安全丢弃，而失败的写入则需要再试一次。把这个文件保存为 `failures.ts`，放在装有 `@chojs/message` 的项目中，例如[快速开始](/zh/message/quick-start)的项目。

<<< @/examples/message/failures.ts

1. `Inventory` 上的 `@Catch` 是其订阅最近的错误处理函数。对于已停用的模式它返回 `true`，结算这次投递；其他情况返回 `false`。
2. `Returns` 没有声明 `@Catch`，所以它的错误到达应用的 `onError`。这个函数记录日志且什么都不返回，投递因此保持失败。
3. 每次投递都被 await。已结算的投递 resolve，失败的投递以处理函数自己的错误 reject。

::: code-group

```sh [Deno]
deno run --allow-env failures.ts
```

```sh [Node.js]
npx tsx failures.ts
```

```sh [Bun]
bun run failures.ts
```

:::

```text
skipped books.received copy-3
rejected books.received Expected a string isbn
onError books.returned Expected a copy key
rejected books.returned Expected a copy key
```

第一次投递 resolve 了：`skipped` 后面没有 `rejected` 行。第二次到了同一个 `@Catch`，它返回了 `false`。第三次表明 `onError` 看到了错误，而投递仍然失败。在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量，而不弹出权限提示。

## 选择策略的归属 {#choose-the-policy-owner}

chō 选择方法、控制器或声明它的功能模块上最近的 [`@Catch`](/api/message#symbol-Catch)。否则使用应用的 `onError`。只有一个处理函数会得到异常，并且对一次投递只调用一次。错误按抛出时的原样到达：应用自己的错误，或者 chō 发现问题时带有错误码的 `ChoError`，例如 `CHO_MESSAGE_INVALID_MESSAGE` 或 `CHO_MESSAGE_INVALID_REPLY`。

错误处理函数是一个 `(error, ctx)` 函数，或带有 `handle(error, ctx)` 方法的类。它可以是异步的。类由注入器创建，与中间件类一样，所以它必须是对该功能模块可见的提供者。无法创建的类会使 `ChoMessage.create` 以 `CHO_MESSAGE_CREATE_FAILED` 终止；既不是函数也不是这种类的 `onError` 则是 `CHO_CORE_INVALID_ERROR_HANDLER`。

## 各传输如何处理失败 {#what-each-transport-does-with-a-failure}

对于请求，如果调用方应当收到特定的公开失败，就抛出 `new ReplyError(404, "Unknown copy")`。chō 先应用选中的 `@Catch`。如果失败到达 Core NATS，类型化的请求方可以用 `isReplyError(error, 404)` 匹配它。对于持久事件，[`ReplyError`](/api/message#symbol-ReplyError) 遵循普通的失败策略。它的规则见 [从订阅返回回复](/zh/message/replies#tell-the-requester-what-failed)。

| 传输 | 保持失败的投递 |
| --- | --- |
| `app.handle` | 以该错误 reject。手动投递只尝试一次 |
| [Core NATS](/zh/message/nats#map-a-failure-for-the-caller) | 请求会得到一个服务错误回复。没有回复地址的已发布事件会丢失，并记录在 `cho:nats` 中 |
| [JetStream](/zh/message/jetstream#choose-the-failure-policy) | 延迟后重新投递，之后作为死信发布并终止 |
| [Kafka](/zh/message/kafka#choose-the-failure-policy) | 在其分区内重试，之后作为死信发布并提交。没有死信主题时消费者会停止 |

未处理的 [`CHO_MESSAGE_INVALID_MESSAGE`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) 在 Kafka 和 JetStream 上跳过普通重试，Core NATS 则以 `400 Bad Request` 回答它。`@Catch` 返回的兜底值在 Core NATS 上作为成功的回复发送，在持久传输上则绕过重试和死信。

要查找某个错误携带的错误码，参阅 [诊断应用故障](/zh/reference/errors)。要观察每次失败的投递，按 [跟踪路由、注入和投递](/zh/reference/debugging) 的说明打开 `cho:message` 日志。
