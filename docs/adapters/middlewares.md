---
description: The ten middlewares of @chojs/vendor-cho, from cors and bodyLimit to bearerAuth and compress, with their options, scopes and error codes.
---

# Built-in middleware (`@chojs/vendor-cho`)

`@chojs/vendor-cho` supplies the middleware an HTTP library would bring, written against the standard `Request` and `Response`. Each is a function that returns a chō middleware `(ctx, next)`.

| Middleware | For |
| --- | --- |
| [`cors`](#cors) | Cross-origin requests from browsers |
| [`bodyLimit`](#bodylimit) | Refusing a request body over a size |
| [`secureHeaders`](#secureheaders) | The response headers browsers use to protect a site |
| [`logger`](#logger) | One line for each request |
| [`timeout`](#timeout) | Answering a request that takes too long |
| [`requestId`](#requestid) | An ID for each request, to follow it in the logs |
| [`etag`](#etag) | `ETag`, and `304 Not Modified` |
| [`basicAuth`](#basicauth) | A name and a password, with HTTP Basic authentication |
| [`bearerAuth`](#bearerauth) | A token, as `Authorization: Bearer` |
| [`compress`](#compress) | Compressing the body of a response |

## Install

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-cho
```

```sh [Node.js]
npx jsr add @chojs/vendor-cho
```

```sh [Bun]
bunx jsr add @chojs/vendor-cho
```

:::

## Set the scope and order {#scope-and-order}

A middleware of this package goes in one of two places.

| Scope | Where | Runs for | Works with |
| --- | --- | --- | --- |
| **Router middleware** | `new ChoLinker({ middlewares: [...] })` | Every request, the ones no route matches included | The built-in router |
| **Route middleware** | [`@Middlewares`](/api/web#symbol-Middlewares) on a feature module, a controller or a method | Requests that match those routes | The built-in router, Hono and Fastify |

They are plain chō middleware, so on [Hono](/adapters/hono) and [Fastify](/adapters/fastify) they run when declared with `@Middlewares`. For every request on those routers, use the router's own middleware or plugins. [Run middleware around a route](/web/middlewares) explains the route scope.

The first middleware in a list is the outermost. The sample puts five on the router and one on a controller. It is a complete file that needs `@chojs/web` and `@chojs/vendor-cho`, and does not use the `app.ts` of the tutorials. Save it as `vendor.ts`.

```ts
import {
  Args, Body, ChoLinker, ChoWeb, type ChoWebContext, Controller, Get, isChoError, Middlewares,
  Module, Post,
} from "@chojs/web";
import {
  basicAuth, bearerAuth, bodyLimit, cors, logger, REQUEST_ID, requestId, secureHeaders,
} from "@chojs/vendor-cho";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured(ctx: ChoWebContext) {
    return { id: "42", request: ctx.state.get(REQUEST_ID) };
  }

  @Post("")
  @Args(Body("title"))
  create(title: unknown) { return { title }; }
}

@Middlewares(bearerAuth({ token: "desk-token" })) // these routes only
@Controller({ route: "loans" })
class Loans {
  @Get("")
  list() { return []; }
}

@Module({ controllers: [Books, Loans] })
class Library {}

const app = await ChoWeb.create(Library, {
  linker: new ChoLinker({
    middlewares: [ // every request, in this order: the first is the outermost
      logger({ format: ({ method, path, status }) => `log: ${method} ${path} ${status}` }),
      requestId(),
      cors({ origin: "https://catalog.example" }),
      secureHeaders(),
      bodyLimit({ maxSize: 64 }),
    ],
  }),
});

const send = async (label: string, request: Request, ...headers: string[]) => {
  const response = await app.handler(request);
  const seen = headers.map((name) => name + "=" + response.headers.get(name));
  console.log(label, "->", response.status, await response.text(), seen.join(" "));
};
const origin = { origin: "https://catalog.example" };

await send("preflight", new Request("http://library/no/such/path", {
  method: "OPTIONS",
  headers: { ...origin, "access-control-request-method": "POST" },
}), "access-control-allow-origin", "access-control-allow-methods");
await send("read", new Request("http://library/books/featured", {
  headers: { ...origin, "x-request-id": "desk-7" },
}), "x-request-id", "access-control-allow-origin", "x-frame-options", "vary");
const large = JSON.stringify({ title: "A".repeat(100) });
await send("large", new Request("http://library/books", {
  method: "POST",
  headers: { "content-length": String(large.length) },
  body: large,
}));
await send("no token", new Request("http://library/loans"), "www-authenticate");
await send("token", new Request("http://library/loans", {
  headers: { authorization: "Bearer desk-token" },
}));

for (const make of [() => cors({ credentials: true }), () => basicAuth({ username: "desk", password: "" })]) {
  try {
    make();
  } catch (error) {
    if (!isChoError(error)) throw error;
    console.log(error.code + ": " + error.message);
  }
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env vendor.ts
```

```sh [Node.js]
npx tsx vendor.ts
```

```sh [Bun]
bun run vendor.ts
```

:::

```text
log: OPTIONS /no/such/path 204
preflight -> 204  access-control-allow-origin=https://catalog.example access-control-allow-methods=GET, HEAD, PUT, POST, DELETE, PATCH
log: GET /books/featured 200
read -> 200 {"id":"42","request":"desk-7"} x-request-id=desk-7 access-control-allow-origin=https://catalog.example x-frame-options=SAMEORIGIN vary=Origin
log: POST /books 413
large -> 413 Payload Too Large 
log: GET /loans 401
no token -> 401 Unauthorized www-authenticate=Bearer
log: GET /loans 200
token -> 200 [] 
CHO_VENDOR_INVALID_OPTION: cors(): credentials needs an origin that is not "*": list the origins that may send credentials, or give a function
CHO_VENDOR_INVALID_OPTION: basicAuth(): the username and the password must not be empty
```

What the lines show:

- **`preflight`**: `cors` on the router answered an `OPTIONS` request for a path no route declares. `logger`, placed first, saw it.
- **`read`**: `requestId` kept the ID the client sent, the handler read it from `ctx.state`, and the response carries the headers of `cors` and `secureHeaders`.
- **`large`**: `bodyLimit` refused a 112-byte body before the handler ran.
- **`no token`** and **`token`**: `bearerAuth` guards the `Loans` controller only.
- The last two lines are option mistakes, thrown when the middleware is made.

What a router middleware puts in `ctx.state`, such as the request ID or the authenticated user, is there for the middleware and the handler of the route.

## `cors` {#cors}

Cross-Origin Resource Sharing lets a page of another origin call the application from a browser.

```ts
cors({
  origin: ["https://example.com", "https://admin.example.com"],
  credentials: true,
  maxAge: 600,
});
```

| Option | Default | Use |
| --- | --- | --- |
| `origin` | `"*"` | The origins allowed: `"*"`, a string, a list, or a function `(origin, ctx)` that returns `true` (it can be `async`) |
| `methods` | `GET`, `HEAD`, `PUT`, `POST`, `DELETE`, `PATCH` | The methods a cross-origin request may use |
| `allowedHeaders` | the headers the preflight request asks for | The request headers a cross-origin request may send |
| `exposedHeaders` | none | The response headers a script may read |
| `credentials` | `false` | Whether requests may be sent with cookies or authorization. It needs an `origin` that is not `"*"` |
| `maxAge` | not sent | For how long, in seconds, a browser may keep the answer to a preflight |

What it does:

- **A preflight request** (an `OPTIONS` request with `Access-Control-Request-Method`) is answered `204` by the middleware itself. The handler does not run.
- **Any other request** runs as usual, and the CORS headers are added to its response.
- A request without an `Origin` header runs and gets no CORS header. A request from an origin that is not allowed runs too, and gets none either: the browser is what refuses to give the response to the page.
- **`credentials: true` needs an `origin` that is not `"*"`.** `cors({ credentials: true })` throws `CHO_VENDOR_INVALID_OPTION` when the middleware is made, as the sample shows. A browser refuses `*` with credentials, and naming the origin of every request instead would let any site read the answers with the user's cookies. List the origins, or give a function.
- `Vary: Origin` is added whenever `origin` is not `"*"`, to every response, the one to a request without an `Origin` header included. A cache then keeps the answers apart.

**Put it on the router.** A browser sends a preflight request to the path of the real request, with the method `OPTIONS`. A route middleware only runs for a request that matches a route, so there it answers preflight requests only where an [`@Options`](/api/web#symbol-Options) route exists. On the router it answers them for every path.

## `bodyLimit` {#bodylimit}

Refuses a request whose body is larger than a limit, with `413 Payload Too Large`. A server on the standard `Request` has no limit of its own: without it, a handler that reads the body reads all of it.

```ts
bodyLimit({ maxSize: 1024 * 1024 }); // 1 MB
```

| Option | Default | Use |
| --- | --- | --- |
| `maxSize` | required | The largest body, in bytes |
| `onExceeded` | `413`, `Payload Too Large` | A function `(ctx)` that answers instead |

- A request that declares its size (`Content-Length`) over the limit is refused at once, and nothing is read.
- A request that does not declare it (a chunked body) is counted while it is read. When it passes the limit, reading it fails in the handler with a `ChoError` whose code is `CHO_VENDOR_BODY_TOO_LARGE`, and the request is answered `413` whatever the rest of the chain made of that error.
- Put a larger limit on one handler with `@Middlewares`, such as an upload. [Accept a multipart file upload](/recipes/uploads)

## `secureHeaders` {#secureheaders}

Adds the response headers browsers use to protect a site.

```ts
secureHeaders({
  "content-security-policy": "default-src 'self'",
  "x-frame-options": "DENY",
  "strict-transport-security": false, // leave this default out
});
```

| Header | Default |
| --- | --- |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Origin-Agent-Cluster` | `?1` |
| `Referrer-Policy` | `no-referrer` |
| `Strict-Transport-Security` | `max-age=15552000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `X-DNS-Prefetch-Control` | `off` |
| `X-Download-Options` | `noopen` |
| `X-Frame-Options` | `SAMEORIGIN` |
| `X-Permitted-Cross-Domain-Policies` | `none` |
| `X-XSS-Protection` | `0` |

The options are headers by name: a string sets one (a default or any other), `false` leaves a default out. A header the response already has is kept. There is no `Content-Security-Policy` by default.

## `logger` {#logger}

Writes one line for each request, when it is done: `GET /books/42 200 3ms`. The query string is left out. A request that fails is logged too (`GET /books/42 failed 3ms`), and its error goes on.

```ts
logger({
  log: (line) => log.info(line), // default: console.log
  format: ({ method, path, status, ms }) =>
    JSON.stringify({ method, path, status, ms }),
});
```

`format` receives `method`, `path`, `status` (`undefined` when the request failed), `ms`, `error` and the context.

## `timeout` {#timeout}

Answers `504 Gateway Timeout` when the rest of the chain takes longer than a limit.

```ts
timeout({ ms: 5000 });
```

| Option | Default | Use |
| --- | --- | --- |
| `ms` | required | The limit, in milliseconds |
| `onTimeout` | `504`, `Gateway Timeout` | A function `(ctx)` that answers instead |

The request is answered at the limit, but what was running is not stopped: JavaScript has no way to stop it. Its result, or its error, is dropped.

## `requestId` {#requestid}

Gives every request an ID. It is the one the request came with (the `x-request-id` header) when that is a short, safe string: up to 255 letters, digits and `_ - . = + / :`. Otherwise it is a new UUID. It is kept in `ctx.state` and sent back on the response.

```ts
import { REQUEST_ID, requestId } from "@chojs/vendor-cho";

requestId(); // or requestId({ header: "x-trace-id", generate: (ctx) => … })

// later, in a middleware or a handler
ctx.state.get(REQUEST_ID);
```

## `etag` {#etag}

Tags each response with a hash of its body (`ETag`), and answers `304 Not Modified`, without the body, to a request that already has that tag (`If-None-Match`).

```ts
etag(); // or etag({ weak: true })
```

- It applies to `GET` and `HEAD` requests answered `200`.
- The body is read whole to be hashed: keep it off the routes that stream.
- A stream of server-sent events (an [`@Sse`](/api/web#symbol-Sse) handler) is passed on as it is: its body is not read.
- A response that already has an `ETag` keeps it.

## `basicAuth` {#basicauth}

Asks for a name and a password, with HTTP Basic authentication. Anything else is answered `401`, with the `WWW-Authenticate` header that makes a browser ask for them. Use it over HTTPS only.

```ts
basicAuth({ username: "ada", password: "secret" });

basicAuth({
  realm: "Admin",
  verify: async (username, password, ctx) => {
    const user = await users.login(username, password);
    if (user) ctx.state.set("user", user);
    return user !== undefined;
  },
});
```

| Option | Default | Use |
| --- | --- | --- |
| `username`, `password` | required without `verify` | The single accepted user. They are compared in constant time |
| `verify` | none | A function `(username, password, ctx)` that returns whether to accept, in place of the pair. It can be `async` |
| `realm` | `Secure Area` | The name in the challenge, `WWW-Authenticate: Basic realm="…"`, which a browser shows in its prompt |

**An empty `username` or `password` throws** `CHO_VENDOR_INVALID_OPTION` when the middleware is made, as the last line of the sample shows. This is what an unset environment variable gives when the password is read with `env("ADMIN_PASSWORD") ?? ""`: the application stops at startup and does not serve with an empty password.

## `bearerAuth` {#bearerauth}

Asks for a token, sent as `Authorization: Bearer <token>`. A request without the header is answered `401` with `WWW-Authenticate: Bearer`; one with a token that is not accepted, `401` with `error="invalid_token"`.

```ts
bearerAuth({ token: "s3cret" }); // or a list of tokens

bearerAuth({
  verify: async (token, ctx) => {
    const claims = await tokens.verify(token); // a JWT, say
    if (claims) ctx.state.set("claims", claims);
    return claims !== undefined;
  },
});
```

## `compress` {#compress}

Compresses the body of a response, with `gzip` or `deflate`, for a client that accepts it.

```ts
compress(); // or compress({ threshold: 4096 })
```

- A response can be compressed when its body is a text type (text, JSON, XML, JavaScript, SVG), is not compressed already, does not say `Cache-Control: no-transform`, and does not declare a length smaller than `threshold` (1024 bytes by default).
- Media-type parameters are ignored in that test: `application/ld+json; charset=utf-8` qualifies.
- **A part of a body is never compressed:** a `206` response, or one with a `Content-Range` header, is passed on as it is.
- A stream of server-sent events (an `@Sse` handler) is never compressed: its events go out as they come.
- **`Vary: Accept-Encoding` is added to every response that can be compressed,** also for the client that gets it uncompressed, so that a cache keeps the two apart.
- **A strong `ETag` becomes a weak one only when the body is compressed.** An uncompressed response keeps its tag.
- The body is compressed as a stream, so a streamed response stays streamed.
- It uses the standard `CompressionStream`; on a runtime without it, the middleware changes nothing. There is no Brotli.

## Errors {#errors}

| Code | Thrown when | Where |
| --- | --- | --- |
| `CHO_VENDOR_INVALID_OPTION` | An option of a middleware is wrong: `cors({ credentials: true })`, an empty password of `basicAuth`, a `maxSize` that is not a whole number of bytes | When the middleware is made, so before the application serves |
| `CHO_VENDOR_BODY_TOO_LARGE` | A body without a declared length passes the limit of `bodyLimit` | In the handler, where the body is read. The middleware answers `413` |

Both are a `ChoError`; match the code with [`isChoError`](/api/core#symbol-isChoError). A middleware that refuses a request returns a `Response` (`401`, `413`, `504`): nothing is thrown, and no error handler is called.

The [specification of `@chojs/vendor-cho`](https://github.com/cho-js/cho/blob/main/vendor/cho/specs.md) has every rule of each middleware.
