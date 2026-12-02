---
description: Forward a GET from a chō route to a fixed upstream origin with fetch, pass on the status and the body, and answer 502 when the upstream fails.
---

# Forward a catalog lookup to an upstream service

An HTTP controller can expose one operation of another service. The method below forwards a GET to a fixed upstream origin, streams the response body and preserves the upstream status.

The sample is a complete file with its own module and listener. It needs only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and does not use that project's `app.ts`. Save it as `proxy.ts`. In the catalog application of the tutorials, this controller **replaces** `Books`: both declare `GET books/:id`, and two handlers for one method and path stop the application with `CHO_WEB_DUPLICATE_ROUTE`.

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, env, Get, Module, Param,
} from "@chojs/web";
import { serve } from "@chojs/web/serve";

const catalogOrigin = env("CATALOG_ORIGIN") ?? "https://catalog.example";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  async find(id: string, ctx: ChoWebContext) {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) {
      return new Response("Invalid book ID", { status: 400 });
    }
    const target = new URL("/v1/books/" + id, catalogOrigin);
    const edition = ctx.url.searchParams.get("edition");
    if (edition !== null) target.searchParams.set("edition", edition);
    let upstream: Response;
    try {
      upstream = await fetch(target, {
        headers: { accept: "application/json" },
        signal: ctx.req.signal,
        redirect: "error",
      });
    } catch (error) {
      if (ctx.req.signal.aborted) throw error;
      return new Response("Catalog unavailable", { status: 502 });
    }
    const headers = new Headers();
    const type = upstream.headers.get("content-type");
    if (type) headers.set("content-type", type);
    return new Response(upstream.body, { status: upstream.status, headers });
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Proxy on http://127.0.0.1:" + server.port + " -> " + catalogOrigin);
```

The origin comes from the `CATALOG_ORIGIN` environment variable, read once with `env` when the file loads. Only the path is built from the request, and only from an ID that passed the pattern.

## A stand-in for the upstream

To try the proxy without a real service, save this second file as `upstream.ts`. It answers `/v1/books/42` and `404` for any other ID, on port `3001`.

```ts
import { Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Controller({ route: "v1/books" })
class Records {
  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    console.log("upstream received", ctx.url.pathname + ctx.url.search);
    return id === "42"
      ? { id, title: "The Odyssey", edition: ctx.url.searchParams.get("edition") }
      : Response.json({ error: "No such record" }, { status: 404 });
  }
}

@Module({ controllers: [Records] })
class CatalogService {}

const app = await ChoWeb.create(CatalogService);
await serve(app, { hostname: "127.0.0.1", port: 3001 });
console.log("Catalog service on http://127.0.0.1:3001");
```

Start it in one terminal:

::: code-group

```sh [Deno]
deno run --allow-net --allow-env upstream.ts
```

```sh [Node.js]
npx tsx upstream.ts
```

```sh [Bun]
bun run upstream.ts
```

:::

and the proxy in a second one, pointed at it:

::: code-group

```sh [Deno]
CATALOG_ORIGIN=http://127.0.0.1:3001 deno run --allow-net --allow-env proxy.ts
```

```sh [Node.js]
CATALOG_ORIGIN=http://127.0.0.1:3001 npx tsx proxy.ts
```

```sh [Bun]
CATALOG_ORIGIN=http://127.0.0.1:3001 bun run proxy.ts
```

:::

```text
Proxy on http://127.0.0.1:3000 -> http://127.0.0.1:3001
```

## Check the boundary

In a third terminal:

```console
$ curl 'http://127.0.0.1:3000/books/42?edition=second&debug=1'
{"id":"42","title":"The Odyssey","edition":"second"}
$ curl -i http://127.0.0.1:3000/books/7
HTTP/1.1 404 Not Found
…
{"error":"No such record"}
$ curl http://127.0.0.1:3000/books/a.b
Invalid book ID
```

The upstream terminal shows what it was asked:

```text
upstream received /v1/books/42?edition=second
upstream received /v1/books/7
```

- **Only the selected query field is forwarded.** `debug=1` did not reach the upstream, and neither did the client's headers: the proxy sends its own `Accept`. If the upstream expects service credentials, read them from configuration in a provider and add them here.
- **The upstream status and body pass through.** The `404` above is the upstream's.
- **A rejected ID never leaves the process.** `a.b` was answered `400` and is not in the upstream's log.
- **The body passes through as a stream.** The proxy owns the outgoing headers. Leaving out the upstream's `Content-Length` and `Content-Encoding` avoids describing a representation that `fetch` may already have decoded.

Now stop the upstream with Ctrl+C and ask again:

```console
$ curl -i http://127.0.0.1:3000/books/42
HTTP/1.1 502 Bad Gateway
…
Catalog unavailable
```

A connection failure or an unexpected redirect (`redirect: "error"`) becomes `502`.

## Cancellation and larger routes

`signal: ctx.req.signal` ties the outbound request to the incoming one: when the caller disconnects during a slow lookup, the `fetch` is aborted and the upstream can stop too. The `catch` rethrows in that case, because there is no one left to answer.

For a route that also accepts a request body, decide which media types, methods and size limit it supports before forwarding the stream. [Bind request data to method arguments](/web/arguments) · [Built-in middleware (`@chojs/vendor-cho`)](/adapters/middlewares)
