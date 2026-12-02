---
description: Run a chō message worker on Core NATS, publish an event to it, ask it for a reply with a typed client, and map a failure for the requester.
---

# Ask a service for a reply over NATS

Use `@chojs/vendor-nats` when a caller needs an answer from a running message service. Each complete chō topic becomes a NATS subject of the same name. If several instances subscribe in the same queue group, NATS selects one to handle each message.

This page runs the inventory handler of the [quick start](/message/quick-start) and the shelf lookup of [Share a message contract between services](/message/contracts) in one worker. It then publishes a shipment to the worker and asks it for a shelf. The steps need Docker, or a NATS server of your own on port 4222.

## 1. Install the adapter and a transport

The adapter imports no transport. The application gives it a connection, made by the transport package of its runtime: `@nats-io/transport-deno` on Deno, and `@nats-io/transport-node` on Node.js and on Bun.

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-nats jsr:@nats-io/transport-deno
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-nats
npm install @nats-io/transport-node
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-nats
bun add @nats-io/transport-node
```

:::

## 2. Start a NATS server

Run a server in its own terminal and leave it running. This command binds it to the local interface. It is ready when its log says `Server is ready`.

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2
```

Core NATS has no stream and no topic to create before the worker starts.

## 3. Save the worker

The transport is the one line that differs between the runtimes. Save it as `transport.ts`, and every other file of this page imports `connect` from it.

::: code-group

<<< @/examples/message/transport.deno.ts [Deno]

<<< @/examples/message/transport.ts [Node.js]

<<< @/examples/message/transport.ts [Bun]

:::

Save the worker as `worker.ts`. If the project has the `worker.ts` of the quick start, which uses Kafka, this file replaces it.

<<< @/examples/message/nats-worker.ts

1. `Worker` imports the two feature modules, so the application has two topics: `books.received`, an event, and `books.locate`, a request with a reply.
2. `connect` is a function the adapter calls once, on `start()`. Servers, credentials, TLS and the reconnect policy are options of the transport's `connect`.
3. `queue: "library"` is the queue group. Give every instance of this worker the same name and NATS gives each message to one of them.
4. `await app.start()` connects and resolves when the server has the subscriptions. If the server cannot be reached it rejects with the error of the transport, and the `catch` block closes the application.

::: details The three files that `worker.ts` imports
`app.ts`, from the quick start:

<<< @/examples/message/app.ts

`contracts.ts` and `shelves.ts`, from the contract page:

<<< @/examples/message/contracts.ts

<<< @/examples/message/shelves.ts
:::

## 4. Run the worker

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

The connection keeps the process running until Ctrl+C. On Deno, `--allow-net` permits the connection, and `--allow-env` lets chō read its two debug variables without a permission prompt.

## 5. Publish a test message

Save this file as `publish.ts`. It is a plain NATS client with no chō in it, as a publisher in another language would be.

<<< @/examples/message/nats-publish.ts

Run it in a second terminal.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env publish.ts
```

```sh [Node.js]
npx tsx publish.ts
```

```sh [Bun]
bun run publish.ts
```

:::

The publisher prints the first line below, and the worker's terminal the second.

```text
Published {"isbn":"9780140268867"}
```

```text
Received 9780140268867 on books.received
```

With the `nats` command-line tool installed, `nats pub books.received '{"isbn":"9780140268867"}'` publishes the same message.

Now publish a shipment the handler refuses: add `'{"isbn":17}'` to the command, as in `npx tsx publish.ts '{"isbn":17}'`. The publisher prints its line and the worker prints nothing. The handler threw, nobody asked for a reply, and Core NATS has nothing to deliver again: the message is lost. Start the worker with `CHO_DEBUGLOG=cho:nats` to see such a failure in its log. For events that must not be lost, continue with [Deliver inventory events with NATS JetStream](/message/jetstream).

## 6. Ask for a reply

Save this file as `client.ts`. It is a second application, with no handler of its own, that owns a connection and sends through `linker.sender`.

<<< @/examples/message/nats-client.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env client.ts
```

```sh [Node.js]
npx tsx client.ts
```

```sh [Bun]
bun run client.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

The handler in `shelves.ts` returned `"B2"` for the first request and threw `new ReplyError(404, "Unknown copy")` for the second. The adapter sent that code and that description, and the client rejected with the same `ReplyError`. [Share a message contract between services](/message/contracts#send-through-a-broker) lists everything else a requester can observe.

### Try it: nobody answers

Stop the worker with Ctrl+C and run `client.ts` again.

```text
copy-17 CHO_MESSAGE_NO_RESPONDERS
copy-99 CHO_MESSAGE_NO_RESPONDERS
```

NATS tells the requester at once that no subscription listens on the subject, and the sender rejects with [`CHO_MESSAGE_NO_RESPONDERS`](/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS). When a subscriber exists and does not answer in time, the code is [`CHO_MESSAGE_REQUEST_TIMEOUT`](/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT). A request waits 1000 ms unless the request or the client sets `timeout`. Start the worker again for the rest of the page.

## Choose between a request and an event

A handler does not know whether its caller waits. The same handler serves `publish` and `request`.

| Subscription outcome | The message asks for a reply | The message asks for none |
| --- | --- | --- |
| Returns a value | The requester receives the encoded payload and any [reply headers](/message/replies#attach-headers-to-a-reply) | The adapter drops the value. The `cho:nats` log says so once for that handler |
| Returns nothing | The requester receives an empty reply, so it does not wait for its timeout | Processing ends |
| Fails after chō error handling | The requester receives an error reply | The event is lost. The failure is in the `cho:nats` log |

Core NATS delivers at most once. A message published while no instance listens, or while the connection is lost, is not received. Use a request when the caller needs to know the outcome.

## Configure the linker

| Option | Default | What it controls |
| --- | --- | --- |
| `connect` | Required | A function that opens the connection on `start()`. The linker owns that connection and closes it when the application closes |
| `queue` | Required | The queue group. Give the instances of one service the same name to divide the work |
| `concurrency` | `1` | Handlers in hand **for one topic**. `1` keeps the order within a topic. Topics do not wait for each other |
| `errorReply` | `500 Internal Error` | What a requester is told for an error that is not a `ReplyError`: `(error, message) => ({ code, description, value? })` |
| `onFatal` | Throws the error | Called after the adapter stopped by itself |
| `jetstream` | None | The streams of the application. [Deliver inventory events with NATS JetStream](/message/jetstream) has its options |

A missing or wrong option throws [`CHO_NATS_INVALID_OPTION`](/reference/error-codes#CHO_NATS_INVALID_OPTION) from the constructor, and an unknown one `CHO_CORE_UNKNOWN_OPTION`. A `connect` that returns something other than a NATS connection rejects `start()` with `CHO_NATS_INVALID_CONNECTION`.

`@nats-io/nats-core` also has `wsconnect`, which connects through WebSockets on any runtime. The adapter accepts its connection, and chō's tests do not cover it.

## Map a failure for the caller

A request that failed is answered with an error reply: an empty payload and the two headers a NATS service answers with, `Nats-Service-Error-Code` and `Nats-Service-Error`. What they hold depends on the error.

| The delivery failed with | Code | Description |
| --- | --- | --- |
| A [`ReplyError`](/api/message#symbol-ReplyError) thrown by the handler | Its `code` | Its `description` |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE), a request that `validate()` refused | `400` | `Bad Request` |
| Any other error | `500` | `Internal Error` |

The message of the original error is logged and never sent, because it can tell a requester what it should not know. The rule for a handler is on [Return a reply from a subscription](/message/replies#tell-the-requester-what-failed): throw `ReplyError` where the handler knows what to say. `errorReply` is for every other error. It is not asked for a `ReplyError`. It receives the error and the NATS message, and returns a code, a description and an optional payload. When it returns nothing, the default of the table is sent.

```ts
class IndexOffline extends Error {}

new NatsLinker({
  connect: () => connect({ servers: "127.0.0.1:4222" }),
  queue: "library",
  errorReply: (error) =>
    error instanceof IndexOffline
      ? { code: 503, description: "Shelf index offline" }
      : undefined, // the default answer
});
```

An [`@Catch`](/api/message#symbol-Catch) that returns a value is not an error reply. Its value is sent as an ordinary successful reply, with no error headers. A reply that cannot be sent, such as one larger than the server accepts or one with a header NATS refuses, is logged as `CHO_NATS_REPLY_FAILED`, and the requester receives an error reply for it.

## Use the connection directly

A requester needs no chō. Any NATS client can ask the worker, and it reads the error from the two headers, whose names `@chojs/vendor-nats` exports as `ERROR_HEADERS`. Save this file as `request.ts` and run it with the command of `publish.ts`, with the new file name.

<<< @/examples/message/nats-request.ts

```text
copy-17 B2
copy-99 404 Unknown copy
```

The request carries `"copy-17"` as JSON, with the quotation marks, because the subscriber is declared with a contract. With the `nats` tool the same request is `nats request books.locate '"copy-17"'`. Read the error header before decoding the payload: an error reply has an empty one.

Inside a chō application, the same connection is `app.linked.instance` once `start()` has resolved. It has the type of what your `connect` returns.

```ts
await app.start();
const nc = app.linked.instance;

nc.publish("books.received", JSON.stringify({ isbn: "9780140268867" }));
const reply = await nc.request("books.locate", JSON.stringify("copy-17"));
```

Reading `app.linked.instance` before `start()` has resolved throws [`CHO_NATS_NOT_STARTED`](/reference/error-codes#CHO_NATS_NOT_STARTED). `linker.sender` rejects with the same code when it is used before `start()` was called.

## Read the native NATS message

In a handler, `ctx.headers` has the first value of each header and `ctx.key` is `undefined`, because NATS has no key. A key given to `client.publish` is not sent. For repeated headers or the reply address, read the message of the client library from `ctx.native`.

```ts
import type { NatsNative } from "@chojs/vendor-nats";

@Subscribe("audited")
audited(ctx: ChoMessageContext) {
  const { message } = ctx.native as NatsNative;
  message.subject; //                   "books.audited"
  message.reply; //                     where a reply goes, when one was asked
  message.headers?.values("Branch"); // every value of a repeated header
}
```

A handler that reads `ctx.native` runs on this adapter only. With `app.handle` there is no native message.

## Handle a closed connection or a refused subscription

The adapter stops by itself in two cases. The connection closed and the client does not connect again: `CHO_NATS_CONNECTION_CLOSED`. Or a subscription failed, as one the server refuses does: `CHO_NATS_SUBSCRIPTION_FAILED`. It then finishes the messages in hand, closes what is still open and calls `onFatal` with the error, whose `cause` is the error of the client.

Without `onFatal` the error is thrown as an uncaught exception, which ends the process, so that whatever runs the worker starts it again. To do something else, give `onFatal` to the linker of `worker.ts`.

```ts
new NatsLinker({
  connect: () =>
    connect({ servers: "127.0.0.1:4222", maxReconnectAttempts: -1 }),
  queue: "library",
  onFatal: async (error) => {
    console.error("The NATS adapter stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

nats.js connects again by itself, 10 times by default and 2 seconds apart. `maxReconnectAttempts: -1` makes it never give up. What is published while the connection is lost is not received.

## Things to know

- **A request to a subject of a stream is not answered by the handler.** With the `jetstream` option, a request sent to a subject that a stream captures resolves with JetStream's storage acknowledgment, such as `{"stream":"INVENTORY","seq":7}`. The sender does not refuse it. Keep the topics you ask outside the streams, and `publish` to the others.
- **A linker serves one application.** Passing the same `NatsLinker` to a second `ChoMessage.create` throws `CHO_NATS_ALREADY_LINKED`.
- **A slow handler buffers in memory.** NATS sends messages as fast as they are published, and the client keeps the ones that wait in the memory of the worker. A handler that stays slower than its publishers needs a [stream](/message/jetstream), which keeps them on the server.
- **Closing answers what was received.** `app.close()` tells the server to send nothing more, handles and answers every message already received, then closes the connection. A request sent afterwards goes to another instance of the queue group, or fails at once with no responders.
- **A message with no payload** reaches its handler with an empty value: `ctx.text()` is `""` and `ctx.json()` is `undefined`.

To find what a code means, see [Diagnose an application failure](/reference/errors). `CHO_DEBUGLOG=cho:nats,cho:message` traces subscriptions and deliveries, as [Trace routing, injection and delivery](/reference/debugging) describes.
