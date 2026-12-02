---
description: Configure the router built into @chojs/web with ChoLinker, its not-found answer and its middleware, and inspect which route matches a path.
---

# Configure the built-in router

`ChoWeb.create(Library)` uses [`ChoLinker`](/api/web#symbol-ChoLinker) by default: the linker of the router built into `@chojs/web`. It compiles each route into a `URLPattern` when the application is created, and needs no other package. It runs wherever `URLPattern` is global: Deno, Node.js 24, Bun 1.3.4 and Cloudflare Workers. On another host, creation fails with `CHO_WEB_NO_URL_PATTERN`; use [Hono](/adapters/hono) there.

Create the linker yourself to give the router options. It has two: `notFound` and `middlewares`.

## Customize unmatched requests, wrap every request, inspect a match

The sample builds on the `app.ts` of [Serve a book as JSON](/web/quick-start). Save it as `router.ts` beside it.

```ts
import { ChoLinker, ChoWeb, type ChoWebMiddlewareFn } from "@chojs/web";
import { Library } from "./app.ts";

const showParams: ChoWebMiddlewareFn = async (ctx, next) => {
  const response = await next();
  response.headers.set("x-route-params", JSON.stringify(ctx.params));
  return response;
};

const app = await ChoWeb.create(Library, {
  prefix: "api",
  linker: new ChoLinker({
    middlewares: [showParams],
    notFound: (request) =>
      Response.json(
        { error: "No route", path: new URL(request.url).pathname },
        { status: 404 },
      ),
  }),
});

const match = app.linked.instance.match("GET", "/api/books/42");
console.log(match?.route.name, JSON.stringify(match?.params));
console.log(app.linked.instance.match("POST", "/api/books/42"));

for (const path of ["/api/books/42", "/missing"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text(), response.headers.get("x-route-params"));
}
const head = await app.handler(new Request("http://library/api/books/42", { method: "HEAD" }));
console.log("HEAD ->", head.status, JSON.stringify(await head.text()));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env router.ts
```

```sh [Node.js]
npx tsx router.ts
```

```sh [Bun]
bun run router.ts
```

:::

```text
Books.find {"id":"42"}
undefined
/api/books/42 -> 200 {"id":"42","title":"The Odyssey"} {"id":"42"}
/missing -> 404 {"error":"No route","path":"/missing"} {}
HEAD -> 200 ""
```

- **`notFound`** answers every request no route matches, also when the path exists under another verb. Without it a miss is `404 Not Found` as plain text.
- **`middlewares`** are functions `(ctx, next)` that wrap every request, the not-found answer included. The router finds the route first and then runs them around it, so `ctx.params` holds the parameters of the matched route and is empty for a miss, as the header shows. `ctx.state` is the object the route's own middleware and handler see: what a router middleware puts there, such as a request ID, reaches them. Use this scope for CORS preflight, request IDs and access logging. [Built-in middleware (`@chojs/vendor-cho`)](/adapters/middlewares)
- **`app.linked.instance`** is the `ChoRouter`. Its `match(method, path)` tests an exact verb and pathname without running middleware or the method: the `POST` above matches nothing. `router.routes` lists the routes in declaration order.
- **`HEAD`** without a `@Head` route is answered by the `@Get` method, without the body. `match` does not apply this fallback; `router.fetch` and `app.handler` do.

`app.handler` is `router.fetch` plus the application's closed state: after `app.close()` it answers `503`. Use `app.handler` in tests.

## A miss, an `HttpError` and a failure are three paths

The linker decides the answer to a miss. An error thrown by a matched route never reaches `notFound`: it follows [route error handling](/web/error-handling). Save this complete file as `miss-or-error.ts`; it does not use `app.ts`.

```ts
import { ChoLinker, ChoWeb, Controller, Get, HttpError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get("lost")
  lost() { throw new HttpError(410, "Withdrawn from the catalog"); }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, {
  linker: new ChoLinker({ notFound: () => new Response("No such page", { status: 404 }) }),
  onError: (error) =>
    error instanceof Error && error.message.includes("corrupt")
      ? Response.json({ error: "Try again later" }, { status: 503 })
      : undefined,
});
for (const path of ["/books/missing", "/books/lost", "/books/broken"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text());
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env miss-or-error.ts
```

```sh [Node.js]
npx tsx miss-or-error.ts
```

```sh [Bun]
bun run miss-or-error.ts
```

:::

```text
/books/missing -> 404 No such page
/books/lost -> 410 {"error":"Withdrawn from the catalog"}
/books/broken -> 503 {"error":"Try again later"}
```

| Request | Answered by |
| --- | --- |
| No route matches | `notFound` of the linker |
| The method throws an [`HttpError`](/api/web#symbol-HttpError) | The nearest `@Catch`, or `onError` of the application, when one exists and returns a value. Otherwise the route answers with the error's status and message |
| The method throws anything else | The nearest `@Catch`, or `onError` of the application. With neither, or when that error handler returns nothing, the router logs the error with `console.error` and answers `500` |
| A router middleware or `notFound` throws | An `HttpError` is answered with its status. Anything else is logged with `console.error` and answered `500` |

## Other rules of this router

| Topic | Behavior |
| --- | --- |
| Matching order | Declaration order: declare `@Get("featured")` before `@Get(":id")` |
| Paths | Matched as written: case and a trailing slash count. A parameter matches one segment, never an empty one |
| Path parameters | Percent-decoded once. One that cannot be decoded (`/books/%`) is answered `400`, and the route does not run. [Percent-encoded path parameters](/web/routing#percent-encoded-path-parameters) |
| `ctx.native` | `undefined`: there is no runtime context on this router |
| Mounted routes | `app.mount` adds a route at any time, also after the router answered requests. It is matched after the others |
| Several applications | One `ChoLinker` can be given to several `ChoWeb.create` calls: each makes a new router |
