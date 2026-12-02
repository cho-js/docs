---
description: Define one route with @chojs/web, serve it on Deno, Node.js or Bun, and check the response with curl and in memory.
---

# Serve a book as JSON

Build a read-only endpoint at `GET /api/books/:id`. You will define a route, start the server and send a request. Begin in a project directory: [Set up a chō project](/guide/getting-started) creates one for each runtime. The one package this tutorial needs is `@chojs/web`:

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
```

```sh [Node.js]
npx jsr add @chojs/web
```

```sh [Bun]
bunx jsr add @chojs/web
```

:::

On Node.js the project must also be an ES module (`"type": "module"` in `package.json`) and have `tsx` installed, as the setup page does: the entry points on this site use top-level `await`, and `tsx` runs the TypeScript decorators.

## 1. Define the application

Save this file as `app.ts`.

<<< @/examples/web/app.ts

1. `@Controller({ route: "books" })` supplies the path segment shared by the controller's methods.
2. `@Get(":id")` matches one more segment. `@Args(Param("id"))` reads its decoded value into the first parameter of `find`. The URL `/api/books/42` therefore supplies the string `"42"`.
3. `return { id, title: "The Odyssey" }` supplies the response body. chō serializes the object and sets the JSON content type.
4. `@Module` registers the controller. `ChoWeb.create(Library, { prefix: "api" })` compiles its routes under the common prefix.

## 2. Start a local server

Save this file beside it as `main.ts`. Keeping the listener in a separate file lets a test import `app.ts` directly.

<<< @/examples/web/main.ts

`await createApp()` finishes initialization before the process opens a port. `serve(app, …)` forwards incoming requests to the application's handler, the same function used in memory below. The returned server exposes the listening port.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

Each prints `Library listening on http://127.0.0.1:3000`. On Deno, `--allow-env` is needed because chō reads the `CHO_DEBUG` and `CHO_DEBUGLOG` variables when it creates the application; without the flag Deno stops and asks for the permission.

## 3. Check the route

In a second terminal, run:

```console
$ curl -i http://127.0.0.1:3000/api/books/42
HTTP/1.1 200 OK
content-type: application/json
content-length: 33

{"id":"42","title":"The Odyssey"}
```

This is Deno's output, without its `date` line. The status line and the body are the same on Node.js and Bun; the header lines differ by runtime (Node.js sends `Transfer-Encoding: chunked` in place of a length, for example). Request `/books/42`, without the application prefix, to see the router's `404 Not Found`. Stop the server with Ctrl+C.

## 4. Send the same request in memory

`app.handler` takes a standard `Request` and returns a `Response`, so the route can be checked without a port. Save this file as `check.ts` beside `app.ts`.

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  const response = await app.handler(new Request("http://library/api/books/42"));
  console.log(response.status, await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

```text
200 {"id":"42","title":"The Odyssey"}
```

## Try it: move every route at once

In `app.ts`, change `prefix: "api"` to `prefix: "v2"`, restart the server and run:

```console
$ curl http://127.0.0.1:3000/v2/books/42
{"id":"42","title":"The Odyssey"}
$ curl http://127.0.0.1:3000/api/books/42
Not Found
```

The prefix belongs to the application, so every controller moves together. To move only the books endpoints, change the controller's `route` instead. Set the prefix back to `api` before the next page.

## Next

- [Build a writable book catalog](/web/example) adds a store and a `POST` route to this application.
- [Test an HTTP application in memory](/web/testing) turns the check above into a test.
- [Serve an HTTP application on Cloudflare Workers](/guide/cloudflare-workers) exports the same handler as a Worker.
