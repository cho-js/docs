---
description: Subscribe a method to a topic with @chojs/message, deliver a message in memory on Deno, Node.js or Bun, then give the same application a broker.
---

# Receive an inventory message

Deliver a shipment notice to a handler, inspect its JSON payload and close the application. The first three steps run in one process, with no broker. The last one gives the same application a broker. Begin in a project directory: [Set up a chō project](/guide/getting-started) creates one for each runtime. The one package this tutorial needs is `@chojs/message`:

::: code-group

```sh [Deno]
deno add jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/message
```

:::

On Node.js the project must also be an ES module (`"type": "module"` in `package.json`) and have `tsx` installed, as the setup page does: the entry points below use top-level `await`, and `tsx` runs the TypeScript decorators.

## 1. Subscribe to a topic

Save the following as `app.ts`. The topic segments in the decorators combine into the literal topic `books.received`. The handler checks the incoming data before using it.

<<< @/examples/message/app.ts

1. `@Controller({ topic: "books" })` and `@Subscribe("received")` join to form `books.received`. The method can be renamed without changing that public address.
2. `ctx.json<unknown>()` decodes the body. The type check narrows it to an object with a string ISBN before the handler logs it. A thrown exception makes this delivery fail.
3. `@Module({ controllers: [Inventory] })` makes the subscription discoverable. Calling the exported factory builds its route table.

## 2. Deliver a message

Save the entry point as `main.ts` beside `app.ts`. The topic selects the handler.

<<< @/examples/message/main.ts

`value` carries the shipment as JSON text. A delivery can also have a `key` and `headers`: this handler reads neither. `await app.handle(...)` waits for the handler to finish. The `finally` block releases the application even when delivery rejects.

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

Each prints:

```text
Received 9780140268867 on books.received
```

On Deno, `--allow-env` is needed because chō reads the `CHO_DEBUG` and `CHO_DEBUGLOG` variables when it creates the application; without the flag Deno stops and asks for the permission. The promise returned by `handle` resolves to `undefined` because this subscription returns nothing. To answer a lookup, [return a reply from the subscription](/message/replies).

## 3. Try it: two failures

Each change below makes `handle` reject. `main.ts` does not catch the error, so the runtime prints it with a stack trace and the process ends with a nonzero status. The `finally` block has released the application by then.

| Change in `main.ts` | The run ends with |
| --- | --- |
| The value becomes `'{"isbn":17}'` | `TypeError: Expected a string isbn`, thrown by the handler |
| The topic becomes `"books.missing"` | `ChoError: ChoMessage.handle(): no handler for the topic "books.missing"`. Its code is [`CHO_MESSAGE_UNKNOWN_TOPIC`](/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC), and no handler ran |

A caller that awaits `handle` therefore knows whether a delivery was handled. A broker adapter uses the same answer to acknowledge the message or to apply its failure policy. Restore the valid shipment before the next step.

## 4. Connect a broker

`main.ts` delivers by hand. A worker hands that job to a linker, the object of a broker adapter that subscribes the application's topics. Save this file as `worker.ts` beside `app.ts`. It uses the Kafka adapter.

<<< @/examples/message/worker.ts

1. `Library` is the module of `app.ts`, unchanged. The `linker` option is the only thing the broker adds to `ChoMessage.create`, and creation still connects to nothing.
2. `await app.start()` connects and subscribes to `books.received`. If the broker cannot be reached it rejects, and the `catch` block closes the application before the error ends the process.
3. The connection keeps the process running. `SIGINT` (Ctrl+C) and `SIGTERM` call `app.close()`, which stops intake, waits for the deliveries in hand and disconnects.

This file needs the adapter package and a running broker. [Consume inventory events from Kafka](/message/kafka) installs `@chojs/vendor-kafka`, starts a broker, creates the two topics, runs this `worker.ts` and publishes the shipment of step 2. The worker then prints the same `Received 9780140268867 on books.received`.

The other brokers change the `linker` lines and nothing in `app.ts`:

| I need | Follow |
| --- | --- |
| To choose between the brokers | [Compare delivery and reply support](/message/transports) |
| A caller that waits for an answer | [Ask a service for a reply over NATS](/message/nats) |
| Events kept while the worker is offline, on NATS | [Deliver inventory events with NATS JetStream](/message/jetstream) |
| A consumer group with retries and dead letters | [Consume inventory events from Kafka](/message/kafka) |

On [Cloudflare Workers](/guide/cloudflare-workers) no adapter runs: deliver with `app.handle`. To validate each shipment before the handler runs, continue with [Read and validate message arguments](/message/arguments). To check the handler in a test, see [Test a subscription without a broker](/message/testing).
