---
description: "用 ChoMessage.from 让 HTTP 控制器和消息订阅者使用相同的服务实例，并按顺序关闭监听器和消费者。"
---

# 在 HTTP 和消息之间共享存储

HTTP 控制器和消息订阅者可以使用同一个库存实例。先创建 Web 应用，再把它的注入器传给 `ChoMessage.from`。这样，订阅者所做的更新对 HTTP 处理函数就是可见的。

## 在一个进程中运行两个入口 {#run-both-entry-points-in-one-process}

在[为你的运行时搭建好的项目](/zh/guide/getting-started)中，添加这两个包。

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message
```

:::

把下面的内容保存为 `main.ts`。它不需要消息代理，也不需要端口：它在内存中投递一条消息并发送一个 HTTP 请求。

<<< @/examples/shared/app.ts

1. `providers: [Inventory]` 在 `Library` 中注册一个库存。两个控制器都在构造函数的依赖中指明它。
2. `ChoWeb.create(Library)` 初始化这个库存。`ChoMessage.from(web.injector)` 依据同一个声明解析消息控制器。
3. `messages.handle` 等待 `copy-17` 插入完成。随后的 `web.handler` 调用从共享的集合中读取这个键。
4. 内层的 `finally` 关闭消息接收。外层的 `finally` 关闭拥有共享实例的 Web 应用。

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

```json
{"received":true}
```

在 Deno 上，`--allow-env` 让 chō 无需权限提示就能读取它的两个调试变量。重复同一个到货键不会改变集合。

## 试一试：不小心有了两个存储 {#try-it-two-stores-by-mistake}

在 `main.ts` 中，把 `ChoMessage.from(web.injector)` 替换为 `ChoMessage.create(Library)`，然后再次运行。

```json
{"received":false}
```

`create` 构建了第二个注入器，它有自己的 `Inventory`。订阅者把键加到了这一个里，而 HTTP 处理函数读取的是第一个。请把 `ChoMessage.from(web.injector)` 改回来。

## 把中间件限定在它的传输方式内 {#scope-middleware-to-its-transport}

让 HTTP 控制器和消息控制器保持分离。在同时声明两种控制器的模块中，把特定于传输方式的 [`@Middlewares`](/api/message#symbol-Middlewares) 和 [`@Catch`](/api/message#symbol-Catch) 放在控制器或方法上。模块级的声明对两条管线都可见，而它们的上下文和结果并不相同。

## 谁拥有注入器 {#who-owns-the-injector}

提供者覆盖要在 `ChoWeb.create` 上配置。`ChoMessage.from` 借用注入器，并接受它自己的 `prefix`、`linker` 和 `onError`。给它 `overrides` 会以 `CHO_CORE_UNKNOWN_OPTION` 被拒绝。关闭消费者会排空它的投递，并把共享的依赖留给所有者继续使用。

## 同时运行监听器和消费者 {#run-a-listener-and-a-consumer-together}

部署后的服务在一个进程中既监听端口，又从消息代理消费。在 `main.ts` 中，保留那些类，把从 `const web` 到末尾的所有内容替换为下面的代码。添加新代码用到的导入：来自 `node:process` 的 `process`、来自 `@chojs/web/serve` 的 `serve` 和来自 `@chojs/vendor-kafka` 的 `KafkaLinker`。

<<< @/examples/message/with-web-server.ts#entry

`shutdown` 的顺序很重要。监听器最先关闭，这样就不会有新请求到达，`closeTimeout` 限定了等待手头请求的时间。消费者第二个关闭：它停止接收并等待它的投递，这些投递可能仍在写入共享的存储。Web 应用最后关闭，因为它拥有注入器并释放共享的实例。`messages.close()` 从不释放它们。

这个入口需要 `@chojs/vendor-kafka`、一个运行中的消息代理以及 `books.received` 和 `books.received.failed` 两个主题：命令见 [从 Kafka 消费库存事件](/zh/message/kafka)。如果那里的 `worker.ts` 正在运行，请先停止它，因为两者都使用消费者组 `inventory`，会分摊记录。在 Deno 上，运行命令是 `deno run --allow-read --allow-net --allow-env main.ts`。在 Node.js 和 Bun 上，就是上面的那条命令。

服务运行时，`curl http://localhost:3000/shipments/copy-17` 应答 `{"received":false}`。发布一条键为 `copy-17` 的记录，例如使用 [Kafka 页面](/zh/message/kafka#publish-with-the-linked-producer)的 `publish.ts`，同一个请求就会应答 `{"received":true}`。
