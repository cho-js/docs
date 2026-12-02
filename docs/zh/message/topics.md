---
description: "chō 如何把前缀、模块主题、控制器主题和 @Subscribe 参数拼接成一个精确的主题，以及名字有误时引发的错误。"
---

# 为主题命名

主题是精确的、区分大小写的名字。请选择生产者和消费者能够各自独立认定的名字。例如，完整的主题 `prod.library.books.received` 可以由四个可选的部分拼成：

| 部分 | 声明位置 | 示例 |
| --- | --- | --- |
| 部署命名空间 | `ChoMessage.create` 或 `from` 的 `prefix` 选项 | `prod` |
| 功能命名空间 | 声明它的模块的 `topic` | `library` |
| 控制器命名空间 | 控制器的 `topic` | `books` |
| 事件 | `@Subscribe` 的参数 | `received` |

chō 用点号连接非空的部分。导入某个功能模块的模块，不会给该功能模块的订阅增加额外的命名空间。`@Subscribe("")` 继承外层的各个部分，前提是最终的主题至少有一个片段。

## 查看完整的主题 {#see-the-complete-topic}

在装有 `@chojs/message` 的项目中，例如[快速开始](/zh/message/quick-start)的项目，把这个文件保存为 `topics.ts`。它声明这四个部分，并打印它们合起来的结果。

<<< @/examples/message/topics.ts

::: code-group

```sh [Deno]
deno run --allow-env topics.ts
```

```sh [Node.js]
npx tsx topics.ts
```

```sh [Bun]
bun run topics.ts
```

:::

```text
prod.library.books.received -> Inventory.receive
Received 9780140268867 on prod.library.books.received
```

`app.routes` 列出每个完整的主题及其处理函数的名字。对 `app.handle` 和你的生产者都使用这个完整的主题：`ctx.topic` 表明处理函数看到的是同一个名字。投递的键可以标识一本书或一批到货。它不参与方法的选择。要查看带有模块和中间件的主题表，请参阅 [检查消息订阅](/zh/message/graph)。

## 检查生产者的契约 {#check-the-producer-s-contract}

[消息契约](/zh/message/contracts)指明的是部署前缀之前的整个应用主题。例如，`library.books.received` 的契约可以在模块 `library` 和控制器 `books` 下处理。配置了 `prefix: "prod"` 的客户端和服务器随后都使用 `prod.library.books.received` 这个地址。当模块或控制器的主题不是契约主题的开头部分时，`ChoMessage.create` 以 `CHO_MESSAGE_INVALID_TOPIC` 拒绝。

## 解决声明错误 {#resolve-declaration-errors}

片段可以包含 ASCII 字母、数字、下划线和连字符。片段之间用点号分隔。空片段、开头或结尾的点号、通配符和参数都是无效的。违反规则的名字会引发 [`CHO_MESSAGE_INVALID_TOPIC`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC)：`@Subscribe` 在类定义时抛出它，`ChoMessage.create` 则因前缀、模块或控制器有误而以它拒绝。

对于每个完整拼接的主题，chō 只接受一个处理函数。同一个主题上有两个处理函数时，`ChoMessage.create` 以 [`CHO_MESSAGE_DUPLICATE_TOPIC`](/zh/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC) 拒绝。这通常意味着一个控制器被两个模块注册，或者两个功能模块提供了相同的前缀。

当几个独立的系统需要同样的事件时，请配置它们在消息代理上的订阅或消费者组。在一个应用内，chō 的路由表仍然把每个主题映射到一个方法。

## 试一试：阅读这两个错误 {#try-it-read-the-two-errors}

在 `topics.ts` 中，给 `Inventory` 添加第二个方法，然后再次运行这个文件。

```ts
  @Subscribe("received")
  again() {}
```

创建过程在任何投递之前停止，并给出 `CHO_MESSAGE_DUPLICATE_TOPIC` 的消息：

```text
Duplicate topic "prod.library.books.received": declared by Inventory.receive and Inventory.again
```

删除这个方法，并把前缀改为 `"prod.*"`。`CHO_MESSAGE_INVALID_TOPIC` 的消息会指出出错的部分：

```text
Invalid topic "prod.*" of the global prefix: "*" has a "*": wildcards are not part of the topic syntax
```

消息的措辞可能随版本变化。请用 `isChoError` 匹配 `code`，如 [诊断应用故障](/zh/reference/errors) 所示。
