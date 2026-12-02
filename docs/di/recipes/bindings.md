---
description: Provider recipes for a fixed value, an implementation of an interface, an alias, a factory and a collection, in one runnable file.
---

# Supply a value, class, alias or factory

chō accepts an [`@Injectable`](/api/core#symbol-Injectable) class directly in `providers` when consumers look it up by class. For an explicit binding, chō has one provider object shape. `provide` is the token consumers request, `deps` lists the inputs in order and `factory` returns the value they receive.

The left column uses the names NestJS and Angular give these bindings. chō has no such options: each one is a factory.

| Binding pattern | In chō |
| --- | --- |
| `useValue` | Return the configuration value or existing object from a zero-argument factory |
| `useClass` | Construct the chosen implementation in the factory for the public token |
| `useExisting` | Depend on the original token and return the resolved object |
| `useFactory` | List the input tokens and compute or asynchronously load the result |
| A multi-provider, several providers under one token | Give each contribution its own token and collect them with an array factory |

The first four recipes build a label printer for a library. Each snippet is part of the same runnable example, `labels.ts`, which [Wire the recipes together](#wire-the-recipes-together) runs.

## Inject a fixed value

<<< @/examples/di/labels.ts#value

A consumer can now request `BRANCH` as a string. To supply an existing object, capture it in the factory, for example `factory: () => settings`. Every consumer of that declaration receives the object you supplied.

## Select an implementation for an interface

<<< @/examples/di/labels.ts#class

Consumers request `PRINTER` and depend only on `LabelPrinter`. The factory owns construction, so `ShelfPrinter` can be an ordinary TypeScript class. To use a different implementation, change the factory. To substitute a recording printer in a test, override `PRINTER` with `provider({ provide: PRINTER, factory: () => recordingPrinter })`. [Overrides for tests](/di/lifecycle#overrides-for-tests)

## Give an existing instance a second token

<<< @/examples/di/labels.ts#alias

Both desks receive the same object. Constructing another `ShelfPrinter` in the alias factory would give the returns desk a second instance. If the original is already registered as an `@Injectable` class, put that class in `deps` and return its instance the same way.

## Build a value from other providers

<<< @/examples/di/labels.ts#factory

chō resolves the printer before calling the outer function. It caches the resulting batch function, which the desk can call with different titles each time. For asynchronous setup, a factory can return a promise. The injector waits for the result before passing it to a dependent constructor or factory.

## Wire the recipes together

<<< @/examples/di/labels.ts#consumer

The controller lists three tokens in `dependencies` and receives their values in the same order. To run it, copy the complete example below into `labels.ts`, in a [project with `@chojs/web` installed](/guide/getting-started).

::: details Complete labels.ts
<<< @/examples/di/labels.ts
:::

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

```text
Central | The Odyssey
true
```

The first line is the label. The second confirms that both printer tokens resolve to the same instance. On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without the flag, Deno stops and asks for the permission.

## Collect several implementations

For a desk that prints to two **different** devices, give each one its own binding. Ask for both in the factory of a typed collection. In `labels.ts`, put these declarations before the controller and add the two providers to the `providers` of `Library`.

```ts
const ARCHIVE_PRINTER = token<LabelPrinter>("archive printer");
const ALL_PRINTERS = token<readonly LabelPrinter[]>("all printers");

const archivePrinterProvider = provider({
  provide: ARCHIVE_PRINTER,
  deps: [BRANCH],
  factory: (branch) => new ShelfPrinter(branch + " archive"),
});
const allPrintersProvider = provider({
  provide: ALL_PRINTERS,
  deps: [PRINTER, ARCHIVE_PRINTER],
  factory: (desk, archive) => [desk, archive],
});
```

Inject `ALL_PRINTERS` to iterate over the devices in the declared order. Registering the same token twice in one module is a duplicate declaration, which chō rejects at startup with `CHO_CORE_DUPLICATE_TOKEN`. When contributions live in separate modules, export each token and import those modules where you declare the collection. [Share providers across modules](/di/modules)

## Try it: an alias or a second instance

In `labels.ts`, make the alias construct its own printer. Replace the `deps` and `factory` lines of `returnsPrinterProvider` with:

```ts
  factory: () => new ShelfPrinter("Returns"),
```

Run the file again with the same command. The output becomes:

```text
Central | The Odyssey
false
```

The two tokens now hold two printers. Use an alias, as before the change, when both names must reach one object, and a second token with its own factory when they must not.
