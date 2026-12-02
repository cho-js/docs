---
description: Give the injector a string, an interface implementation or an asynchronously built value with a typed token and a factory provider.
---

# Supply values with tokens and factories

A **provider** declares how the injector obtains a value for a token. Register a class directly to use it as both token and constructor. Use `provider({ provide, deps, factory })` to supply a value from a factory. Calling `provider()` creates the declaration. The injector calls the factory when it resolves that declaration.

Use a typed token for values such as configuration strings, interface implementations or two separately configured clients of the same class. Export and reuse the same token object. Two calls to `token()` produce different keys, even with identical descriptions.

## Build a provider from dependencies

In a [project with `@chojs/web` installed](/guide/getting-started), save this file as `labels.ts`.

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("library branch");
const LABEL_PREFIX = token<string>("label prefix");

@Injectable([LABEL_PREFIX])
class Printer {
  constructor(readonly prefix: string) {}
  label(title: string) {
    return this.prefix + " " + title;
  }
}

@Module({
  providers: [
    provider({ provide: BRANCH, factory: () => "central" }),
    provider({
      provide: LABEL_PREFIX,
      deps: [BRANCH],
      factory: (branch) => "[" + branch.toUpperCase() + "]",
    }),
    Printer,
  ],
  exports: [Printer],
})
export class LabelsModule {}

@Controller({ dependencies: [Printer] })
class Desk {
  constructor(readonly printer: Printer) {}

  @Get("label")
  label() {
    return this.printer.label("The Odyssey");
  }
}

@Module({ imports: [LabelsModule], controllers: [Desk] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/label"));
  console.log(await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env labels.ts
```

```sh [Node.js]
npx tsx labels.ts
```

```sh [Bun]
bun run labels.ts
```

:::

It prints `[CENTRAL] The Odyssey`. On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without the flag, Deno stops and asks for the permission.

1. `provide: BRANCH` binds the branch token to a factory that returns `"central"`. This factory needs no dependencies, so the declaration omits `deps`.
2. `provide: LABEL_PREFIX` declares a second binding. Its `deps: [BRANCH]` tells the injector to resolve the branch and pass that string as the first argument to the factory. The result is `"[CENTRAL]"`.
3. `Printer` in the module’s `providers` list registers the class under its own token. `@Injectable([LABEL_PREFIX])` declares its constructor argument. The resulting instance uses the prefix each time its `label(title)` method runs.
4. `Desk` receives the printer through `dependencies: [Printer]`. Its module imports `LabelsModule`, which exports the printer and keeps the two tokens private.

A factory can also return a promise. The injector waits for the resolved value before passing it to a dependent factory or constructor.

## Match the declaration to the consumer

| Consumer | Declare its inputs on | What receives the values |
| --- | --- | --- |
| Provider class | `@Injectable([A, B])` | Constructor |
| Controller or module | `dependencies: [A, B]` in decorator options | Constructor |
| Factory provider | `deps: [A, B]` in `provider({...})` | Factory function |

For three constructor parameters, list all three tokens in the same order. TypeScript can catch incompatible types. Two string tokens have the same value type, so their relative order still needs review. Use typed tokens for value inference. Symbols also work as runtime keys.

To replace one of these declarations for a test, pass a provider with the original `provide` token in [`overrides`](/di/lifecycle#overrides-for-tests).

NestJS and Angular name their provider forms `useValue`, `useClass`, `useExisting` and `useFactory`, and call several providers under one token a multi-provider. chō has the one `factory` form. [Supply a value, class, alias or factory](/di/recipes/bindings) has the equivalent of each.

## Rules of tokens and dependencies

- **A string is not a token.** Two packages could pick the same string. A token is a class, a value made by `token<T>()` or a symbol. `@Injectable(["branch"])` does not compile, and at runtime the decorator throws `CHO_CORE_INVALID_OPTION` with `all dependencies must be classes, symbols or injection tokens: "branch"`.
- **Every dependency is required.** There is no optional dependency. A token nothing provides stops the application at startup with [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/di/overview#read-a-wiring-error). For a value that may be absent, provide a default.
- **Write the list in the decorator.** The compiler checks the constructor against a list written as `@Injectable([A, B])` or `dependencies: [A, B]`, so a wrong order of two different types does not compile. A list kept in a variable, as in `const deps = [B, A]` and `@Injectable(deps)`, is not checked.
- **One value per declaration.** The injector calls a factory or a constructor once and gives the same value to every consumer. [Share an instance or create one per operation](/di/recipes/lifetimes) shows how to get a fresh object.

## Try it: read the branch from the environment

Consumers do not change when a provider changes. Add `env` to the import from `@chojs/web` in `labels.ts`, and replace the first provider with one that reads a deployment setting:

```ts
provider({ provide: BRANCH, factory: () => env("BRANCH") ?? "central" }),
```

::: code-group

```sh [Deno]
BRANCH=east deno run --allow-env labels.ts
```

```sh [Node.js]
BRANCH=east npx tsx labels.ts
```

```sh [Bun]
BRANCH=east bun run labels.ts
```

:::

It prints `[EAST] The Odyssey`, and `[CENTRAL] The Odyssey` again without the variable. If obtaining a setting requires I/O, return a promise from the factory. Consumers receive the resolved value.
