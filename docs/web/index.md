# The HTTP request lifecycle

An HTTP caller supplies a method, a URL, headers and sometimes a body. A chō web application translates that input into a call to a controller method and returns a Fetch `Response`. A server process can call the application's handler through a listener, a Worker can export it as `fetch`, and a local caller can pass it a `Request` directly.

## Follow a matched request

![Read down the request column through router middleware, route matching, feature module middleware, controller middleware, method middleware, argument readers and Books.find. Read up the response column in reverse middleware order.](/diagrams/http.svg)

Read **down the left column** for `GET /api/books/42`. The built-in router can run its own middleware before matching. A match creates the route context. Middleware declared on the **feature module**, then on the **controller**, then on the **method** runs in order. Each call to `next()` enters the next registered layer. An undecorated scope contributes no middleware. At the innermost boundary, `@Args(Param("id"))` supplies `"42"` to `Books.find`. A reader with a schema validates its input when covered by `validate()`.

Read **up the right column** for a successful return. The handler's book becomes a Fetch response. Code after `await next()` resumes in the method middleware first, then the controller middleware, then the feature middleware. If a guard returns a response early, the inner layers are skipped and only the outer middleware that delegated to it resumes. [Routing](/web/routing) · [Arguments](/web/arguments) · [Middleware](/web/middlewares)

Put concerns that must also apply to misses or preflight requests at the router boundary. Use a controller or method to scope concerns to matched routes. Use `@Catch` or a fallback `onError` to map an exception to the status and body callers expect. [Router middleware](/adapters/middlewares) · [Error handling](/web/error-handling)

## Choose what to read next

| If you need to… | Start here |
| --- | --- |
| Implement and call the first endpoint | [Serve a book as JSON](/web/quick-start), then [add a write operation](/web/example) |
| Select the router or host | [Compare the built-in router, Hono and Fastify](/adapters/) |
| Understand the response body or keep a connection open | [Responses](/web/responses), [server-sent events](/web/sse), [WebSockets](/web/websockets) |
| Operate or describe the API | [Application lifecycle](/web/application), [shutdown](/recipes/shutdown), [OpenAPI](/web/openapi) |
