---
description: Declare one command with @chojs/command, run it on Deno, Node.js or Bun, and read its output, its help and its exit code.
---

# Build a shelf-label CLI

The command `library label "The Odyssey" --shelf classics` will print a label. It will also tell a shell script when the title is missing. Begin in a project directory: [Set up a chō project](/guide/getting-started) creates one for each runtime. The one package this tutorial needs is `@chojs/command`:

::: code-group

```sh [Deno]
deno add jsr:@chojs/command
```

```sh [Node.js]
npx jsr add @chojs/command
```

```sh [Bun]
bunx jsr add @chojs/command
```

:::

On Node.js the project must also be an ES module (`"type": "module"` in `package.json`) and have `tsx` installed, as the setup page does: the launcher below uses top-level `await`, and `tsx` runs the TypeScript decorators.

## 1. Declare the command

Save as `app.ts`.

<<< @/examples/command/app.ts

1. `@Help` describes the tool and its action. `@Action("label", …)` makes the first argument `label` select this method.
2. `string: ["shelf"]` keeps the shelf value as text. `alias` lets the caller write `-s`. `default` supplies `general` when the option is absent, and `describe` explains it in help.
3. `const [title] = args._` reads the first positional argument. If it is missing, the action writes to stderr and returns status `2`. On success it prints the label and falls through, which yields status `0`.
4. `@Module` registers the controller. `ChoCommand.create` gives the parser a program name and version to display.

## 2. Connect the process

Save as `cli.ts` beside `app.ts`. Only this entry point knows where the process keeps its arguments and how it reports an exit code.

<<< @/examples/command/cli.ts

`node:process` exists on Deno, Node.js and Bun, so one launcher serves the three. `process.argv.slice(2)` is the argument list without the runtime and the script name. `run` resolves to an exit code and never ends the process itself. `finally` closes the application, which releases what it created, and `process.exit(code)` then reports the status to the shell.

## 3. Try success, help and failure

::: code-group

```sh [Deno]
deno run --allow-env cli.ts label "The Odyssey" -s classics
deno run --allow-env cli.ts label --help
deno run --allow-env cli.ts label
```

```sh [Node.js]
npx tsx cli.ts label "The Odyssey" -s classics
npx tsx cli.ts label --help
npx tsx cli.ts label
```

```sh [Bun]
bun run cli.ts label "The Odyssey" -s classics
bun run cli.ts label --help
bun run cli.ts label
```

:::

On Deno, `--allow-env` is needed because chō reads the `CHO_DEBUG` and `CHO_DEBUGLOG` variables when it creates the application; without the flag Deno stops and asks for the permission. `--allow-env=CHO_DEBUG,CHO_DEBUGLOG` grants those two variables and no other.

The first invocation prints the label:

```text
[classics] The Odyssey
```

The second prints the help chō builds from the declaration:

```text
Usage: library label [options] [args]

Print a label for a book

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

The last prints `Supply a book title.` to stderr. In a POSIX shell, run `echo $?` immediately afterwards to see status `2`.

## Try it: the answers chō gives itself

Three command lines never reach `label`. The application answers them, and the status tells a script which one it met. Write them after the run command of your runtime (`deno run --allow-env cli.ts`, `npx tsx cli.ts` or `bun run cli.ts`):

| Arguments | Output | Status |
| --- | --- | --- |
| none | The global help, below | `0` |
| `--version` | `library version 1.0.0` | `0` |
| `shelve` | `Error: Action 'shelve' not found. Use --help for usage information.` on stderr | `1` |

```text
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

## Next

- [Choose a command layout](/command/commands): one implicit command with `@Main`, or several named actions.
- [Parse flags and positional arguments](/command/flags) and [Write help that matches the CLI](/command/help) for the declarations used above.
- [Test the CLI contract](/command/testing): call `run` with an argument list and assert the status.
- [Build a catalog audit command](/command/file-audit): a complete single-command project with an injected file reader.
- [Ship a CLI](/command/shipping): how `cli.ts` becomes an executable named `library`.
