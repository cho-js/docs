---
description: Test message subscriptions without a broker on Deno, Node.js and Bun, with node:test, app.handle, a local typed client and provider overrides.
---

# Test a subscription without a broker

Test a consumer by asserting what happened to a delivered record. Use the same `app.handle` boundary for valid input, invalid input and topic lookup. It runs the actual middleware and error policy.

The tests on this page use `node:test` and `node:assert/strict`, which Deno, Node.js and Bun all provide. One test file runs on the three runtimes with these commands.

::: code-group

```sh [Deno]
deno test inventory_test.ts
```

```sh [Node.js]
npx tsx --test inventory_test.ts
```

```sh [Bun]
bun test inventory_test.ts
```

:::

Each runner reports one passed test and no failure. A test that prints nothing needs no permission flag on Deno. Without a file name, `deno test` and `bun test` run every file whose name ends in `_test.ts`.

## Exercise parsing and routing

Save this file as `inventory_test.ts` beside `app.ts` from the [quick start](/message/quick-start).

<<< @/examples/message/inventory_test.ts

A rejection assertion should match the expected cause. Otherwise a typo in the topic could make a validation test pass. Pass `new TextEncoder().encode(payload)` as the value to exercise binary delivery. Supply `headers` and `key` explicitly when a middleware depends on them.

For a subscription that answers its caller, assert that the reply exists, then decode `reply.value` using the topic's format. Test a missing result separately from a successful empty reply. [Return a reply from a subscription](/message/replies) has such a caller.

## Test through a contract

When the producer and handler share a contract, create a `ChoMessageClient(localSender(app))` and assert on `await client.request(contract, payload)`. This exercises both JSON conversions and the reply validator. Save this file as `shelves_test.ts` beside `contracts.ts` and `shelves.ts` from [Share a message contract between services](/message/contracts), and run it with the same three commands.

<<< @/examples/message/shelves_test.ts

A missing local topic rejects with [`CHO_MESSAGE_UNKNOWN_TOPIC`](/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC), and a request the validator refuses with [`CHO_MESSAGE_INVALID_MESSAGE`](/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE). Timeouts, the mapping of an error to a remote reply and durable redelivery need the corresponding broker.

## Assert a side effect

Use `overrides` to replace a declared mailer, writer or store with a recording implementation. Await the delivery, then assert on its calls. Save this file as `stock_test.ts`. The declared `Stock` would write to a database, and the test puts a recording one in its place.

<<< @/examples/message/stock_test.ts

An override names a token the application declares, here the class `Stock`, and `provider({ provide, factory })` builds its replacement. The controller, its middleware and its error handlers stay the real ones. An application created with `ChoMessage.from` takes no `overrides`: set them on the application that owns the injector. To test that HTTP sees the write, [share the web injector](/message/with-web) and request the HTTP endpoint after delivery.

## What a local test does not cover

A local `handle` test exercises one attempt. Verify broker-specific behavior, such as commits, redelivery and partition assignment, with the chosen adapter and a running broker: [Verify Kafka delivery and retries](/message/kafka-check) and [Deliver inventory events with NATS JetStream](/message/jetstream) have the steps.
