---
description: Register the routes of a chō web application on Hono with HonoLinker, use Hono middleware and reach Hono's context from a handler.
---

# Serve chō routes with Hono

[`HonoLinker`](/api/vendor-hono#symbol-HonoLinker) registers the compiled routes of a chō application on a [Hono](https://hono.dev) application. `@chojs/vendor-hono` is the **adapter**: the package that supplies this linker. Hono then does the matching, and controllers gain Hono's middleware and its native context. Handlers, middleware, error handlers and response conversion stay those of chō, so the controllers of [Serve a book as JSON](/web/quick-start) run unchanged.

## Install and run

This section builds on the `app.ts` of [Serve a book as JSON](/web/quick-start). Add the adapter:

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-hono
```

```sh [Node.js]
npx jsr add @chojs/vendor-hono
```

```sh [Bun]
bunx jsr add @chojs/vendor-hono
```

:::

The adapter brings Hono with it. A file that imports from `hono` itself, as the later samples on this page do, needs Hono among the project's own dependencies:

::: code-group

```sh [Deno]
deno add npm:hono
```

```sh [Node.js]
npm install hono
```

```sh [Bun]
bun add hono
```

:::

Replace `main.ts` with:

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library on Hono, http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

The controller receives the path parameter as before. `app.linked.instance` is the Hono application. A linker serves one application: create a fresh `HonoLinker` for each `ChoWeb.create`.

## Using Hono middlewares

Hono middlewares (`cors()`, `basicAuth()`, `etag()` and the others) are written for Hono's context. There are two places for them.

- **On every request, unmatched ones included.** Add the middleware to a Hono application and give that application to the linker. The routes are registered after it, so it wraps each of them, and it also answers what no route matches, such as a CORS preflight request. The same Hono application takes your `notFound` handler.
- **On one feature module, controller or method.** Wrap the middleware with [`fromHono`](/api/vendor-hono#symbol-fromHono) and pass the result to [`@Middlewares`](/api/web#symbol-Middlewares). It runs at that position among the chō middlewares and receives Hono's own context.

The sample uses both. It is a complete file that needs `@chojs/web`, `@chojs/vendor-hono` and `hono`, and does not use `app.ts`. Save it as `hono-middleware.ts`.

```ts
import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { cors } from "hono/cors";
import { etag } from "hono/etag";
import { ChoWeb, Controller, Get, Middlewares, Module } from "@chojs/web";
import { fromHono, HonoLinker } from "@chojs/vendor-hono";

@Middlewares(fromHono(basicAuth({ username: "desk", password: "s3cret" })))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(fromHono(etag()))
  @Get("report")
  report() { return { open: 3 }; }
}

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }
}

@Module({ controllers: [Loans, Books] })
class Library {}

const hono = new Hono();
hono.use(cors({ origin: "https://catalog.example" })); // every request, matched or not
hono.notFound((c) => c.json({ error: "Unknown route" }, 404));

const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });

const show = async (label: string, request: Request, ...headers: string[]) => {
  const response = await app.handler(request);
  const seen = headers.map((name) => name + "=" + response.headers.get(name));
  console.log(label, "->", response.status, await response.text(), seen.join(" "));
};
const origin = { origin: "https://catalog.example" };
const desk = { authorization: "Basic " + btoa("desk:s3cret") };

await show("books", new Request("http://library/books/featured", { headers: origin }), "access-control-allow-origin");
await show("missing", new Request("http://library/nowhere", { headers: origin }), "access-control-allow-origin");
await show("preflight", new Request("http://library/loans/report", {
  method: "OPTIONS",
  headers: { ...origin, "access-control-request-method": "GET" },
}), "access-control-allow-origin");
await show("no password", new Request("http://library/loans/report"), "www-authenticate");
await show("desk", new Request("http://library/loans/report", { headers: desk }), "etag");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-middleware.ts
```

```sh [Node.js]
npx tsx hono-middleware.ts
```

```sh [Bun]
bun run hono-middleware.ts
```

:::

```text
books -> 200 ["42"] access-control-allow-origin=https://catalog.example
missing -> 404 {"error":"Unknown route"} access-control-allow-origin=https://catalog.example
preflight -> 204  access-control-allow-origin=https://catalog.example
no password -> 401 Unauthorized www-authenticate=Basic realm="Secure Area"
desk -> 200 {"open":3} etag="bf527e2eff1c874d6a34cb96dedb6632a025ce4f"
```

`cors` on the Hono application covered the matched route, the unknown path and the preflight request. `basicAuth` guarded only `Loans`, and `etag` only `report`.

Inside a middleware wrapped with `fromHono`:

| In the Hono middleware | What happens |
| --- | --- |
| `await next()` | The rest of the chō chain runs, and `c.res` is its response |
| Changing `c.res`, or `c.header()` | Changes the response, as in Hono |
| Returning a `Response` | Answers the request |
| Throwing an `HTTPException` | Answers with the exception's response, as Hono does |
| Throwing anything else | The error goes to the chō error handlers (`@Catch`, `onError`) |

The middlewares of `@chojs/vendor-cho`, such as `bodyLimit` and `timeout`, are plain chō middleware and run on this adapter through `@Middlewares` without a wrapper. [Built-in middleware (`@chojs/vendor-cho`)](/adapters/middlewares)

## Use native bindings

`ctx.native` contains Hono's `Context`, including its `env` property when the host supplies one. A handler that uses it runs on this adapter only; a controller that needs only the standard request uses `ctx.req` and stays portable. Configure unmatched requests on Hono and route failures through [chō error handlers](/web/error-handling).

### Forward worker bindings

On a Cloudflare Worker the bindings arrive as the second argument of `fetch`. This entry point accepts a `BRANCH` binding, forwards each request's bindings to Hono and keeps the compiled routes in the Worker instance. Save it as `worker.ts`.

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Bindings = { BRANCH: string };

@Controller()
class Branch {
  @Get("branch")
  current(ctx: ChoWebContext) {
    const native = ctx.native as Context<{ Bindings: Bindings }>;
    return { branch: native.env.BRANCH };
  }
}

@Module({ controllers: [Branch] })
class Library {}

const router = new Hono();
const ready = ChoWeb.create(Library, { linker: new HonoLinker(router) });

export default {
  async fetch(request: Request, env: Bindings) {
    await ready;
    return router.fetch(request, env);
  },
};
```

With `BRANCH=central` on the Worker, `GET /branch` returns `{"branch":"central"}`. If a middleware needs `waitUntil`, also forward the Worker's execution context as the third argument of `router.fetch`.

With either router, code in a factory or a controller can also import `env` and `waitUntil` from `cloudflare:workers`. Use that when a service needs a binding independently of Hono's context. [Serve an HTTP application on Cloudflare Workers](/guide/cloudflare-workers#connect-a-binding-to-a-provider)

## Pass a Hono variable to a chō handler

If a Hono middleware has already assigned a request ID, read it from Hono's context inside the controller. `HonoLinker` takes a plain `Hono` application, so declare the variables on the context type and use that type in both places: on the middleware's context parameter and in the controller's cast. Save this complete file as `hono-variable.ts`.

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Env = { Variables: { requestId: string } };

@Controller()
class Diagnostics {
  @Get("trace")
  trace(ctx: ChoWebContext) {
    const native = ctx.native as Context<Env>;
    return { id: native.get("requestId") };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const hono = new Hono();
hono.use(async (c: Context<Env>, next) => {
  c.set("requestId", crypto.randomUUID());
  await next();
});
const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });
const first = await app.handler(new Request("http://library/trace"));
const second = await app.handler(new Request("http://library/trace"));
const a = await first.json(), b = await second.json();
console.log(first.status, typeof a.id, a.id.length, a.id !== b.id ? "distinct" : "same");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-variable.ts
```

```sh [Node.js]
npx tsx hono-variable.ts
```

```sh [Bun]
bun run hono-variable.ts
```

:::

```text
200 string 36 distinct
```

The two requests received different IDs, because the middleware assigns the variable for each Hono context. For a value that chō middleware shares across routers, use `ctx.state`. [Read the request context](/web/context)

## Behavior that differs from the built-in router

| Topic | On Hono |
| --- | --- |
| Matching order | Declaration order, as on the built-in router: declare `@Get("featured")` before `@Get(":id")` |
| Path parameters | Decoded by Hono. A malformed encoding is passed as it was sent: `GET /books/%` gives `"%"` to the handler, where the built-in router and Fastify answer `400`. [Percent-encoded path parameters](/web/routing#percent-encoded-path-parameters) |
| Unmatched requests | Answered by Hono's `notFound` |
| An error with no `@Catch` and no `onError` | Goes to Hono's error handler, which logs it and answers `500` |
| `app.mount`, `openApi`, `devRoutes` | Accepted until the Hono application answers its first request. After it, Hono throws its own error: mount before serving |
| WebSockets | A `@Ws` route is a `GET` route of Hono, and chō upgrades the connection: serve with `serve(app)` as with any linker |
| Runtimes | Deno, Node.js, Bun and edge runtimes. Choose it on a host without `URLPattern`, which the built-in router needs |

## Errors

Each is a `ChoError` with a stable `code`; match it with [`isChoError`](/api/core#symbol-isChoError).

| Code | Thrown when |
| --- | --- |
| `CHO_HONO_ALREADY_LINKED` | One `HonoLinker` is given to a second `ChoWeb.create`: its Hono application already holds the routes of the first. Thrown at creation |
| `CHO_HONO_WRONG_ADAPTER` | A middleware made with `fromHono` runs in an application created with another linker. It fails the request, and goes to the error handlers of the route |

The [Hono adapter specification](https://github.com/cho-js/cho/blob/main/vendor/hono/specs.md) has every rule of matching, middleware and the native context.
