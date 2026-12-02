# Share an instance or create one per operation

Each injector caches one value per provider declaration. To share an object, register its class or a factory that returns the object. To create an object per operation, register a factory that returns a creation function.

| Desired lifetime | What to register | Where the object is created |
| --- | --- | --- |
| Shared service (singleton) | The service class or a factory returning its instance | Once when chō resolves the declaration |
| Fresh on demand (transient) | A function that constructs the object | Each time the consumer calls the injected function |
| Shared within one HTTP request | The same creator plus a route middleware | Once in middleware for the matched request |

## Share one service across features

Register the service in one owning module, export its token and import that module wherever it is needed. Consumers share the owning declaration's cached instance. Declaring the class again in a second module creates another instance. The [module sharing example](/di/modules) shows the full registration.

## Create a fresh object on demand

The `NEW_SLIP` token identifies a function that creates a checkout slip. A consumer receives the function once and calls it at the start of each transaction.

<<< @/examples/di/slips.ts#creator

The outer function runs once for the provider declaration. The inner function runs every time a consumer calls `newSlip()`. Two calls produce two different slips, even in the same request. For objects that own resources, the caller must also arrange cleanup. chō tracks the provider result, which here is the creator function.

## Share the object for one HTTP request

Call the creator in middleware and store the slip on `ctx.state`. The controller reads that same slip. The body and the `X-Slip-Id` header will agree, including when requests overlap.

<<< @/examples/di/slips.ts#request

Register `slipProvider` and `OpenSlip` under `providers` and `Checkout` under `controllers`. The `Symbol` identifies the entry in the request's state map. `NEW_SLIP` is the DI token for the shared creator. For a message consumer, apply the same pattern to the [delivery context](/message/handlers) to share a value during one delivery.

::: details Complete app.ts
<<< @/examples/di/slips.ts
:::

To try it, save the complete example as `app.ts` in a project with `@chojs/web`. Save the following alongside it as `check.ts` and run `deno run check.ts`.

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
} finally {
  await app.close();
}
```

## Track a value across two requests

Send two requests through the same application with different correlation IDs. Inject the shared database client into the controller and store each ID in its request context. A handler can use both by passing the ID to a method on the client.
