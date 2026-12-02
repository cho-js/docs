# Implement an HTTP linker

A custom router only needs to select a route and translate the request. `route.handle` already knows how to call the controller, resolve arguments, run middleware and convert the result.

## Connect an existing router

This example adapts the built-in [`ChoRouter`](/api/web#symbol-ChoRouter) as a minimal implementation of the contract. Replace the `ChoRouter` construction and dispatch with your router's registration API when adding a new integration.

```ts
import { ChoRouter } from "@chojs/web";
import type { Linked, Linker, Route } from "@chojs/web/linker";

export class CatalogLinker implements Linker<ChoRouter> {
  link(routes: readonly Route[]): Linked<ChoRouter> {
    const instance = new ChoRouter(routes);
    return {
      instance,
      handler: instance.fetch,
      mount: (route) => instance.mount(route),
    };
  }
}
```

Pass `new CatalogLinker()` as the `linker` option to `ChoWeb.create`. `app.linked.instance` will have the native type supplied to `Linker<T>`.

## Dispatch a request

Each route supplies `method`, a complete `path` and a diagnostic `name`. Register the initial routes in `link`. The returned `Linked<T>` must also implement `mount(route): void` for routes registered later, including the OpenAPI endpoints. Use the same registration logic so order, `HEAD` handling and `ctx.native` remain consistent. If the native router's registration window has closed, throw synchronously so chō can keep its route list accurate.

When a route matches, call `route.handle(request, decodedParams, nativeContext, state)` and await the response. The last three arguments are optional. Pass a shared `Map` as `state` if router middleware has already populated it.

Handle unmatched requests and unhandled route rejections in the adapter. When the router uses a different parameter syntax, translate chō's `:name` segments during registration. Document how static paths compete with parameter routes, how `HEAD` falls back to `GET`, and whether the native server streams or buffers bodies.

## Verify an integration

Exercise `/books/featured` and `/books/:id` together, a percent-encoded path parameter, an unknown path, an unhandled method exception and a `HEAD` response. Include one streaming route when the adapter promises streaming. The [adapter comparison](/adapters/) describes the behavior of the supplied integrations.

Declare the parameter route with `@Get(":id")` and `@Args(Param("id"))` to exercise decoding through the controller. To exercise late registration through a real extension, call `devRoutes(app)` before the first request. Fetch `/__cho/graph.json` through the adapter and check that the snapshot identifies the declared route. [Developer routes](/web/mounted-routes)

Declare the literal and parameterized routes on the same controller. Dispatch a Fetch request to each through the linked application and check the response headers, body and decoded parameters.
