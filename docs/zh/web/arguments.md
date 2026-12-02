---
description: "使用 @Args 以及 Param、Query、Header、Body 和 Form 读取器，或你自己编写的读取器函数，声明处理函数接收的内容。"
---

# 把请求数据绑定到方法参数

[`@Args`](/api/web#symbol-Args) 按形参顺序描述方法的输入。对于 `PUT /books/42?notify=yes`，下面的 `update` 处理函数会收到 `"42"`、`"yes"` 和解析后的请求体。末尾可选的上下文形参仍然可以访问请求。

这个示例是一个完整的文件。它只需要一个带有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 中的项目，并且不修改其中的 `app.ts`。把它保存为 `arguments.ts`。

```ts
import {
  Args, Body, ChoWeb, type ChoWebContext, Controller, Get, Module, Param, Put, Query,
} from "@chojs/web";

const tags = (ctx: ChoWebContext) => ctx.url.searchParams.getAll("tag");

@Controller({ route: "books" })
class Books {
  @Put(":id")
  @Args(Param("id"), Query("notify"), Body())
  update(id: string, notify: string | undefined, body: unknown, ctx: ChoWebContext) {
    return { id, notify, body, path: ctx.url.pathname };
  }

  @Get("search")
  @Args(tags)
  search(values: string[]) { return { tags: values }; }

  @Put(":id/title")
  @Args(Body("title"), Body("constructor"))
  retitle(title: unknown, inherited: unknown) {
    return { title, inherited: inherited === undefined ? "undefined" : "set" };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (request: Request) => {
  const response = await app.handler(request);
  console.log(response.status, await response.text());
};
await show(new Request("http://library/books/42?notify=yes", {
  method: "PUT",
  body: JSON.stringify({ title: "The Odyssey" }),
}));
await show(new Request("http://library/books/search?tag=epic&tag=greek"));
await show(new Request("http://library/books/42/title", {
  method: "PUT",
  body: JSON.stringify({ title: "The Iliad" }),
}));
await app.close();
```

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

```text
200 {"id":"42","notify":"yes","body":{"title":"The Odyssey"},"path":"/books/42"}
200 {"tags":["epic","greek"]}
200 {"title":"The Iliad","inherited":"undefined"}
```

## 选择读取器 {#choose-a-reader}

| 读取器 | 整个来源 | 具名值 |
| --- | --- | --- |
| `Param` | 解码后的路径参数 | 字符串。chō 在创建时根据完整路径检查该名称 |
| `Query` | 查询键到第一个值的映射 | 第一个值或 `undefined` |
| `Header` | 名称为小写的请求头 | 不区分大小写的查找结果或 `undefined` |
| `Body` | 解析后的 JSON，输入为空时是 `undefined` | 对象属性或 `undefined` |
| `Form` | URL 编码字段到第一个值的映射 | 第一个字段值或 `undefined` |

不带参数调用读取器，得到整个来源。传入一个字符串键，得到一个字段。要转换结果，把校验器作为最后一个参数传入，并在路由上加上 [`validate()`](/zh/web/validation)。

`Body("key")` 和 `Form("key")` 读取请求体自身拥有的键，从不读取继承的键。上面的第三个请求说明了这一点：对于没有该键的请求体，`Body("constructor")` 是 `undefined`，而在 JavaScript 中 `body.constructor` 会是 `Object` 函数。

## 处理重复的值和请求体 {#work-with-repeated-values-and-bodies}

要取得某个查询键的所有值，使用 `ctx.url.searchParams.getAll("tag")`。对于 multipart 表单，使用 `await ctx.req.formData()`。[`Form`](/api/web#symbol-Form) 解析 URL 编码的文本。所选的请求体读取器决定 chō 如何解释请求体，与请求的内容类型无关。

多个 [`Body`](/api/web#symbol-Body) 参数可以使用同一份缓存的 JSON 解析结果。`Body` 和 `Form` 共用底层的文本读取，并各自缓存自己的解析结果。选择与端点所接受的输入相符的读取器。声明了读取器的处理函数不能自己读取 `ctx.req`：在 `Body()` 消费了流之后调用 `req.json()` 会失败。

**无论请求体有多大，都会被完整读取。** `@chojs/web` 中没有任何地方设置限制。在接收请求体的路由上加上 `@chojs/vendor-cho` 的 [`bodyLimit`](/zh/adapters/middlewares#bodylimit)，或者依靠应用前面的代理所设的限制。

## 定义自定义读取器 {#define-a-custom-reader}

读取器是任何形如 `(ctx) => value` 的函数。上面示例中的 `tags` 就是一个：它返回重复的查询键的所有值，这是 `Query("tag")` 做不到的。

```ts
const tags = (ctx: ChoWebContext) => ctx.url.searchParams.getAll("tag");
```

读取器可以返回 Promise。chō 按顺序对它们求值，时机是在路由的中间件一路调用下来之后、方法执行之前。前面的读取器失败时，后面的读取不再进行，处理函数也会被跳过。TypeScript 会根据读取器给出的类型检查每个形参，因此上面的 `search(values: number[])` 无法通过编译。类型相同的两个形参仍然可能被意外调换。

带有 `@Args` 的处理函数仍然会收到[请求上下文](/zh/web/context)作为最后一个参数，就像 `update` 那样。用它处理没有读取器覆盖的情况，例如转发原始请求。
