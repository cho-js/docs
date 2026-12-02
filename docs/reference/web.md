---
description: A one-screen summary of the @chojs/web API, with a link to the guide page and the API entry of each part.
---

# HTTP API reference

A one-screen summary of `@chojs/web`. Each row names what exists and links to the page that explains it. Signatures, options and types are on the API pages.

| Entry point and its API page | Holds |
| --- | --- |
| [`@chojs/web`](/api/web) | The application, the decorators, the argument readers, the errors |
| [`@chojs/web/serve`](/api/web-serve) | `serve`, `bunOptions`, `nodeUpgrade` |
| [`@chojs/web/linker`](/api/web-linker) | `Linker`, `Linked`, `Route`: the contract of a router adapter |
| [`@chojs/web/graph`](/api/web-graph) | The nodes of `app.graph` |

## Application

| API | What it does | Read more |
| --- | --- | --- |
| [`await ChoWeb.create(Root, options?)`](/api/web#symbol-ChoWeb) | Creates the dependencies and links the routes. Options: `prefix`, `linker`, `onError`, `overrides` | [Create and serve an HTTP application](/web/application) |
| `app.handler(request)` | Answers a Fetch `Request` with a promise of a `Response` | [Test an HTTP application in memory](/web/testing) |
| `app.upgrade(request)` | Runs the route of a request that asks for a WebSocket. For a server integration of your own | [Add a WebSocket endpoint](/web/websockets) |
| [`app.mount(method, route, handler, options?)`](/api/web#symbol-ChoWebMountOptions) | Adds a route to a created application. Options: `name`, `middlewares` | [Inspect routes with `@chojs/dev`](/web/mounted-routes) |
| `app.routes`, `app.graph` | The compiled routes, and the tree of modules, controllers and methods | [Inspect an application](/advanced/inspect-application) |
| `app.linked.instance`, `app.injector` | The native router (a [`ChoRouter`](/api/web#symbol-ChoRouter) by default), and the injector | [Choose an HTTP adapter](/adapters/) |
| `await app.close()` | Closes open sockets and disposes the dependencies. Later requests are answered `503` | [Create and serve an HTTP application](/web/application) |

## Listener

Import from `@chojs/web/serve`. The listener runs on Deno, Node.js and Bun.

| API | What it does |
| --- | --- |
| [`await serve(app, options?)`](/api/web-serve#symbol-serve) | Starts a listener and resolves to `{ runtime, hostname, port, close }`. Give it the application: this form also upgrades WebSocket connections on the three runtimes |
| `await serve(app.handler, options?)` | The same listener for a bare request handler. It upgrades no WebSocket on Node.js and Bun, where a `@Ws` route then answers `426` |
| [`bunOptions(app, options?)`](/api/web-serve#symbol-bunOptions) | The `fetch` and `websocket` options for a `Bun.serve` of your own |
| [`nodeUpgrade(app, options?)`](/api/web-serve#symbol-nodeUpgrade) | The listener of the `"upgrade"` event for a `node:http` server of your own |

[`ServeOptions`](/api/web-serve#symbol-ServeOptions): `port` (default `3000`, `0` for a free port), `hostname`, `signal`, `closeTimeout` in milliseconds, and `maxPayload`, the bytes a WebSocket message can hold (default 1 MiB, on Node.js and Bun). Await `server.close()` before `app.close()`. On Cloudflare Workers, export `app.handler` instead: see [Serve an HTTP application on Cloudflare Workers](/guide/cloudflare-workers).

## Declarations

| API | Declares | Read more |
| --- | --- | --- |
| [`@Module`](/api/web#symbol-Module), [`@Controller`](/api/web#symbol-Controller), [`@Injectable`](/api/core#symbol-Injectable), [`token`](/api/core#symbol-token), [`provider`](/api/core#symbol-provider), [`configure`](/api/core#symbol-configure) | Modules, controllers, providers and configured modules. `route` on a module or a controller adds a path segment | [Inject a service into a controller](/di/overview) |
| [`@Get`](/api/web#symbol-Get), `@Post`, `@Put`, `@Patch`, `@Delete`, `@Head`, `@Options` | One HTTP method and a relative route for a handler | [Map methods to URLs](/web/routing) |
| [`@Args(...readers)`](/api/web#symbol-Args) with `Param`, `Query`, `Header`, `Body`, `Form` | The ordered arguments of a handler, followed by the optional context | [Bind request data to method arguments](/web/arguments) |
| [`validate({ onInvalid? })`](/api/web#symbol-validate) | The middleware that runs the validators of the readers | [Validate and transform input](/web/validation) |
| [`@Middlewares(...items)`](/api/web#symbol-Middlewares) | Middleware of a module, a controller or a method | [Run middleware around a route](/web/middlewares) |
| [`@Catch(handler)`](/api/web#symbol-Catch), [`HttpError`](/api/web#symbol-HttpError), `isHttpError` | The error handler of a scope, and the error that answers with a status | [Translate route failures into HTTP responses](/web/error-handling) |
| [`@Sse(route, options?)`](/api/web#symbol-Sse) | A stream of server-sent events. Options: `method`, `keepAlive` | [Send server-sent events](/web/sse) |
| [`@Doc(options)`](/api/web#symbol-Doc) | The description of an operation for OpenAPI | [Describe an HTTP API for tooling](/web/api-docs) |

## WebSocket

A controller has one socket: one `@Ws` method, and at most one method for each event. [Add a WebSocket endpoint](/web/websockets)

| API | Method signature | What it does |
| --- | --- | --- |
| [`@Ws(route)`](/api/web#symbol-Ws) | An ordinary `GET` handler, with `@Args`, `@Middlewares` and `@Catch` | Accepts the upgrade. What it returns is the first message. Throw an `HttpError` to refuse the connection |
| [`@WsOpen()`](/api/web#symbol-WsOpen) | `(socket)` | Runs when the socket is open |
| [`@WsMessage()`](/api/web#symbol-WsMessage) | `(data, socket)`, where `data` is a string or a `Uint8Array` | Runs for each message. What it returns is sent back |
| [`@WsClose()`](/api/web#symbol-WsClose) | `(code, reason, socket)` | Runs once when the socket closes |
| [`ChoWebSocket`](/api/web#symbol-ChoWebSocket) | `send(data)`, `close(code?, reason?)`, `open`, `ctx`, `native` | The socket of one connection. `ctx` is the context of the upgraded request |

A string is sent as text, bytes as a binary message, and any other value as JSON. The Fastify adapter does not upgrade connections.

## Context, results and types

| Surface | Names | Read more |
| --- | --- | --- |
| Request context | [`ChoWebContext`](/api/web#symbol-ChoWebContext): `req`, `url`, `params`, `state`, `native` | [Read the request context](/web/context) |
| Results | A `Response` is sent as it is. Nothing is `204`, a string is text, and an object, an array or a number is JSON. An `@Sse` method returns an async iterable or a `Response` | [Set response status, body and headers](/web/responses) |
| Middleware and error handler types | `ChoWebMiddlewareFn`, `ChoWebMiddleware`, `ChoWebNext`, `ChoWebErrorHandlerFn`, `ChoWebErrorHandler` | [Run middleware around a route](/web/middlewares) |
| Validators | A Standard Schema, or an object with a `parse` method | [Use one schema at the application boundary](/guide/standard-schema) |
| Framework errors | `ChoError`, `isChoError`, `ChoWebErrorCode`, `ChoCoreErrorCode` | [Error codes](/reference/error-codes#chojs-web) |
| Environment | `env`, `envNum`, `envBool`, `setEnv`, `engine` | [Read configuration across runtimes](/guide/environment) |
| Router | [`ChoLinker`](/api/web#symbol-ChoLinker) with `notFound` and `middlewares`, and its `ChoRouter` | [Choose an HTTP adapter](/adapters/) · [Implement an HTTP linker](/adapters/custom) |

## OpenAPI

Import `openApi(app, options)` from `@chojs/openapi` to serve the document and an optional UI. `openApiDocument(app, options)` returns the plain document, and `docsPage(options)` the HTML of a standalone page. [Publish an OpenAPI document](/web/openapi) · [`@chojs/openapi`](/api/openapi)
