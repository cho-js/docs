---
description: "用 @Args 声明消息处理函数接收什么，用模式（schema）校验它，并决定无效消息如何处理。"
---

# 读取并校验消息参数

当处理函数需要投递中的特定字段时，使用 [`@Args`](/api/message#symbol-Args)。以到货通知为例，消息体可以携带 ISBN，键可以标识副本，标头可以指明分馆。下面的订阅者会去掉 ISBN 两端的空白，并在库存方法运行之前拒绝无效的到货。

把文件保存为 `arguments.ts`，放在装有 `@chojs/message` 的项目中，例如[快速开始](/zh/message/quick-start)的项目。它是完整的：它声明了订阅者，并向它投递两批到货。

<<< @/examples/message/arguments.ts

1. `Value("isbn", isbn)` 选取一个 JSON 属性。第一个 `isbn` 是字段名，第二个是解析器，它对有效的字符串去除两端空白。
2. `Key()` 和 `Header("branch")` 填充第二个和第三个参数。如果生产者省略了它们，两者都可能得到 `undefined`。
3. `@Middlewares(validate())` 在这个控制器上启用解析器。第二次调用中数字形式的 ISBN 会在 `receive` 运行之前失败。
4. `isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` 检查这次拒绝的原因。其他失败会传播给调用方。

::: code-group

```sh [Deno]
deno run --allow-env arguments.ts
```

```sh [Node.js]
npx tsx arguments.ts
```

```sh [Bun]
bun run arguments.ts
```

:::

有效的投递打印第一行，第二次投递打印它被拒绝的错误码。在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量，而不弹出权限提示。

```text
9780140268867 copy-17 central
CHO_MESSAGE_INVALID_MESSAGE
```

| 来自 `@chojs/message` 的读取器 | 传给方法的值 |
| --- | --- |
| `Value()` 或 `Value("isbn")` | 解码后的 JSON 消息体或其中一个属性。空消息体得到 `undefined` |
| `Key()` | 字符串键，或 `undefined` |
| `Header()` 或 `Header("branch")` | 全部标头，或名称精确匹配的那个标头。指定名称的标头缺失时得到 `undefined` |
| 自定义读取器，例如 `ctx => ctx.text()` | 返回的值，如果是异步的则等待其结果。二进制数据请使用 `ctx.value` |

按参数顺序列出读取器。方法还可以把 [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) 作为最后一个参数。用字符串主题订阅且没有 `@Args` 时，方法只接收上下文。读取器在中间件之后、方法之前立即运行。编译器会对照读取器检查每个参数：方法期望的类型或顺序不一致时无法通过编译。

## 编写自己的读取器 {#write-a-reader-of-your-own}

读取器就是任何以上下文为参数的函数。在 `arguments.ts` 中，从 `@chojs/message` 导入类型 `ChoMessageContext`，在控制器上方声明 `Branch`，并用它替换 `Header("branch")`。第三个参数就变成了普通的 `string`。

```ts
const Branch = (ctx: ChoMessageContext) => ctx.headers.branch ?? "central";

// in Inventory:
@Args(Value("isbn", isbn), Key(), Branch)
receive(isbn: string, copy: string | undefined, branch: string) {
  console.log(isbn, copy, branch);
}
```

运行的输出保持不变，而没有 `branch` 标头的投递现在打印 `central`，原先打印的是 `undefined`。自定义读取器不接受校验器，也不会出现在 [AsyncAPI 文档](/zh/message/asyncapi)中。要把中间件存入 `ctx.state` 的内容传给方法，就用这种方式。

## 决定无效输入如何处理 {#decide-what-invalid-input-does}

使用 [Standard Schema 或基于 parse 的校验器](/zh/guide/standard-schema)。无效输入钩子接收规范化后的问题列表。Standard Schema 校验函数抛出的异常遵循普通的投递错误策略。

把校验器作为最后一个参数传给内置读取器。它可以解析、转换或异步检查该值。[`validate()`](/api/message#symbol-validate) 在方法、控制器或声明它的功能模块上启用校验器。有多个适用时，由最近的那个提供策略。

路由上有 `validate()` 时，[`Value`](/api/message#symbol-Value) 读到无效字段或格式错误的 JSON，会使投递以 [`CHO_MESSAGE_INVALID_MESSAGE`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) 失败。选中的 [`@Catch`](/api/message#symbol-Catch) 可以处理这个错误。如果它仍然是失败状态，Kafka 和 JetStream 会跳过普通重试，直接应用它们的死信策略。Core NATS 请求会收到默认的 `400 Bad Request` 服务回复。

路由上没有 `validate()` 时，以上这些都不适用。校验器不会运行，处理函数接收读取器的原始结果。这时格式错误的 JSON 就是 `JSON.parse` 抛出的普通 `SyntaxError`，消息代理会像对待其他失败一样重试它。应用创建时，`cho:message` 调试日志会列出每个带有校验器却没有 `validate()` 的处理函数。

要有意跳过格式错误的事件，给校验中间件提供一个 `onInvalid` 函数。在 `arguments.ts` 中，它替换 `@Middlewares(...)` 里的 `validate()`。

```ts
validate({
  onInvalid: ({ source, key, issues }, ctx) => {
    console.warn(ctx.topic, source, key, issues);
    return true;
  },
});
```

返回 `true` 表示结算且不回复。返回 `false` 或 `undefined` 则保留失败。返回任何其他可编码的值，则把它作为兜底回复。[决定失败的投递是否已结算](/zh/message/error-handling) 中 `@Catch` 也有同样的三种结果。

## 试一试：去掉校验 {#try-it-remove-the-validation}

从 `arguments.ts` 中删除 `@Middlewares(validate())` 这一行，然后再次运行。现在两次投递都会带着生产者发送的原样内容到达 `receive`：ISBN 保留了空格，数字 `17` 出现在方法声明为 `string` 的位置，没有投递被拒绝。

```text
 9780140268867  copy-17 central
17 undefined undefined
```

参数的类型仍然来自校验器，因此只有在 `validate()` 覆盖的处理函数中，这些类型才是真实的。
