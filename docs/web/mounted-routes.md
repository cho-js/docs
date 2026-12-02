---
description: List the routes of a chō HTTP application in the terminal and browse its module graph with printEndpoints and devRoutes from @chojs/dev.
---

# Inspect routes with `@chojs/dev`

`@chojs/dev` reads what the decorators declared: it prints every route with its controller method, module and middleware, and serves a page that draws the application. Use it to answer "which method handles this URL?" before reading the code.

This page builds on the `app.ts`, `catalog.ts` and `main.ts` of [Build a writable book catalog](/web/example). It adds two files, `health.ts` and `dev.ts`, and two lines to `app.ts`.

## Declare an endpoint to look for

A health check is an application endpoint. Put it on a controller, in a module of its own, so chō applies the application prefix, injects dependencies and runs middleware for it like any other route. Save this as `health.ts` beside `app.ts`.

```ts
import { Controller, Get, Module } from "@chojs/web";

@Controller({ route: "health" })
class Health {
  @Get("")
  status() {
    return { status: "ok" };
  }
}

@Module({ controllers: [Health] })
export class HealthModule {}
```

`@Controller` declares the shared path. `@Get("")` handles a GET at that path. The returned object becomes the response body. `HealthModule` owns the controller: a module that declares controllers is what chō calls a **feature module**.

In `app.ts`, add the import, and add `imports: [HealthModule]` to the existing `@Module` of `Library`. Keep every other option of the module: the `providers: [Catalog]` line is what lets `Books` receive its store.

```ts
import { HealthModule } from "./health.ts"; // new

@Module({ imports: [HealthModule], providers: [Catalog], controllers: [Books] }) // imports is new
export class Library {}
```

If your `app.ts` is still the one of the quick start, its module has no `providers`; add `imports: [HealthModule]` in the same way.

## Install `@chojs/dev`

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

## Print the routes and serve the graph

Save this development entry point as `dev.ts` beside `app.ts`. It replaces `main.ts` while you develop.

```ts
import { devRoutes, printEndpoints } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
printEndpoints(app);
devRoutes(app);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

```text
HTTP
POST  /api/books      Books.create   Library       middleware
GET   /api/books/:id  Books.find     Library       middleware
GET   /api/health     Health.status  HealthModule
Graph on http://127.0.0.1:3000/__cho
```

1. `printEndpoints(app)` prints one line for each endpoint: the method and complete path, the controller method, the module that declares it, and the middlewares that run for it, by function name (`middleware` is the function `validate()` returns). Routes declared with `@Sse` and `@Ws` are listed under the same heading.
2. `devRoutes(app)` adds two routes to the application: the page at `/__cho` and its JSON model at `/__cho/graph.json`. Open the page and select `Health` to see which module declares it.
3. `serve` opens the listener after the tools are registered.

Check the new endpoint and the model from a second terminal:

```console
$ curl http://127.0.0.1:3000/api/health
{"status":"ok"}
$ curl -s http://127.0.0.1:3000/__cho/graph.json | head -c 60
{"root":"Library","nodes":[{"id":"Library","kind":"module","
```

## Choose where the page is, and who can open it

`devRoutes` adds its two routes with `app.mount`: they are **mounted routes**, added to a created application and not declared by a controller. A mounted route is not under the application prefix, and no middleware of a module or a controller runs for it. [Mount a route](/web/application#mount-a-route)

| Option | Default | What it is |
| --- | --- | --- |
| `route` | `"__cho"` | The base route of the two routes, written like the route of a decorator |
| `middlewares` | none | Middleware functions `(ctx, next)` that run for the two routes |
| `title` | the name of the root module | The title of the page |
| `assets` | the jsDelivr CDN | The address of a folder with the three script files of the page, to host them yourself |

The page shows the structure of the application to whoever can reach the route. It is a development tool: do not call `devRoutes` in production, or give it an access check with `middlewares`. When `NODE_ENV` is `production` and no middleware is given, `devRoutes` writes a warning with `console.error` and still mounts the routes.

```ts
import { devRoutes } from "@chojs/dev";
import { type ChoWebMiddlewareFn, env } from "@chojs/web";
import { createApp } from "./app.ts";

const withToken: ChoWebMiddlewareFn = (ctx, next) => {
  const token = env("DEV_TOKEN");
  return token !== undefined && ctx.req.headers.get("x-dev-token") === token
    ? next()
    : new Response("Not Found", { status: 404 });
};

const app = await createApp();
devRoutes(app, { route: "internal/graph", title: "Library", middlewares: [withToken] });
```

With `DEV_TOKEN=s3cret` in the environment, `GET /internal/graph` answers `404` without the `x-dev-token: s3cret` header and `200` with it.

## Read the declarations without creating the application

The tools also take the root module class. Nothing is created then, so a database the application would connect to is never asked for. Save this as `routes.ts` beside `app.ts`.

```ts
import { printEndpoints } from "@chojs/dev";
import { Library } from "./app.ts";

printEndpoints(Library);
```

::: code-group

```sh [Deno]
deno run --allow-env routes.ts
```

```sh [Node.js]
npx tsx routes.ts
```

```sh [Bun]
bun run routes.ts
```

:::

```text
HTTP
POST  /books      Books.create   Library       middleware
GET   /books/:id  Books.find     Library       middleware
GET   /health     Health.status  HealthModule
```

The paths have no `/api`, because the prefix is an option of `ChoWeb.create` and not part of the declarations. Pass `{ types: ["http"] }` as the second argument to hide the other kinds of endpoint (`"sse"`, `"ws"`, `"message"`, `"command"`).

For a machine-readable list use `endpoints`. To produce a diagram file from the same declarations use `graphPage` or `toMermaid`. [Inspect an application](/advanced/inspect-application)
