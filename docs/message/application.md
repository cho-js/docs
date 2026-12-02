---
description: Create a ChoMessage application, deliver to it by hand or start it on a broker, and close it so that deliveries in hand finish first.
---

# Start, deliver to and close a consumer

`await ChoMessage.create(Root, options)` validates declarations, resolves dependencies and compiles subscriptions. If a linker is supplied, creation prepares the adapter. Connection and subscription happen when you call `start`.

| Option | Effect |
| --- | --- |
| `prefix` | Prepends a namespace to every topic |
| `linker` | Attaches a broker adapter |
| `onError` | Sets the fallback delivery error handler |
| `overrides` | Replaces declared providers on an application that owns its injector |

An option outside this table is rejected with `CHO_CORE_UNKNOWN_OPTION`. A wrong or duplicate topic, a missing provider or a middleware that cannot be created also rejects creation, and what was created until then is disposed. The application exposes `start()`, `handle()` and `close()`, and four read-only properties: `routes` (every complete topic with the name of its handler), `graph` (the same subscriptions as a tree), `linked` (the adapter's own object) and `injector`.

## Deliver a message by hand

`main.ts` of the [quick start](/message/quick-start) is the complete example: it imports `createApp` from `app.ts`, delivers one shipment and closes.

<<< @/examples/message/main.ts

`handle` selects the exact topic and awaits its pipeline. On success it returns a [reply](/message/replies) or `undefined`. An unknown topic rejects with [`CHO_MESSAGE_UNKNOWN_TOPIC`](/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) before a handler runs, and a value that is neither bytes nor a string with `CHO_MESSAGE_INVALID_VALUE`. This path works without `start` or a broker.

## Close, and what closing refuses

Save this file as `lifecycle.ts` beside `app.ts`. It shows the two codes of an application used out of order.

<<< @/examples/message/lifecycle.ts

::: code-group

```sh [Deno]
deno run --allow-env lifecycle.ts
```

```sh [Node.js]
npx tsx lifecycle.ts
```

```sh [Bun]
bun run lifecycle.ts
```

:::

```text
Received 9780140268867 on books.received
start: CHO_MESSAGE_NO_LINKER
handle after close: CHO_MESSAGE_CLOSED
```

- `start()` on an application without a linker rejects with [`CHO_MESSAGE_NO_LINKER`](/reference/error-codes#CHO_MESSAGE_NO_LINKER). Manual delivery needs no start.
- Once `close()` is called, `start()` and `handle()` reject with [`CHO_MESSAGE_CLOSED`](/reference/error-codes#CHO_MESSAGE_CLOSED).
- `await using app = …` closes the application at the end of the block, also when the block throws. It is the same call as `await app.close()` in a `finally`.

On Deno, `--allow-env` lets chō read its two debug variables without a permission prompt.

## Manage a connected application

A worker creates the application with a linker, starts it and closes it on a signal. This is `worker.ts` of the quick start, with the Kafka adapter. [Consume inventory events from Kafka](/message/kafka) runs it against a broker.

<<< @/examples/message/worker.ts

Await `start()` before reporting that the consumer is ready: it resolves once the application is subscribed, and rejects when the broker cannot be reached. Messages can arrive before it resolves. Repeated starts share the first start promise, including its failure. Close a failed instance before creating one for another connection attempt.

`close()` waits for a pending start and calls the linker's `stop()` even if the consumer never started. A Kafka producer, for example, may already have opened a connection on its first publish. While the linker stops, deliveries it still hands over are handled. After that the application refuses new deliveries, waits for tracked work to settle and disposes the injector if it owns it, in reverse creation order. Repeated closes share the shutdown promise. If the linker fails to stop, the instances are disposed all the same and `close()` rejects with the linker's error.

`close()` has no timeout: it waits for the handlers in hand, however long they take. A handler receives no signal that the application is closing. Bound the work of a handler yourself when a platform gives the process a fixed time to stop.

`app.linked.instance` is the adapter's client: the NATS connection, or the Kafka `{ consumer, producer }`. Without a linker it is `undefined`. On NATS, reading it before `start()` has resolved throws [`CHO_NATS_NOT_STARTED`](/reference/error-codes#CHO_NATS_NOT_STARTED), because there is no connection yet. To list the topics of a running application, read `app.routes` or use [`printEndpoints`](/message/graph). To use service instances from another application, use [`ChoMessage.from`](/message/with-web).

## Accept deliveries a broker pushes over HTTP

Some brokers call an HTTP endpoint for each message. No adapter is needed for them: a route of a web application calls `messages.handle`, and the status of the response tells the broker the outcome. Save this file as `push.ts` beside `app.ts`, with `@chojs/web` installed as well.

<<< @/examples/message/push.ts

It sends itself two requests in memory and prints their statuses, with the handler's line between them:

```text
Received 9780140268867 on books.received
204
500
```

Run it with `deno run --allow-env push.ts`, `npx tsx push.ts` or `bun run push.ts`. Which status makes a broker deliver again is that broker's rule. To listen on a port, pass `web` to `serve` as in [Share a store between HTTP and messages](/message/with-web#run-a-listener-and-a-consumer-together).
