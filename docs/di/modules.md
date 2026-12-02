---
description: How a module exports a token, what an importing module can inject, and what chō reports for a private, ambiguous or re-exported one.
---

# Share providers across modules

A module controls which dependency tokens other modules can resolve. In this example, the catalog module exports the `Catalog` token and keeps its branch setting private. The reporting module imports the catalog module to use the store.

## Scope rules

In a [project with `@chojs/web` installed](/guide/getting-started), save this file as `reports.ts`.

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Catalog {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Catalog],
  exports: [Catalog],
})
class CatalogModule {}

@Injectable([Catalog])
class Reports {
  constructor(readonly catalog: Catalog) {}
}

@Controller({ route: "reports", dependencies: [Reports] })
class ReportsDesk {
  constructor(readonly reports: Reports) {}

  @Get("branch")
  branch() {
    return this.reports.catalog.branch;
  }
}

@Module({ imports: [CatalogModule], providers: [Reports], controllers: [ReportsDesk] })
export class ReportsModule {}

const app = await ChoWeb.create(ReportsModule);
try {
  const response = await app.handler(new Request("http://library/reports/branch"));
  console.log(await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env reports.ts
```

```sh [Node.js]
npx tsx reports.ts
```

```sh [Bun]
bun run reports.ts
```

:::

It prints `central`. On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without the flag, Deno stops and asks for the permission.

`Reports` can inject `Catalog` because its module directly imports `CatalogModule` and that module exports the token. `BRANCH` stays private. The catalog still receives its own module's setting, even if the reporting module declares another provider for `BRANCH`.

To see the boundary, ask for the private token from outside. Change `Reports` to `@Injectable([Catalog, BRANCH])` with a second constructor parameter, `readonly branch: string`, and run the file again. The application does not start:

```text
ChoError: Cannot resolve InjectionToken(branch) (argument #1) of Reports in module ReportsModule. Provide it there or import a module that exports it.
```

[Read a wiring error](/di/overview#read-a-wiring-error) explains each part of that message.

## Follow a lookup

1. Start at the module that declares the consumer. A local declaration takes precedence.
2. Inspect the exports of its direct imports. A module can re-export a visible token to make it available one level further.
3. If two imports export different declarations for the requested token, resolution is ambiguous. Use distinct tokens for distinct values or declare a local provider to select the intended value.

Importing the same module through two paths shares its declarations. Registering the same provider class in two modules creates two instances. This distinction matters for connection pools and in-memory stores.

Two limits follow from these rules, and each has its own error at startup.

| Declaration | Code | Message |
| --- | --- | --- |
| `exports: [CatalogModule]` in a module that imports `CatalogModule` | `CHO_CORE_INVALID_EXPORT` | `Module Shared exports the imported module CatalogModule. Re-exporting a module is not supported; export the tokens you need instead.` |
| Two imports, `CatalogModule` and `Archive`, that each provide and export `Catalog` | `CHO_CORE_AMBIGUOUS_TOKEN` | `Catalog is ambiguous in module Library: CatalogModule, Archive export different instances of it. Provide Catalog in Library to choose which one to use.` |

A module re-exports tokens, not modules: write `exports: [Catalog]` in the module that imports `CatalogModule`. An ambiguous token is an error only when something injects or exports it.

## Add a controller

Register a controller in the `controllers` list of the module that owns its entry points. Register its services in `providers` or import them from another module. A module can list visible tokens in `dependencies` to receive their resolved values in its own constructor.

Module imports control visibility, not URLs. To put the routes of one module under a common path segment, give the module a route: with `@Module({ route: "v1", controllers: [Books] })`, a controller whose route is `books` answers at `/v1/books`. A message module takes a `topic` option in the same way. For a segment shared by every module of the application, use the web application's `prefix`, and for a common topic namespace the message application's `prefix`. [Map methods to URLs](/web/routing) · [Name a topic](/message/topics)

## Configure two instances of one client

A class token identifies one visible declaration. When a module needs two differently configured clients, give each a distinct token and supply both from one module. The types stay the same while the identities distinguish the lookups. This module can replace `CatalogModule` in a file like the one above.

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

class CatalogClient {
  constructor(readonly base: URL) {}
}

const ARCHIVE = token<CatalogClient>("archive catalog");
const CURRENT = token<CatalogClient>("current catalog");

@Injectable([ARCHIVE, CURRENT])
class CompareEditions {
  constructor(readonly archive: CatalogClient, readonly current: CatalogClient) {}
}

@Module({
  providers: [
    provider({ provide: ARCHIVE, factory: () => new CatalogClient(new URL("https://archive.example")) }),
    provider({ provide: CURRENT, factory: () => new CatalogClient(new URL("https://catalog.example")) }),
    CompareEditions,
  ],
  exports: [CompareEditions],
})
class EditionsModule {}
```

A consuming module can import `EditionsModule` and inject `CompareEditions`. A controller there that returns `[compare.archive.base.host, compare.current.base.host]` answers `["archive.example","catalog.example"]`. Keeping the client tokens private lets the owning module change the connection details without changing every importer. If an importer needs a different configuration, declare a separate provider for it and use that provider's token explicitly.

When a library module owns a default provider, use [module configuration](/di/configured-modules) to supply deployment settings and share the configured instance across consumers.
