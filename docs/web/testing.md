---
description: Test a chō HTTP application without a port by sending a Request to app.handler, with node:test on Deno, Node.js and Bun.
---

# Test an HTTP application in memory

Send a standard `Request` directly to `app.handler`. This exercises routing, middleware, argument validation, dependency injection and response conversion. The test can inspect the same status, headers and body a network client would receive.

The tests on this page use `node:test` and `node:assert/strict`, which Deno, Node.js and Bun all run. They build on the `app.ts` and `catalog.ts` of [Build a writable book catalog](/web/example).

## Test a write followed by a read

Save this file as `catalog_test.ts` beside `app.ts`.

<<< @/examples/catalog/catalog_test.ts

::: code-group

```sh [Deno]
deno test catalog_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts
```

```sh [Bun]
bun test catalog_test.ts
```

:::

Each runner reports one passing test. On Deno:

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)

ok | 1 passed | 0 failed (12ms)
```

The test reads the resource through the URL returned by the server. A broken `Location` therefore fails the test even when the store inserted the book. A response body can be read once, so the test keeps the parsed value. A fresh application per test keeps data isolated, and `app.close()` in `finally` releases its providers when an assertion fails.

## Replace an external dependency

To substitute a store or an API client, override the provider registered for its token when creating the application. Here, the override factory returns a catalog that already contains one book. The controller still requests `Catalog` and receives that fixture. Save this file as `fixture_test.ts` beside `app.ts`.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library } from "./app.ts";
import { Catalog } from "./catalog.ts";

test("a book of the fixture is found, another is not", async () => {
  const fixture = new Catalog();
  const book = fixture.add("The Iliad");
  const app = await ChoWeb.create(Library, {
    prefix: "api",
    overrides: [provider({ provide: Catalog, factory: () => fixture })],
  });
  try {
    const found = await app.handler(new Request("http://library/api/books/" + book.id));
    assert.equal(found.status, 200);
    assert.deepEqual(await found.json(), book);

    const missing = await app.handler(new Request("http://library/api/books/missing"));
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: "Book not found" });
  } finally {
    await app.close();
  }
});
```

Run both files together:

::: code-group

```sh [Deno]
deno test catalog_test.ts fixture_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts fixture_test.ts
```

```sh [Bun]
bun test catalog_test.ts fixture_test.ts
```

:::

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)
running 1 test from ./fixture_test.ts
a book of the fixture is found, another is not ... ok (10ms)

ok | 2 passed | 0 failed (53ms)
```

`overrides` replaces a provider anywhere in the module graph, so the test needs no test-only module.

## Select the test boundary

| To check | Use |
| --- | --- |
| Routes, middleware, validation, error handlers, the not-found answer | `app.handler`, as above. It goes through the router the application was created with |
| A WebSocket route | `app.upgrade(request)` with a recording connection: [Add a WebSocket endpoint](/web/websockets#test-a-socket-without-a-connection) |
| A finite event stream | `app.handler`, then read the body as text: [Send server-sent events](/web/sse#test-individual-events) |
| Fastify plugins and hooks | Fastify's `inject`: [Serve chō routes with Fastify](/adapters/fastify#test-without-a-socket) |
| Client disconnects, connection draining, an open event stream | A listening server on port `0`: [Drain HTTP requests before releasing resources](/recipes/shutdown) |

To see why a request did not reach the method you expected, run the test with `CHO_DEBUGLOG=cho:web` in the environment (on Deno, add `--allow-env` to `deno test`): chō then logs every registered route and each route error to stderr. [Trace routing, injection and delivery](/reference/debugging)
