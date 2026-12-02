---
description: Compare the built-in router, Hono and Fastify for a chō web application, and choose the linker to pass to ChoWeb.create.
---

# Choose an HTTP adapter

A chō web application compiles each route into one function that runs its middleware, its handler and its error handler. Three words name what connects those functions to incoming requests:

- A **router** matches a request's verb and path to a route. `@chojs/web` has one built in, `ChoRouter`. Hono and Fastify can take its place.
- A **linker** is the object you give to the `linker` option of `ChoWeb.create`. It registers the compiled routes on a router: `ChoLinker` on the built-in one, `HonoLinker` on Hono, `FastifyLinker` on Fastify.
- An **adapter** is a package that supplies a linker for an HTTP library: `@chojs/vendor-hono` and `@chojs/vendor-fastify`. The built-in router needs no adapter.

Choose the linker by the environment that will receive requests and the native integrations the application needs.

## Compare the adapters

| Use case | Linker | Runs on | Where to serve |
| --- | --- | --- | --- |
| A Fetch-based service, with no HTTP library | Built-in `ChoLinker`, the default | Runtimes with `URLPattern`: Deno, Node.js 24, Bun 1.3.4, Cloudflare Workers | `serve(app)`, or a Worker's `fetch` entry point |
| Hono middleware, Hono's context, or a host without `URLPattern` | `HonoLinker` | Deno, Node.js, Bun and edge runtimes | `serve(app)`, or a Worker's `fetch` entry point |
| A Node.js service using Fastify plugins and hooks | `FastifyLinker` | Node.js only | `app.linked.instance.listen(...)` |

## Behavior

The linker receives each route with its full path and method. chō already handles dependency injection, argument evaluation, validation, response conversion and route-level errors, so those are the same on the three. The router decides which route matches and what to send when none does.

| Behavior | Built-in | Hono | Fastify |
| --- | --- | --- | --- |
| Competing static and parameterized paths | First declared | First declared | Static path first |
| `ctx.native` | `undefined` | Hono `Context` | Fastify request and reply |
| Customize a miss | `notFound` option | `hono.notFound` | `setNotFoundHandler` |
| A path parameter that cannot be decoded (`/books/%`) | `400` | Passed as it was sent | `400` |
| An error with no `@Catch` and no `onError` | Logged with `console.error`, `500` | Hono's error handler: logged, `500` | Fastify's error handler: `500` |
| Middleware for every request, misses included | `middlewares` option of `ChoLinker` | `hono.use(...)` | Plugins and hooks on the instance |
| In-memory request testing | `app.handler` | `app.handler` | `app.handler` or `inject` |
| Stream over the network | Fetch handler | Fetch handler | Native Fastify listener |
| `@Ws` routes | Yes | Yes | Refused at creation |
| When a route can be mounted (`app.mount`, `openApi`, `devRoutes`) | Any time, also after a request | Before the first request | Before `ready()`, `listen()` or the first injected request |

On all three, put literal routes before parameter routes and use Web APIs in controllers when you want to keep a choice of host. On Cloudflare Workers, both the built-in router and Hono run in chō's `workerd` test suite. [Serve an HTTP application on Cloudflare Workers](/guide/cloudflare-workers) · [Runtime compatibility](/reference/compatibility)

## Read next

- [Configure the built-in router](/adapters/cho): the not-found answer and router middleware.
- [Built-in middleware (`@chojs/vendor-cho`)](/adapters/middlewares): CORS, body limit, authentication and the others, for the built-in router and for routes on any linker.
- [Serve chō routes with Hono](/adapters/hono)
- [Serve chō routes with Fastify](/adapters/fastify)
- [Implement an HTTP linker](/adapters/custom): register the routes on another router.

## Try it: one request, two routers

With `@chojs/vendor-hono` installed ([Serve chō routes with Hono](/adapters/hono) has the commands), save this as `compare.ts` beside the `app.ts` of [Serve a book as JSON](/web/quick-start). It creates the application twice and sends the same three requests to each handler.

```ts
import { ChoWeb } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const builtIn = await ChoWeb.create(Library, { prefix: "api" });
const onHono = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });

for (const path of ["/api/books/42", "/api/books/%", "/nowhere"]) {
  const line = [path];
  for (const app of [builtIn, onHono]) {
    const response = await app.handler(new Request("http://library" + path));
    line.push(response.status + " " + await response.text());
  }
  console.log(line.join(" | "));
}
await builtIn.close();
await onHono.close();
```

::: code-group

```sh [Deno]
deno run --allow-env compare.ts
```

```sh [Node.js]
npx tsx compare.ts
```

```sh [Bun]
bun run compare.ts
```

:::

```text
/api/books/42 | 200 {"id":"42","title":"The Odyssey"} | 200 {"id":"42","title":"The Odyssey"}
/api/books/% | 400 {"error":"The path parameter \"id\" cannot be decoded"} | 200 {"id":"%","title":"The Odyssey"}
/nowhere | 404 Not Found | 404 404 Not Found
```

The matched route answers the same on both. The two router-specific rows of the table show in the other lines: the malformed parameter, and the answer to a miss.
