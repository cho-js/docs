# Modules, dependencies and dispatch

A module answers a design question before any input arrives. If a controller asks for a catalog, which catalog is it allowed to use, who creates it, and how long does it live? A route answers a different question at invocation time. Given this URL, command name or topic, which method should run?

## Decide who owns a dependency

![Library imports CatalogModule and declares the Books controller. CatalogModule provides and exports Catalog. The import makes that token available for Books to inject.](/diagrams/module-scope.svg)

Read the top arrow from the consuming module to the providing module. The bottom arrow follows a constructor dependency. In this example the provider is a class, so the class itself serves as its lookup token.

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

1. `@Injectable()` declares how to construct the catalog. Its empty dependency list is sufficient because the catalog has no constructor inputs.
2. `providers: [Catalog]` registers the class in its owning module. `exports: [Catalog]` makes that registration visible across an import.
3. `dependencies: [Catalog]` asks the injector to supply that token at constructor position zero. The constructor holds the resolved object for subsequent requests.
4. `@Get("")` binds `list` to the controller's base route. A request to `GET /books` returns the list as JSON.
5. `imports: [CatalogModule]` gives `Library` access to the exported catalog. The injector resolves `Books` in `Library` because that module declares the controller.

A second feature that imports the same module can use the same catalog instance in the same injector. Registering the class again in the second feature creates a separate declaration. For an interface, a number or a connection built asynchronously, register a typed token with a factory. [Module visibility](/di/modules) · [Tokens and factories](/di/providers)

## Draw the dependency graph from these classes

With `@chojs/dev` installed, add these lines to a development script that imports the exported `Library` root module:

```ts
import { toMermaid } from "@chojs/dev";
import { Library } from "./library.ts";

console.log(toMermaid(Library));
```

Save the module example above as `library.ts`. The tool reads its decorators and emits Mermaid diagram source. Follow the import from `Library` to `CatalogModule`, then the injection from `Books` to `Catalog`. Changing the declarations changes the diagram on the next run. [Install and use the development tools](/advanced/inspect-application)

## Separate startup work from invocation work

| Boundary | What chō prepares | What happens for each input |
| --- | --- | --- |
| HTTP | `await ChoWeb.create(Library)` initializes providers and compiles routes | The router matches method and path, creates a context and runs the matching pipeline |
| Command | `ChoCommand.create(Library)` checks the declarations and builds the parser | `run(argv)` selects an action and resolves its dependencies on first use. Help and version take a shorter path |
| Message | `await ChoMessage.create(Library)` initializes providers and compiles topics. `start()` connects a configured linker | The exact topic selects a pipeline. The adapter interprets completion, a reply or a failure according to the broker |

A controller can serve concurrent inputs. Its dependencies belong to the injector. The current request's principal, a command's flags and a delivery's headers belong to that invocation. Middleware and handlers can exchange derived values through the context's state map. [Provider lifetimes](/di/recipes/lifetimes)

## Give resources an owner

For an HTTP API and a message consumer in one process, create the web app and pass its injector to `ChoMessage.from(web.injector)`. Both controllers can now call the same catalog. Two independent calls to `create` give each application its own injector. Across processes, shared state requires an external store.

On shutdown, stop accepting inputs, drain the work using the catalog, and close the injector owner last. The injector releases disposable values in reverse creation order, so a service can finish using a connection before the connection closes. [Share an inventory across HTTP and messages](/message/with-web) · [Disposal](/di/lifecycle)
