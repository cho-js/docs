---
outline: 2
description: "API reference of @chojs/message/linker: every export of the entry point, each with a usage example."
---

# @chojs/message/linker

Implement delivery and shutdown first. Expose a sender when clients also need to publish or request replies through the connection. [Connect a broker](/message/adapters) · [Browse all packages](/api/)

| Direction | What to implement | What crosses the boundary |
| --- | --- | --- |
| Incoming | `Linker.link(routes)` returns a `Linked` with `instance`, `start` and `stop` | One compiled `Route` per topic. The adapter calls `route.handle(delivery, native)` and awaits an optional `Reply` |
| Outgoing | Supply a `Sender` to `ChoMessageClient` | `publish` sends a delivery. A sender with request/reply also implements `request`, honoring `RequestOptions.timeout` |
| Remote failure | Read service-error metadata and construct `ReplyError` | A requester can match the public code using `isReplyError`. Transport failures with no answer use `request_error` below |

The application invokes `link` during creation. Open the broker connection in `start`. When stopping a live consumer, stop intake, finish active deliveries and release the connection. [Lifecycle and dispatch example](/message/adapters) · [Broker-specific behavior](/message/transports)

## request_error {#symbol-request_error}

Make the error of a request that got no answer. It is for the senders of
the adapters: `ChoMessageClient.request` rejects with what they throw.

```ts
export function request_error(code: "CHO_MESSAGE_NO_RESPONDERS" | "CHO_MESSAGE_REQUEST_TIMEOUT", topic: string, options?: ErrorOptions): ChoError<ChoMessageErrorCode>;
```

### Usage {#request_error-usage}

```ts
import { request_error } from "@chojs/message/linker";

function noAnswer(topic: string, timedOut: boolean, cause: unknown) {
  const code = timedOut ? "CHO_MESSAGE_REQUEST_TIMEOUT" : "CHO_MESSAGE_NO_RESPONDERS";
  return request_error(code, topic, { cause });
}
```

In the sender’s request implementation, throw the returned error when the broker reports a timeout or explicitly reports zero responders. The code distinguishes a slow or silent service from a subject with no listeners. The cause retains the original transport diagnostic.

## Also exported here

These declarations share their implementation with another entry point. Each link opens the full declaration.

[`ChoError`](/api/core#symbol-ChoError), [`ChoMessageErrorCode`](/api/message#symbol-ChoMessageErrorCode), [`Delivery`](/api/message#symbol-Delivery), [`Linked`](/api/message#symbol-Linked), [`Linker`](/api/message#symbol-Linker), [`Reply`](/api/message#symbol-Reply), [`ReplyError`](/api/message#symbol-ReplyError), [`RequestOptions`](/api/message#symbol-RequestOptions), [`Route`](/api/message#symbol-Route), [`Sender`](/api/message#symbol-Sender), [`isReplyError`](/api/message#symbol-isReplyError)
