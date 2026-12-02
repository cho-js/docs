---
description: Which decorator mode chō expects, what each runtime needs to run decorated TypeScript, and where argument readers and middleware go.
---

# Configure decorators

Decorators record the classes, methods and dependencies that chō will wire together at startup. The TypeScript types check whether the declarations fit the code. At runtime, chō uses the actual tokens passed to the decorators.

## Select a compiler mode

For standard decorators, use TypeScript 5 or later and omit `experimentalDecorators`. If an existing project enables `experimentalDecorators`, chō also accepts that legacy calling convention. Deno, Bun and Node projects can share decorated classes.

Dependency injection works without `emitDecoratorMetadata` or a `reflect-metadata` import. An interface disappears during compilation, so give interface-shaped values a typed token.

```ts
import { Injectable, token } from "@chojs/web";

export const SHELF = token<string>("default shelf");

@Injectable([SHELF])
export class LabelPrinter {
  constructor(readonly shelf: string) {}
}
```

The decorator connects `SHELF` to constructor position zero. A module still needs to provide a value for that token: [Supply values with tokens and factories](/di/providers) completes this printer and runs it.

## What each runtime needs

| Runtime | To run decorated TypeScript |
| --- | --- |
| Deno | Nothing. `deno run` runs TypeScript decorators directly. |
| Bun | Nothing. `bun run` runs TypeScript decorators directly. |
| Node.js | A tool that transforms them. Run the files with `tsx` (`npm install --save-dev tsx`, then `npx tsx main.ts`), or compile the application with TypeScript 5 or later. |
| Cloudflare Workers | Wrangler, which bundles the TypeScript entry point. |

The projects that `cho new` generates install `tsx` for this reason, on every runtime: it runs the project and its tests on Node.js. [Run chō on your platform](/guide/runtimes) has the commands and the `tsconfig.json` for Node.js.

## No parameter decorators

Put web argument readers on the method. Their order is the order of the values supplied at dispatch. A method may also take the context after those values. In a project with `@chojs/web` installed, save this as `editions.ts`:

```ts
import { Args, ChoWeb, Controller, Get, Module, Param, Query } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"), Query("edition"))
  find(id: string, edition: string | undefined) {
    return { id, edition: edition ?? "first" };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  for (const path of ["/books/42?edition=second", "/books/42"]) {
    const response = await app.handler(new Request("http://library" + path));
    console.log(await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env editions.ts
```

```sh [Node.js]
npx tsx editions.ts
```

```sh [Bun]
bun run editions.ts
```

:::

```text
{"id":"42","edition":"second"}
{"id":"42","edition":"first"}
```

The method reads `GET /books/42?edition=second` as the pair `"42"` and `"second"`. On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without the flag, Deno stops and asks for the permission. [Bind request data to method arguments](/web/arguments) covers parsed bodies and custom readers.

## Order and inheritance

Use a single `@Middlewares(first, second)` when execution order matters. Put routing and input declarations together on public instance methods. A derived controller can reuse a decorated base method. An override can keep the inherited route or supply a new route decorator.

After refactoring a base class, use `printEndpoints(app)` from `@chojs/dev` to see the effective method, path and controller. Install the package with `deno add jsr:@chojs/dev`, `npx jsr add @chojs/dev` or `bunx jsr add @chojs/dev`, save this as `inherit.ts` and run it as above.

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { printEndpoints } from "@chojs/dev";

class Listing {
  @Get("")
  list() { return ["The Odyssey"]; }
}

@Controller({ route: "books" })
class Books extends Listing {}

@Controller({ route: "maps" })
class Maps extends Listing {
  @Get("all")
  override list() { return ["Ithaca"]; }
}

@Module({ controllers: [Books, Maps] })
class Library {}

const app = await ChoWeb.create(Library);
printEndpoints(app);
await app.close();
```

```text
HTTP
GET  /books     Books.list  Library
GET  /maps/all  Maps.list   Library
```

`Books` inherits the route of `Listing.list`. `Maps` overrides the method and declares its own. [Inspect an application](/advanced/inspect-application)

## Move a controller between runtimes

Keep the decorators and explicit constructor dependency list in the shared source file. Put runtime-specific listener or process APIs in the launcher. When the launcher changes from Deno to Node.js, make sure its TypeScript toolchain still transforms the chosen decorator syntax.
