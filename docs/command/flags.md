---
description: Declare the flags of a command, see how @chojs/command reads each word of a command line, and how it finds the command.
---

# Parse flags and positional arguments

Declare flags whose spelling or type matters. Catalog identifiers, for example, may have leading zeros. Declaring a flag as `string` preserves those characters.

Save as `import.ts`, in a project with `@chojs/command` installed ([Build a shelf-label CLI](/command/quick-start) has the install command). The two actions print the command that ran and the arguments it received.

<<< @/examples/command/import.ts

::: code-group

```sh [Deno]
deno run --allow-env import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Node.js]
npx tsx import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Bun]
bun run import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

:::

```text
import {"_":["books.csv"],"branch":"007","tag":["new","fiction"],"p":true,"preview":true,"color":false}
```

The command receives the positional `books.csv`, the branch as the string `"007"`, both tags in an array, `true` under both names of the alias, and `false` for the negated flag. Without `string`, a numeric-looking flag value can become a number. On Deno, `--allow-env` lets chō read its two debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`, without Deno stopping to ask.

With `import books.csv` alone, the defaults apply:

```text
import {"_":["books.csv"],"branch":"001","color":true,"preview":false,"p":false,"tag":[]}
```

## Choose a flag declaration

The second argument of `@Action`, and the first of `@Main`, is a [`CommandFlags`](/api/command#symbol-CommandFlags) object.

| Setting | Meaning |
| --- | --- |
| `boolean` | A switch that does not consume the next word |
| `string` | Preserve the supplied text |
| `collect` | Gather repeated values in an array |
| `negatable` | Accept `--no-name` for a boolean option |
| `alias` | Map alternative names, including short flags |
| `default` | Value to use when the flag is omitted |
| `describe` | Text displayed in command help |

The flags of a command apply when that command runs, and only then: `list` above knows nothing of `--branch`. A malformed declaration throws when the class is defined: `CHO_COMMAND_INVALID_FLAGS` for a list or a map of the wrong type, `CHO_CORE_UNKNOWN_OPTION` for a key that is not in the table (`strings`, say), and `CHO_COMMAND_RESERVED_FLAG` for a flag named `help` or `version`.

Check required values and allowed combinations inside the command or a middleware. The parser handles syntax. Your command defines what counts as valid input.

## How each word is read

Undeclared flags reach the handler too, typed from the command line alone. The table gives the arguments written after `import.ts` and what the command receives. Each row was run with the file above.

| Arguments | Result |
| --- | --- |
| `import 007 0x10 1e3` | `_: ["007", "0x10", "1e3"]`. Positionals are strings, as typed |
| `import --branch 7` | `branch: "7"`. A declared `string` is kept as typed, and `007` stays `"007"` |
| `import --out dir --copies=007` | `out: "dir"`, `copies: 7`. An undeclared flag takes the next word as its value, and a value that looks like a number becomes one |
| `import -xp` | `x: true`, `p: true`, `preview: true`. Short flags can be written together |
| `import -5 3` | `_: ["-5", "3"]`. A negative number is a positional. A digit is a flag only when it is declared (`boolean: ["1"]` for `-1`) |
| `import --offset -5` | `offset: -5` |
| `import --branch ""` | `branch: ""`. An empty word is a value |
| `import -p=false`, `import --preview=false` | `preview: false`, in both forms |
| `import --no-color`, `import --color=false` | `color: false` |
| `import a -- --branch b` | `_: ["a", "--branch", "b"]`, and `branch` keeps its default. Words after `--` are positionals |
| `-- import a` | No command: a word after `--` never names one. The global help is printed, with status `0`. `bun run` takes a leading `--` for itself, so on Bun this line runs `import` |
| `--help import` | The help of `import`. `--help` and `--version` never take a value, and are never passed to a command |
| `--no-help import x`, `--help=false import x` | Runs `import`: both forms turn the reserved flag off |
| `--profile list import books.csv` | Runs `list` with `profile: true` and `_: ["import", "books.csv"]`. The next section explains why |

## Finding the command

In action mode the command is the first word that names an action and is not a flag, the value of a flag the application declares, or after `--`. Only a word after a flag that the application declares as `string` or `collect` is known to be a value before the command is found. That is why `--profile list import books.csv` runs `list`: nothing says `--profile` takes a value, and `list` is an action name.

Put value-taking flags that can precede the command in `parseOptions`. In `import.ts`, change the call that creates the application:

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  parseOptions: { string: ["profile"], boolean: ["verbose"] },
});
```

The same command line now selects `import` and supplies `"list"` as the profile:

```text
import {"_":["books.csv"],"profile":"list","branch":"001","color":true,"verbose":false,"preview":false,"p":false,"tag":[]}
```

Once the action is selected, its flag declarations are combined with the application's parser options. [`ParserOptions`](/api/command#symbol-ParserOptions) takes `boolean`, `string`, `collect`, `negatable`, `alias` and `default`, as a command does, and the parser's own `stopEarly`, `"--"` and `unknown`. When no word names an action, the first positional before `--` is reported as an unknown action, with status `1`.

## Read the context

A command method, its middlewares and its error handler receive one [`ChoCommandContext`](/api/command#symbol-ChoCommandContext) per run.

| Property | Holds |
| --- | --- |
| `args` | The parsed command line: the positionals in `_`, and the flags. In action mode `_` does not include the action name |
| `argv` | The command line, as it was given to `run` |
| `command` | The command that runs: `"main"`, or the name of the action |
| `state` | A `Map` for the run: what a middleware sets, later ones and the command read |

chō consumes the reserved long flags `--help` and `--version`: they are never in `args`. Short names such as `-h` and `-v` remain available to the application.

## Try it: keep the zeros of an identifier

Pass the same value to a declared `string` flag and to an undeclared one. Write the arguments after the run command of your runtime, for example `deno run --allow-env import.ts`:

```console
$ deno run --allow-env import.ts import --branch 007 --copies 007
import {"_":[],"branch":"007","copies":7,"color":true,"preview":false,"p":false,"tag":[]}
```

`branch` kept its zeros and `copies` became the number `7`. If `007` and `7` identify different branches, the `string` declaration is what keeps them apart. Keep it in `parseOptions` whenever the flag can precede the action.
