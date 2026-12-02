---
description: How a chō web application turns an HTTP request into a controller method call and a Response, layer by layer, and the terms the HTTP pages use.
---

# The HTTP request lifecycle

An HTTP caller supplies a method, a URL, headers and sometimes a body. A chō web application translates that input into a call to a controller method and returns a Fetch `Response`. A server process can call the application's handler through a listener, a Worker can export it as `fetch`, and a local caller can pass it a `Request` directly.

## The terms these pages use

| Term | Meaning |
| --- | --- |
| **Router** | What matches a request's verb and path to a route. `@chojs/web` has one built in; Hono and Fastify can take its place |
| **Linker** | The object given to `ChoWeb.create` that registers the compiled routes on a router. `ChoLinker` is the default |
| **Adapter** | A package that supplies a linker for an HTTP library: `@chojs/vendor-hono`, `@chojs/vendor-fastify` |
| **Feature module** | A module that declares controllers in its `controllers`. Its `route` and its middleware apply to those controllers |
| **Route middleware** | A function `(ctx, next)` declared with `@Middlewares` on a feature module, a controller or a method. It runs for matched routes only |
| **Router middleware** | A function given to the router itself. It runs for every request, matched or not |
| **Mounted route** | A route added to a created application with `app.mount`, not declared by a controller: the pages of `@chojs/openapi` and `@chojs/dev` are mounted |

The [glossary](/guide/introduction#glossary) has the terms shared with the other application types.

## Follow a matched request

![Read down the request column through route matching, router middleware, feature module middleware, controller middleware, method middleware, argument readers and Books.find. Read up the response column in reverse middleware order.](/diagrams/http.svg)

Read **down the left column** for `GET /api/books/42`. The built-in router finds the route for the verb and the path first. Its own middleware, when it has any, then runs around the matched route, or around the not-found answer when nothing matched. A match creates the route context. Middleware declared on the **feature module**, then on the **controller**, then on the **method** runs in order. Each call to `next()` enters the next registered layer. An undecorated scope contributes no middleware. At the innermost boundary, `@Args(Param("id"))` supplies `"42"` to `Books.find`. A reader with a schema validates its input when covered by `validate()`.

Read **up the right column** for a successful return. The handler's book becomes a Fetch response. Code after `await next()` resumes in the method middleware first, then the controller middleware, then the feature module's middleware. If a guard returns a response early, the inner layers are skipped and only the outer middleware that delegated to it resumes. [Map methods to URLs](/web/routing) · [Bind request data to method arguments](/web/arguments) · [Run middleware around a route](/web/middlewares)

Put concerns that must also apply to misses or preflight requests on the router. Use a feature module, a controller or a method to scope concerns to matched routes. Use `@Catch` or a fallback `onError` to map an exception to the status and body callers expect. [Built-in middleware (`@chojs/vendor-cho`)](/adapters/middlewares) · [Translate route failures into HTTP responses](/web/error-handling)

## When a request does not reach your method

Set `CHO_DEBUGLOG=cho:web` in the environment. chō then writes every registered route to stderr when the application is created, and each error an error handler receives. Comparing that list with the request is the quickest way to find a wrong prefix, verb or route order. [Find a route that never runs](/web/routing#find-a-route-that-never-runs) · [Trace routing, injection and delivery](/reference/debugging)

## Choose what to read next

| If you need to… | Start here |
| --- | --- |
| Implement and call the first endpoint | [Serve a book as JSON](/web/quick-start), then [Build a writable book catalog](/web/example) |
| Select the router or host | [Choose an HTTP adapter](/adapters/) |
| Understand the response body or keep a connection open | [Set response status, body and headers](/web/responses), [Send server-sent events](/web/sse), [Add a WebSocket endpoint](/web/websockets) |
| Operate or describe the API | [Create and serve an HTTP application](/web/application), [Drain HTTP requests before releasing resources](/recipes/shutdown), [Publish an OpenAPI document](/web/openapi) |
