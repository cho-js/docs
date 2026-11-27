# Generate a controller, service or module

In a chō 3.8 workspace, use `cho generate` to scaffold a part for a web, CLI or message application. The project kind determines the decorators and imports. You decide which module owns the new class.

## Add an HTTP endpoint to the starter

From a [generated workspace](/guide/create-workspace) with a web application named `api`, preview a controller and then create it:

```sh
cho generate controller books --project api --yes --dry-run
cho generate controller books --project api --yes
```

This creates `apps/api/books.ts` and `apps/api/books_test.ts`. In `apps/api/app.ts`, add the import and append the class to the existing controller list:

```ts
import { Books } from "./books.ts";

// Keep the starter's HelloController declaration here.
@Module({ controllers: [HelloController, Books] })
export class AppModule {}
```

Start the application with `cho serve api`. The original controller still handles `GET /`, and `GET /books` now returns `{"message":"Hello from books"}`. In a CLI project the same generator creates a `books` action. In a message project it creates a subscription to `books.hello`.

## Choose the part and its owner

| Part | What the CLI writes | Where to register it |
| --- | --- | --- |
| `controller` | A controller with one endpoint and a companion test | `controllers` |
| `service` | An injectable class with one method and a companion test | `providers`. Declare the dependency on each class that consumes it. |
| `module` | A class decorated with `@Module({})` | `imports` of the consuming module |

For example, group a service and its module under the same feature directory:

```sh
cho generate service bookStore --project api --path apps/api/catalog --yes
cho generate module catalog --project api --path apps/api/catalog --yes
```

Register `BookStore` in the generated `Catalog` module's `providers`. If other modules need to inject it, also include it in `exports`, then import `Catalog` in those modules. The CLI prints the suggested registration and leaves existing module files intact. [Share providers between modules](/di/overview)

## Names, folders and unattended use

Run `cho generate` to answer the questions interactively, or `cho help generate` for the command syntax. With `--yes` (or `-y`), supply both the part and its name. A workspace with one application selects it automatically. With several applications, run inside the intended application or pass `--project`. Libraries are not generation targets.

Names start with a letter and can contain letters, digits and hyphen-separated words, up to 64 characters. For example, `userProfile`, `UserProfile` and `user-profile` produce the class `UserProfile` in `user-profile.ts`. No controller or service suffix is added automatically. The default destination is the application root. Give `--path` relative to the workspace root, inside the selected application. The CLI creates missing directories and refuses to overwrite an existing file.
