---
description: How modules decide which dependencies a controller can inject, and what chō prepares at startup and for each request, command or message.
---

# Modules, dependencies and dispatch

Module declarations determine which dependencies a controller can use. The injector resolves those dependencies when it constructs the controller. At dispatch, the HTTP method and path, command name or message topic select which controller method runs.

## Decide who owns a dependency

![Library imports CatalogModule and declares the Books controller. CatalogModule provides and exports Catalog. The import makes that token available for Books to inject.](/diagrams/module-scope.svg)

`Library` imports `CatalogModule`, which exports the `Catalog` token. This makes the catalog available to the `Books` controller declared in `Library`. In a [project with `@chojs/web` installed](/guide/getting-started), save this file as `library.ts`.

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
class Catalog {
  titles() { return ["The Odyssey"]; }
}

@Module({ providers: [Catalog], exports: [Catalog] })
class CatalogModule {}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get("")
  list() { return this.catalog.titles(); }
}

@Module({ imports: [CatalogModule], controllers: [Books] })
export class Library {}
```

1. `@Injectable()` declares that `Catalog` has no constructor dependencies. Its `titles()` method implements the catalog operation.
2. `providers: [Catalog]` is shorthand for using the class as both the token and the constructor. `exports: [Catalog]` makes the token visible to modules that import `CatalogModule`.
3. `dependencies: [Catalog]` tells the injector to pass the resolved catalog instance as the first argument to the `Books` constructor. The handler calls `this.catalog.titles()` on that instance.
4. `@Get("")` binds `list` to the controller's base route. A request to `GET /books` returns the list as JSON.
5. `imports: [CatalogModule]` gives `Library` access to the exported catalog. The injector resolves `Books` in `Library` because that module declares the controller.

To see the route answer, save this beside it as `main.ts`. It creates the application and passes one request to its handler, without opening a port.

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./library.ts";

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/books"));
  console.log(response.status, await response.text());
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

It prints `200 ["The Odyssey"]`. On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without the flag, Deno stops and asks for the permission.

`Library` is a feature module: a module that declares controllers. A second feature that imports `CatalogModule` can use the same catalog instance in the same injector. Registering the class again in the second feature creates a separate declaration. For an interface, a number or a connection built asynchronously, register a typed token with a factory. [Share providers across modules](/di/modules) · [Supply values with tokens and factories](/di/providers)

## Draw the dependency graph from these classes

The development tools read the decorators of `library.ts` and print its graph as Mermaid diagram source. Install `@chojs/dev`:

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

Save this as `graph.ts`, beside `library.ts`:

```ts
import { toMermaid } from "@chojs/dev";
import { Library } from "./library.ts";

console.log(toMermaid(Library));
```

::: code-group

```sh [Deno]
deno run --allow-env graph.ts
```

```sh [Node.js]
npx tsx graph.ts
```

```sh [Bun]
bun run graph.ts
```

:::

```text
flowchart LR
  subgraph n0["Library"]
    n1(["Books"])
    n2[/"GET /books"/]
  end
  subgraph n3["CatalogModule"]
    n4["Catalog"]
  end
  n0 ==> n3
  n1 --> n4
  n1 --- n2
  classDef exported stroke-width:3px
  class n4 exported
```

Follow the import from `Library` to `CatalogModule` (`n0 ==> n3`), then the injection from `Books` to `Catalog` (`n1 --> n4`). The tool creates no instance and starts no application. Changing the declarations changes the diagram on the next run. [Inspect an application](/advanced/inspect-application)

## Separate startup work from invocation work

In this table `App` stands for the root module of each application. `Library` above is a web root. A command application needs a root with a command controller: `ChoCommand.create(Library)` throws `No @Main or @Action methods found in the application`.

| Boundary | What chō prepares | What happens for each input |
| --- | --- | --- |
| HTTP | `await ChoWeb.create(App)` resolves dependencies and compiles routes | The router matches method and path, creates a context and runs the matching pipeline |
| Command | `ChoCommand.create(App)` checks the declarations and builds the parser | `run(argv)` selects an action and resolves its dependencies on first use. Help and version take a shorter path |
| Message | `await ChoMessage.create(App)` resolves dependencies and compiles topics. `start()` connects the linker, the object an adapter supplies to reach its broker | The exact topic selects a pipeline. The adapter interprets completion, a reply or a failure according to the broker |

A controller can serve concurrent inputs. Its dependencies belong to the injector. The current request's principal, a command's flags and a delivery's headers belong to that invocation. Middleware and handlers can exchange derived values through the context's state map. [Share an instance or create one per operation](/di/recipes/lifetimes)

## Give resources an owner

For an HTTP API and a message consumer in one process, create the web app and pass its injector to `ChoMessage.from(web.injector)`. Both controllers can now call the same catalog. Two independent calls to `create` give each application its own injector. Across processes, shared state requires an external store.

On shutdown, stop accepting inputs, drain the work using the catalog, and close the injector owner last. The injector releases disposable values in reverse creation order, so a service can finish using a connection before the connection closes. [Share a store between HTTP and messages](/message/with-web) · [Dependency initialization and disposal](/di/lifecycle)
