---
description: "在 Deno、Node.js 和 Bun 上不经消息代理测试消息订阅：使用 node:test、app.handle、本地的带类型客户端和提供者覆盖。"
---

# 不经消息代理测试订阅

测试消费者的方法，是断言一条已投递的记录发生了什么。对有效输入、无效输入和主题查找都使用同一个 `app.handle` 边界。它运行真实的中间件和错误策略。

本页的测试使用 `node:test` 和 `node:assert/strict`，Deno、Node.js 和 Bun 都提供它们。同一个测试文件用下面的命令在三个运行时上运行。

::: code-group

```sh [Deno]
deno test inventory_test.ts
```

```sh [Node.js]
npx tsx --test inventory_test.ts
```

```sh [Bun]
bun test inventory_test.ts
```

:::

每个运行器都报告一个测试通过，没有失败。不打印任何内容的测试在 Deno 上不需要权限标志。不带文件名时，`deno test` 和 `bun test` 运行所有名字以 `_test.ts` 结尾的文件。

## 检验解析和路由 {#exercise-parsing-and-routing}

把这个文件保存为 `inventory_test.ts`，放在[快速开始](/zh/message/quick-start)的 `app.ts` 旁边。

<<< @/examples/message/inventory_test.ts

对拒绝的断言应当匹配预期的原因。否则，主题中的一个拼写错误就可能让校验测试通过。把 `new TextEncoder().encode(payload)` 作为值传入，可以检验二进制投递。当中间件依赖 `headers` 和 `key` 时，请显式提供它们。

对于向调用方应答的订阅，先断言回复存在，再按主题的格式解码 `reply.value`。把缺少结果的情况和成功的空回复分开测试。[从订阅返回回复](/zh/message/replies) 中有这样的调用方。

## 通过契约测试 {#test-through-a-contract}

当生产者和处理函数共享一个契约时，创建一个 `ChoMessageClient(localSender(app))`，并对 `await client.request(contract, payload)` 做断言。这会检验两个方向的 JSON 转换和回复校验器。把这个文件保存为 `shelves_test.ts`，放在 [在服务之间共享消息契约](/zh/message/contracts) 的 `contracts.ts` 和 `shelves.ts` 旁边，并用同样的三条命令运行它。

<<< @/examples/message/shelves_test.ts

本地不存在的主题以 [`CHO_MESSAGE_UNKNOWN_TOPIC`](/zh/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) 拒绝，校验器拒绝的请求以 [`CHO_MESSAGE_INVALID_MESSAGE`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) 拒绝。超时、错误到远程回复的映射以及持久化的重复投递，需要用相应的消息代理来测试。

## 断言副作用 {#assert-a-side-effect}

使用 `overrides` 把已声明的邮件发送器、写入器或存储替换为一个记录调用的实现。等待投递完成，然后对它的调用做断言。把这个文件保存为 `stock_test.ts`。已声明的 `Stock` 会写入数据库，测试用一个记录调用的实现取代它。

<<< @/examples/message/stock_test.ts

覆盖项指明应用声明的一个令牌，这里是类 `Stock`，`provider({ provide, factory })` 构建它的替代品。控制器、它的中间件和它的错误处理函数都保持真实的实现。用 `ChoMessage.from` 创建的应用不接受 `overrides`：请在拥有注入器的应用上设置它们。要测试 HTTP 能看到这次写入，请[共享 Web 注入器](/zh/message/with-web)，并在投递之后请求 HTTP 端点。

## 本地测试覆盖不到的内容 {#what-a-local-test-does-not-cover}

本地的 `handle` 测试只检验一次尝试。与消息代理相关的行为，例如提交、重复投递和分区分配，要用选定的适配器和运行中的消息代理来验证：步骤见 [验证 Kafka 的投递与重试](/zh/message/kafka-check) 和 [用 NATS JetStream 投递库存事件](/zh/message/jetstream)。
