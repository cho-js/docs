---
description: What a @Subscribe method reads from ChoMessageContext, how it finishes or fails a delivery, and how it publishes a follow-up event.
---

# Read and handle a delivery

A method declared with `@Subscribe("topic")` receives a [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) by default. To receive selected fields as parameters, use [argument readers](/message/arguments). To share a typed payload and reply with the caller, subscribe to a [contract](/message/contracts). Await any write that must succeed before a durable consumer acknowledges the event.

| Member | Value for one delivery |
| --- | --- |
| `topic` | Complete subscribed topic, including the prefix |
| `value` | Raw `Uint8Array`. Missing and null values produce zero bytes |
| `key` | Optional string |
| `headers` | Read-only string dictionary. Missing headers produce an empty object |
| `text()` | UTF-8 text, decoded lazily and cached |
| `json<T>()` | Parsed JSON. An empty body yields `undefined` and invalid JSON throws |
| `state` | A fresh map shared between middleware and handler |
| `native` | Adapter-provided delivery details, absent in manual delivery |

The handler of the [quick start](/message/quick-start) reads `ctx.json<unknown>()` and `ctx.topic`. Its `app.ts` is the complete file to try any member of this table in.

## Pick a body representation

For an image or encoded payload, use `ctx.value` directly. For plain text, use `ctx.text()`. For structured data, start with `ctx.json<unknown>()` and validate the shape before persisting it. Supplying a generic type only tells TypeScript what you expect. Treat the message key as a separate input even when its text looks like the record identifier.

Invalid JSON makes `ctx.json()` throw a `SyntaxError`, which fails the delivery like any error of the handler. A [validated argument](/message/arguments) turns the same input into `CHO_MESSAGE_INVALID_MESSAGE`, which a broker adapter does not retry.

## Finish, fail or publish

Return nothing to finish an event, or return a value to answer the caller. For example, returning `false` from a subscription sends the JSON value `false`. Throw or reject to report failure. See [Return a reply from a subscription](/message/replies) for encoding and [Decide whether a failed delivery is settled](/message/error-handling) for the separate meaning of a boolean returned by [`@Catch`](/api/message#symbol-Catch).

`app.handle` invokes a local handler directly. To reach another application, publish through the broker: with a typed client as below, with the [NATS connection](/message/nats#use-the-connection-directly) or with the [Kafka producer](/message/kafka#publish-with-the-linked-producer).

## Publish a follow-up event from a handler

A linker has a `sender` from the moment it is constructed, before the application exists. A provider can therefore build a [`ChoMessageClient`](/api/message#symbol-ChoMessageClient) on it, and a controller can depend on that client like on any service. The file below is a Kafka worker whose handler announces where a received book was shelved. Save it as `followup.ts`. It is complete, and imports no other file of the tutorial.

<<< @/examples/message/followup.ts

1. `BookShelved` is a contract with a type and no validator. `client.publish` encodes its value as JSON.
2. `linker.sender` is read inside the provider's factory. On Kafka it sends once `ChoMessage.create` has resolved, and on NATS once `app.start()` was called. A handler runs after both, so it always finds the sender ready.
3. `await this.client.publish(...)` makes a failed publication fail the delivery, which Kafka then retries.

It needs `@chojs/vendor-kafka`, a broker and the topics `books.received`, `books.received.failed` and `books.shelved`. Follow the first three steps of [Consume inventory events from Kafka](/message/kafka), create `books.shelved` with the same command, and run `followup.ts` in place of `worker.ts`. For each valid shipment it prints `Shelved 9780140268867`.

In a test, no broker is needed: replace the `ChoMessageClient` provider through `overrides` with a client built on a recording sender, an object with a `publish(topic, delivery)` method that keeps what it is given. [Test a subscription without a broker](/message/testing) shows the `overrides` option.
