# Inject a service into a controller

Dependency injection lets a controller declare what it needs in its constructor. In this example, the module registers a provider for `Catalog`. The injector constructs a catalog and passes that instance to `Books`. On each matching HTTP request, `Books.find` looks up the requested ID in the catalog.

```ts
import { Args, Controller, Get, Injectable, Module, Param } from "@chojs/web";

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
```

## Trace the dependency

- `providers: [Catalog]` registers the class under the `Catalog` token. [`@Injectable()`](/api/core#symbol-Injectable) declares that the constructor takes no dependencies.
- `dependencies: [Catalog]` tells chō which token to resolve for the first constructor argument. The compiler checks the constructor against that list.
- `controllers: [Books]` registers the HTTP entry point. When creating `Books`, chō looks up `Catalog` in the module that declares `Books`.

Within one injector, consumers of the same class registration receive the same instance. The catalog can hold titles shared across requests. Keep request-specific data on [the request context](/web/context).

## Choose the next step

| Requirement | Mechanism |
| --- | --- |
| Inject a string, interface or asynchronously constructed client | [Typed tokens and factory providers](/di/providers) |
| Supply a fixed value, select an implementation or alias an existing service | [Provider recipes](/di/recipes/bindings) |
| Create a fresh object per operation or share it within one request | [Lifetime recipes](/di/recipes/lifetimes) |
| Use one catalog across features | [Export it from a module](/di/modules) |
| Release a client or replace it during a test | [Provider lifecycle and overrides](/di/lifecycle) |
| Share instances between HTTP and message handlers | [Use one injector](/message/with-web) |

## Choose the owner of a dependency

Put the catalog provider in the feature module that owns its state. When another feature needs it, export the token from the owner and import that module. This gives both controllers access to the same instance through their respective scopes.
