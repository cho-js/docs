---
description: "使用 Zod 等 Standard Schema 校验器校验并转换 HTTP 和消息输入，并了解 chō 如何区分无效输入与故障。"
---

# 在应用边界使用同一个模式（schema）

Web 和 Message 接受 Standard Schema V1 校验器，包括兼容版本的 Zod、Valibot 和 ArkType。一个模式（schema）可以校验、转换，或两者兼做。chō 也接受带有同步或异步 `parse(value)` 方法的现有对象。当校验器同时提供两种接口时，chō 选择 `~standard.validate`。

## 在处理函数运行前转换查询字符串 {#convert-a-query-string-before-the-handler-runs}

本例使用 Zod 4。chō 不依赖任何模式（schema）库，所以要在 `@chojs/web` 之外另行安装它：

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

客户端在查询字符串中发送数字字符，处理函数收到的是一个数值。把下面的内容保存为 `books.ts`：

```ts
import { z } from "zod";
import {
  Args, type ChoInput, type ChoOutput, ChoWeb, Controller, Get, Middlewares, Module, Query, validate,
} from "@chojs/web";

const Page = z.string().regex(/^[1-9]\d*$/).transform(Number);
type PageText = ChoInput<typeof Page>;    // string
type PageNumber = ChoOutput<typeof Page>; // number

@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Get("")
  @Args(Query("page", Page))
  list(page: PageNumber) { return { page }; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  for (const page of ["2", "zero"] satisfies PageText[]) {
    const response = await app.handler(new Request("http://library/books?page=" + page));
    console.log(response.status, await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env books.ts
```

```sh [Node.js]
npx tsx books.ts
```

```sh [Bun]
bun run books.ts
```

:::

```text
200 {"page":2}
400 {"error":"Invalid request","source":"query","key":"page","issues":[{"message":"Invalid string: must match pattern /^[1-9]\\d*$/"}]}
```

使用 `?page=2` 时，处理函数收到数值 `2`。使用 `?page=zero` 时，读取器报告一个查询问题，默认的校验策略返回 HTTP 400。问题的文字来自 Zod。在 Deno 上，`--allow-env` 让 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。没有这个标志时，Deno 会停下来请求该权限。

把 `validate()` 放在方法上、控制器上，或声明该控制器的模块上。没有它时，读取器提供原始值。同样的规则适用于消息的参数读取器。[校验并转换输入](/zh/web/validation) · [读取并校验消息参数](/zh/message/arguments)

## 区分无效输入与校验器故障 {#separate-invalid-input-from-a-validator-failure}

| 校验器的行为 | chō 的行为 |
| --- | --- |
| Standard Schema 返回 `{ value }` | 把转换后的值向下游传递 |
| Standard Schema 返回 `{ issues }` | 把每个问题规范化为一条消息和可选的路径，然后调用无效输入策略 |
| Standard Schema 抛出错误，或它的 promise 被拒绝 | 通过普通的错误处理传播该异常。因此，校验器内部某个依赖的中断可以作为服务故障来处理 |
| 旧式的 `parse` 方法抛出错误 | 把输入视为无效，规范化这些问题，并通过 `invalid.error` 提供原始异常 |

在 `onInvalid` 中，对任何校验器都读取 `issues`。路径使用字符串字段名和数字数组下标，例如 `["items", 0, "isbn"]`。根级别的问题可以省略路径。当解析确实抛出了错误时，用可选的 `error` 做诊断。不要让原始异常出现在公开的响应中。

## 为校验器的类型命名 {#name-the-types-of-a-validator}

用 `@chojs/web` 和 `@chojs/message` 导出的 `ChoValidator<T>` 为你自己的辅助函数标注类型。当你的代码确实需要调用 `parse` 时，使用 `ChoParseValidator<T>`。基于 parse 的对象不需要包装。协议类型把输入放在前面（`StandardSchemaV1<Input, Output>`），而这个便捷类型把输出放在前面（`ChoValidator<Output, Input>`）。[升级说明](/zh/guide/upgrade-notes) 列出了它们所取代的类型名。

对于契约，客户端发送请求模式（schema）的输入，接收回复模式（schema）的输出。在订阅者上启用校验，才能把转换后的请求投递给它的方法。对于 OpenAPI，校验器还可以实现 Standard JSON Schema 转换，或者由应用提供一个转换器。运行时校验和文档生成使用不同的钩子。[契约示例](/zh/message/contracts#use-different-types-on-the-wire-and-in-the-handler) · [发布 OpenAPI 文档](/zh/web/openapi) · [共享的校验器类型](/api/core#symbol-ChoValidator)
