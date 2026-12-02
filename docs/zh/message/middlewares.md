---
description: "用函数和类中间件包装消息处理函数，有意跳过一次投递，并了解为什么中间件不能结算失败的投递。"
---

# 包装消息处理

中间件可以用来测量处理耗时、附加投递的元数据，或者在调用消费者之前过滤消息。对于传入的消息，chō 依次调用功能模块、控制器和方法上的中间件，每一层内按声明顺序调用。

## 运行一个函数和一个类 {#run-a-function-and-a-class}

中间件是一个 `(ctx, next)` 函数，或者一个带有 `handle(ctx, next)` 方法的类。在装有 `@chojs/message` 的项目中，例如[快速开始](/zh/message/quick-start)的项目，把这个文件保存为 `middlewares.ts`。它把一条到货记录投递两次，然后投递一条格式错误的记录。

<<< @/examples/message/middlewares.ts

1. `audit` 包装链的其余部分。`await next()` 在处理函数完成时兑现，在处理函数出错时以该错误拒绝。
2. `Once` 是一个类。chō 通过注入器创建它，所以它列在 `providers` 中，并用 `@Injectable([Seen])` 指明自己的依赖。一个实例服务于所有投递，包括并发的投递。每次投递的数据请放在 `ctx.state` 中，它对每次投递都是一个新的映射。
3. `@Middlewares(audit, Once)` 把两者应用到控制器的每个订阅。用在方法上时，这个装饰器只作用于那一个订阅。

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts
```

```sh [Node.js]
npx tsx middlewares.ts
```

```sh [Bun]
bun run middlewares.ts
```

:::

```text
received 9780140268867
handled books.received copy-17
handled books.received copy-17
failed books.received copy-18
rejected: Expected a string isbn
```

第二次投递打印了 `handled`，却没有 `received`：`Once` 在 `next()` 之前返回，所以处理函数没有运行，而投递仍然按已处理结算。在 Deno 上，`--allow-env` 让 chō 无需权限提示就能读取它的两个调试变量。

## 中间件不能结算失败 {#a-middleware-cannot-settle-a-failure}

输出的最后两行就是规则。`audit` 捕获了处理函数的错误并正常返回，`app.handle` 却照样拒绝。`next()` 拒绝时，投递就已经失败，即使有中间件捕获了这个错误。中间件可以查看错误、记录它，或者抛出另一个错误取而代之。它不能把这次投递变成已处理的投递。

只有错误处理函数能结算失败的投递：方法、控制器或功能模块上的 [`@Catch`](/api/message#symbol-Catch)，或者应用的 `onError`，通过返回 `true` 或一个回复来结算。规则见 [决定失败的投递是否已结算](/zh/message/error-handling)。包在 `next()` 外面的 `finally` 块在投递失败时仍然会运行，所以它适合用来计时和清理。

## 有意地过滤 {#filter-deliberately}

过滤器在 `next()` 之前返回。把它声明在 `audit` 旁边，并列入 `@Middlewares(audit, currentEdition, Once)`。

```ts
const currentEdition: ChoMessageMiddlewareFn = async (ctx, next) => {
  if (ctx.headers.edition === "retired") return;
  await next();
};
```

在 `next()` 之前返回会跳过链的其余部分，并**把投递结算为成功**。对你打算丢弃的记录这样做：消息代理适配器会确认它们。要让投递保持失败，请抛出错误。中间件的返回值会被忽略，所以返回 `false` 并不会请求重试。

`next()` 最多调用一次。第二次调用会让投递以 [`CHO_CORE_NEXT_CALLED_TWICE`](/zh/reference/error-codes#CHO_CORE_NEXT_CALLED_TWICE) 失败。它的 promise 兑现为 `void`：中间件看不到订阅的回复，也不能替换它。调用了 `next()` 的中间件不会改动回复。跳过它则让投递在没有回复的情况下完成。

## 共享依赖和状态 {#share-dependencies-and-state}

中间件类在使用它的功能模块的作用域内创建，所以它必须是在那里可见的提供者。没有 `handle` 方法的类会让 `ChoMessage.create` 以 `CHO_CORE_INVALID_MIDDLEWARE` 停止，依赖无法解析的类则以 `CHO_MESSAGE_CREATE_FAILED` 停止。

参数读取器和校验在所有中间件之后、紧挨着处理函数之前运行。因此，跳过处理函数的中间件不会解析值，而在中间件中设置的 `ctx.state` 可以被[你自己的读取器](/zh/message/arguments#write-a-reader-of-your-own)读取。
