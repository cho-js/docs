---
description: Declare a topic with its request and reply once in a message contract, handle it with @Subscribe, and call it with a typed client in memory or over NATS.
---

# Share a message contract between services

A message contract defines the topic and the types of the request and reply. Both services import the same contract. This page gives the shelf lookup of [Return a reply from a subscription](/message/replies) a contract: the same topic `books.locate`, the same copy ID in and shelf label out, the same `ReplyError` for an unknown copy. The client runs on a local sender first, then over NATS, with no change to the contract or the subscriber.

The files go in a project with `@chojs/message`, such as the one of the [quick start](/message/quick-start).

## Define the lookup

Save the contract as `contracts.ts`. It imports nothing of an application, so both services can import it, as a file or as a package. This lookup accepts a copy ID and returns a shelf label. Both are nonempty strings encoded as JSON, including the quotation marks on the wire.

<<< @/examples/message/contracts.ts

`nonemptyText.parse` accepts unknown input, rejects a blank value and returns trimmed text. Using it for both `request` and `reply` defines the wire format in both directions. The receiving handler and requesting client run their respective checks.

A Standard Schema can describe different input and output types. For a parse-only validator, chō infers both from the awaited result. For an event, omit `reply` and use `client.publish`. If you only need compile-time types, use `contract<Request, Reply>({ topic })`. Type parameters alone perform no runtime checks.

A contract speaks JSON in both directions. That is the one thing that changed on the wire since the lookup of the previous page: a handler declared with a topic string reads the text `copy-17` and answers the text `B2`, and this one receives `"copy-17"` and answers `"B2"`, with the quotation marks.

## Implement the subscriber

Save the subscriber as `shelves.ts` beside the contract.

<<< @/examples/message/shelves.ts

`@Subscribe(LocateCopy)` supplies the decoded request, followed by an optional delivery context. It already declares how to read the payload, so adding [`@Args`](/api/message#symbol-Args) to the same method is an error. [`validate()`](/api/message#symbol-validate) runs the request validator on the receiving route. A client checks the reply validator when it reads the answer.

Use the whole topic in the contract. The declaring feature and controller topics must match its leading segments. If the application uses a deployment prefix such as `staging`, put that prefix in the application's options and the client's options. Both then address `staging.books.locate` using the same contract.

To tell the requester that a lookup failed, the handler throws [`ReplyError`](/api/message#symbol-ReplyError) with a code and a one-line description. That is the rule on every page of this section. What an error handler returns instead is an ordinary reply, and the client would try to read it as a shelf label.

## Try both outcomes in memory

Save the caller as `lookup.ts`. [`localSender(app)`](/api/message#symbol-localSender) is a sender that delivers to the application in the same process, so the typed client runs with no broker.

<<< @/examples/message/lookup.ts

::: code-group

```sh [Deno]
deno run --allow-env lookup.ts
```

```sh [Node.js]
npx tsx lookup.ts
```

```sh [Bun]
bun run lookup.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

The run goes through JSON encoding, validation, the handler and reply decoding. With a local sender a failed delivery rejects the request with the error itself: the `ReplyError` here, and the original error for anything else the handler throws. On Deno, `--allow-env` lets chō read its two debug variables without a permission prompt.

## Send through a broker

Over a broker the client is built on the sender of a linker. `linker.sender` exists as soon as the linker is constructed. On NATS it sends once `app.start()` was called, and rejects with [`CHO_NATS_NOT_STARTED`](/reference/error-codes#CHO_NATS_NOT_STARTED) before. A process that only asks has no handler: it still creates a `ChoMessage` with the linker and starts it, because the application owns the connection.

Save this file as `client.ts`. It is the whole requesting service.

<<< @/examples/message/nats-client.ts

`contracts.ts` is the file of this page, unchanged, and so is the subscriber in `shelves.ts`. `transport.ts` and the worker that answers come from [Ask a service for a reply over NATS](/message/nats): do its steps 1 to 4 first, so that a NATS server and the worker are running. Then run `client.ts` in a second terminal.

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

Supply `prefix` and a default request timeout on the client. Individual calls accept `headers` and `key`, and requests can override `timeout` in milliseconds. Without one, the NATS sender waits 1000 ms. Kafka preserves a key and supports `publish`. Core NATS supports both `publish` and `request` and ignores keys. For a storage acknowledgment on NATS, use the [JetStream publisher](/message/jetstream#publish-with-a-storage-acknowledgment).

| What the requester observes | How to handle it |
| --- | --- |
| The handler threw a `ReplyError` | Match `isReplyError(error, 404)` or read its public `code` and `description` |
| The handler threw any other error | Over a broker, a `ReplyError` with code `500` and no detail of the original error. With `localSender`, the original error |
| The request did not pass the subscriber's validator | Over a broker, a `ReplyError` with code `400`. With `localSender`, `CHO_MESSAGE_INVALID_MESSAGE` |
| No Core NATS subscriber or the request expires | Match [`CHO_MESSAGE_NO_RESPONDERS`](/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS) or [`CHO_MESSAGE_REQUEST_TIMEOUT`](/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) with `isChoError` |
| The sender only supports publishing | `request` rejects with [`CHO_MESSAGE_NO_REPLIES`](/reference/error-codes#CHO_MESSAGE_NO_REPLIES) |
| The answer is malformed JSON or the reply validator rejects it | Inspect [`CHO_MESSAGE_UNEXPECTED_REPLY`](/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) and its cause |

An empty answer is decoded as `undefined` before the reply validator runs. For callers that need raw bytes or reply headers, use the [NATS connection](/message/nats#use-the-connection-directly). To see the fourth row, stop the worker and run `client.ts` again: both lines end with `CHO_MESSAGE_NO_RESPONDERS`.

## Use different types on the wire and in the handler

For an RPC that accepts a decimal ID, use a schema whose input is a string and whose output is a number. Both sides import the same contract. Here the reply also crosses the wire as a string. The example uses Zod 4, which is a Standard Schema library. Add it to the project.

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

Save this file as `next-id.ts` and run it with `deno run --allow-env next-id.ts`, `npx tsx next-id.ts` or `bun run next-id.ts`.

<<< @/examples/message/next-id.ts

It prints `number 42`: the caller sent the string `"41"` and received a number.

The four contract parameters are `Contract<Request, Reply, Sent, Returned>`. Here they are `number, number, string, string`. The client serializes the sent value; the subscriber validates the decoded request. The handler returns the reply schema's input; the caller validates and transforms the decoded reply. A rejected reply value yields `CHO_MESSAGE_UNEXPECTED_REPLY`. An exception thrown inside Standard Schema's validation function propagates to the caller. For parse-only validators or an unspecified input type, contract inference uses the output as the wire type.
