---
description: Stop a chō HTTP server on SIGINT or SIGTERM by draining active requests with server.close() before app.close() releases the providers.
---

# Drain HTTP requests before releasing resources

The HTTP listener manages client connections. The application's injector manages the lifetime of the providers it created, such as a database pool. Stop the listener first, so that a request still using a store can complete before the store closes.

## Install a shutdown handler

The sample is a complete file with its own module and listener. It needs only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and does not use that project's `app.ts`. Save it as `shutdown.ts`. The entry point runs unchanged on Deno, Node.js and Bun: `node:process` is available on the three. It handles both Ctrl+C (`SIGINT`) and a service manager's termination signal (`SIGTERM`). The `Store` provider and the slow route are there to make the order visible.

```ts
import process from "node:process";
import { ChoWeb, Controller, Get, Injectable, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Injectable()
class Store {
  open = true;
  read() {
    if (!this.open) throw new Error("the store is closed");
    return { id: "42", title: "The Odyssey" };
  }
  [Symbol.asyncDispose]() {
    this.open = false;
    console.log("store closed");
    return Promise.resolve();
  }
}

@Controller({ route: "books", dependencies: [Store] })
class Books {
  constructor(readonly store: Store) {}

  @Get("slow")
  async slow() {
    await new Promise((resolve) => setTimeout(resolve, 3000)); // a long lookup
    return this.store.read(); // still needs the store
  }
}

@Module({ providers: [Store], controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000, closeTimeout: 10_000 });
console.log("Listening on http://127.0.0.1:" + server.port);
let closing: Promise<void> | undefined;

async function shutdown() {
  console.log("draining");
  try {
    await server.close(); // 1. no new request, and the active ones finish
  } finally {
    await app.close(); //    2. then the providers are disposed of
  }
  console.log("stopped");
}

function stop() {
  closing ??= shutdown().catch((error) => {
    console.error("Shutdown failed", error);
    process.exitCode = 1;
  });
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env shutdown.ts
```

```sh [Node.js]
npx tsx shutdown.ts
```

```sh [Bun]
bun run shutdown.ts
```

:::

## Try it: stop the process during a request

In a second terminal, start the slow request. Within three seconds, press Ctrl+C in the first terminal.

```console
$ curl http://127.0.0.1:3000/books/slow
{"id":"42","title":"The Odyssey"}
```

The request completes, and the first terminal shows the order:

```text
Listening on http://127.0.0.1:3000
draining
store closed
stopped
```

`store closed` comes after the response: `server.close()` waited for the active request, and only then did `app.close()` dispose of the store. With the two calls in the other order, the slow request would have found the store closed. The process then exits by itself, because nothing is left open.

A new request sent during the drain is not served: Deno answers it `503`, and on Node.js and Bun the connection is refused.

## Choose a drain timeout

`closeTimeout` is the time in milliseconds the server gives active requests before it cuts the connections that are still open. Without it, `server.close()` waits for as long as a request runs, and an open event stream keeps it pending for ever. Choose it from your longest expected request, and keep it below the termination deadline of your host, leaving time for `app.close()`: a supervisor that kills the process first skips the disposal.

For long-lived connections, have the handler observe `ctx.req.signal` and release subscriptions or cursors when the client disconnects.

## Other listeners

With Fastify there is no `serve`: await `app.linked.instance.close()` to stop its native listener, then `app.close()`. If a message consumer borrows the web application's injector, close it and wait for its active deliveries before calling `app.close()`. [Dependency initialization and disposal](/di/lifecycle) · [Share a store between HTTP and messages](/message/with-web)
