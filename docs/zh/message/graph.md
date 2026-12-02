---
description: "用 @chojs/dev 列出 chō 消息应用的主题，找到某个主题的控制器，并从消息图中读取契约元数据。"
---

# 检查消息订阅

要找到某个主题的控制器，把根模块传给 `@chojs/dev`。它读取 `@Subscribe` 声明，不创建应用，不调用提供者工厂，也不连接消息代理。

## 找到订阅及其归属 {#find-the-subscription-and-its-owner}

把 `@chojs/dev` 添加到[快速开始](/zh/message/quick-start)的项目中。

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

把这个文件保存为 `inspect.ts`，放在 `app.ts` 旁边。

<<< @/examples/message/inspect.ts

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
MESSAGE
books.received  Inventory.receive  Library
[] null
```

`printEndpoints` 打印这张表：完整的主题、处理函数以及声明它的模块。`endpoints` 以对象的形式返回同样的行。查找部分选中 `books.received` 的订阅，并读取它的中间件名称和最近的错误处理函数名称。快速开始的处理函数自己校验负载，两者都没有声明，所以最后一行是 `[] null`。在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量，而不弹出权限提示。

根模块没有部署前缀。要看到消息代理所见的主题，把已创建的应用传给同样的函数：对于用 `prefix: "prod"` 创建的应用，`printEndpoints(app, { types: ["message"] })` 打印 `prod.books.received`。[为主题命名](/zh/message/topics) 解释了前缀，[检查应用](/zh/advanced/inspect-application) 则介绍 HTTP 路由、依赖图和 `@chojs/dev` 的浏览器页面。

## 读取契约和校验器的元数据 {#read-contract-and-validator-metadata}

`@chojs/message/graph` 入口暴露供扩展使用的已编译节点。在 `MethodRef` 上，`args` 保存按顺序排列的读取器，`validated` 记录是否被 `validate()` 覆盖，`contract` 保存传给 `@Subscribe` 的契约（如果有）。AsyncAPI 生成器读取这些信息来描述负载和回复：参阅 [为消息消费者发布 AsyncAPI 文档](/zh/message/asyncapi)。导出列在 [`@chojs/message/graph` API](/api/message-graph) 中。

## 选择表示形式 {#choose-the-representation}

| 表示形式 | 包含的内容 | 典型用途 |
| --- | --- | --- |
| `app.graph` | `AppRef.features`、`FeatureRef.controllers`、`ControllerRef.methods`、局部中间件、错误策略和文档 | 把处理函数或策略归到声明它的模块或控制器 |
| `method.args` 和 `method.contract` | 按顺序排列的读取器及其可选的 `info`，以及声明了的共享契约 | 描述负载、键、标头或回复。自定义读取器可能没有元数据 |
| `app.routes` | 每个路由一个完整主题、限定的处理函数名和可调用的管道 | 列出已创建应用的主题，或把可执行的路由交给消息代理链接器 |
| `@chojs/dev` | 从根模块读取的声明，不初始化提供者 | 在不希望创建真实客户端时检查装配情况 |

`method.handler` 表示已绑定的方法及其参数读取器。如果一次投递必须运行完整的中间件和错误策略，使用 `app.handle` 或已编译的路由。要发布带有继承标签、已声明回复和模式的目录，使用 AsyncAPI 集成。要把路由交给消息代理，参阅 [把消息代理连接到已编译的订阅](/zh/message/adapters)。
