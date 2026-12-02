# Declare a route and inspect it with chō dev

A health check is an application endpoint. Put it on a controller so chō can apply the application and feature path prefixes, inject dependencies, run middleware and include the method in the application graph. The same declaration also gives the development tools everything they need to find the handler.

## Declare the endpoint

Save this as `health.ts` alongside the `app.ts` from the HTTP quick start. [Catalog application](/web/quick-start)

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

`@Controller` declares the shared path. `@Get("")` handles a GET at that path. The returned object becomes the response body. `HealthModule` owns the controller. In the catalog's `app.ts`, import the feature into the existing root module alongside its books controller:

```ts
import { HealthModule } from "./health.ts";

@Module({ imports: [HealthModule], controllers: [Books] })
export class Library {}
```

The catalog's `createApp()` sets `prefix: "api"`, so `GET /api/health` returns `{"status":"ok"}`. A check that also needs a storage client can list the client’s token in the controller's `dependencies`. [Controller dependencies](/di/overview)

## See the routes in the terminal and browser

Install `@chojs/dev` in the catalog project.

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

Use this local development entry point beside `app.ts`.

```ts
import { devRoutes, printEndpoints } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
printEndpoints(app, { types: ["http"] });
devRoutes(app);
await serve(app, { hostname: "127.0.0.1", port: 3000 });
```

1. `printEndpoints(app, …)` prints each HTTP method and its complete path, controller method, owning module and middleware. Look for `GET /api/health` next to `Health.status` and `HealthModule`.
2. `devRoutes(app)` takes a snapshot of the application and supplies the development UI at `/__cho` and its JSON model at `/__cho/graph.json`. Open the UI and select `Health` to see which module declares it.
3. `serve` opens the local listener after the tools have been registered. To inspect declarations offline, run `printEndpoints(Library)` with the exported root module. That prints `/health` because the `api` prefix is supplied at application creation.

For a machine-readable list use `endpoints`. To produce a diagram file from the same declarations use `graphPage` or `toMermaid`. [Development tools and examples](/advanced/inspect-application)
