---
description: How chō converts what a handler returns into a Response, and when to return a Response yourself for a status or a header.
---

# Set response status, body and headers

Return an object for a conventional JSON response. Return a Fetch `Response` when the client needs a specific status or header.

| Handler result | Response |
| --- | --- |
| `{ id: "42" }`, an array, number, boolean, date or `null` | JSON, status `200` |
| A string | Text with `text/plain;charset=UTF-8`, status `200` |
| `undefined`, including a method with no return | Empty body, status `204` |
| `Uint8Array`, `ArrayBuffer`, other array views, `Blob`, `FormData`, `URLSearchParams` or `ReadableStream` | Fetch body with the platform's applicable headers, status `200` |
| A `Response` | Its status, headers and body |

chō awaits a promise before applying these rules. A value JSON cannot hold (a `BigInt`, a cycle) fails the request with the `TypeError` of `JSON.stringify`. Check for a missing record explicitly: returning `undefined` from a lookup would send `204` to the client.

## See each conversion

The sample is a complete file. It needs only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and does not change its `app.ts`. Save it as `responses.ts`.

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

Bun writes the JSON content type as `application/json;charset=utf-8`; the rest is the same on the three runtimes.

## Report creation

`create` above returns `Response.json` with status `201` and a `Location` header, because a returned object alone would be `200`. Set `Location` to the actual public path, including any application prefix: the `create` method of [Build a writable book catalog](/web/example) writes `/api/books/…` for that reason.

## Return a deliberate empty result

`remove` returns nothing after a successful delete, and the client receives `204` with an empty body. For a book that does not exist it returns a `Response` with status `404`. The last two lines of the output are the same request sent twice: the distinction is part of the endpoint's contract, so test both.

## Stream or download a body

Wrap a byte stream in `new Response(stream, { headers })` to choose its media type. For a browser download, also set `Content-Disposition`. For typed event streams, [`@Sse`](/api/web#symbol-Sse) handles event framing and response headers. [Stream a response as records become available](/recipes/streaming) · [Send a file for download](/recipes/downloads) · [Send server-sent events](/web/sse)
