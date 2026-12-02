---
description: Give an HTTP controller and a message subscriber the same service instances with ChoMessage.from, and close a listener and a consumer in order.
---

# Share a store between HTTP and messages

An HTTP controller and a message subscriber can use the same inventory instance. Create the web application first and pass its injector to `ChoMessage.from`. An update made by the subscriber is then visible to the HTTP handler.

## Run both entry points in one process

In a [project set up for your runtime](/guide/getting-started), add the two packages.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message
```

:::

Save the following as `main.ts`. It needs no broker and no port: it delivers one message and sends one HTTP request in memory.

<<< @/examples/shared/app.ts

1. `providers: [Inventory]` registers one inventory in `Library`. Both controllers name it in their constructor dependencies.
2. `ChoWeb.create(Library)` initializes that inventory. `ChoMessage.from(web.injector)` resolves the message controller against the same declaration.
3. `messages.handle` awaits the insertion of `copy-17`. The subsequent `web.handler` call reads that key from the shared set.
4. The inner `finally` closes message intake. The outer `finally` closes the web application that owns the shared instances.

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```json
{"received":true}
```

On Deno, `--allow-env` lets chō read its two debug variables without a permission prompt. Repeating the same shipment key leaves the set unchanged.

## Try it: two stores by mistake

In `main.ts`, replace `ChoMessage.from(web.injector)` with `ChoMessage.create(Library)` and run it again.

```json
{"received":false}
```

`create` builds a second injector with its own `Inventory`. The subscriber added the key to that one, and the HTTP handler read the first. Put `ChoMessage.from(web.injector)` back.

## Scope middleware to its transport

Keep HTTP and message controllers separate. In a module that declares both kinds, place transport-specific [`@Middlewares`](/api/message#symbol-Middlewares) and [`@Catch`](/api/message#symbol-Catch) on the controllers or methods. A module-level declaration is visible to both pipelines, whose contexts and results differ.

## Who owns the injector

Configure provider overrides on `ChoWeb.create`. `ChoMessage.from` borrows the injector and accepts its own `prefix`, `linker` and `onError`. Giving it `overrides` is rejected with `CHO_CORE_UNKNOWN_OPTION`. Closing the consumer drains its deliveries and leaves the shared dependencies available to the owner.

## Run a listener and a consumer together

A deployed service listens on a port and consumes from a broker in one process. In `main.ts`, keep the classes and replace everything from `const web` to the end with the following. Add the imports the new lines use: `process` from `node:process`, `serve` from `@chojs/web/serve` and `KafkaLinker` from `@chojs/vendor-kafka`.

<<< @/examples/message/with-web-server.ts#entry

The order of `shutdown` matters. The listener closes first, so no new request arrives, and `closeTimeout` bounds the wait for the requests in hand. The consumer closes second: it stops intake and waits for its deliveries, which may still write to the shared store. The web application closes last, because it owns the injector and disposes the shared instances. `messages.close()` never disposes them.

This entry point needs `@chojs/vendor-kafka`, a running broker and the two topics `books.received` and `books.received.failed`: [Consume inventory events from Kafka](/message/kafka) has the commands. If its `worker.ts` is running, stop it first, because both use the group `inventory` and would share the records. On Deno the run command is `deno run --allow-read --allow-net --allow-env main.ts`. On Node.js and Bun it is the one above.

With the service running, `curl http://localhost:3000/shipments/copy-17` answers `{"received":false}`. Publish a record with the key `copy-17`, for example with `publish.ts` of the [Kafka page](/message/kafka#publish-with-the-linked-producer), and the same request answers `{"received":true}`.
