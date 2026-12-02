# Receive an inventory message

Deliver a shipment notice to a handler, inspect its JSON payload and close the application. This first example runs entirely in one process. Install `@chojs/message` using [project setup](/guide/getting-started).

## 1. Subscribe to a topic

Save the following as `app.ts`. The topic segments in the decorators combine into the literal topic `books.received`. The handler checks the incoming data before using it.

<<< @/examples/message/app.ts

1. `@Controller({ topic: "books" })` and `@Subscribe("received")` join to form `books.received`. The method can be renamed without changing that public address.
2. `ctx.json<unknown>()` decodes the body. The type check narrows it to an object with a string ISBN before the handler logs it. A thrown exception makes this delivery fail.
3. `@Module({ controllers: [Inventory] })` makes the subscription discoverable. Calling the exported factory builds its route table.

## 2. Deliver a message

Save the entry point as `main.ts`. The key identifies the delivery in this example. The topic selects the handler.

<<< @/examples/message/main.ts

`key` identifies the copy and `value` carries the shipment as JSON text. `await app.handle(...)` waits for the handler to finish. The `finally` block releases the application even when delivery rejects.

::: code-group

```sh [Deno]
deno run main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

Expect `Received 9780140268867 on books.received`. The promise returned by `handle` resolves to `undefined` because this subscription returns nothing. To answer a lookup, [return a reply](/message/replies).

## 3. Exercise a failure

Change `value` to `'{"isbn":17}'` and run the program again. The handler throws `Expected a string isbn` and `handle` rejects. The `finally` block releases the application in either case. Changing the topic to `books.missing` tests a different failure, because there is no subscription for that name.

## Connect a broker

Once the handler works in memory, pass a linker to `ChoMessage.create` and call `await app.start()`. The linker subscribes to the compiled topics and forwards deliveries into the same handlers. To have another service ask for a result over the network, follow the [NATS request/reply guide](/message/nats). To consume Kafka events with retries and dead letters on Node.js, Deno or Bun, follow the [Kafka guide](/message/kafka). On [Cloudflare Workers](/guide/cloudflare-workers), use `app.handle` for local delivery.

On NATS, use [JetStream](/message/jetstream) to retain shipments published while the inventory worker is offline. To validate each shipment before the handler runs, adapt the [message arguments example](/message/arguments).

## Observe the delivery contract

Deliver the same topic once with the valid ISBN payload and once with a missing ISBN. Await each call. The fulfilled call means the handler completed, while the rejected call exposes the failure to its caller. A broker adapter can then apply its own retry or reply policy.
