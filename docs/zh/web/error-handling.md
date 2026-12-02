---
description: "使用 HttpError 响应请求，用 @Catch 和 onError 转换其他失败，并了解由哪一个处理函数接收错误。"
---

# 把路由失败转换为 HTTP 响应

当路由知道客户端应该收到什么时，抛出一个 [`HttpError`](/api/web#symbol-HttpError)。在 [构建可写入的图书目录](/zh/web/example) 的 `app.ts` 中，把 `HttpError` 加入从 `@chojs/web` 的导入，并用下面三行替换 `Books.find` 的方法体。

```ts
const book = this.catalog.find(id);
if (book === undefined) throw new HttpError(404, "Book not found");
return book;
```

使用 [以 JSON 返回一本书](/zh/web/quick-start) 的 `main.ts` 和运行命令启动服务器，然后：

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

当目录暂时不可用时，路由或中间件可以告诉客户端何时重试。

```ts
throw new HttpError(503, "Catalog index rebuild in progress", {
  headers: { "Retry-After": "30" },
});
```

| 请求的结果 | 客户端收到的内容 |
| --- | --- |
| 找不到这本书 | 状态 `404` 和 `{"error":"Book not found"}` |
| 目录正在重建 | 状态 `503`、`Retry-After: 30` 和 `{"error":"Service Unavailable"}` |

`new HttpError(status, message?, { headers?, cause? })` 接受 400 到 599 之间的整数状态码。4xx 的消息是写给调用方的。对于 5xx 响应，chō 在响应体中发送状态文本，并保留所提供的消息和 cause 供日志使用。省略消息时使用状态文本。只有这一个类，没有为每个状态码单独设类：处理错误的代码查看 `error.status`。

## 为路由或应用设置策略 {#set-a-policy-for-a-route-or-application}

![对于匹配的路由，按顺序选择第一个已配置的处理函数：方法的 @Catch、控制器的 @Catch、功能模块的 @Catch，然后是应用的 onError。只有一个会收到错误。](/diagrams/http-errors.svg)

对于控制器路由，chō 选择最近的 [`@Catch`](/api/web#symbol-Catch)：方法上的，否则是控制器上的，否则是功能模块（声明该控制器的模块）上的，否则是应用的 `onError`。**只有一个处理函数会收到错误**，`HttpError` 也是如此。较近的 `@Catch` 即使什么都不返回，也不会把错误传给下一级。

错误处理函数有两种形式：

- **函数** `(error, ctx)`。
- **类**，带有 `handle(error, ctx)` 方法。它由注入器创建，因此可以有依赖。用 `@Injectable` 标记它，并把它列在声明模块的 `providers` 中，或列在把它导出给该模块的模块的 `providers` 中。

处理函数的行为决定了响应：

| 处理函数 | 客户端收到的内容 |
| --- | --- |
| 返回一个 `Response`，或一个像处理函数的[结果](/zh/web/responses)那样被转换的值 | 该响应 |
| 什么都不返回（`undefined`） | 错误未被处理：`HttpError` 以它自己的状态码响应，其他任何错误由路由器响应 `500` |
| 抛出一个 `HttpError` | 它所抛出的那个错误的状态码 |

因此，只记录日志的错误处理函数永远不会掩盖失败。要以空响应体响应，返回一个 `Response`。

这个示例是一个完整的文件，包含两种形式和一个 `onError`。它只需要一个带有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 中的项目，并且不修改其中的 `app.ts`。把它保存为 `errors.ts`。

```ts
import {
  Args, Catch, ChoWeb, type ChoWebContext, Controller, Get, HttpError, Injectable,
  isHttpError, Module, Param, Post,
} from "@chojs/web";

class OnLoan extends Error {}

@Injectable()
class Incidents {
  readonly paths: string[] = [];
}

@Injectable([Incidents])
class LoanErrors {
  constructor(readonly incidents: Incidents) {}

  handle(error: unknown, ctx: ChoWebContext) {
    this.incidents.paths.push(ctx.url.pathname);
    if (error instanceof OnLoan) {
      throw new HttpError(409, "The book is on loan");
    }
    // Returning nothing leaves the error as it is.
  }
}

@Catch(LoanErrors) // class form, on the controller
@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    if (id === "rebuilding") {
      throw new HttpError(503, "Catalog index rebuild in progress", {
        headers: { "Retry-After": "30" },
      });
    }
    if (id !== "42") throw new HttpError(404, "Book not found");
    return { id, title: "The Odyssey" };
  }

  @Post(":id/loans")
  lend() {
    throw new OnLoan();
  }

  @Catch((error, ctx) => // function form, on the method
    Response.json({ error: String(error), book: ctx.params.id }, { status: 502 })
  )
  @Get(":id/cover")
  cover() {
    throw new Error("cover store offline");
  }
}

@Controller({ route: "shelves" })
class Shelves {
  @Get(":id")
  find() {
    throw new Error("shelf index offline");
  }
}

@Module({ providers: [Incidents, LoanErrors], controllers: [Books, Shelves] })
class Library {}

const app = await ChoWeb.create(Library, {
  onError(error, ctx) {
    if (isHttpError(error)) return error.toResponse();
    return Response.json({ error: "Internal error", path: ctx.url.pathname }, { status: 500 });
  },
});
const show = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  const retry = response.headers.get("retry-after");
  console.log(method, path, "->", response.status, await response.text(), retry ? "retry-after: " + retry : "");
};
await show("GET", "/books/42");
await show("GET", "/books/missing");
await show("GET", "/books/rebuilding");
await show("POST", "/books/42/loans");
await show("GET", "/books/42/cover");
await show("GET", "/shelves/B7");
console.log("LoanErrors saw:", (await app.injector.resolve(Incidents)).paths.join(" "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env errors.ts
```

```sh [Node.js]
npx tsx errors.ts
```

```sh [Bun]
bun run errors.ts
```

:::

```text
GET /books/42 -> 200 {"id":"42","title":"The Odyssey"} 
GET /books/missing -> 404 {"error":"Book not found"} 
GET /books/rebuilding -> 503 {"error":"Service Unavailable"} retry-after: 30
POST /books/42/loans -> 409 {"error":"The book is on loan"} 
GET /books/42/cover -> 502 {"error":"Error: cover store offline","book":"42"} 
GET /shelves/B7 -> 500 {"error":"Internal error","path":"/shelves/B7"} 
LoanErrors saw: /books/missing /books/rebuilding /books/42/loans
```

- `LoanErrors` 收到了 `find` 的两个 `HttpError`，并且什么都没有返回，因此它们各自给出了自己的响应。
- 它通过抛出一个 `HttpError`，把领域错误 `OnLoan` 转换成了 `409`。
- 方法自己的 `@Catch` 为 `cover` 给出了响应；`LoanErrors` 没有看到那个错误。
- `Shelves` 在任何层级都没有 `@Catch`，因此由应用的 `onError` 响应。

[`isHttpError`](/api/web#symbol-isHttpError) 能识别由 web 包的另一份副本抛出的 `HttpError`，而 `instanceof` 做不到。`toResponse()` 用错误的状态码和响应头构建一个新的 JSON 响应：在做完你自己的处理之后调用它，就能像 chō 那样响应。没有任何处理函数时，chō 自己转换 `HttpError`，并把其他错误交给路由器，由路由器响应 `500`。使用内置路由器时，该错误还会用 `console.error` 写出。

**挂载路由**（用 [`app.mount`](/zh/web/application#mount-a-route) 添加到已创建应用上的路由，例如 OpenAPI 页面）不属于任何控制器：没有 `@Catch` 对它生效，只有应用的 `onError` 会收到它的错误。

## 记录哪些日志 {#what-is-logged}

chō 把路由错误记录到 `cho:web` 调试上下文中，在设置 `CHO_DEBUGLOG=cho:web` 之前它是关闭的。设置后运行该示例，stderr 上会多出这些行（已去掉堆栈跟踪）：

```text
cho:web GET /books/missing answered 404: Book not found
cho:web ERROR GET /books/rebuilding failed: HttpError: Catalog index rebuild in progress
cho:web ERROR GET /books/rebuilding answered 503: HttpError: Catalog index rebuild in progress
cho:web ERROR POST /books/42/loans failed: OnLoan [Error]
cho:web POST /books/42/loans answered 409: The book is on loan
cho:web ERROR GET /books/42/cover failed: Error: cover store offline
cho:web ERROR GET /shelves/B7 failed: Error: shelf index offline
```

- 自行给出响应的 **500 以下**的 `HttpError` 是应用选择发送的内容：一行普通日志，带有它的消息，没有 `ERROR`。
- **500 及以上**的 `HttpError` 会被记录为 `ERROR`，带有错误对象及其 `cause`。客户端只收到 `Service Unavailable`。
- 交给错误处理函数的错误会在处理函数运行之前被记录为 `failed`，带有请求的方法和路径。500 以下的 `HttpError` 是例外：它不是失败，不会在那里被记录。

调试上下文关闭时，这些行都不会写出：在 `onError` 中记录你需要的内容。[跟踪路由、注入和投递](/zh/reference/debugging)

## 处理路由之外的失败 {#handle-failures-outside-the-route}

| 失败 | 在哪里处理 |
| --- | --- |
| 内置的参数读取器在 `validate()` 之下拒绝了输入 | 自定义[校验的 `onInvalid`](/zh/web/validation#on-invalid) |
| 没有路由匹配该 URL 和动词 | 配置路由器的未找到响应：[选择 HTTP 适配器](/zh/adapters/) |
| SSE 迭代器在响应头发送之后失败 | 在[流的生产者](/zh/web/sse)中处理该失败 |
| 路由声明或提供者导致无法启动 | 捕获 `ChoWeb.create` 的失败，并检查它的框架错误码：[诊断应用故障](/zh/reference/errors) |
