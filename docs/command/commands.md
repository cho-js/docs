---
description: Choose between one implicit @Main command and named @Action commands, and learn the rules for names, groups and inherited commands.
---

# Choose a command layout

Use [`@Main`](/api/command#symbol-Main) when the executable accepts arguments directly, as in `library "The Odyssey"`. Use `@Action("label")` when the first word selects a subcommand, as in `library label "The Odyssey"`.

## One implicit command

Save as `count.ts`, in a project with `@chojs/command` installed ([Build a shelf-label CLI](/command/quick-start) has the install command).

<<< @/examples/command/count.ts

::: code-group

```sh [Deno]
deno run --allow-env count.ts a b
```

```sh [Node.js]
npx tsx count.ts a b
```

```sh [Bun]
bun run count.ts a b
```

:::

Each prints `main: 2`. `Count` is registered in the module's `controllers` list, and the module is what `ChoCommand.create` receives. The context identifies the command as `"main"`. All positionals remain available to the handler: no word is taken as a command name, so `count.ts label x` prints `main: 2` as well. The first argument of `@Main` declares the flags of the command, as the second argument of `@Action` does: `count.ts -q a b` prints nothing. [Write help that matches the CLI](/command/help#a-single-command) shows what `count.ts --help` prints. On Deno, `--allow-env` lets chō read its two debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`, without Deno stopping to ask.

## Named actions

Use `@Action(name, flags?)` on each public instance method and register its controller. An action receives its arguments with the matched name removed. [Build a shelf-label CLI](/command/quick-start) shows a complete action, module and process entry point.

A command application must declare either one `@Main` or one or more named actions. chō checks the complete module graph during creation, so a second `@Main` in an imported module also fails. A controller's ordinary helper methods remain private to its implementation unless decorated as commands.

The rules for a name and for the method that carries it:

- A name is a non-empty string, with no whitespace, that does not start with `-`. Any other character is allowed: `x-y`, `v1.2` and `42` are names.
- Names share one namespace across the whole application. Two actions with the same name, in any controllers or modules, are an error.
- There are no nested subcommands. `library shelf add` is the action `shelf` with the positional `add`, not an action `add` inside a group `shelf`.
- A command method is a public, non-static method with a string name, and carries at most one `@Main` or `@Action`.

Each broken rule is a `ChoError` with a code. A mistake in a decorator is thrown when the class is defined. A mistake in the application as a whole is thrown by `ChoCommand.create`.

| Mistake | Thrown by | Code |
| --- | --- | --- |
| A name that is empty, has whitespace or starts with `-` | The decorator | `CHO_COMMAND_INVALID_ARGUMENT` |
| `@Main` or `@Action` on a static, `#private` or symbol-named method | The decorator | `CHO_COMMAND_INVALID_TARGET` |
| A second `@Main` or `@Action` on one method | The decorator | `CHO_COMMAND_DUPLICATE_DECORATOR` |
| No command in the application | `ChoCommand.create` | `CHO_COMMAND_NO_COMMANDS` |
| `@Main` and `@Action` together | `ChoCommand.create` | `CHO_COMMAND_MIXED_COMMANDS` |
| More than one `@Main` | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_MAIN` |
| Two actions with one name | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_ACTION` |

The message of a duplicate names both methods: `Duplicate @Action("label"): declared on Catalog.label and Labels.print`. [Report failures and exit codes](/command/errors#fail-at-startup) shows how to test for a code.

## Group and extend commands

Controllers can group actions such as inventory and reporting. Give each controller a [`@Help`](/api/command#symbol-Help) heading to group those actions in global help. The actions of a controller without one are listed under `Commands`. [Write help that matches the CLI](/command/help) prints both. Separate modules can own their providers while contributing commands to the same executable.

A subclass inherits decorated commands from its base class. An override keeps the inherited command unless it declares one itself: `@Help` or `@Middlewares` on the override add to what the parent declared, and `@Action(…)` on it replaces the command. Save as `archive.ts`:

<<< @/examples/command/archive.ts

Only `Archive` is a controller. Its `list` method overrides the base method and still answers the action `list`:

```console
$ deno run --allow-env archive.ts list classics
Archive
Books on shelf classics
$ deno run --allow-env archive.ts
Usage: library <command> [options] [args]

Commands:
  list   List the books of a shelf
  count

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

With Node.js write `npx tsx archive.ts`, and with Bun `bun run archive.ts`. Check global help after moving commands between controllers to verify the public names and grouping.

## Find the module behind a command

In [Build a catalog audit command](/command/file-audit), the root module is exported as `AuditModule`. The inspector that lists its commands is in `@chojs/dev`, a package for development:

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

Save as `inspect.ts` beside the `app.ts` of the audit:

<<< @/examples/audit/inspect.ts

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
COMMAND
main  Audit.check  AuditModule
```

The table identifies `Audit.check` and its owning module. Pass the module class for CLI inspection. The file reader and action do not run when chō reads their declarations. [Inspect an application](/advanced/inspect-application)

## Try it: mix the two layouts

In `count.ts`, import `Action` and add a second method to `Count`:

```ts
@Action("total")
total() {}
```

Run the file again. `ChoCommand.create` throws before any command line is read, and the runtime prints the error with its stack:

```text
ChoError: Mixing @Main and @Action methods in the same application is not allowed
```

Its `code` is `CHO_COMMAND_MIXED_COMMANDS`. Remove `@Main()` from `count`, or `total`, to choose one layout.
