---
description: Consume chō message topics from a NATS JetStream stream, with stored events, a durable consumer, retries after a delay and a dead-letter subject.
---

# Deliver inventory events with NATS JetStream

Use a stream when a worker must receive events published while it was offline. In the same chō application, a shelf lookup can keep answering Core NATS requests while inventory updates go through a durable JetStream consumer. The subjects captured by your streams determine which route uses which behavior.

This page continues [Ask a service for a reply over NATS](/message/nats). It uses the project of that page: the packages, `transport.ts`, `app.ts`, `contracts.ts` and `shelves.ts`. The worker gets one more option, and `books.received` becomes a stored event.

## 1. Install the JetStream client

The adapter imports no JetStream client, as it imports no transport. Add the one of nats.js to the packages of the NATS page.

::: code-group

```sh [Deno]
deno add jsr:@nats-io/jetstream
```

```sh [Node.js]
npm install @nats-io/jetstream
```

```sh [Bun]
bun add @nats-io/jetstream
```

:::

The import is `@nats-io/jetstream` on the three runtimes.

## 2. Start a server with JetStream

Stop the worker and the server of the NATS page, then start a server with the `-js` flag. It is ready when its log says `Server is ready`.

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2 -js
```

## 3. Create the streams

The streams are yours: the adapter creates none. Save this file as `streams.ts`. It creates `INVENTORY`, which stores the topic `books.received`, and `INVENTORY_DEAD`, which stores the dead letters of that topic.

<<< @/examples/message/jetstream-streams.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env streams.ts
```

```sh [Node.js]
npx tsx streams.ts
```

```sh [Bun]
bun run streams.ts
```

:::

```text
Created INVENTORY and INVENTORY_DEAD
```

`books.locate` is a subject of no stream, so that route stays a Core NATS subscription and keeps answering requests.

## 4. Save the worker

Replace `worker.ts` with this one. The `jetstream` option is the only change from the worker of the NATS page.

<<< @/examples/message/jetstream-worker.ts

1. `client` makes the JetStream client from the connection the linker opened.
2. `streams: ["INVENTORY"]` names the streams the linker asks the server about. A route whose topic is a subject of one of them is consumed from that stream. Every other route is a Core NATS subscription.
3. `retries: 2` permits two more deliveries after a failed one, 200 ms apart with `retryDelay: 200`.
4. `deadLetter` computes the subject of a message that used its retries: `dead.books.received`, which `INVENTORY_DEAD` stores.

## 5. Run the worker

::: code-group

```sh [Deno]
deno run --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Listening on books.received, books.locate
```

On Deno, `--allow-env` lets chō read its two debug variables without a permission prompt. If `start()` rejects with [`CHO_NATS_STREAM_NOT_FOUND`](/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND), a stream of the `streams` option does not exist or the server runs without JetStream: do steps 2 and 3 again.

On this first start the adapter made a durable consumer for the route, named after the queue group and the topic: `library_books_received`. Every instance of the worker shares it, and each message goes to one of them.

## 6. Publish a test message {#publish-with-a-storage-acknowledgment}

A publisher that needs proof of storage uses the JetStream client, which resolves with the stream and the sequence of the stored message. Save this file as `publish.ts`, in place of the one of the NATS page.

<<< @/examples/message/jetstream-publish.ts

Run it in a second terminal with `deno run --allow-net --allow-env publish.ts`, `npx tsx publish.ts` or `bun run publish.ts`. The publisher prints the first line below, and the worker's terminal the second.

```text
Stored in INVENTORY as sequence 1
```

```text
Received 9780140268867 on books.received
```

`linker.sender`, and a `ChoMessageClient` built on it, publish on the connection. The stream stores such a message too, and the caller gets no acknowledgment. Inside a chō application, the JetStream client of the same connection is `jetstream(app.linked.instance)`, once `start()` has resolved.

::: warning Do not ask a subject of a stream
A request to a subject that a stream captures, with `client.request` or `nc.request`, resolves with JetStream's storage acknowledgment, such as `{"stream":"INVENTORY","seq":7}`, and not with what the handler returned. The sender does not refuse it. Publish to the topics of a stream, and keep the topics you ask, such as `books.locate`, outside every stream.
:::

## 7. Try it: a delivery while the worker is down

Stop the worker with Ctrl+C. Publish a shipment, then start the worker again.

```text
Stored in INVENTORY as sequence 2
```

```text
Listening on books.received, books.locate
Received 9780140268867 on books.received
```

The stream kept the message, and the durable consumer continued after the last message it had acknowledged. On Core NATS the same message would be lost.

## 8. Try it: a retry and a dead letter

Publish a shipment the handler refuses: add `'{"isbn":17}'` to the publish command, as in `npx tsx publish.ts '{"isbn":17}'`. It is stored as sequence 3. The handler throws for each of its three deliveries, the first and the two retries, and prints nothing. The adapter then publishes the message to `dead.books.received` and ends it.

Save this file as `dead.ts`. It reads the first message of `INVENTORY_DEAD` with its diagnostic headers.

<<< @/examples/message/jetstream-dead.ts

Run it with `deno run --allow-net --allow-env dead.ts`, `npx tsx dead.ts` or `bun run dead.ts`.

```text
dead letter: {"isbn":17} after 3 attempts: Expected a string isbn
```

## Set the stream options

| Option of `jetstream` | Default | What it controls |
| --- | --- | --- |
| `client` | Required | Makes the JetStream client: `(nc) => jetstream(nc)` |
| `streams` | Required | The names of the streams of the application, at least one. A subject of a stream can have the NATS wildcards, such as `books.>` |
| `retries` | `3` | How many times a failed message is delivered again |
| `retryDelay` | `1000` | Milliseconds before a retry: a number, or a function of the retry number, `1` for the first |
| `deadLetter` | None | The subject of the dead letters: a name, or a function of the topic |
| `ackWait` | `30000` | Milliseconds a handler has before the server delivers its message again |

The other options of `NatsLinker` are in [its table](/message/nats#configure-the-linker). `concurrency` is, for a route of a stream, how many of its messages are not settled yet, the ones that wait for a retry included. With `1`, the default, a route handles its messages in order, also when one fails. With more, another message is handled while one waits for its retry.

## Choose the failure policy

| Outcome | What the consumer does |
| --- | --- |
| Handler completes or `@Catch` settles the delivery | Acknowledges the message. A returned reply is discarded: a message of a stream has nobody to answer |
| Ordinary handler failure | Asks the server to deliver again after `retryDelay`, up to `retries` times |
| Retries used, or validation failed with [`CHO_MESSAGE_INVALID_MESSAGE`](/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) | Publishes the dead letter, then ends the delivery. Without `deadLetter`, it ends the delivery and logs it: the message stays in the stream and the route goes on |
| Dead-letter publication fails | Logs `CHO_NATS_DEAD_LETTER_FAILED` and leaves the message for another delivery after `retryDelay`. That delivery only publishes the dead letter: the handler is not called again |

A dead letter is the message as it was, payload and headers, with headers that say where it came from: `cho-topic`, `cho-stream`, `cho-sequence`, `cho-consumer`, `cho-attempts` and `cho-error`. The package exports their names as [`DEAD_LETTER_HEADERS`](/api/vendor-nats#symbol-DEAD_LETTER_HEADERS).

The dead-letter subject must be a subject of a stream, so that the dead letters are kept. When no stream holds it, the adapter logs an error at the start and the application starts all the same. A `deadLetter` that names the topic itself stops `ChoMessage.create` with `CHO_NATS_INVALID_DEAD_LETTER`, because a dead message would be handled again without end.

In a handler, `ctx.native` is a [`NatsStreamNative`](/api/vendor-nats#symbol-NatsStreamNative): the message of the JetStream client and the number of the delivery.

```ts
import type { NatsStreamNative } from "@chojs/vendor-nats";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as NatsStreamNative;
  attempt; //      1 the first time, 2 on the first retry
  message.seq; //  the sequence of the message in its stream
  message.time; // when the stream stored it
}
```

## Know what a restart recovers

- **A new durable consumer reads its stream from the first message**, also the messages published before the route existed. It is the default of JetStream, and the opposite of a new Kafka group, which starts at the end. A route added to a stream with a history, or a worker whose `queue` changed, handles that history first, because the consumer name contains the queue group.
- **A restart with the same queue and topic continues** from the position the server keeps for the consumer. The adapter makes the consumer, or changes it to what the options say, on each start.
- **Delivery is at least once.** A message is handled twice after a crash, or when its handler runs longer than `ackWait`: the adapter does not extend that time, and the server delivers the message again, to this instance or another, while the first handler still runs. Set `ackWait` above the longest normal handling time, and record a stable event ID with the write so that a second delivery changes nothing.
- **`app.close()` waits for the handlers in hand**, whose messages are acknowledged. A message that was received and not yet handled is given back to the server and delivered again at once.

Three codes reject `start()` for a consumer. [`CHO_NATS_STREAM_NOT_FOUND`](/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) is a stream that does not exist. [`CHO_NATS_DUPLICATE_CONSUMER`](/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) is two topics with one consumer name, such as `a.b_c` and `a_b.c`, because a `.` of the topic becomes a `_` of the name. `CHO_NATS_CONSUMER_FAILED` is a consumer the server refused. A `client` option that returns something other than a JetStream client rejects with `CHO_NATS_INVALID_JETSTREAM`.

To find what a code means, see [Diagnose an application failure](/reference/errors). `CHO_DEBUGLOG=cho:nats` logs each dead message and each dropped reply, as [Trace routing, injection and delivery](/reference/debugging) describes.
