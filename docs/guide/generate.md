---
description: Scaffold a controller, a service or a module with cho generate, read what the command prints and register the new class yourself.
---

# Generate a controller, service or module

In a [workspace created by `cho new`](/guide/create-workspace), use `cho generate` to scaffold a part for a web, CLI or message application. The project kind determines the decorators and imports. The command writes new files and changes none: it prints what to add to a module, and you decide which module owns the new class.

## Add an HTTP endpoint to the starter

From a workspace with a web application named `api`, preview a controller and then create it:

```console
$ cho generate controller books --project api --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  apps/api/books.ts
  create  apps/api/books_test.ts

$ cho generate controller books --project api --yes
Created apps/api/books.ts, apps/api/books_test.ts

Nothing uses it yet. Add it to a module, as the one of apps/api/app.ts:

  import { Books } from "./books.ts";

  @Module({ controllers: [Books] })

Its test runs with the tests of the project, in apps/api:

  deno test --allow-env
```

The text after `Created` is the instruction. It names the module file of the project, the import to add there and the option that takes the class. The last line is the test command for the runtime of the workspace: `npx tsx --test` on Node.js, `bun test` on Bun. In `apps/api/app.ts`, add the import and append the class to the existing controller list:

```ts
import { Books } from "./books.ts";

// Keep the starter's HelloController declaration here.
@Module({ controllers: [HelloController, Books] })
export class AppModule {}
```

Start the application with `cho serve api`. The original controller still handles `GET /`, and `curl http://localhost:3000/books` now returns `{"message":"Hello from books"}`. In a CLI project the same generator creates a `books` action. In a message project it creates a subscription to `books.hello`.

## Choose the part and its owner

| Part | What the CLI writes | What it tells you to add |
| --- | --- | --- |
| `controller` | `<name>.ts` with a controller and one endpoint, and `<name>_test.ts` | `controllers: [Name]` in a module |
| `service` | `<name>.ts` with an injectable class and one method, and `<name>_test.ts` | `providers: [Name]` in a module, and `dependencies: [Name]` on each class that uses it |
| `module` | `<name>.ts` with a class decorated with `@Module({})` | `imports: [Name]` in the consuming module |

For example, group a service and its module under the same feature directory:

```sh
cho generate service bookStore --project api --path apps/api/catalog --yes
cho generate module catalogModule --project api --path apps/api/catalog --yes
```

The first command writes the class `BookStore` in `apps/api/catalog/book-store.ts`, with its test. The second writes `CatalogModule` in `apps/api/catalog/catalog-module.ts`. Register `BookStore` in the `providers` of `CatalogModule`. If other modules need to inject it, also include it in `exports`, then import `CatalogModule` in those modules, as the command suggests for `apps/api/app.ts`:

```text
  import { CatalogModule } from "./catalog/catalog-module.ts";

  @Module({ imports: [CatalogModule] })
```

[Share providers across modules](/di/modules)

## Names, folders and unattended use

Run `cho generate` to answer the questions interactively, or `cho help generate` for the command syntax. With `--yes` (or `-y`), supply both the part and its name. A workspace with one application selects it automatically. With several applications, run inside the intended application or pass `--project`. Libraries are not generation targets.

Names start with a letter and can contain letters, digits and hyphen-separated words, up to 64 characters. For example, `userProfile`, `UserProfile` and `user-profile` produce the class `UserProfile` in `user-profile.ts`. No controller or service suffix is added automatically. The default destination is the application root. Give `--path` relative to the workspace root, inside the selected application. The CLI creates missing directories and refuses to overwrite an existing file.

## What the command refuses

Each refusal prints one line starting with `Error:`, writes nothing and exits with status 1.

| You typed | Why it is refused |
| --- | --- |
| `cho generate module module` | The class would be `Module`, a name the generated file imports from the framework. The same holds for `Action`, `Controller`, `Get`, `Help`, `Injectable` and `Subscribe`. Choose a longer name, such as `catalogModule`. |
| `cho generate service books` after `cho generate controller books`, in one folder | Both parts would be `books.ts`. A controller and a service of one feature need two names, or two folders. |
| `cho generate controller 9lives` | A name starts with a letter. |
| `--path libs` for a part of `api` | The folder must be the project's folder or one under it. |
| `--project shared`, where `shared` is a library | A library has no chō package, so there are no decorators to import. |
| A command with an open question and no terminal | Give every answer on the command line, or `--yes` for the defaults. The part and the name have no default. |

For instance:

```console
$ cho generate module module --yes
Error: The name "module": The class would be Module, a name its file imports from the framework: another name, such as usersModule

$ cho generate service books --project api --yes
Error: apps/api/books.ts exists already. Nothing was written.
```
