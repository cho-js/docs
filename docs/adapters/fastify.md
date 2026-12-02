---
description: Register the routes of a chō web application on Fastify with FastifyLinker, on Node.js, and use Fastify plugins, hooks and its native listener.
---

# Serve chō routes with Fastify

Use Fastify when the service depends on Fastify plugins, hooks or its native server. `@chojs/vendor-fastify` is the **adapter**: the package that supplies [`FastifyLinker`](/api/vendor-fastify#symbol-FastifyLinker), the linker that registers chō's compiled routes on a Fastify application. Fastify then does the matching and holds the HTTP server. Handlers, middleware, error handlers and response conversion stay those of chō.

**The adapter runs on Node.js only.** On Deno, Bun and edge runtimes use the [built-in router](/adapters/cho) or [Hono](/adapters/hono).

## Install

This page builds on the `app.ts` of [Serve a book as JSON](/web/quick-start), in its Node.js project.

```sh
npx jsr add @chojs/vendor-fastify
npm install fastify
```

The adapter brings Fastify with it. The second line makes Fastify a dependency of your own, which the samples below need because they import `fastify` to create the instance themselves.

## Start the native listener

Replace `main.ts` with:

```ts
import Fastify from "fastify";
import { ChoWeb } from "@chojs/web";
import { FastifyLinker } from "@chojs/vendor-fastify";
import { Library } from "./app.ts";

const native = Fastify({ logger: true });
const app = await ChoWeb.create(Library, {
  prefix: "api",
  linker: new FastifyLinker(native),
});

try {
  await native.listen({ port: 3000, host: "127.0.0.1" });
} catch (error) {
  await native.close();
  await app.close();
  throw error;
}
```

```sh
npx tsx main.ts
```

Fastify's logger writes one JSON line when it listens. In a second terminal:

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

The first terminal then shows the request, shortened here:

```text
{"level":30,…,"msg":"Server listening at http://127.0.0.1:3000"}
{"level":30,…,"reqId":"req-1","req":{"method":"GET","url":"/api/books/42",…},"msg":"incoming request"}
{"level":30,…,"reqId":"req-1","res":{"statusCode":200},"responseTime":17.5,"msg":"request completed"}
```

Serve with Fastify's own `listen`, not with `serve(app)`: Fastify holds the server. For shutdown, close `native` first so that no request is running, then `app`. chō registers its routes in a Fastify plugin in which Fastify parses no body, so the request body reaches `ctx.req` untouched.

## Using Fastify options, plugins and hooks

Fastify plugins and hooks are written for Fastify's request and reply. There are two places for them.

- **On every route.** Configure plugins and hooks on `native` before passing it to the linker. Set its not-found handler and its error handler there too.
- **On one feature module, controller or method.** Wrap a hook with [`fromFastify`](/api/vendor-fastify#symbol-fromFastify) and pass the result to [`@Middlewares`](/api/web#symbol-Middlewares). A hook is a step before the handler, such as a pre-handler check; it cannot change the handler's response. For that, and for plugins that are not hooks (`@fastify/cors`, `@fastify/helmet`), register the plugin on `native`.

Handlers, middleware and error handlers receive a [`ChoWebContext`](/api/web#symbol-ChoWebContext) with a standard `Request` built from Fastify's. Fastify's request and reply are its `native` property: narrow `ctx.native` to [`FastifyNative`](/api/vendor-fastify#symbol-FastifyNative) for what only Fastify can do, such as `request.ip`. A handler that uses it runs on this adapter only. Read the body of a chō route from `ctx.req`; `request.body` is not set.

The middlewares of `@chojs/vendor-cho` are plain chō middleware and run on this adapter through `@Middlewares` without a wrapper. [Built-in middleware (`@chojs/vendor-cho`)](/adapters/middlewares)

## Adapt a request hook

For a route that requires a particular media type, run a hook before chō reads the body. The sample uses Fastify's request headers and answers with its reply object. It also has a handler that reads `request.ip` through `ctx.native`, and a not-found handler on the Fastify instance. It is a complete file and does not use `app.ts`. Save it as `fastify-hook.ts`.

```ts
import Fastify from "fastify";
import {
  ChoWeb, type ChoWebContext, Controller, Get, Middlewares, Module, Post,
} from "@chojs/web";
import { type FastifyNative, FastifyLinker, fromFastify } from "@chojs/vendor-fastify";

@Controller()
class Imports {
  @Middlewares(fromFastify(async (request, reply) => {
    const type = request.headers["content-type"]?.split(";")[0]?.trim();
    if (type !== "application/json") {
      return reply.code(415).send({ error: "Use application/json" });
    }
  }))
  @Post("imports")
  create() { return { accepted: true }; }

  @Get("ip")
  ip(ctx: ChoWebContext) {
    return { ip: (ctx.native as FastifyNative).request.ip };
  }
}

@Module({ controllers: [Imports] })
class Library {}

const native = Fastify();
native.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: "Unknown route" }));
const app = await ChoWeb.create(Library, { linker: new FastifyLinker(native) });

const send = async (method: "GET" | "POST", url: string, type?: string) => {
  const result = type
    ? await native.inject({ method, url, headers: { "content-type": type }, payload: "{}" })
    : await native.inject({ method, url });
  console.log(method, url, type ?? "", "->", result.statusCode, result.body);
};
await send("POST", "/imports", "text/plain");
await send("POST", "/imports", "application/json");
await send("GET", "/ip");
await send("GET", "/nowhere");

const response = await app.handler(new Request("http://library/ip"));
console.log("app.handler ->", response.status, await response.text());

await native.close();
await app.close();
```

```sh
npx tsx fastify-hook.ts
```

```text
POST /imports text/plain -> 415 {"error":"Use application/json"}
POST /imports application/json -> 200 {"accepted":true}
GET /ip  -> 200 {"ip":"127.0.0.1"}
GET /nowhere  -> 404 {"error":"Unknown route"}
app.handler -> 200 {"ip":"127.0.0.1"}
```

The `text/plain` request received `415` without `create` being called; the JSON one reached the controller. A check that should also run on other routers reads `ctx.req.headers` in a chō middleware instead.

| In the hook | What happens |
| --- | --- |
| Its promise resolves, or it calls `done()` | The rest of the chō chain runs |
| `reply.send()`, `reply.redirect()` | The hook answered: the rest of the chain does not run. The chō middlewares around it see the status and headers and cannot change them |
| It throws, rejects or calls `done(error)` | The error goes to the chō error handlers, then to Fastify's |

## Test without a socket

The sample above uses both ways to send a request without a port:

- `native.inject({ method, url })` is Fastify's own interface, with Fastify's result object.
- `app.handler(new Request(…))` takes and returns Fetch objects, as on the other linkers. On this adapter it goes through `inject` as well.

Both read the request body and the response body whole. An `@Sse` stream is collected until it ends, so only a finite one can be tested this way. Use the native listener to verify downloads, open event streams and client disconnects. Give each application its own linker and Fastify instance.

## Register before the instance becomes ready

Fastify registers the routes when it becomes ready: on `listen()`, on `ready()`, on `inject()` and on the first call of `app.handler`. Register native plugins and hooks, and call `openApi`, `devRoutes` or `app.mount`, before that moment. Afterwards `app.mount` throws `CHO_FASTIFY_MOUNT_TOO_LATE`.

## Behavior that differs from the built-in router

| Topic | On Fastify |
| --- | --- |
| Matching order | A static path wins over a parameter wherever they are declared: `featured` wins over `:id` |
| Path parameters | Decoded by Fastify, which answers `400` to a path that cannot be decoded |
| Unmatched requests | Answered by Fastify's not-found handler |
| An error with no `@Catch` and no `onError` | Goes to Fastify's error handler: `500`, logged when the logger is enabled |
| Client disconnects | `ctx.req.signal` is aborted when the connection closes before the response is sent |
| WebSockets | Not supported. A `@Ws` route is refused when the application is created. [Add a WebSocket endpoint](/web/websockets) |

## Errors

Each is a `ChoError` with a stable `code`; match it with [`isChoError`](/api/core#symbol-isChoError).

| Code | Thrown when | Where |
| --- | --- | --- |
| `CHO_FASTIFY_ALREADY_LINKED` | One `FastifyLinker` is given to a second `ChoWeb.create` | At creation |
| `CHO_FASTIFY_NO_SOCKET` | The application has a `@Ws` route | At creation |
| `CHO_FASTIFY_MOUNT_TOO_LATE` | A route is mounted once Fastify is ready | From `app.mount` |
| `CHO_FASTIFY_WRONG_ADAPTER` | A middleware made with `fromFastify` runs in an application created with another linker | During the request: it goes to the route's error handlers |
| `CHO_FASTIFY_HOOK_FAILED` | A hook throws or rejects with no error value | During the request: it goes to the route's error handlers |

An error that a hook supplies itself is passed on as it is. The [Fastify adapter specification](https://github.com/cho-js/cho/blob/main/vendor/fastify/specs.md) has every rule.
