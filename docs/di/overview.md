---
description: Register a service in a module, inject it into a controller, run the result, and read the error chō reports when the wiring is wrong.
---

# Inject a service into a controller

Dependency injection lets a controller declare what it needs in its constructor. In this example, the module registers a provider for `Catalog`. The injector, the object that creates the application's instances, constructs a catalog and passes it to `Books`. On each matching HTTP request, `Books.find` looks up the requested ID in the catalog.

The pages of this section use `@chojs/web`. In a [project with that package installed](/guide/getting-started), save this file as `app.ts`.

```ts
import { Args, ChoWeb, Controller, Get, Injectable, Module, Param } from "@chojs/web";

@Injectable()
class Catalog {
  readonly titles = new Map([["42", "The Odyssey"]]);
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const title = this.catalog.titles.get(id);
    return title === undefined
      ? new Response("Unknown book", { status: 404 })
      : { id, title };
  }
}

@Module({ providers: [Catalog], controllers: [Books] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

Save this beside it as `check.ts`. It creates the application and passes two requests to its handler, without opening a port.

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  for (const id of ["42", "99"]) {
    const response = await app.handler(new Request("http://library/books/" + id));
    console.log(response.status, await response.text());
  }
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

```text
200 {"id":"42","title":"The Odyssey"}
404 Unknown book
```

On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`, when it creates the injector. Without the flag, Deno stops and asks for the permission. The other pages of this section run their files with the same three commands.

## Trace the dependency

- `providers: [Catalog]` registers the class under the `Catalog` token. [`@Injectable()`](/api/core#symbol-Injectable) declares that the constructor takes no dependencies.
- `dependencies: [Catalog]` tells chō which token to resolve for the first constructor argument. The compiler checks the constructor against that list.
- `controllers: [Books]` registers the HTTP entry point. When creating `Books`, chō looks up `Catalog` in the module that declares `Books`.

Within one injector, consumers of the same class registration receive the same instance. The catalog can hold titles shared across requests. Keep request-specific data on [the request context](/web/context).

## Read a wiring error

chō checks every declaration when the application is created, before any instance exists. To see what a mistake looks like, remove the provider from the module in `app.ts`:

```ts
@Module({ controllers: [Books] })
export class Library {}
```

Run `check.ts` again. `createApp()` now rejects, and the runtime reports the uncaught error. On Deno the first line is:

```text
error: Uncaught (in promise) ChoError: Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.
```

Node.js and Bun print the same `ChoError` message, followed by a stack trace. Read the message from left to right:

| Part | Meaning |
| --- | --- |
| `Cannot resolve Catalog` | The token nothing provides. A token made by `token("branch")` reads `InjectionToken(branch)` here. |
| `(argument #0) of Books` | The consumer, and the position in its dependency list. Positions count from zero. |
| `in module Library` | The module that declares the consumer. chō looks for the token in this module and in the exports of its imports, nowhere else. |
| `Provide it there or import a module that exports it.` | The two fixes: add `Catalog` to the `providers` of `Library`, or import a module that lists it in `exports`. |

Every dependency is required, so a missing one always stops the application at startup. These are the wiring errors a new application meets first. The messages are the ones chō prints for the catalog example:

| Mistake | Code | Message |
| --- | --- | --- |
| A dependency nothing provides | `CHO_CORE_UNRESOLVED_DEPENDENCY` | `Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.` |
| A class in `providers` without `@Injectable` | `CHO_CORE_NOT_INJECTABLE` | `Class Catalog is not injectable. Did you forget @Injectable?` |
| A controller listed in `providers` | `CHO_CORE_MISPLACED_PROVIDER` | `Class Books is a controller: declare it in "controllers", not in "providers".` |
| A token listed twice in one module | `CHO_CORE_DUPLICATE_TOKEN` | `Catalog is declared more than once in module Library (as a provider and as a provider). Declare each token once.` |
| Two providers that need each other | `CHO_CORE_CIRCULAR_DEPENDENCY` | `Circular dependency detected in module Library: Catalog → InjectionToken(loans) → Loans → Catalog` |

Every error chō raises is a `ChoError` with a stable `code`. The message is for people and can be reworded in a release, so code that reacts to an error checks the code with `isChoError`:

```ts
import { isChoError } from "@chojs/web";
import { createApp } from "./app.ts";

try {
  await createApp();
} catch (error) {
  if (isChoError(error, "CHO_CORE_UNRESOLVED_DEPENDENCY")) {
    console.error("Wiring:", error.message);
  } else {
    throw error;
  }
}
```

With the provider still removed, this prints `Wiring:` followed by the message above. Restore `providers: [Catalog]` before continuing. [Diagnose an application failure](/reference/errors) lists the codes by package.

## Choose the next step

| Requirement | Mechanism |
| --- | --- |
| Inject a string, interface or asynchronously constructed client | [Supply values with tokens and factories](/di/providers) |
| Supply a fixed value, select an implementation or alias an existing service | [Supply a value, class, alias or factory](/di/recipes/bindings) |
| Create a fresh object per operation or share it within one request | [Share an instance or create one per operation](/di/recipes/lifetimes) |
| Use one catalog in several modules | [Share providers across modules](/di/modules) |
| Release a client or replace it during a test | [Dependency initialization and disposal](/di/lifecycle) |
| Share instances between HTTP and message handlers | [Share a store between HTTP and messages](/message/with-web) |
