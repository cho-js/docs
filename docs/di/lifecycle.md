---
description: When the injector creates values, how it disposes of them in reverse order on close, and how a test replaces a provider with overrides.
---

# Dependency initialization and disposal

The injector caches one result per provider declaration. Concurrent lookups share the same initialization. The injector resolves the declared dependencies before calling a factory or constructor. It also caches initialization failures. To retry initialization after a failure, create a fresh application.

| Entry point | When chō checks the graph | When the injector constructs values |
| --- | --- | --- |
| `await ChoWeb.create(App)` | During creation | During initialization, before serving |
| `ChoCommand.create(App)` | During creation | On demand for the selected command |
| `await ChoMessage.create(App)` | During creation | During initialization, before connecting a broker |
| `await ChoMessage.from(injector)` | Uses the supplied graph | Uses the existing injector and its instances |

## Give resources a disposer

A value takes part in shutdown by implementing one of the standard dispose methods, `[Symbol.asyncDispose]()` or `[Symbol.dispose]()`. There is no chō interface to implement and nothing to register. When the application closes, the injector calls the method on every value it created that has one. The common case is an injectable class:

```ts
import { Injectable } from "@chojs/web";

@Injectable()
export class Pool {
  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}
```

Use the async method for cleanup that must finish before shutdown. chō prefers the async method when a value implements both.

What a factory returns is disposed the same way. Here the factory returns the promise of an open file from `node:fs/promises`, which Deno, Node.js and Bun all provide. A consumer of `AUDIT` receives the file handle. When the injector closes, it calls the handle's own `[Symbol.asyncDispose]()`, which closes the file.

```ts
import { type FileHandle, open } from "node:fs/promises";
import { provider, token } from "@chojs/web";

const AUDIT = token<FileHandle>("audit file");
const auditProvider = provider({
  provide: AUDIT,
  factory: () => open("audit.log", "a"),
});
```

Register `auditProvider` in the owning module. On Deno, grant the process access to the file with `--allow-read` and `--allow-write`.

## Close in dependency order

Stop the external source of work, allow active operations to finish, then release the injector. chō disposes values in reverse creation order and disposes a shared object once. If disposal fails it continues with the remaining values and reports the failures in an `AggregateError`. Inspect each entry in `error.errors` for `CHO_CORE_DISPOSE_FAILED`. Its `cause` identifies what the disposer threw. [Diagnose an application failure](/reference/errors) See [Drain HTTP requests before releasing resources](/recipes/shutdown) and [Share a store between HTTP and messages](/message/with-web).

To watch the order, give a service a dependency and a disposer each. In a [project with `@chojs/web` installed](/guide/getting-started), save this file as `app.ts`.

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
export class Pool {
  constructor() {
    console.log("open pool");
  }

  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}

@Injectable([Pool])
class Loans {
  constructor(readonly pool: Pool) {
    console.log("open loans");
  }

  list() {
    return this.pool.loans();
  }

  async [Symbol.asyncDispose]() {
    console.log("flush loans");
  }
}

@Controller({ route: "loans", dependencies: [Loans] })
class Desk {
  constructor(readonly loans: Loans) {}

  @Get("")
  list() {
    return this.loans.list();
  }
}

@Module({ providers: [Pool, Loans], controllers: [Desk] })
export class Library {}
```

Save this beside it as `main.ts`.

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const response = await app.handler(new Request("http://library/loans"));
console.log(await response.text());
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```text
open pool
open loans
["The Odyssey"]
flush loans
close pool
```

`Loans` depends on `Pool`, so the pool is created first and disposed last. `Loans` can still use the pool while it flushes. On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without the flag, Deno stops and asks for the permission.

The injector never disposes on its own. `app.close()` does it, for the three kinds of application. Let the injector own cleanup for the resources its providers create, and close in the launcher what the launcher created.

## Overrides for tests

Pass `overrides: [provider({ provide: TOKEN, factory: () => fake })]` at application creation. This replaces every provider declaration for that token. Override dependencies resolve in the original declaration's scope. A token without a matching provider is a setup error, `CHO_CORE_UNKNOWN_OVERRIDE`, so a stale test fails loudly. Only providers can be overridden: controllers and modules cannot. Apply overrides to the owning application when sharing an injector.

This test replaces the pool of `app.ts`. Save it beside that file as `app_test.ts`. It uses `node:test` and `node:assert/strict`, which run on Deno, Node.js and Bun.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library, Pool } from "./app.ts";

test("lists the loans of a fake pool", async () => {
  const fake = {
    loans: () => ["Ulysses"],
    [Symbol.asyncDispose]: async () => {},
  };
  const app = await ChoWeb.create(Library, {
    overrides: [provider({ provide: Pool, factory: () => fake })],
  });
  try {
    const response = await app.handler(new Request("http://library/loans"));
    assert.deepEqual(await response.json(), ["Ulysses"]);
  } finally {
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test --allow-env
```

```sh [Node.js]
npx tsx --test
```

```sh [Bun]
bun test
```

:::

Each runner reports one passing test. The output has `open loans` and `flush loans` but no `open pool`: the real pool is never constructed.

A fresh application per test isolates cached instances. Close it in `finally` so failed assertions also release resources.
