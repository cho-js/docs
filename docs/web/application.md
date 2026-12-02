---
description: Create a chō HTTP application with ChoWeb.create, mount an extra route, serve it with serve(app) and its options, and shut it down.
---

# Create and serve an HTTP application

`ChoWeb.create` initializes the dependency graph, compiles HTTP routes and passes them to a **linker**: the object that registers the routes on a router. With no `linker` option, that is `ChoLinker`, which uses chō's built-in router. The returned application is ready to accept a `Request`. Starting a network listener is a separate operation.

The samples on this page build on the `app.ts` of [Serve a book as JSON](/web/quick-start), which exports `Library` and `createApp`. Its `main.ts` is the shortest complete entry point:

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp(); // ChoWeb.create(Library, { prefix: "api" })
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

Save a sample under the name given, beside `app.ts`, and run it like `main.ts`:

::: code-group

```sh [Deno]
deno run --allow-net --allow-env mount.ts
```

```sh [Node.js]
npx tsx mount.ts
```

```sh [Bun]
bun run mount.ts
```

:::

## Options

`ChoWeb.create(Library, options)`:

| Option | Default | Effect |
| --- | --- | --- |
| `prefix` | `""` | Prepends relative segments to every controller route |
| `linker` | `new ChoLinker()` | Registers compiled routes with a router. [Choose an HTTP adapter](/adapters/) |
| `onError` | none | Supplies the fallback error handler for routes that no `@Catch` covers. [Translate route failures into HTTP responses](/web/error-handling) |
| `overrides` | none | Replaces matching provider declarations before initialization, for tests |

If initialization or linking fails, creation rejects and chō attempts to release instances already created. Start the listener only after creation succeeds.

## What the application exposes

| Member | What it is |
| --- | --- |
| `app.handler` | `(request: Request) => Promise<Response>`. Give it to a listener, export it as a Worker's `fetch`, or call it in a [test](/web/testing) |
| `app.upgrade(request)` | Runs the route of a request that asks for a WebSocket upgrade. `serve(app)` calls it; a test can too. [Add a WebSocket endpoint](/web/websockets#test-a-socket-without-a-connection) |
| `app.routes` | Every route, declared and mounted, with its `method`, `path` and `name`: the declared ones in declaration order, then the mounted ones |
| `app.mount(…)` | Adds one more route to the created application. See below |
| `app.graph` | The declared routes as a tree of feature modules, controllers and methods, with their arguments and `@Doc`. Documentation tools read it. A mounted route is not in it |
| `app.linked.instance` | The router the linker registered the routes on: a `ChoRouter`, a Hono application or a Fastify application |
| `app.injector` | The injector that holds the application's instances. A [message consumer](/message/with-web) can share it |
| `app.close()` | Closes open sockets and disposes the instances. See [Shut down](#shut-down-the-listener) |

During development, `printEndpoints(app)` from `@chojs/dev` prints the effective paths and identifies their controller methods. [Inspect routes with `@chojs/dev`](/web/mounted-routes)

## Mount a route

The routes of an application are declared by its controllers. `app.mount` adds one more to an application that is already created: a **mounted route**. It exists for routes that cannot be declared because they are made from the application itself, such as the documentation of its routes. `openApi(app, …)` and `devRoutes(app)` use it for their pages. Declare ordinary endpoints, a health check included, on a controller.

Save this as `mount.ts` beside the quick start's `app.ts`.

```ts
import { ChoWeb, type ChoWebMiddlewareFn, HttpError, isChoError } from "@chojs/web";
import { Library } from "./app.ts";

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });

app.mount("GET", "health", () => ({ status: "ok" }), { name: "health" });
app.mount("GET", "internal/routes", () => app.routes.map((route) => route.method + " " + route.path), {
  middlewares: [staffOnly],
  name: "listRoutes",
});

const show = async (path: string, headers: Record<string, string> = {}) => {
  const response = await app.handler(new Request("http://library" + path, { headers }));
  console.log(path, "->", response.status, await response.text());
};
await show("/health");
await show("/api/health");
await show("/internal/routes");
await show("/internal/routes", { "x-staff": "yes" });

try {
  app.mount("GET", "health", () => "again");
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.log(error.code + ": " + error.message);
}
await app.close();
```

```text
/health -> 200 {"status":"ok"}
/api/health -> 404 Not Found
/internal/routes -> 403 {"error":"Staff only"}
/internal/routes -> 200 ["GET /api/books/:id","GET /health","GET /internal/routes"]
CHO_WEB_DUPLICATE_ROUTE: Duplicate route "GET /health": mounted as health and mounted as mounted
```

`app.mount(method, route, handler, options?)`:

| Argument | What it is |
| --- | --- |
| `method` | `"GET"`, `"POST"`, `"PUT"`, `"PATCH"`, `"DELETE"`, `"HEAD"` or `"OPTIONS"` |
| `route` | The whole route, written like the route of a decorator: `"internal/docs"`, `"books/:id"`, `""` |
| `handler` | A function of the context. What it returns is converted like the result of a declared handler |
| `options.middlewares` | Middleware functions `(ctx, next)`, in order, around the handler |
| `options.name` | The name of the route, for logs and errors. Default: the name of the handler function, or `mounted` |

What makes a mounted route different from a declared one:

- **It is not under the application prefix.** The route says its whole path: `health` above answers `/health`, and `/api/health` does not exist.
- **It is the last route.** It is added to `app.routes` after the others. Where the first declared route wins (the built-in router and Hono), a declared route that matches the same path answers first: a `@Get(":slug")` at the root would answer `/health`.
- **Nothing of the application runs for it.** No middleware of a feature module or a controller, and no `@Catch`. It has the `middlewares` it was given, and only functions: no classes, `@Args`, `@Sse` or `@Doc`.
- **Its errors go to `onError` only.** Without one, an `HttpError` answers for itself, as the `403` above does, and the router answers `500` for anything else.
- **A route that already exists throws** `CHO_WEB_DUPLICATE_ROUTE`: the same method and path as a declared or mounted route.
- **Mount before serving.** Call it between `ChoWeb.create` and `serve`. Later, the router decides: the built-in router accepts the route, Hono throws once it has answered a request, and Fastify once it is ready. After `app.close()`, `mount` throws `CHO_WEB_CLOSED`.

## Serve the application

`serve(app, options?)`, imported from `@chojs/web/serve`, runs the application on the server of the current runtime: `Deno.serve` on Deno, `Bun.serve` on Bun and the `node:http` server on Node.js. The same entry point therefore runs on the three.

| Option | Default | Use |
| --- | --- | --- |
| `port` | `3000` | The port. `0` picks a free one |
| `hostname` | The runtime's default, which listens on every network interface | The host name or address to listen on |
| `signal` | none | An `AbortSignal` that closes the server when it is aborted |
| `closeTimeout` | none | How long closing waits for the requests in flight, in milliseconds, before it cuts their connections. `0` cuts them at once |
| `maxPayload` | 1 MiB | The bytes one [WebSocket](/web/websockets) message can hold, on Node.js and Bun. A larger one closes the socket with code `1009` |

It resolves, once the server is listening, to an object with four members:

| Member | What it is |
| --- | --- |
| `runtime` | `"deno"`, `"node"` or `"bun"` |
| `port` | The port the server listens on: the real one, when `0` was asked |
| `hostname` | The host name or address it listens on |
| `close()` | Stops accepting requests, closes the open sockets with code `1001` and waits for the requests in flight |

Save this as `serve.ts` beside `app.ts` and run it the same way.

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
const stop = new AbortController();
const server = await serve(app, {
  hostname: "127.0.0.1",
  port: 0, // a free port
  signal: stop.signal,
  closeTimeout: 5_000,
});
console.log(server.runtime, server.hostname, server.port > 0);

const response = await fetch(`http://${server.hostname}:${server.port}/api/books/42`);
console.log(response.status, await response.text());

await server.close(); // or stop.abort()
await app.close();
const late = await app.handler(new Request("http://library/api/books/42"));
console.log(late.status, await late.text());
```

```text
deno 127.0.0.1 true
200 {"id":"42","title":"The Odyssey"}
503 Service Unavailable
```

The first word is `node` or `bun` on those runtimes.

**`serve(app)` or `serve(app.handler)`.** `serve` also accepts a request handler alone. With the handler alone, the server upgrades no connection to a WebSocket: on Node.js and Bun a `@Ws` route then answers `426`. Pass the application, as every example on this site does, unless what you serve is not a chō application.

More to know:

- Register development and documentation routes (`devRoutes`, `openApi`) before calling `serve`, and report the `port` it returns, which differs from the requested one when you asked for `0`.
- On Deno, `serve` needs `--allow-net`.
- On Node.js, the URL of the `Request` is built from the `Host` header. A `Host` that is not a host with an optional port, such as `localhost/admin?`, is answered `400 Bad Request` before the application sees the request.
- A `closeTimeout` that is not a whole number of milliseconds, or a `maxPayload` that is not a positive whole number, rejects with `CHO_WEB_INVALID_OPTION`. On a runtime other than the three, `serve` rejects with `CHO_WEB_NO_import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
const stop = new AbortController();
const server = await serve(app, {
  hostname: "127.0.0.1",
  port: 0, // a free port
  signal: stop.signal,
  closeTimeout: 5_000,
});
console.log(server.runtime, server.hostname, server.port > 0);

const response = await fetch(`http://${server.hostname}:${server.port}/api/books/42`);
console.log(response.status, await response.text());

await server.close(); // or stop.abort()
await app.close();
const late = await app.handler(new Request("http://library/api/books/42"));
console.log(late.status, await late.text());R`.
- `serve` is a separate entry point so that an application that does not call it loads none of it. On Cloudflare Workers there is no listener to open: the entry module is `export default { fetch: app.handler }`. [Serve an HTTP application on Cloudflare Workers](/guide/cloudflare-workers)
- You can still call the runtime's own server: `Deno.serve(app.handler)` or `Bun.serve({ fetch: app.handler })`. For WebSocket routes on your own Bun or Node.js server, `@chojs/web/serve` exports `bunOptions(app)` and `nodeUpgrade(app)`. [`@chojs/web/serve`](/api/web-serve)

## Shut down the listener

Await `server.close()` to stop accepting requests and drain active connections. Then await `app.close()` to dispose of the resources held by the injector, in reverse creation order. Stop the listener first, so that a request still using a provider can finish. Requests passed to `app.handler` after `app.close()` receive `503`, as the last line of the `serve.ts` output shows.

A request that never ends, such as an open event stream, holds `server.close()` for ever. Use `closeTimeout` to cut what is still in flight after that long. [Drain HTTP requests before releasing resources](/recipes/shutdown)
