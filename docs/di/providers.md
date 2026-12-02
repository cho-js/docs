# Supply values with tokens and factories

A **provider** declares how the injector obtains a value for a token. Register a class directly to use it as both token and constructor. Use `provider({ provide, deps, factory })` to supply a value from a factory. Calling `provider()` creates the declaration. The injector calls the factory when it resolves that declaration.

Use a typed token for values such as configuration strings, interface implementations or two separately configured clients of the same class. Export and reuse the same token object. Two calls to `token()` produce different keys, even with identical descriptions.

## Build a provider from dependencies

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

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
```

1. `provide: BRANCH` binds the branch token to a factory that returns `"central"`. This factory needs no dependencies, so the declaration omits `deps`.
2. `provide: LABEL_PREFIX` declares a second binding. Its `deps: [BRANCH]` tells the injector to resolve the branch and pass that string as the first argument to the factory. The result is `"[CENTRAL]"`.
3. `Printer` in the module’s `providers` list registers the class under its own token. `@Injectable([LABEL_PREFIX])` declares its constructor argument. The resulting instance uses the prefix each time its `label(title)` method runs.

A factory can also return a promise. The injector waits for the resolved value before passing it to a dependent factory or constructor.

## Match the declaration to the consumer

| Consumer | Declare its inputs on | What receives the values |
| --- | --- | --- |
| Provider class | `@Injectable([A, B])` | Constructor |
| Controller or module | `dependencies: [A, B]` in decorator options | Constructor |
| Factory provider | `deps: [A, B]` in `provider({...})` | Factory function |

For three constructor parameters, list all three tokens in the same order. TypeScript can catch incompatible types. Two string tokens have the same value type, so their relative order still needs review. Use typed tokens for value inference. Symbols also work as runtime keys.

To replace one of these declarations for a test, pass a provider with the original `provide` token in [`overrides`](/di/lifecycle).

For working equivalents of `useValue`, `useClass`, `useExisting`, `useFactory` and multi-providers, follow the [provider recipes](/di/recipes/bindings).

## Substitute a value without changing its consumers

Keep the same typed token in the constructor dependency list and replace the provider's factory with one that reads deployment settings. If obtaining settings requires I/O, return a promise from that factory. Consumers receive the resolved value.
