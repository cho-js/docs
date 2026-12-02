---
description: Write a broker adapter for chō messages with the Linker, Linked, Route and Sender types, and the rules for start, stop, retries and requests.
---

# Connect a broker to compiled subscriptions

The message package owns parsing, middleware and error handling. An adapter owns the connection and the broker's acknowledgment policy. Its input is a list of routes with complete topic names.

## Implement the lifecycle

| Stage | Adapter responsibility |
| --- | --- |
| `link(routes)` | Build a topic index and return a `Linked<T>` with `instance`, `start` and `stop`. Keep this step free of broker I/O |
| `start()` | Connect and subscribe. Resolve once subscriptions are ready |
| Incoming record | Translate to `Delivery`, call the selected `route.handle(delivery, native)` and await it |
| `stop()` | Stop intake, settle in-flight operations and close client resources |

Import [`Linker`](/api/message#symbol-Linker), [`Linked`](/api/message#symbol-Linked), [`Route`](/api/message#symbol-Route) and [`Delivery`](/api/message#symbol-Delivery) from `@chojs/message/linker`. Keys and headers are strings. Values may be bytes, a string or `null`. Use `native` for broker-specific details that portable handlers can ignore.

## Run a complete linker

This linker is a broker in memory. It has the four stages, a sender, three attempts for a failed delivery and no retry for a message that is not valid. Save it as `adapter.ts` beside `app.ts` of the [quick start](/message/quick-start).

<<< @/examples/message/adapter.ts

::: code-group

```sh [Deno]
deno run --allow-env adapter.ts
```

```sh [Node.js]
npx tsx adapter.ts
```

```sh [Bun]
bun run adapter.ts
```

:::

```text
Received 9780140268867 on books.received
dead after 3 attempt(s): Expected a string isbn
```

The second shipment made the handler throw a `TypeError`, an ordinary failure, so the linker tried it three times. On Deno, `--allow-env` lets chō read its two debug variables without a permission prompt.

## Follow the rules of an adapter

`ChoMessage` relies on four things that the types do not say.

- **`stop()` is called also when `start()` was not, or failed.** `app.close()` always stops the linker, so that a client opened early, such as a producer that connected for a first publish, is closed. Write `stop()` so that it works in each of those states.
- **The sender exists from construction.** An application builds a [`ChoMessageClient`](/api/message#symbol-ChoMessageClient) on `linker.sender` before it calls `ChoMessage.create`, so `sender` is a property the constructor sets. When it cannot send yet, it rejects with a code of the adapter: the NATS one with `CHO_NATS_NOT_STARTED`, the Kafka one with `CHO_KAFKA_NOT_LINKED`.
- **A `request` that gets no answer rejects with `request_error`.** Import it from `@chojs/message/linker`. `request_error("CHO_MESSAGE_NO_RESPONDERS", topic)` is the error for a broker that says nobody listens, and `request_error("CHO_MESSAGE_REQUEST_TIMEOUT", topic)` for an answer that did not come in time. A caller then matches the same two codes on every adapter.
- **An invalid message is not redelivered.** A delivery that rejects with [`CHO_MESSAGE_INVALID_MESSAGE`](/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) was refused by `validate()` and will be refused the next time too. Recognise it with `isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` and apply the policy for a dead message at once.

`link()` is called once, when the application is created. The two adapters of chō throw on a second call, so that one linker serves one application.

## Expose a sender for clients

The routes passed to `link` handle incoming deliveries. For outgoing [contract messages](/message/contracts), expose a `sender` implementing [`Sender`](/api/message#symbol-Sender) from `@chojs/message/linker`. Its `publish(topic, delivery)` sends bytes with optional key and headers. Implement `request(topic, delivery, options?)` for a broker with replies and honor the caller's timeout. A publish-only sender can omit that method. `ChoMessageClient` then rejects requests with [`CHO_MESSAGE_NO_REPLIES`](/reference/error-codes#CHO_MESSAGE_NO_REPLIES).

A requester is told of a failure with a [`ReplyError`](/api/message#symbol-ReplyError). When the broker's answer says that the handler failed, `request` rejects with `new ReplyError(code, description)` built from that answer, as the NATS sender does from the two error headers.

## Keep delivery and acknowledgment distinct

This callback illustrates the boundary with a client that exposes `ack` and `retry` operations. Adapt those operations to the actual broker.

```ts
import type { Delivery, Reply, Route } from "@chojs/message/linker";

interface BrokerRecord {
  delivery: Delivery;
  sendReply?(reply: Reply): Promise<void>;
  ack(): Promise<void>;
  retry(error: unknown): Promise<void>;
}

async function dispatch(route: Route, record: BrokerRecord) {
  try {
    const reply = await route.handle(record.delivery, record);
    if (reply && record.sendReply) await record.sendReply(reply);
  } catch (error) {
    await record.retry(error);
    return;
  }
  await record.ack();
}
```

In `dispatch`, `route.handle(record.delivery, record)` passes portable data to the route and the broker record as `ctx.native`. The optional reply is already encoded. Awaiting `sendReply` inside the `try` includes a send failure in this adapter's retry policy. The early `return` after `retry` keeps that attempt from also being acknowledged. The final `ack` runs only after processing succeeds.

For a request with a reply address, bind `sendReply` to that address, send `reply.value`, copy `reply.headers` when supported and carry over the broker's correlation ID. Event-only adapters can ignore the result. This example treats failure to send the reply as retryable, so delivery can run again. The [Core NATS adapter](/message/nats) has its own policy, including an empty response when a request handler returns nothing.

An acknowledgment failure happens after the handler may have written data. Account for redelivery when designing that write. Specify ordering, concurrency, retry limits and what happens when retries are exhausted. The [Kafka adapter](/message/kafka) documents these decisions for a concrete broker.

## Choose the public entry point

Import `Linker` and `Sender` from `@chojs/message/linker` to write the adapter: the [Linker API](/api/message-linker) lists its exports. Tooling that describes the subscriptions imports graph types from `@chojs/message/graph`, as [Inspect message subscriptions](/message/graph) shows, while an application that uses your adapter declares its controllers through `@chojs/message`. To see what the two existing adapters decided, read [Compare delivery and reply support](/message/transports).
