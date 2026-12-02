---
description: Give a library module its settings with configure, share the configured module between consumers, and know what configure does not change.
---

# Configure a library module for an application

Use [`configure`](/api/core#symbol-configure) to supply application-specific settings to a module. In this example, `LabelsModule` registers a printer and a default branch name. The application overrides the branch and reuses the printer class.

## Publish a default

In a [project with `@chojs/web` installed](/guide/getting-started), save this file as `labels.ts`. It is the library side.

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

export const BRANCH = token<string>("branch");

@Injectable([BRANCH])
export class Labels {
  constructor(readonly branch: string) {}
  print(title: string) {
    return "[" + this.branch + "] " + title;
  }
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Labels],
  exports: [Labels],
})
export class LabelsModule {}
```

The module exports the printer. Its settings remain private to the module's injector scope, even though the TypeScript file exports the token so callers can configure it.

## Supply the branch and use the printer

Save the application beside it as `main.ts`.

```ts
import { ChoWeb, configure, Controller, Get, Module, provider } from "@chojs/web";
import { BRANCH, Labels, LabelsModule } from "./labels.ts";

export const EastLabels = configure(LabelsModule, {
  name: "EastLabels",
  providers: [provider({ provide: BRANCH, factory: () => "east" })],
});

@Controller({ dependencies: [Labels] })
class Desk {
  constructor(readonly labels: Labels) {}

  @Get("label")
  label() {
    return this.labels.print("Odyssey");
  }
}

@Module({ imports: [EastLabels], controllers: [Desk] })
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
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

It prints `[east] Odyssey`. With `imports: [LabelsModule]` in place of `EastLabels`, it prints `[central] Odyssey`. On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without the flag, Deno stops and asks for the permission.

The replacement matches the original provider by token. The configured class inherits the module's controllers, exports, middleware and options. If the replacement factory needs a settings service, include its module in `imports` on the same `configure` call and list the service’s token in the provider’s `deps`. The imported module must export that token.

## Decide which consumers share the instance

Import the same `EastLabels` constant wherever consumers should share the printer. Every call to `configure` creates a distinct module with its own providers. A module that imports the original `LabelsModule` still receives the central branch. Give distinct configurations meaningful names so dependency diagnostics identify the relevant one.

For a test that substitutes a provider throughout an application graph, pass `overrides` at application creation. For production configuration that belongs to one module, import the configured module at its point of use. [Dependency initialization and disposal](/di/lifecycle) · [Configuration API](/api/core#symbol-configure)

## What configure does not do

- **It takes `imports`, `providers` and `name`, and nothing else.** Controllers, exports and options such as `route` stay as the module declares them. Another key does not compile, and at runtime it throws `CHO_CORE_UNKNOWN_OPTION`: `configure(): unknown option "controllers". Known options: imports, name, providers`.
- **It does not change the original module.** The result is a new module that extends it. A module that imports the original does not get the configured providers.
- **The original and the configured module do not mix in one importer.** With `imports: [LabelsModule, EastLabels]`, the two export different printers under one token, and injecting `Labels` fails at startup with `CHO_CORE_AMBIGUOUS_TOKEN`:

  ```text
  Labels is ambiguous in module Library: LabelsModule, EastLabels export different instances of it. Provide Labels in Library to choose which one to use.
  ```

  Keep the result of `configure` in one exported constant and import that constant everywhere.

## Require a setting instead of defaulting it

`LabelsModule` ships a default branch. A library module that has no sensible default declares a placeholder: a provider whose factory throws, with a message that says what to supply. `configure` replaces the placeholder, so it never runs in an application that configured the module.

```ts
provider({
  provide: BRANCH,
  factory: (): string => {
    throw new Error("Give BRANCH to LabelsModule with configure()");
  },
}),
```

An application that imports the module without configuring it does not start. Creating it rejects with `CHO_CORE_CREATE_FAILED` and the message `Failed to create InjectionToken(branch) in module LabelsModule`. The error thrown by the factory is its `cause`.
