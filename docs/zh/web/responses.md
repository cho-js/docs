---
description: "chō 如何把处理函数的返回值转换为 Response，以及何时自己返回 Response 来设置状态或响应头。"
---

# 设置响应状态、响应体和响应头

返回一个对象，即可得到常规的 JSON 响应。当客户端需要特定的状态或响应头时，返回 Fetch 的 `Response`。

| 处理函数的结果 | 响应 |
| --- | --- |
| `{ id: "42" }`、数组、数字、布尔值、日期或 `null` | JSON，状态 `200` |
| 字符串 | 文本，带有 `text/plain;charset=UTF-8`，状态 `200` |
| `undefined`，包括没有返回值的方法 | 空响应体，状态 `204` |
| `Uint8Array`、`ArrayBuffer`、其他数组视图、`Blob`、`FormData`、`URLSearchParams` 或 `ReadableStream` | Fetch 响应体，带有平台对应的响应头，状态 `200` |
| `Response` | 它自己的状态、响应头和响应体 |

chō 在应用这些规则之前会先等待 promise。JSON 无法容纳的值（`BigInt`、循环引用）会让请求失败，并抛出 `JSON.stringify` 的 `TypeError`。请显式检查记录是否缺失：查找时返回 `undefined` 会向客户端发送 `204`。

## 查看每种转换 {#see-each-conversion}

这个示例是一个完整的文件。它只需要一个装有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 中的项目，并且不会修改其中的 `app.ts`。把它保存为 `responses.ts`。

```ts
import { Args, ChoWeb, Controller, Delete, Get, Module, Param, Post } from "@chojs/web";

const books = new Map([["42", { id: "42", title: "The Odyssey" }]]);

@Controller({ route: "books" })
class Books {
  @Get("")
  list() { return [...books.values()]; }

  @Get("motto")
  motto() { return "Sing, O muse"; }

  @Get("cover")
  cover() { return new Uint8Array([0x89, 0x50, 0x4e, 0x47]); }

  @Post("")
  create() {
    const book = { id: "43", title: "The Iliad" };
    books.set(book.id, book);
    return Response.json(book, {
      status: 201,
      headers: { location: "/books/" + encodeURIComponent(book.id) },
    });
  }

  @Delete(":id")
  @Args(Param("id"))
  remove(id: string) {
    if (!books.delete(id)) {
      return Response.json({ error: "Book not found" }, { status: 404 });
    }
    // no return: 204
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  const type = response.headers.get("content-type") ?? "(no content type)";
  const location = response.headers.get("location");
  const body = type.includes("json") || type.includes("text")
    ? await response.text()
    : (await response.arrayBuffer()).byteLength + " bytes";
  console.log(method, path, "->", response.status, "|", type, "|", body, location ? "| location: " + location : "");
};
await show("GET", "/books");
await show("GET", "/books/motto");
await show("GET", "/books/cover");
await show("POST", "/books");
await show("DELETE", "/books/43");
await show("DELETE", "/books/43");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env responses.ts
```

```sh [Node.js]
npx tsx responses.ts
```

```sh [Bun]
bun run responses.ts
```

:::

```text
GET /books -> 200 | application/json | [{"id":"42","title":"The Odyssey"}] 
GET /books/motto -> 200 | text/plain;charset=UTF-8 | Sing, O muse 
GET /books/cover -> 200 | (no content type) | 4 bytes 
POST /books -> 201 | application/json | {"id":"43","title":"The Iliad"} | location: /books/43
DELETE /books/43 -> 204 | (no content type) | 0 bytes 
DELETE /books/43 -> 404 | application/json | {"error":"Book not found"} 
```

Bun 把 JSON 内容类型写作 `application/json;charset=utf-8`；其余部分在三个运行时上相同。

## 报告创建结果 {#report-creation}

上面的 `create` 返回带有状态 `201` 和 `Location` 响应头的 `Response.json`，因为只返回对象的话状态会是 `200`。把 `Location` 设置为实际的公开路径，包括应用前缀（如果有）：[构建可写入的图书目录](/zh/web/example) 的 `create` 方法正是因此写的是 `/api/books/…`。

## 有意返回空结果 {#return-a-deliberate-empty-result}

`remove` 在成功删除后什么也不返回，客户端收到 `204` 和空响应体。对于不存在的书，它返回状态为 `404` 的 `Response`。输出的最后两行是同一个请求发送了两次：这种区别是端点契约的一部分，所以两种情况都要测试。

## 流式传输或下载响应体 {#stream-or-download-a-body}

把字节流包装在 `new Response(stream, { headers })` 中，以选择它的媒体类型。如果要让浏览器下载，还要设置 `Content-Disposition`。对于带类型的事件流，[`@Sse`](/api/web#symbol-Sse) 负责处理事件分帧和响应头。[在记录可用时流式传输响应](/zh/recipes/streaming) · [发送文件供下载](/zh/recipes/downloads) · [发送服务器发送事件](/zh/web/sse)
