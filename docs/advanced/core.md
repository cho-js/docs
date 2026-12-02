---
description: Use the chō injector without an HTTP, CLI or message dispatcher, for authors of runners and extensions.
---

# Use the injector directly

::: warning For authors of runners and extensions
This page is for someone who builds a new kind of entry point or an extension on chō's dependency graph. An application does not need it: `@chojs/web`, `@chojs/command` and `@chojs/message` export every decorator and provider helper an application uses. `@chojs/core` is internal. Its API, and above all its `snake_case` functions, can change in any release, without a major version. Pin the version you build against, and check your extension when you upgrade.
:::

Use `@chojs/core` when a runner needs chō's dependency graph without an HTTP, CLI or message dispatcher.

## Resolve a service

Install `@chojs/core`.

::: code-group

```sh [Deno]
deno add jsr:@chojs/core
```

```sh [Node.js]
npx jsr add @chojs/core
```

```sh [Bun]
bunx jsr add @chojs/core
```

:::

Save this file as `main.ts`.

```ts
import { Injectable, Injector, Module, provider, token } from "@chojs/core";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Stamp {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Stamp],
})
class Library {}

const injector = new Injector(Library);
try {
  const stamp = await injector.resolve(Stamp);
  console.log(stamp.branch); // central
} finally {
  await injector.dispose();
}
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

It prints `central`. On Deno, `--allow-env` lets the injector read `CHO_DEBUG` and `CHO_DEBUGLOG` without a permission prompt.

The constructor validates declarations and dependency edges synchronously. `resolve(token, owner?)` initializes the required dependencies. The owner defaults to the root module. Call `await injector.init()` to initialize the graph eagerly. Disposal releases values in reverse creation order.

## Inspect or extend the graph

| Entry point | Use |
| --- | --- |
| [`@chojs/core`](/api/core) | `Injector`, decorators, provider and token helpers |
| [`@chojs/core/di`](/api/core-di) | Graph types, decorator normalization, metadata records and injectable handler helpers |
| [`@chojs/core/utils`](/api/core-utils) | Middleware composition, runtime detection, environment access and debug logging |
| [`@chojs/core/utils/test_utils`](/api/core-utils-test_utils) | Helpers for exercising decorator calling conventions and capturing console output |

`injector.meta` describes declarations and `injector.graph` describes their resolved links. `injector.modules()` yields imported modules before importers. `injector.controllers()` enumerates controllers in their declaring scopes. Use `node.owner` when resolving a controller obtained from that iterator.

## Resolve in the scope of a module

`resolve(token, owner)` looks the token up in the scope of `owner`: what that module provides, and what its imports export. Save this file as `scope.ts` and run it like `main.ts`. `Accounts` provides `Ledger` and does not export it, so the root module cannot see it.

```ts
import { Injectable, Injector, isChoError, Module } from "@chojs/core";

@Injectable()
class Ledger {}

@Module({ providers: [Ledger] })
class Accounts {}

@Module({ imports: [Accounts] })
class Library {}

const injector = new Injector(Library);
try {
  const ledger = await injector.resolve(Ledger, Accounts);
  console.log(ledger instanceof Ledger);
  await injector.resolve(Ledger);
} catch (error) {
  if (!isChoError(error, "CHO_CORE_NOT_VISIBLE")) throw error;
  console.log(error.message);
} finally {
  await injector.dispose();
}
```

```text
true
Ledger is not visible in module Library
```

Add `exports: [Ledger]` to `Accounts` and the second `resolve` succeeds. A custom dispatcher resolves a controller in its declaring scope with `injector.resolve(controller.token, controller.owner)`. [`CHO_CORE_NOT_VISIBLE`](/reference/error-codes#CHO_CORE_NOT_VISIBLE)

## See which module owns a provider

The development tools read the same declarations without creating anything. Install `@chojs/dev` the same way as `@chojs/core`, add the import to the top of `main.ts`, and add the two other lines to its end.

```ts
import { inspect, toMermaid } from "@chojs/dev";

const graph = inspect(Library);
console.log(toMermaid(graph));
```

After `central`, the run prints the graph as Mermaid source:

```text
flowchart LR
  subgraph n0["Library"]
    n1["InjectionToken(branch)"]
    n2["Stamp"]
  end
  n2 --> n1
```

`inspect(Library)` reads the provider declarations and dependency edges without running the `BRANCH` factory. The arrow goes from `Stamp` to the branch token it injects, inside `Library`. [Inspect an application](/advanced/inspect-application) · [`ModuleScope`](/api/core#symbol-ModuleScope)

## Compose middleware

`compose(middlewares, endpoint)` builds a chain that completes without a result, as in a message consumer. The overload accepting a result descriptor also checks which values a middleware may return in place of the downstream result. HTTP uses this for responses and CLI uses it for exit codes. A second call to `next()` from the same middleware rejects.

A job runner can use a numeric result to distinguish a completed job from a skipped one. Give `compose` the context type, the endpoint and a predicate that recognizes valid results. Save this file as `skip.ts` and run it like `main.ts`. A disabled job completes with status 2 before the endpoint runs, so the file prints `2`.

```ts
import { compose, type MiddlewareFn, type ResultKind } from "@chojs/core/utils";

type Job = { name: string; enabled: boolean };
const exitStatus: ResultKind<number> = {
  is: (value): value is number => typeof value === "number" && Number.isInteger(value),
  noun: "exit status",
  name: "an exit status",
};
const skipDisabled: MiddlewareFn<Job, number> = (job, next) =>
  job.enabled ? next() : 2;

const run = compose([skipDisabled], async (job: Job) => {
  console.log(job.name);
  return 0;
}, exitStatus);

console.log(await run({ name: "inventory", enabled: false })); // 2
```

For a delivery that only succeeds or throws, omit the result descriptor and use the void overload. A middleware can then finish the delivery by returning before it calls `next`. Call `next` once per invocation. [`compose`](/api/core-utils#symbol-compose)

For a working example of custom method discovery, see [Build a runner for decorated methods](/advanced/cho-module).
