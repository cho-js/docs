---
description: Create a command application, run several command lines with it, prepare what a command needs, read the environment and release resources.
---

# Embed or launch a command application

`ChoCommand.create(Root, options)` returns synchronously after checking module wiring and command declarations. `run` is asynchronous. Reusing the application for several runs also reuses the services those runs have initialized.

## Configure the executable

| Option | Purpose |
| --- | --- |
| `name` | Program name in usage and version output. Default `chojs` |
| `version` | Version reported by `--version`. When omitted, chō prints `<name> (no version)` |
| `parseOptions` | Parser options shared by every command |
| `onError` | Error handler used when a command has no closer `@Catch` |
| `overrides` | Replacements for declared providers, typically test doubles |

Every option is optional. [Parse flags and positional arguments](/command/flags#finding-the-command) covers `parseOptions`, [Report failures and exit codes](/command/errors) covers `onError`, and [Test the CLI contract](/command/testing) covers `overrides`.

## Set up before a command

To run setup code before a command, such as opening a connection or reading a configuration file, put it in a provider and make the controller depend on it. The factory may be asynchronous. The injector creates the value before the controller, once per application, and only when a command that needs it runs.

Save as `loans.ts`, in a project with `@chojs/command` installed ([Build a shelf-label CLI](/command/quick-start) has the install command). `LEDGER` is a token: a name for a value that is not a class. Its provider opens the ledger with an asynchronous factory, and `Desk` depends on it.

<<< @/examples/command/loans.ts

[Supply values with tokens and factories](/di/providers) explains `token` and `provider`.

## Pass an argument list

Save as `embed.ts` beside it. It runs four command lines with one application, closes it, and tries a fifth.

<<< @/examples/command/embed.ts

::: code-group

```sh [Deno]
deno run --allow-env embed.ts
```

```sh [Node.js]
npx tsx embed.ts
```

```sh [Bun]
bun run embed.ts
```

:::

After the global help, which the first `run` prints, the output is:

```text
0 after help
open ledger.json
open desk
0 after lend
0 after lend
The Odyssey, The Iliad
0 after list
close desk
close ledger
Error: The injector is disposed
1 after close
```

- Printing help opened nothing. The ledger is opened by the first command that needs it, after `0 after help`.
- The ledger and the desk were created once. The second `lend` and the `list` reuse them, which is why `list` sees both books.
- `close()` disposed the desk, then the ledger: the reverse of their creation.
- After `close()`, a command does not run: `run` prints `Error: The injector is disposed` and resolves to `1`.

Supply one string per shell argument. A quoted title is one array element. Omit the runtime and script name. In a process entry point pass `process.argv.slice(2)` from `node:process`, which Deno, Node.js and Bun all have. See the launcher in [Build a shelf-label CLI](/command/quick-start#_2-connect-the-process). On Deno, `--allow-env` lets chō read its two debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`, without Deno stopping to ask.

## Read the environment

`loans.ts` reads the path of the ledger with `env("LIBRARY_LEDGER")`. `@chojs/command` exports five helpers that read the environment the same way on every runtime:

| Function | Gives |
| --- | --- |
| [`env(key)`](/api/command#symbol-env) | The variable, or `undefined` when it is not set |
| [`envNum(key)`](/api/command#symbol-envNum) | The variable as a number. `NaN` when it is not set, is empty, or is not a number |
| [`envBool(key)`](/api/command#symbol-envBool) | `true` for `1`, `true`, `yes` and `on`, in any case. `false` otherwise |
| [`setEnv(source)`](/api/command#symbol-setEnv) | Says where to read from first: a record of variables, or a function. `process.env` is read after it |
| [`engine()`](/api/command#symbol-engine) | The runtime: `"deno"`, `"node"`, `"bun"`, `"workerd"`, `"edge"` or `"unknown"` |

Because `envNum` gives `NaN` for a missing variable, test for the variable before using the number: `env("COPIES") ? envNum("COPIES") : 1`.

```console
$ LIBRARY_LEDGER=archive.json deno run --allow-env embed.ts
…
open archive.json
```

On Deno, a variable is readable only with permission. `--allow-env` grants every variable. If you narrow it to `--allow-env=CHO_DEBUG,CHO_DEBUGLOG`, add each variable the application reads, here `LIBRARY_LEDGER`. `setEnv` applies to the whole program, so a test can supply a record of variables before it creates the application. [Read configuration across runtimes](/guide/environment)

## Release resources

Close the application after the last run finishes. `run` never does it: instances are kept between runs.

- `close()` disposes every created value that has a `[Symbol.asyncDispose]()` method or, without one, a `[Symbol.dispose]()` method: providers, what provider factories return, controllers and modules. These are the standard methods of explicit resource management, so there is no chō interface to implement. `Ledger` has the first and `Desk` the second.
- Values are disposed in reverse creation order: a value before what it depends on.
- A value that was never created is not disposed. Printing help does not open a connection whose factory is only needed by an action, so there is nothing to close.
- After `close()`, `run` prints `Error: The injector is disposed` and resolves to `1`. `--help` and `--version` still answer.
- The application has `[Symbol.asyncDispose]()` itself, which calls `close()`.

Where the runtime and the TypeScript toolchain support explicit resource management, `await using` closes the application at the end of the block. Save as `using.ts` beside `loans.ts`:

<<< @/examples/command/using.ts

```text
open ledger.json
open desk
close desk
close ledger
done
```

One failure does not stop the other disposals. `close()` then rejects with an `AggregateError` that holds one error per failure, each with the original error as its `cause`. Save as `close.ts`:

<<< @/examples/command/close.ts

```text
Failed to dispose Printer in module Library: The printer is jammed
```

Each failure is a `ChoError` with the code `CHO_CORE_DISPOSE_FAILED`. Calling `close()` again disposes nothing twice: it returns the same disposal, and rejects again when the first call did.

Use `CHO_DEBUGLOG=cho:command` to see command selection and exit codes, and `CHO_DEBUGLOG=cho:*` to add the creation and disposal of each instance. [Trace routing, injection and delivery](/reference/debugging) · [Dependency initialization and disposal](/di/lifecycle)

## Try it: choose what survives multiple runs

In `embed.ts`, create a second application for the `list`:

```ts
const other = createApp();
console.log(await other.run(["list"]) + " after list, in another application");
await other.close();
```

Add the three lines at the end of the `try` block and run the file. After `0 after list`, the second application opens its own ledger, and its list is an empty line:

```text
open ledger.json
open desk

0 after list, in another application
close desk
close ledger
```

A provider has one instance per application, shared by every command and every run of that application. A per-run value such as a verbose flag belongs in that run's arguments or in `ctx.state`.
