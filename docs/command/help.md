---
description: Describe commands with @Help and flag declarations, and read the exact text that --help and --version print.
---

# Write help that matches the CLI

Help is generated from controller and method metadata. A user can inspect an installed command even when a service normally needed by its handler is offline. chō checks declarations during startup and constructs command dependencies when a command actually runs.

## Describe an operation once

Save as `help.ts`, in a project with `@chojs/command` installed ([Build a shelf-label CLI](/command/quick-start) has the install command).

<<< @/examples/command/help.ts

::: code-group

```sh [Deno]
deno run --allow-env help.ts --help
deno run --allow-env help.ts label --help
```

```sh [Node.js]
npx tsx help.ts --help
npx tsx help.ts label --help
```

```sh [Bun]
bun run help.ts --help
bun run help.ts label --help
```

:::

On Deno, `--allow-env` lets chō read its two debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`, without Deno stopping to ask. Help is printed to stdout, and the status is `0`.

## The global help

`help.ts --help`, and `help.ts` with no argument, print every action:

```text
Usage: library <command> [options] [args]

Catalog:
  label   Print a shelf label
  import  Import books from a file

Commands:
  overdue

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

- The usage line starts with the `name` given to `ChoCommand.create`.
- Actions are grouped under the first line of their controller's `@Help`. The actions of a controller without `@Help` are under `Commands`.
- Each action shows the first line of its own `@Help`. An action without one, such as `overdue`, is listed by name alone.
- Groups and actions keep the order of their declaration.
- An unknown action with `--help` prints this text too: `help.ts nope --help`. Without `--help`, an unknown action is an error with status `1`.

## The help of one action

`help.ts label --help` prints the full description and the flags the action declares:

```text
Usage: library label [options] [args]

Print a shelf label
Pass the book title as one quoted argument.

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

`help.ts import --help` shows the other ways a flag is written:

```text
Usage: library import [options] [args]

Import books from a file

Options:
  -p, --preview     Read the file and change nothing
  --tag <value>...  Attach a tag
  --[no-]color
  --help            Show this help
  --version         Show the version
```

| In the options | Meaning |
| --- | --- |
| `-p, --preview` | A flag with its other names from `alias`, the shortest first |
| `--shelf <value>` | A `string` flag: it takes a value |
| `--tag <value>...` | A `collect` flag: it can repeat |
| `--[no-]color` | A `negatable` flag: `--color` or `--no-color` |
| `(default: general)` | The flag's entry in `default`, after its description |
| `--help`, `--version` | The two reserved flags, listed last in every help |

A flag is listed when `boolean`, `string`, `collect` or `negatable` names it. A flag that `negatable` alone declares, such as `color` above, is listed as `--[no-]color` with no value. A flag named only in `alias`, `default` or `describe` is not listed: a `describe` entry alone does not add a row. The `describe` map is a key of [`CommandFlags`](/api/command#symbol-CommandFlags). Flags follow the order `boolean`, `string`, `collect`, `negatable`.

## A single command

In `@Main` mode there is one help text: the usage, the controller's `@Help`, the method's `@Help`, then the options. The `count.ts` of [Choose a command layout](/command/commands#one-implicit-command) has both texts and one flag. `deno run --allow-env count.ts --help` prints:

```text
Usage: count [options] [args]

Count words

Print the number of arguments
Quote an argument to keep its spaces.

Options:
  -q, --quiet  Print nothing
  --help       Show this help
  --version    Show the version
```

Use controller help for the program description and method help for usage details. In action mode, give each method a first line that makes sense in the command list.

## Check the public interface

| Invocation | Output |
| --- | --- |
| `library` with named actions | Global usage and command groups |
| `library --help` | Global help, or the single command's help in `@Main` mode |
| `library label --help`, `library --help label` | Usage, description and flags for `label` |
| `library nope --help` | Global help |
| `library --version` | `library version 1.0.0` when configured with that version |
| `library --version` with no `version` option | `library (no version)` |

`@Help` text must be a non-empty string. `--help` wins over `--version` when a command line has both. Run the actual help command when reviewing aliases, defaults and argument examples.

## Try it: describe the flag without a description

`--[no-]color` has no text in the help of `import`. In `help.ts`, add an entry to the `describe` map of that action:

```ts
describe: {
  preview: "Read the file and change nothing",
  tag: "Attach a tag",
  color: "Colour the report",
},
```

Run `import --help` again. The row becomes:

```text
  --[no-]color      Colour the report
```
