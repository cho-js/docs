# Dependency initialization and disposal

The injector caches one result per provider declaration. Concurrent lookups share the same initialization. The injector resolves the declared dependencies before calling a factory or constructor. It also caches initialization failures. To retry initialization after a failure, create a fresh application.

| Entry point | When chō checks the graph | When the injector constructs values |
| --- | --- | --- |
| `await ChoWeb.create(App)` | During creation | During initialization, before serving |
| `ChoCommand.create(App)` | During creation | On demand for the selected command |
| `await ChoMessage.create(App)` | During creation | During initialization, before connecting a broker |
| `await ChoMessage.from(injector)` | Uses the supplied graph | Uses the existing injector and its instances |

## Give resources a disposer

The injector calls `[Symbol.asyncDispose]()` or `[Symbol.dispose]()` on resolved values that implement either method. Here the factory returns the promise from `Deno.open`. A consumer of `AUDIT` receives the open file. When the injector closes, it calls the file’s disposer to release the handle.

```ts
import { provider, token } from "@chojs/web";

const AUDIT = token<Deno.FsFile>("audit file");
const auditProvider = provider({
  provide: AUDIT,
  factory: () => Deno.open("audit.log", { create: true, append: true }),
});
```

Register `auditProvider` in the owning module and grant the process write access to the file. For your own disposable classes, use the async method for cleanup that must finish before shutdown. chō prefers the async method when a value implements both.

## Close in dependency order

Stop the external source of work, allow active operations to finish, then release the injector. chō disposes values in reverse creation order and disposes a shared object once. If disposal fails it continues with the remaining values and reports the failures in an `AggregateError`. Inspect each entry in `error.errors` for `CHO_CORE_DISPOSE_FAILED`. Its `cause` identifies what the disposer threw. [Framework error codes](/reference/errors) See [HTTP shutdown](/recipes/shutdown) and [shared message consumers](/message/with-web).

## Overrides for tests

Pass `overrides: [provider({ provide: TOKEN, factory: () => fake })]` at application creation. This replaces every provider declaration for that token. Override dependencies resolve in the original declaration's scope. A token without a matching provider is a setup error. Apply overrides to the owning application when sharing an injector.

A fresh application per test isolates cached instances. Close it in `finally` so failed assertions also release resources.

## Release a dependent before its dependency

Give a repository a connection-pool dependency and register disposal callbacks for both. On application close, the repository can finish its work while the pool is still available. Let the injector own cleanup for resources its providers create.
