# Create and serve an HTTP application

`ChoWeb.create` initializes the dependency graph, compiles HTTP routes and passes them to a linker. The returned application is ready to accept a `Request`. Starting a network listener is a separate operation.

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library, { prefix: "api" });
const server = await serve(app.handler, { port: 3000 });
console.log("Listening on", server.port);
```

## Options

| Option | Effect |
| --- | --- |
| `prefix` | Prepends relative segments to controller routes |
| `linker` | Registers compiled routes with a router. Defaults to `ChoLinker` |
| `onError` | Supplies the fallback error handler for matched routes |
| `overrides` | Replaces matching provider declarations before initialization |

If initialization or linking fails, creation rejects and chō attempts to release instances already created. Start the listener only after creation succeeds.

## What the application exposes

Use `app.handler` for serving and request tests. During development, `printEndpoints(app)` from `@chojs/dev` prints the effective paths and identifies their controller methods. `app.graph` retains feature, controller and method metadata for tools such as [API documentation generators](/web/api-docs). `app.linked.instance` exposes the selected adapter's native application. `app.injector` can be shared with a [message consumer](/message/with-web).

Declare each HTTP operation on its owning controller. To add the development graph or publish the API description, call `devRoutes(app)` or `openApi(app, options)` during bootstrap, before serving. [Declare and inspect a route](/web/mounted-routes) · [Publish OpenAPI documentation](/web/openapi)

## Shut down the listener

Await `server.close()` to stop accepting requests and drain active connections. Then await `app.close()` to dispose of the resources held by the injector. Subsequent requests passed to `app.handler` receive `503`. Use `closeTimeout` when a long-lived stream could keep a listener open. [Graceful shutdown](/recipes/shutdown)

## Choose a readiness boundary

Await creation and register any development or documentation tools before opening the listener. Report the port returned by [`serve`](/api/web-serve#symbol-serve), which may differ from the requested port if the host allocated it. At shutdown, stop the listener before closing the application that supplies its providers.

For [WebSocket routes](/web/websockets), pass the whole application to `serve(app)` so the listener has access to `app.upgrade`. Closing the application closes its sockets before disposing controller dependencies.
