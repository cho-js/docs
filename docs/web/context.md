---
description: What ChoWebContext holds (req, url, params, state, native) and how a middleware passes a per-request value to a handler.
---

# Read the request context

A handler without [`@Args`](/api/web#symbol-Args) receives one [`ChoWebContext`](/api/web#symbol-ChoWebContext). The same context flows through the route's middleware, the handler and its error handler. Use it when the decision depends on several parts of the request; use a [handler argument](/web/arguments) when one named field is sufficient.

| Member | What you can read or store |
| --- | --- |
| `req` | The standard `Request`, including its method, headers, body and abort signal |
| `url` | A `URL` built on first access |
| `params` | Decoded strings captured by the matched path |
| `state` | A fresh `Map<PropertyKey, unknown>` for request-local values |
| `native` | The context of the HTTP library under the router (Hono's `Context`, Fastify's request and reply), or `undefined` with the built-in router |

## Read several parts of a request, and pass a value from middleware

The sample is a complete file. It needs only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and does not change its `app.ts`. Save it as `context.ts`.

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, Controller, Get, Middlewares, Module,
} from "@chojs/web";

const CORRELATION_ID = Symbol("correlation id");

const correlate: ChoWebMiddlewareFn = async (ctx, next) => {
  ctx.state.set(CORRELATION_ID, ctx.req.headers.get("x-correlation-id") ?? crypto.randomUUID());
  return await next();
};

@Middlewares(correlate)
@Controller()
class Diagnostics {
  @Get("search")
  search(ctx: ChoWebContext) {
    return {
      terms: ctx.url.searchParams.getAll("q"),
      language: ctx.req.headers.get("accept-language") ?? "en",
    };
  }

  @Get("trace/:step")
  async trace(ctx: ChoWebContext) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { step: ctx.params.step, correlationId: ctx.state.get(CORRELATION_ID) };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const app = await ChoWeb.create(Library);
const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers })).then((r) => r.text());

console.log(await get("/search?q=sea&q=travel"));
const both = await Promise.all([
  get("/trace/one", { "x-correlation-id": "desk-1" }),
  get("/trace/two", { "x-correlation-id": "desk-2" }),
]);
console.log(both.join("\n"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env context.ts
```

```sh [Node.js]
npx tsx context.ts
```

```sh [Bun]
bun run context.ts
```

:::

```text
{"terms":["sea","travel"],"language":"en"}
{"step":"one","correlationId":"desk-1"}
{"step":"two","correlationId":"desk-2"}
```

For `GET /search?q=sea&q=travel`, `terms` contains both values in order: `search` reads the URL and a header from the one context.

The `correlate` middleware copies the `x-correlation-id` header into `ctx.state`, and `trace` reads it after waiting. The two `trace` requests run at the same time, and each sees its own ID, because every request gets a fresh `state` map. A field on the controller would not work: a controller is created once, so its fields are shared by concurrent requests.

The symbol key keeps independently written middleware from overwriting the same entry. The [`requestId`](/adapters/middlewares#requestid) middleware of `@chojs/vendor-cho` does this for a request ID, and sends it back on the response.

## Read a body once

`ctx.req` follows Fetch body-consumption rules. After a middleware consumes `req.text()`, a handler cannot independently read `req.json()` from that request. Choose one reader and pass its result through `state`, or use chō's cached [body arguments](/web/arguments).
