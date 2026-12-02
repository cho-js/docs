---
description: Return a value from a @Subscribe method as the reply of a message, attach headers to it, and tell the requester about a failure with ReplyError.
---

# Return a reply from a subscription

A subscription can return a value to its caller. For local delivery, `await app.handle(topic, delivery)` returns the encoded reply, or `undefined` if the handler completes without one. The example below is a shelf lookup on the topic `books.locate`. The next pages keep this lookup and add to it: [a contract](/message/contracts) with a typed client, then [a NATS connection](/message/nats).

## Run a shelf lookup

In a project with `@chojs/message`, such as the one of the [quick start](/message/quick-start), save the example as `replies.ts`. The request carries a copy ID as plain text, and the reply is the shelf label as plain text. An unknown copy is a failure the requester should hear about, so the handler throws a `ReplyError` with a code and a description.

<<< @/examples/message/replies.ts

`ctx.text()` reads the unquoted copy ID. The success path returns a string, which chō sends as its UTF-8 bytes. The caller checks for a reply before decoding its bytes. For the unknown copy `handle` rejects with the `ReplyError` itself, and the caller reads its `code` and `description`.

::: code-group

```sh [Deno]
deno run --allow-env replies.ts
```

```sh [Node.js]
npx tsx replies.ts
```

```sh [Bun]
bun run replies.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

On Deno, `--allow-env` lets chō read its two debug variables without a permission prompt.

## Choose the reply format

These rules apply to a subscription declared with a topic string. A [contract subscription](/message/contracts) encodes the handler's return value as JSON, including a string. Its typed client decodes that JSON and runs the reply validator if one was supplied.

| Subscription returns | What the caller receives |
| --- | --- |
| Nothing or `undefined` | `undefined`. Handling succeeded without a reply |
| A string | Its UTF-8 bytes. Read with `new TextDecoder().decode(reply.value)` |
| An `ArrayBuffer`, typed array or `DataView` | Binary data. For a view, only the bytes in its range are included |
| A JSON value such as an object, array, boolean, number or `null` | UTF-8 JSON. Read with `JSON.parse(new TextDecoder().decode(reply.value))` |

A [`Reply`](/api/message#symbol-Reply) carries encoded bytes in `value` and optional string `headers`. A zero-length byte array or empty string produces a reply with zero bytes. Check `reply === undefined` when the distinction matters. If serialization fails, for example because a returned object contains a cycle, chō sends [`CHO_MESSAGE_INVALID_REPLY`](/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) to the selected [error handler](/message/error-handling).

## Attach headers to a reply

Import [`ChoMessageReply`](/api/message#symbol-ChoMessageReply) from `@chojs/message` when the caller also needs metadata. In `replies.ts`, replace `return shelf;` with the following.

```ts
return new ChoMessageReply(shelf, {
  headers: { "Content-Type": "text/plain" },
});
```

The caller reads `reply.headers?.["Content-Type"]` and decodes `reply.value` as before. Add that expression to the `console.log` of the successful lookup and the first line of the run becomes `copy-17 B2 text/plain`. The wrapper works in both subscriptions and [`@Catch`](/api/message#symbol-Catch) handlers. For a header-only acknowledgment, return `new ChoMessageReply(undefined, { headers: { "X-Result": "accepted" } })`. The caller receives a present reply with zero payload bytes. A plain object such as `{ value, headers }` is encoded as ordinary JSON.

## Tell the requester what failed

Throw [`ReplyError`](/api/message#symbol-ReplyError) in the handler for a failure the requester should be told: `new ReplyError(404, "Unknown copy")`. An adapter whose broker has replies answers with that code and that description, and a typed client rejects with the same `ReplyError`. The rules of the class:

- `code` is a whole number, 1 or more. The HTTP status codes are the ones a requester expects, and nothing enforces them.
- `description` is a nonempty string of one line. It is sent. A `cause` given in the third argument is logged and never sent.
- Anything else throws [`CHO_MESSAGE_INVALID_REPLY_ERROR`](/reference/error-codes#CHO_MESSAGE_INVALID_REPLY_ERROR) when the error is constructed.
- It is not a `ChoError`. Match it with `isReplyError(error)` or `isReplyError(error, 404)`.
- It goes to the selected `@Catch` first, like any error. For a message that asks for no reply, and on Kafka, it is a failed delivery like any other.

Every other error tells the requester nothing of itself: the original message stays in the service's logs. On NATS the requester receives a default `500`, or `400` for a request that validation refused, and the `errorReply` option of the linker can choose another answer for those errors. So throw `ReplyError` where the handler knows what to say, and keep `errorReply` for the errors it did not foresee.

A [`@Catch`](/api/message#symbol-Catch) that returns a value does something else: it settles the delivery with that value as an ordinary, successful reply. In `replies.ts`, import `Catch` and add this line between `@Subscribe("locate")` and the method.

```ts
@Catch((error) => isReplyError(error, 404) ? "unshelved" : false)
```

The second line of the run becomes `copy-99 unshelved`, and the requester can no longer tell a failure from a shelf by anything but the text. Returning `false` leaves every other failure visible to the caller.

## Receive the reply through a broker

Direct delivery returns the reply to the local caller. With the [NATS adapter](/message/nats), a remote caller receives both the bytes and the headers. The [Kafka adapter](/message/kafka) and a route consumed from a [JetStream stream](/message/jetstream) ignore returned replies. Publish a follow-up event when another consumer needs the result: [Read and handle a delivery](/message/handlers#publish-a-follow-up-event-from-a-handler) has the pattern.

Return a plain value when the caller only needs the decoded result. For transport metadata, return a `ChoMessageReply` with headers. A typed client's `request` returns the decoded payload alone, so a caller that needs the headers reads the raw broker reply.
