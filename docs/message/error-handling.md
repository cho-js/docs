---
description: What @Catch and onError return to settle a failed message delivery or leave it failed, and what each broker adapter does next.
---

# Decide whether a failed delivery is settled

A handler that throws produces a rejected delivery unless the selected error handler explicitly settles it. This decision affects what a broker adapter may acknowledge.

## What the caller observes

| Outcome | `app.handle` or `route.handle` | Broker adapter can… |
| --- | --- | --- |
| Subscription completes normally | Resolves with its [encoded reply](/message/replies), or `undefined` for no reply | Forward a reply if supported, then acknowledge |
| `@Catch` returns `true` | Resolves with `undefined` | Acknowledge without a reply |
| `@Catch` returns an encodable value other than `true`, `false` or `undefined` | Resolves with a fallback reply, including for `0`, `null` or `""` | Forward a reply if supported, then acknowledge |
| `@Catch` returns `false` or `undefined`, or no error handler is configured | Rejects with the original error | Apply its failure policy |
| `@Catch` throws or returns a value that cannot be encoded | Rejects with the original error. The secondary failure is logged | Apply its failure policy |

A handler that only logs therefore preserves the failure, and no message is lost by it. A middleware is not in this table: it [cannot settle a failure](/message/middlewares#a-middleware-cannot-settle-a-failure).

## Run the three outcomes

A retired schema may be safe to discard while a failed write needs another attempt. Save this file as `failures.ts` in a project with `@chojs/message`, such as the one of the [quick start](/message/quick-start).

<<< @/examples/message/failures.ts

1. The `@Catch` on `Inventory` is the nearest handler for its subscription. It returns `true` for a retired schema, which settles that delivery, and `false` for anything else.
2. `Returns` declares no `@Catch`, so its error reaches the application's `onError`. That function logs and returns nothing, which leaves the delivery failed.
3. Each delivery is awaited. A settled one resolves, and a failed one rejects with the handler's own error.

::: code-group

```sh [Deno]
deno run --allow-env failures.ts
```

```sh [Node.js]
npx tsx failures.ts
```

```sh [Bun]
bun run failures.ts
```

:::

```text
skipped books.received copy-3
rejected books.received Expected a string isbn
onError books.returned Expected a copy key
rejected books.returned Expected a copy key
```

The first delivery resolved: no `rejected` line follows `skipped`. The second went to the same `@Catch`, which returned `false`. The third shows that `onError` saw the error and that the delivery still failed. On Deno, `--allow-env` lets chō read its two debug variables without a permission prompt.

## Choose the policy owner

chō selects the closest [`@Catch`](/api/message#symbol-Catch) on the method, controller or declaring feature module. Otherwise it uses the application's `onError`. Exactly one handler gets the exception, and it is called once for a delivery. The error arrives as it was thrown: the application's own, or a `ChoError` with a code for a mistake chō found, such as `CHO_MESSAGE_INVALID_MESSAGE` or `CHO_MESSAGE_INVALID_REPLY`.

An error handler is a function `(error, ctx)` or a class with a `handle(error, ctx)` method. It can be asynchronous. A class is created by the injector, like a middleware class, so it must be a provider visible to the feature module. One that cannot be created stops `ChoMessage.create` with `CHO_MESSAGE_CREATE_FAILED`, and an `onError` that is neither a function nor such a class with `CHO_CORE_INVALID_ERROR_HANDLER`.

## What each transport does with a failure

For a request, throw `new ReplyError(404, "Unknown copy")` when the caller should receive a specific public failure. chō applies the selected `@Catch` first. If the failure reaches Core NATS, a typed requester can match it with `isReplyError(error, 404)`. For a durable event, a [`ReplyError`](/api/message#symbol-ReplyError) follows the ordinary failure policy. [Return a reply from a subscription](/message/replies#tell-the-requester-what-failed) has its rules.

| Transport | A delivery that stays failed |
| --- | --- |
| `app.handle` | Rejects with the error. Manual delivery makes one attempt |
| [Core NATS](/message/nats#map-a-failure-for-the-caller) | A request is answered with a service-error reply. An event published without a reply address is lost, and logged in `cho:nats` |
| [JetStream](/message/jetstream#choose-the-failure-policy) | Delivered again after a delay, then published as a dead letter and terminated |
| [Kafka](/message/kafka#choose-the-failure-policy) | Tried again in its partition, then published as a dead letter and committed. Without a dead-letter topic the consumer stops |

An unhandled [`CHO_MESSAGE_INVALID_MESSAGE`](/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) skips the ordinary retries on Kafka and JetStream, and Core NATS answers it with `400 Bad Request`. A fallback returned by `@Catch` is sent as a successful reply on Core NATS and bypasses retries and dead letters on the durable transports.

To find a code that an error carries, see [Diagnose an application failure](/reference/errors). To watch each failed delivery, turn on the `cho:message` log as [Trace routing, injection and delivery](/reference/debugging) describes.
