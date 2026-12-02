---
description: Recipes for a shared service, a fresh object on each call and one object per HTTP request, with a check that runs on three runtimes.
---

# Share an instance or create one per operation

Each injector caches one value per provider declaration. To share an object, register its class or a factory that returns the object. To create an object per operation, register a factory that returns a creation function.

| Desired lifetime | What to register | Where the object is created |
| --- | --- | --- |
| Shared service (singleton) | The service class or a factory returning its instance | Once when chō resolves the declaration |
| Fresh on demand (transient) | A function that constructs the object | Each time the consumer calls the injected function |
| Shared within one HTTP request | The same creator plus a route middleware | Once in middleware for the matched request |

## Share one service across features

Register the service in one owning module, export its token and import that module wherever it is needed. Consumers share the owning declaration's cached instance. Declaring the class again in a second module creates another instance. [Share providers across modules](/di/modules) shows the full registration.

## Create a fresh object on demand

The `NEW_SLIP` token identifies a function that creates a checkout slip. A consumer receives the function once and calls it at the start of each transaction.

<<< @/examples/di/slips.ts#creator

The outer function runs once for the provider declaration. The inner function runs every time a consumer calls `newSlip()`. Two calls produce two different slips, even in the same request. For objects that own resources, the caller must also arrange cleanup. chō tracks the provider result, which here is the creator function.

## Share the object for one HTTP request

Call the creator in middleware and store the slip on `ctx.state`. The controller reads that same slip. The body and the `X-Slip-Id` header will agree, including when requests overlap.

<<< @/examples/di/slips.ts#request

Register `slipProvider` and `OpenSlip` under `providers` and `Checkout` under `controllers`. The `Symbol` identifies the entry in the request's state map. `NEW_SLIP` is the DI token for the shared creator. For a message consumer, apply the same pattern to the delivery context to share a value during one delivery. [Read and handle a delivery](/message/handlers)

::: details Complete app.ts
<<< @/examples/di/slips.ts
:::

To try it, save the complete example as `app.ts` in a [project with `@chojs/web` installed](/guide/getting-started). Save the following alongside it as `check.ts`.

```ts
import assert from "node:assert/strict";
import { createApp } from "./app.ts";

const app = await createApp();
try {
  async function readSlip() {
    const response = await app.handler(new Request("http://library.test/slip"));
    assert.equal(response.status, 200);
    const { id } = await response.json();
    assert.equal(id, response.headers.get("X-Slip-Id"));
    return id;
  }
  const [first, second] = await Promise.all([readSlip(), readSlip()]);
  assert.notEqual(first, second);
  console.log("two requests, two slips");
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

It prints `two requests, two slips`. The assertions print nothing when they pass. If one fails, the run ends with an `AssertionError` before that line. On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without the flag, Deno stops and asks for the permission.

The two requests overlap, and each response carries the ID of its own slip in both the body and the header. The middleware created one slip per request, and the controller read that same slip from the request's state.
