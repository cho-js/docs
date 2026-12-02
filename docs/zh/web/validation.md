---
description: "给参数读取器一个 Standard Schema 或 parse 对象，并在路由上加上 validate()，无效输入就会在到达处理函数之前得到 400 应答。"
---

# 校验并转换输入

请求体或查询参数最初都是外部数据。给它的读取器一个校验器，然后在路由上加上 [`validate()`](/api/web#symbol-validate)。校验器返回的值会成为方法的参数，所以校验器也可以做转换。

校验器是以下两者之一：

- **Standard Schema**，这是主要形式：Zod、Valibot、ArkType 以及其他实现了 [Standard Schema](https://standardschema.dev/) 的库的模式可以原样传入。`@chojs/web` 不依赖其中任何一个。
- **带有 `parse(value)` 方法的对象**，该方法返回值或抛出错误，用于你自己编写的检查。

[在应用边界使用同一个模式（schema）](/zh/guide/standard-schema) 解释了这两种形式，以及它们在 Web 应用和消息应用中的类型。

## 用模式校验请求体，用 `parse` 校验查询参数 {#validate-a-body-with-a-schema-and-a-query-with-parse}

这个示例用 [Zod](https://zod.dev) 4 校验请求体，用手写的 `parse` 对象校验查询参数。在装有 `@chojs/web` 的项目中安装 Zod，例如 [以 JSON 返回一本书](/zh/web/quick-start) 中的项目：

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

把这个完整的文件保存为 `validation.ts`。它不会修改项目的 `app.ts`。

```ts
import { z } from "zod";
import {
  Args, Body, ChoWeb, Controller, Get, Middlewares, Module, Post, Query, validate,
} from "@chojs/web";

const NewBook = z.object({
  title: z.string().trim().min(1),
  year: z.number().int().optional(),
});

const pageNumber = {
  parse(value: unknown): number {
    if (value === undefined) return 1;
    if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value) ||
        !Number.isSafeInteger(Number(value))) {
      throw new Error("page must be a positive integer");
    }
    return Number(value);
  },
};

@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Post("")
  @Args(Body(NewBook))
  create(book: z.infer<typeof NewBook>) { return book; }

  @Get("")
  @Args(Query("page", pageNumber))
  list(page: number) { return { page }; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (path: string, body?: unknown) => {
  const response = await app.handler(new Request("http://library" + path, {
    method: body === undefined ? "GET" : "POST",
    body: body === undefined ? null : JSON.stringify(body),
  }));
  console.log(response.status, await response.text());
};
await show("/books", { title: "  The Odyssey ", year: -700 });
await show("/books", { title: " ", year: "old" });
await show("/books");
await show("/books?page=2");
await show("/books?page=zero");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env validation.ts
```

```sh [Node.js]
npx tsx validation.ts
```

```sh [Bun]
bun run validation.ts
```

:::

```text
200 {"title":"The Odyssey","year":-700}
400 {"error":"Invalid request","source":"body","issues":[{"message":"Too small: expected string to have >=1 characters","path":["title"]},{"message":"Invalid input: expected number, received string","path":["year"]}]}
200 {"page":1}
200 {"page":2}
400 {"error":"Invalid request","source":"query","key":"page","issues":[{"message":"page must be a positive integer"}]}
```

| 请求 | 状态 | 结果 |
| --- | --- | --- |
| `POST /books`，标题两端带空白 | 200 | 处理函数收到去除空白后的标题：模式对它做了转换 |
| `POST /books`，标题为空白，年份为文本 | 400 | 每个字段一个问题，并带有它的 `path` |
| `GET /books` | 200 | `parse` 提供了默认值，`{"page":1}` |
| `GET /books?page=2` | 200 | 处理函数收到数字 `2`，而不是字符串 |
| `GET /books?page=zero` | 400 | `source` 是 `"query"`，`key` 是 `"page"` |

对无效输入的默认应答是 `400`，带有 `error: "Invalid request"`、`source`（`param`、`query`、`header`、`body` 或 `form`）、读取器有键时的 `key`，以及一个 `issues` 数组。每个问题都有 `message`；当它针对值的某一部分时，还有由字符串键或数字键组成的 `path`。无论使用哪个库，响应体都是这个结构：库在问题中写入的其他字段不会被发送。问题的消息来自库，其措辞可能随库的版本而改变。

## 放置中间件 {#place-the-middleware}

用 [`@Middlewares`](/api/web#symbol-Middlewares) 把 `validate()` 附加到方法、控制器或功能模块（声明该控制器的模块）上。它覆盖其下的处理函数。没有应用范围的开关。

- **无论 `validate()` 声明在哪里，校验都在同一时刻运行**：在路由的所有中间件之后，紧接在处理函数之前。因此，认证中间件可以在 chō 读取请求体之前拒绝请求。
- **路由上没有 `validate()` 时，校验器不会运行**。处理函数收到的是读取器提取出的原始值，未经转换，尽管参数的 TypeScript 类型仍然来自校验器。仅有 TypeScript 类型注解或 `Body<T>()` 也不会执行任何运行时检查。
- **无法解析的请求体**（无效的 JSON）会被 `validate()` 作为无效输入应答。没有这个中间件时，它和其他错误一样，会进入[路由错误处理](/zh/web/error-handling)。
- **支持异步校验器**。返回 promise 的校验器会被等待。

## 设置错误格式，并区分无效输入和故障 {#on-invalid}

`validate({ onInvalid })` 替换默认应答。这个函数接收失败的内容和请求上下文，它的返回值就是响应。返回 `undefined` 则使用默认应答。

| 第一个参数的属性 | 内容 |
| --- | --- |
| `source` | 读取器读取的位置：`"param"`、`"query"`、`"header"`、`"body"` 或 `"form"` |
| `key` | 读取器的键（如果有） |
| `issues` | 无效的内容，与默认响应体中的相同 |
| `error` | 被抛出的东西（如果有）：由 `parse` 方法抛出，或由无法解析的请求体引起。Standard Schema 在它的结果中报告无效输入，不抛出任何东西，所以这种情况下没有 `error` |

**模式抛出错误不等于 `400`**。Standard Schema 在它的结果中说明什么是无效的。它的 `validate` 函数抛出的东西（比如一次失败的查找）和其他错误一样：它会进入路由的错误处理函数，默认应答 `500`，并且不会调用 `onInvalid`。`parse` 对象只有一种拒绝的方式，所以它抛出的任何东西都算作无效输入。

把这个完整的文件保存为 `invalid.ts`。它的模式是手写的，以便不借助任何库展示两种结果。

```ts
import {
  Args, ChoWeb, Controller, Get, Middlewares, Module, Query, type StandardSchemaV1, validate,
} from "@chojs/web";

const shelf: StandardSchemaV1<unknown, string> = {
  "~standard": {
    version: 1,
    vendor: "library",
    validate(value) {
      if (value === "offline") throw new Error("the shelf index is offline");
      return typeof value === "string" && /^[A-Z][0-9]+$/.test(value)
        ? { value }
        : { issues: [{ message: "a shelf is a letter and a number" }] };
    },
  },
};

@Controller({ route: "shelves" })
class Shelves {
  @Middlewares(validate({
    onInvalid: ({ source, key, issues, error }, ctx) =>
      Response.json({
        field: key ?? source,
        problems: issues.map((issue) => issue.message),
        path: ctx.url.pathname,
        threw: error !== undefined,
      }, { status: 422 }),
  }))
  @Get("")
  @Args(Query("shelf", shelf))
  find(shelf: string) { return { shelf }; }

  @Get("unchecked")
  @Args(Query("shelf", shelf))
  unchecked(shelf: string) { return { shelf }; }
}

@Module({ controllers: [Shelves] })
class Library {}

const app = await ChoWeb.create(Library);
for (const path of ["/shelves?shelf=B7", "/shelves?shelf=7", "/shelves/unchecked?shelf=7", "/shelves?shelf=offline"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(response.status, await response.text());
}
await app.close();
```

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web deno run --allow-env invalid.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web npx tsx invalid.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web bun run invalid.ts
```

:::

```text
15:55:27.230 cho:web Shelves.unchecked has an argument with a validator and no validate() middleware: it is not validated
15:55:27.230 cho:web GET /shelves -> Shelves.find
15:55:27.230 cho:web GET /shelves/unchecked -> Shelves.unchecked
15:55:27.231 cho:web application Library created +2ms
200 {"shelf":"B7"}
422 {"field":"shelf","problems":["a shelf is a letter and a number"],"path":"/shelves","threw":false}
200 {"shelf":"7"}
Error: the shelf index is offline
    at Object.validate (…)
500 Internal Server Error
```

这里的堆栈跟踪经过了缩短。输出说明了什么：

1. 第一行是调试日志，它指出了一个带有校验器却没有 `validate()` 的处理函数。当校验器似乎被忽略时，用 `CHO_DEBUGLOG=cho:web` 运行。[跟踪路由、注入和投递](/zh/reference/debugging)
2. `shelf=7` 是无效输入：`onInvalid` 应答 `422`。
3. 同样的值在 `unchecked` 上原样到达处理函数，因为没有任何东西覆盖这条路由。
4. `shelf=offline` 让模式抛出错误。没有声明错误处理函数，所以内置路由器记录这个错误并应答 `500`。

## 校验整个文档 {#validate-an-entire-document}

像 `Body("title", validator)` 这样的字段读取器适用于独立的字段。当多个字段必须相互一致时，把校验器用在 [`Body`](/api/web#symbol-Body) 本身上。这个例子规范化空白，并校验两个数量之间的关系。

```ts
import type { ChoParseValidator } from "@chojs/web";

type Stock = { isbn: string; copies: number; reserved: number };

const stock: ChoParseValidator<Stock> = {
  parse(input) {
    if (typeof input !== "object" || input === null) throw new Error("Expected stock data");
    const { isbn, copies, reserved } = input as Record<string, unknown>;
    if (typeof isbn !== "string" || !isbn.trim()) throw new Error("Supply an ISBN");
    if (typeof copies !== "number" || !Number.isSafeInteger(copies) || copies < 0) {
      throw new Error("copies must be a non-negative integer");
    }
    if (typeof reserved !== "number" || !Number.isSafeInteger(reserved) ||
        reserved < 0 || reserved > copies) {
      throw new Error("reserved must be between zero and copies");
    }
    return { isbn: isbn.trim(), copies, reserved };
  },
};
```

把 `@Args(Body(stock))` 附加到位于 `@Middlewares(validate())` 之下的 POST 处理函数上。现在，有两本副本却有三个预约的请求会在写入之前失败。模式库也可以提供同样的 `parse` 契约。如果它的异步 API 名为 `parseAsync`，可以把它适配为 `{ parse: (value) => schema.parseAsync(value) }`。
