---
description: "@Doc 为路由记录哪些信息，以及路由、参数读取器和校验器如何成为 OpenAPI 文档中的条目。"
---

# 为工具描述 HTTP API

[`@Doc`](/api/web#symbol-Doc) 记录路由及其参数读取器之外、客户端还需要知道的信息：摘要、操作 ID、响应、凭据。它不改变请求的处理方式。`@chojs/openapi` 把这些声明合并成一份文档：[发布 OpenAPI 文档](/zh/web/openapi) 安装该包并提供这份文档。本页是文档内容的参考。

## 为控制器编写文档 {#document-a-controller}

这个示例是一个完整的文件。它需要一个带有 `@chojs/web` 和 `@chojs/openapi` 的项目，例如 [发布 OpenAPI 文档](/zh/web/openapi) 中的项目，并且不修改其中的 `app.ts`。把它保存为 `describe.ts`。

```ts
import { openApiDocument } from "@chojs/openapi";
import {
  Args, ChoWeb, Controller, Delete, Doc, Get, Middlewares, Module, Param, Query, validate,
} from "@chojs/web";

const pageNumber = {
  parse(value: unknown): number {
    const page = Number(value ?? 1);
    if (!Number.isInteger(page) || page < 1) throw new Error("page is a positive integer");
    return page;
  },
};

@Doc({ tags: ["catalog"], security: [{ bearer: [] }] })
@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Doc({ summary: "List the books", security: [] })
  @Get("")
  @Args(Query("page", pageNumber))
  list(page: number) { return { page, books: [] }; }

  @Doc({
    operationId: "findBook",
    summary: "Find a book by catalog ID",
    responses: { 200: { description: "Book record" }, 404: { description: "Unknown ID" } },
  })
  @Get(":id")
  @Args(Param("id"))
  find(id: string) { return { id }; }

  @Doc({
    deprecated: true,
    responses: { 200: { description: "The cover", contentType: "image/png" } },
  })
  @Get(":id/cover")
  cover() { return new Response(null, { status: 404 }); }

  @Doc({ hidden: true })
  @Delete(":id")
  remove() { return null; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api" });
const document = openApiDocument(app, {
  info: { title: "Library catalog", version: "1.0.0" },
  securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
  toJsonSchema: (validator) =>
    validator === pageNumber ? { type: "integer", minimum: 1 } : undefined,
});
for (const [path, item] of Object.entries(document.paths)) {
  for (const [method, operation] of Object.entries(item)) {
    console.log(method.toUpperCase(), path, JSON.stringify(operation));
  }
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env describe.ts
```

```sh [Node.js]
npx tsx describe.ts
```

```sh [Bun]
bun run describe.ts
```

:::

```text
GET /api/books {"operationId":"Books.list","tags":["catalog"],"summary":"List the books","security":[],"parameters":[{"name":"page","in":"query","schema":{"type":"integer","minimum":1}}],"responses":{"200":{"description":"OK"},"400":{"description":"The request is not valid"}}}
GET /api/books/{id} {"operationId":"findBook","tags":["catalog"],"summary":"Find a book by catalog ID","security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"Book record"},"404":{"description":"Unknown ID"}}}
GET /api/books/{id}/cover {"operationId":"Books.cover","tags":["catalog"],"deprecated":true,"security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"The cover","content":{"image/png":{}}}}}
```

声明了四个路由，打印了三个操作：`remove` 被隐藏。`list` 使用默认的操作 ID，即控制器类名加方法名，而 `security: []` 使它不受控制器的 `bearer` 要求约束，成为公开操作。`cover` 继承了标签和安全要求，并被标记为已弃用。每个路由仍然处理请求，包括被隐藏的那个。

## 每个 `@Doc` 字段的作用 {#what-each-doc-field-does}

| `@Doc` 字段 | 用于 | 在文档中 |
| --- | --- | --- |
| `summary` | 方法 | 操作的 `summary` |
| `operationId` | 方法 | 操作的 `operationId`。默认值：类名加方法名，例如 `Books.find`。如果客户端需要在重构后保持同一个名称，就设置它。每个可见的操作都需要唯一的 ID |
| `responses` | 方法 | 按状态码列出。每个条目接受 `description`（默认值：该状态码的原因短语）、作为 `schema` 的校验器，以及表示媒体类型的 `contentType`，例如 `"text/csv"`（默认值：`application/json`） |
| `description` | 方法 | 操作的 `description`。控制器或功能模块的描述不会出现在文档中 |
| `tags` | 方法、控制器、功能模块 | 三个层级的标签会累加，每个标签只出现一次。没有标签的操作使用其控制器的类名，去掉 `Controller` 后缀 |
| `hidden` | 方法、控制器、功能模块 | 任一层级为 `true` 时，该操作不会出现在文档中 |
| `deprecated` | 方法、控制器、功能模块 | 任一层级为 `true` 时，该操作被标记为已弃用 |
| `security` | 方法、控制器、功能模块 | 最近的声明优先于文档的默认值。`security: []` 描述一个公开操作 |

`security` 提到的每个方案都要在 `securitySchemes` 选项中注册，就像示例中对 `bearer` 所做的那样。缺少方案或操作 ID 重复会使生成停止，错误码分别为 `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME` 和 `CHO_OPENAPI_DUPLICATE_OPERATION_ID`。文档级的 `security`、服务器 URL（`servers`）、标签描述（`tags`）和外部文档 URL（`externalDocs`）是生成器的选项，不是 `@Doc` 的选项。

## 输入和响应如何成为 OpenAPI 条目 {#how-inputs-and-responses-become-openapi-entries}

| 处理函数的声明 | 生成的契约 |
| --- | --- |
| 路径段 `:id` | 名为 `id` 的必填 `in: path` 参数，即使没有读取器使用它。除非 `Param("id", v)` 给出了模式（schema），否则为字符串 |
| `Query("page", v)` 或 `Header("x-branch", v)` | 具名参数，在可用时带有校验器的输入模式，否则为字符串。按键读取的参数不会被标记为必填 |
| `Query(v)`、`Header(v)` 或 `Param(v)` | 校验器的对象模式中每个属性对应一个参数，模式要求时为必填 |
| `Body(v)` 或 `Form(v)` | 必填的请求体，类型为 `application/json` 或 `application/x-www-form-urlencoded` |
| `Body("title", v)` 或 `Form("title", v)` | 该媒体类型的对象的一个属性。属性和请求体都不会被标记为必填 |
| 你自己编写的读取器函数 | 无：它不带有可描述的来源 |
| 没有声明 `2xx` 响应 | `200`，描述为 `OK`。返回 `201` 或 `204` 时要显式写入文档 |
| `@Sse` 且没有声明 `2xx` 响应 | `200`，类型为 `text/event-stream` |
| `validate()` 覆盖了带有校验器的读取器 | 一个 `400` 响应，除非已经声明了一个 |
| `@Ws` | 该路由不会出现在文档中 |

路径只在参数名上不同的处理函数，例如 `@Get(":id")` 和 `@Delete(":isbn")`，共用一个路径项，并使用第一个的参数名：OpenAPI 把它们视为同一个路径。

如果校验器实现了 Standard JSON Schema，它的 JSON Schema 来自校验器本身，否则来自生成器的 `toJsonSchema` 选项，就像上面的 `pageNumber` 那样。可复用的定义（`$defs`）会被移到 `components.schemas` 中，对它们的引用也会被改写。[模式从何而来](/zh/web/openapi#where-a-schema-comes-from) 说明了查找顺序，以及找不到模式时会发生什么。

要在开发时找出某个已写入文档的 URL 背后的控制器、模块和中间件，使用 `printEndpoints(app)`。[使用 `@chojs/dev` 检查路由](/zh/web/mounted-routes)
