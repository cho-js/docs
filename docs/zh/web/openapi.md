---
description: "使用 @chojs/openapi 的 openApi，为 chō HTTP 应用提供 OpenAPI 3.1.1 文档和文档页面。"
---

# 发布 OpenAPI 文档

为图书目录提供一个页面，让客户端可以浏览它的端点并下载 OpenAPI 3.1.1 文档。目录已经声明了路径、参数、校验器和响应状态。`@chojs/openapi` 从已创建的应用中读取它们。

本页以 [构建可写入的图书目录](/zh/web/example) 的 `app.ts` 和 `catalog.ts` 为基础。它新增一个文件 `openapi.ts`，取代 `main.ts` 作为入口。

## 1. 添加包 {#_1-add-the-package}

::: code-group

```sh [Deno]
deno add jsr:@chojs/openapi
```

```sh [Node.js]
npx jsr add @chojs/openapi
```

```sh [Bun]
bunx jsr add @chojs/openapi
```

:::

## 2. 提供目录及其文档 {#_2-serve-the-catalog-and-its-documentation}

把这个入口保存为 `openapi.ts`，放在 `app.ts` 旁边。在创建应用之后、启动监听之前调用 [`openApi`](/api/openapi#symbol-openApi)。`info.version` 的值标识你的目录 API。

<<< @/examples/catalog/openapi.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env openapi.ts
```

```sh [Node.js]
npx tsx openapi.ts
```

```sh [Bun]
bun run openapi.ts
```

:::

```text
Documentation on http://127.0.0.1:3000/docs
```

打开 `http://127.0.0.1:3000/docs` 查看 Swagger UI。目录的前缀把它的操作放在 `/api/books` 之下。`openApi` 在 `/docs` 提供页面，在 `/docs/openapi.json` 提供文档。

## 3. 检查客户端收到的内容 {#_3-check-what-clients-receive}

在第二个终端中：

```console
$ curl -s http://127.0.0.1:3000/docs/openapi.json
{"openapi":"3.1.1","info":{"title":"Library catalog","version":"1.0.0"},"paths":{"/api/books":{"post":{"operationId":"createBook","tags":["Books"],"summary":"Add a book to the catalog","requestBody":{"content":{"application/json":{"schema":{"type":"object","properties":{"title":{"type":"string","pattern":"\\S"}}}}}},"responses":{"201":{"description":"Book created","content":{"application/json":{}}},"400":{"description":"The request is not valid"}}}},"/api/books/{id}":{"get":{"operationId":"findBook","tags":["Books"],"summary":"Find a book by ID","parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"OK"},"404":{"description":"Book not found"}}}}}}
```

| 文档中的位置 | 在这个目录中 | 来源 |
| --- | --- | --- |
| `paths["/api/books/{id}"].get` | 操作 `findBook`，带有必填的路径参数 `id` | `@Get(":id")` 和 `@Doc` |
| `paths["/api/books"].post.requestBody` | 一个 `application/json` 对象，带有字符串属性 `title` | `Body("title", bookTitle)` 和 `toJsonSchema` 选项 |
| `paths["/api/books"].post.responses` | `201` 表示已创建，`400` 表示输入无效 | `@Doc` 的响应，以及覆盖了带校验器参数的 `validate()` |
| `tags` | `Books` | 控制器的类名，因为没有 `@Doc` 设置 `tags` |

`openApi` 在被调用时构建一次文档。[为工具描述 HTTP API](/zh/web/api-docs) 列出了每个装饰器贡献的内容，以及 `@Doc` 补充的内容。

## 选择页面以及谁可以打开它 {#choose-the-page-and-who-can-open-it}

`openApi` 用 `app.mount` 添加它的两条路由。它们是**挂载路由**：添加到已创建的应用上的路由，而不是由控制器声明的。[挂载路由](/zh/web/application#mount-a-route)

| 选项 | 默认值 | 含义 |
| --- | --- | --- |
| `route` | `"docs"` | 两条路由的基础路由，写法与装饰器的路由相同。`route: "internal/api-docs"` 把文档放在 `/internal/api-docs/openapi.json` |
| `ui` | `"swagger"` | 页面加载的客户端：`"swagger"`、`"scalar"`、`"redoc"`，或者一个接收 `{ url, title }` 并返回 HTML 的函数。`false` 表示只提供文档 |
| `assets` | jsDelivr CDN | 你自己托管的客户端文件副本的基础 URL |
| `middlewares` | 无 | 为这两条路由运行的中间件函数 `(ctx, next)` |

挂载带来的结果：

- **这些路由不在应用前缀之下**。使用 `prefix: "api"` 时，页面仍然是 `/docs`。`route` 就是完整路径。
- **模块和控制器的中间件都不会为它们运行，`@Catch` 处理函数也不会**。要限制对页面和文档的访问，请在 `middlewares` 中传入你的访问检查；两条路由都会运行它。`securitySchemes` 和 `security` 只是向 API 客户端描述凭据。强制执行应该放在请求中间件里。
- **它们不在文档中**，其他任何挂载路由也不在：文档由声明生成。
- **它们最后注册**。在内置路由器和 Hono 上，第一条匹配的已声明路由负责应答，因此在根路径上带有 `@Get(":slug")` 的控制器会自己应答 `GET /docs`，页面永远不会被访问到。位于 `/docs/openapi.json` 的文档仍然会应答，因为它有两个路径段。请选择一个不与任何已声明路由匹配的 `route`。
- **页面根据自己的地址找到文档**：即页面请求的路径加上 `/openapi.json`。在会改写路径的代理之后，请设置 `servers`，让客户端知道 API 的公开地址。
- **要在某个环境中不提供文档**，就不要在那里调用 `openApi`。

**使用内容安全策略时**。页面从 `cdn.jsdelivr.net` 或 `assets` 加载一个脚本。Swagger UI 页面还会从同一位置加载一个样式表，并带有一小段内联脚本；Scalar 页面也有一段内联脚本。这两条路由上的策略必须允许它们。除此之外，Swagger UI、Scalar 和 Redoc 还有各自的需求（内联样式、字体、worker），见它们各自的文档。

## 发布第二份文档，选项来自提供者 {#publish-a-second-document-with-options-from-a-provider}

每次用不同的 `route` 调用 `openApi`，应用就多一份文档，并带有自己的选项。`openApi` 运行时应用已经存在，所以选项可以来自提供者：向注入器请求即可。

这个示例是一个完整的文件。它只需要一个装有 `@chojs/web` 和 `@chojs/openapi` 的项目，不使用目录的 `app.ts`。把它保存为 `two-docs.ts`。

```ts
import { openApi } from "@chojs/openapi";
import {
  ChoWeb, type ChoWebMiddlewareFn, Controller, env, Get, HttpError, Injectable, isChoError, Module,
} from "@chojs/web";

@Injectable()
class Release {
  readonly version = env("RELEASE") ?? "1.0.0";
  readonly publicUrl = env("PUBLIC_URL") ?? "https://library.example";
}

@Controller({ route: "books" })
class Books {
  @Get("")
  list() { return []; }
}

@Module({ providers: [Release], controllers: [Books] })
class Library {}

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });
const release = await app.injector.resolve(Release); // the application exists: ask a provider

const info = { title: "Library catalog", version: release.version };
openApi(app, { info, servers: [{ url: release.publicUrl }] }); // /docs
openApi(app, { info, route: "internal/docs", ui: "redoc", middlewares: [staffOnly] });

const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers }));

const document = await (await get("/docs/openapi.json")).json();
console.log(document.info.version, JSON.stringify(document.servers), Object.keys(document.paths).join(" "));
console.log((await get("/internal/docs")).status);
console.log((await get("/internal/docs", { "x-staff": "yes" })).headers.get("content-type"));
console.log(app.routes.map((route) => route.path).join(" "));

try {
  openApi(app, { info, ui: "rapidoc" as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info: { title: "Library catalog" } as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info }); // /docs again
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env two-docs.ts
```

```sh [Node.js]
npx tsx two-docs.ts
```

```sh [Bun]
bun run two-docs.ts
```

:::

```text
1.0.0 [{"url":"https://library.example"}] /api/books
403
text/html; charset=utf-8
/api/books /docs /docs/openapi.json /internal/docs /internal/docs/openapi.json
CHO_OPENAPI_UNKNOWN_UI
CHO_OPENAPI_INVALID_OPTION
CHO_WEB_DUPLICATE_ROUTE
```

逐行说明：公开文档带有 `Release` 提供者从环境中读取的版本和服务器 URL（用 `RELEASE=2.3.0` 运行可以看到第一个值变化）。员工页面在没有请求头时应答 `403`，带上请求头时应答 HTML。`app.routes` 在已声明的路由之后列出四条挂载路由。最后三行是下面的错误。

## 选项的错误 {#errors-of-the-options}

`openApi` 在被调用时检查选项并生成文档，因此一个错误会让进程在开始监听之前停止。每种失败都是带有稳定 `code` 的 `ChoError`；用 [`isChoError`](/api/core#symbol-isChoError) 匹配它。

| 错误码 | 抛出条件 |
| --- | --- |
| `CHO_OPENAPI_INVALID_OPTION` | 没有选项，或者 `info`、它的 `title` 或它的 `version` 缺失或为空 |
| `CHO_OPENAPI_UNKNOWN_UI` | `ui` 不是 `"swagger"`、`"scalar"`、`"redoc"`、`false` 或函数 |
| `CHO_OPENAPI_DUPLICATE_OPERATION_ID` | 两个可见的操作使用同一个 `operationId`。请对比两个处理函数的 `@Doc` |
| `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME` | `@Doc` 或选项中的某项 `security` 要求引用了 `securitySchemes` 中没有的方案 |
| `CHO_CORE_UNKNOWN_OPTION` | 某个选项不是已知选项。错误消息会列出已知的选项 |
| `CHO_WEB_DUPLICATE_ROUTE` | 用同一个 `route` 调用了两次 `openApi`：这两条路由已经存在 |

[诊断应用故障](/zh/reference/errors) 列出了框架的所有错误码。

## 不打开端口导出文档 {#export-a-document-without-opening-a-port}

[`openApiDocument`](/api/openapi#symbol-openApiDocument) 以普通对象的形式返回文档，每次调用都返回一个新对象。它接受与 `openApi` 相同的选项，但不包括 `route`、`ui`、`assets` 和 `middlewares`。把下面的代码保存为 `export.ts`，放在 `app.ts` 旁边。

```ts
import { openApiDocument } from "@chojs/openapi";
import { bookTitle, createApp } from "./app.ts";

const app = await createApp();
try {
  const document = openApiDocument(app, {
    info: { title: "Library catalog", version: "1.0.0" },
    toJsonSchema: (validator) =>
      validator === bookTitle ? { type: "string", pattern: "\\S" } : undefined,
  });
  console.log(JSON.stringify(document, null, 2));
} finally {
  await app.close();
}
```

把输出重定向到文件，供客户端生成器或 CI 中的契约检查使用：

::: code-group

```sh [Deno]
deno run --allow-env export.ts > openapi.json
```

```sh [Node.js]
npx tsx export.ts > openapi.json
```

```sh [Bun]
bun run export.ts > openapi.json
```

:::

文件的开头是：

```json
{
  "openapi": "3.1.1",
  "info": {
    "title": "Library catalog",
    "version": "1.0.0"
  },
  "paths": {
    "/api/books": {
```

要为已经托管在别处的文档生成 HTML 页面，使用 `docsPage({ url: "/openapi.json", title: "Library catalog", ui: "redoc" })`。

## 模式（schema）从哪里来 {#where-a-schema-comes-from}

目录的 `bookTitle` 是一个带有 `parse` 方法的对象。这样的校验器无法描述自己，所以 `openapi.ts` 和 `export.ts` 传入了 `toJsonSchema`。对每个校验器，生成器按以下顺序查找：

1. **校验器本身**。实现了 Standard JSON Schema（`~standard.jsonSchema`）的校验器会被询问，目标为 `draft-2020-12`。Zod 4.2 及以上版本和 ArkType 2.1.28 及以上版本都实现了它，因此不需要选项。
2. **`toJsonSchema(validator, io)` 选项**。为你认识的校验器返回 JSON Schema，其余的返回 `undefined`。对于参数，`io` 是 `"input"`；对于响应，`io` 是 `"output"`。
3. **两者都没有**。该参数或响应出现在文档中，但没有模式，操作仍然会被记录。用 `CHO_DEBUGLOG=cho:openapi` 运行，可以让每个缺失的模式都被记入日志。

对于带转换的模式，客户端发送的内容可能与处理函数收到的值不同。生成器对参数请求输入模式，对响应请求输出模式。无论哪种情况，运行时校验都使用你附加的校验器。[在应用边界使用同一个模式（schema）](/zh/guide/standard-schema)

## 其他类型的端点，以及 Workers {#other-kinds-of-endpoint-and-workers}

- **`@Ws` 路由不包含在内**。OpenAPI 描述的是请求和响应，而不是套接字上的消息。请另行记录连接 URL、事件和关闭码。[添加 WebSocket 端点](/zh/web/websockets)
- **消息订阅有自己的文档**。同时具有 HTTP 路由和消息处理函数的服务可以在一个 Web 应用上发布两者：用 `openApi` 发布路由，用 [`asyncApi`](/zh/message/asyncapi) 发布通道。两者都使用[共享的模式转换器](/api/core-utils#shared-json-schema-conversion)。
- **Cloudflare Workers**。生成器在 `workerd` 中的运行方式与在服务器运行时上相同。对于经过压缩的 Worker 打包产物，请在 `wrangler.toml` 中设置 `keep_names = true`，否则来自类名的标签和默认操作 ID 会随压缩工具的重命名而改变。[在 Cloudflare Workers 上提供 HTTP 应用](/zh/guide/cloudflare-workers)
