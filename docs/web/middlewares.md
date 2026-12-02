---
description: Wrap a route with function or class middleware on a module, a controller or a method, and see the order in which the layers run.
---

# Run middleware around a route

A web middleware receives the request context and a `next` function. Calling `next()` runs the remaining middleware and eventually the handler, and resolves to their `Response`. Await it to measure elapsed time or change the final response.

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

export const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};
```

## Two scopes: the route and the router

| Scope | Declared with | Runs for |
| --- | --- | --- |
| **Route** | [`@Middlewares`](/api/web#symbol-Middlewares) on a method, a controller or a feature module (a module that declares controllers) | The requests that match a route under it. Never for a request that matches nothing |
| **Router** | `new ChoLinker({ middlewares: [...] })`, the built-in router's own option | Every request, including a CORS preflight and a miss |

This page is about the route scope. The router scope, and the ready-made functions for both (`cors`, `bodyLimit`, `requestId`, `bearerAuth` and others), are on [Built-in middleware (`@chojs/vendor-cho`)](/adapters/middlewares).

## See the order

For a matched route, incoming work proceeds in this order:

1. Feature module middleware.
2. Controller middleware.
3. Method middleware.
4. Argument readers and the method.

After `await next()`, execution unwinds in reverse order. Several middlewares in one `@Middlewares` run left to right. A root module that only imports feature modules contributes no middleware to their routes.

The sample is a complete file with a function middleware at each level and a class middleware. It needs only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and does not change its `app.ts`. Save it as `middlewares.ts`.

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, type ChoWebNext, Controller, Get,
  Injectable, Middlewares, Module,
} from "@chojs/web";

const order: string[] = [];
const label = (name: string): ChoWebMiddlewareFn => async (_ctx, next) => {
  order.push(name + " enter");
  const response = await next();
  order.push(name + " leave");
  return response;
};

const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};

@Injectable()
class Desks {
  readonly open = new Set(["desk-1"]);
}

@Injectable([Desks])
class DeskOnly {
  constructor(readonly desks: Desks) {}

  handle(ctx: ChoWebContext, next: ChoWebNext) {
    const desk = ctx.req.headers.get("x-desk") ?? "";
    if (!this.desks.open.has(desk)) {
      return new Response("Unknown desk", { status: 403 }); // answers early
    }
    ctx.state.set("desk", desk); // for the handler
    return next();
  }
}

@Middlewares(label("controller"))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(label("method"))
  @Get("")
  list() {
    order.push("handler");
    return [];
  }

  @Middlewares(DeskOnly)
  @Get("mine")
  mine(ctx: ChoWebContext) {
    return { desk: ctx.state.get("desk") };
  }
}

@Middlewares(timing, label("module"))
@Module({ providers: [Desks, DeskOnly], controllers: [Loans] })
class Library {}

const app = await ChoWeb.create(Library);
await app.handler(new Request("http://library/loans"));
console.log(order.join(" > "));

const refused = await app.handler(new Request("http://library/loans/mine"));
console.log(await refused.text());
const allowed = await app.handler(
  new Request("http://library/loans/mine", { headers: { "x-desk": "desk-1" } }),
);
console.log(await allowed.text(), allowed.headers.has("x-time"));
await app.handler(new Request("http://library/missing"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts
```

```sh [Node.js]
npx tsx middlewares.ts
```

```sh [Bun]
bun run middlewares.ts
```

:::

```text
GET /loans 200
module enter > controller enter > method enter > handler > method leave > controller leave > module leave
GET /loans/mine 403
Unknown desk
GET /loans/mine 200
{"desk":"desk-1"} true
```

The last request, to `/missing`, prints nothing: no route matched, so `timing` did not run.

## Short-circuit or continue

A middleware can return its own `Response` before calling `next()`, as `DeskOnly` does for an unknown desk: the inner layers, the argument readers and the handler are skipped, and only the outer middleware that already called `next()` resumes. Returning a `Response` after `next()` replaces the downstream response. Returning nothing after `next()` passes the downstream response on, so `await next();` alone is enough.

Three mistakes fail the request and go to the route's [error handler](/web/error-handling):

| Mistake | Code |
| --- | --- |
| Calling `next()` twice | `CHO_CORE_NEXT_CALLED_TWICE` |
| Returning nothing without calling `next()` | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` |
| Returning something that is not a `Response` | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` |

## Inject a provider into a middleware

A middleware that needs a provider is a class with a `handle(ctx, next)` method, as `DeskOnly` above. The injector creates it once, in the scope of the feature module, with its dependencies. Two things are required:

- Mark the class `@Injectable`, with its dependencies, and list it in the `providers` of the declaring module, or of a module that exports it to that one.
- Pass the class itself, not an instance, to `@Middlewares`.

A class that cannot be created stops `ChoWeb.create` with `CHO_WEB_CREATE_FAILED`; a class without `handle`, with `CHO_CORE_INVALID_MIDDLEWARE`. Share per-request data through [`ctx.state`](/web/context), never through a field of the class: one instance serves every request.

## Use a middleware written for Hono or Fastify

Middleware written for an HTTP library has that library's signature, not chō's. Each adapter package has a function that wraps one for `@Middlewares`: [`fromHono`](/adapters/hono#using-hono-middlewares) and [`fromFastify`](/adapters/fastify#adapt-a-request-hook). Such a middleware runs only when the application was created with that adapter's linker.
