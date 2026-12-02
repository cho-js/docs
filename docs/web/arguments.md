---
description: Declare what a handler receives with @Args and the readers Param, Query, Header, Body and Form, or a reader function of your own.
---

# Bind request data to method arguments

[`@Args`](/api/web#symbol-Args) describes a method's inputs in parameter order. For `PUT /books/42?notify=yes`, the `update` handler below receives `"42"`, `"yes"` and the parsed request body. A final optional context parameter still gives access to the request.

The sample is a complete file. It needs only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and does not change its `app.ts`. Save it as `arguments.ts`.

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

## Choose a reader

| Reader | Whole source | Named value |
| --- | --- | --- |
| `Param` | Decoded path parameters | String. chō checks the name against the full path during creation |
| `Query` | Query keys mapped to first values | First value or `undefined` |
| `Header` | Request headers with lowercase names | Case-insensitive lookup or `undefined` |
| `Body` | Parsed JSON, or `undefined` for empty input | Object property or `undefined` |
| `Form` | URL-encoded fields mapped to first values | First field value or `undefined` |

Call a reader with no arguments for the whole source. Pass a string key for one field. To transform the result, pass a validator as the last argument and put [`validate()`](/web/validation) on the route.

`Body("key")` and `Form("key")` read the keys the body has itself, never inherited ones. The third request above shows it: `Body("constructor")` is `undefined` for a body without that key, where `body.constructor` in JavaScript would be the `Object` function.

## Work with repeated values and bodies

Use `ctx.url.searchParams.getAll("tag")` for every query value. For multipart forms, use `await ctx.req.formData()`. [`Form`](/api/web#symbol-Form) parses URL-encoded text. The chosen body reader determines how chō interprets the body, independently of the request's content type.

Multiple [`Body`](/api/web#symbol-Body) arguments can use the same cached JSON parse. `Body` and `Form` share the underlying text read and cache their own parsed representations. Choose the reader that matches the input your endpoint accepts. A handler that declares one must not read `ctx.req` itself: calling `req.json()` after `Body()` has consumed the stream fails.

**The body is read whole, whatever its size.** Nothing in `@chojs/web` sets a limit. Put [`bodyLimit`](/adapters/middlewares#bodylimit) from `@chojs/vendor-cho` on the routes that take a body, or rely on the limit of the proxy in front of the application.

## Define a custom reader

A reader is any function `(ctx) => value`. `tags` in the sample above is one: it returns every value of a repeated query key, which `Query("tag")` does not.

```ts
const tags = (ctx: ChoWebContext) => ctx.url.searchParams.getAll("tag");
```

Readers may return promises. chō evaluates them in order, after the route's middleware has called through and just before the method. An earlier failure prevents later reads and skips the handler. TypeScript checks each parameter against the type its reader gives, so `search(values: number[])` above would not compile. Two parameters with the same type can still be accidentally transposed.

A handler with `@Args` still receives the [request context](/web/context) as its last argument, as `update` does. Use it for what no reader covers, such as forwarding the original request.
