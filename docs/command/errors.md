---
description: The exit code of every outcome of a command, what a failure prints, and how @Catch and onError turn an error into a status.
---

# Report failures and exit codes

A command's return value is the status observed by `await app.run(argv)`. The process entry point passes that number to the operating system. Write command output to stdout and diagnostics to stderr so a caller can pipe them independently.

## Exit codes

| Outcome | Code |
| --- | --- |
| A command returns nothing or another non-code value | `0` |
| A command or middleware returns a non-negative integer | The integer, capped at `255` |
| Help, version or empty input in action mode | `0` |
| Unknown action or unhandled command exception | `1` |
| Error handler returns a non-negative integer | The integer, capped at `255` |
| Error handler returns no usable code | `1` |
| The selected error handler itself fails | `2` |

A process reports exit codes modulo 256, so `256` would read as success: that is why a larger code is capped.

## What an unhandled failure prints

Save as `errors.ts`, in a project with `@chojs/command` installed ([Build a shelf-label CLI](/command/quick-start) has the install command). It has no error handler. `label` throws when the title is missing, and `overdue` depends on a provider whose factory throws.

<<< @/examples/command/errors.ts

::: code-group

```sh [Deno]
deno run --allow-env errors.ts label
```

```sh [Node.js]
npx tsx errors.ts label
```

```sh [Bun]
bun run errors.ts label
```

:::

On Deno, `--allow-env` lets chō read its two debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`, without Deno stopping to ask. The sessions below write `errors.ts` for that run command, up to the file name. They show what is printed on stderr, and the status.

```console
$ errors.ts label
Error: label needs a title
$ echo $?
1
```

Without a handler at any level, `run` prints `Error: <message>` and resolves to `1`. An error that has a `cause` is followed by one line per cause, five at most:

```console
$ errors.ts overdue
Error: Failed to create InjectionToken(loans) in module Library
  Caused by: loans.json is missing
$ echo $?
1
```

The first line is chō's: a `ChoError` with the code `CHO_CORE_CREATE_FAILED`, for a dependency of the command that could not be created. The cause is the error the factory threw. `errors.ts --help` still prints the help with status `0`: help creates nothing, so the broken factory is never called.

An unknown action is not an error of a command. The application reports it, no error handler runs, and nothing is thrown:

```console
$ errors.ts shelve
Error: Action 'shelve' not found. Use --help for usage information.
$ echo $?
1
```

## Assign a code to a recoverable error

`onError` is the application's handler: the fallback for every command that no `@Catch` covers. In `errors.ts`, change the call that creates the application:

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  onError(error, ctx) {
    if (error instanceof MissingTitle) {
      console.error(ctx.command + ": supply a title");
      return 2;
    }
    console.error(ctx.command + ": " + error);
    return 1;
  },
});
```

```console
$ errors.ts label
label: supply a title
$ echo $?
2
$ errors.ts overdue
overdue: ChoError: Failed to create InjectionToken(loans) in module Library
$ echo $?
1
```

A handler is called with the error, as thrown, and the context of the run. A non-negative integer it returns is the exit code, and anything else gives `1`. The handler now owns the output: chō prints nothing for an error a handler received.

## Handle an error near its command

For a local policy, attach [`@Catch`](/api/command#symbol-Catch) to a method, a controller or a module. chō chooses the nearest handler in that order, then `onError`. The selected handler also sees failures in the command's middleware and in the creation of what the command needs. A class or a method has at most one `@Catch`.

A handler is a function `(error, ctx)`, or a class with a `handle(error, ctx)` method. The injector creates the class when it first has an error to handle, so it can have dependencies. It must be a provider visible in the module that declares the controller. `onError` takes a class too, which must be visible in the root module.

Save as `handlers.ts`:

<<< @/examples/command/handlers.ts

Run it as `errors.ts` above, with `handlers.ts` as the file. Each row of the table is one command line:

| Arguments | Handled by | Printed on stderr | Status |
| --- | --- | --- | --- |
| `label` | The function on the method | `label: supply a title` | `2` |
| `overdue` | `ReportError`, the class on the controller | `journal: overdue failed: Failed to create InjectionToken(loans) in module Library` | `3` |
| `shelve` | `onError`: `shelve` has no `@Catch` at any level | `shelve: Error: Shelf C is full` | `70` |
| `label` with a title longer than 40 characters | The function on the method, which throws | `Error: The title does not fit on a label` | `2` |

The last row is a handler that fails. When the selected handler throws, or its class cannot be created, `run` prints the original error, as it prints an unhandled one, and resolves to `2`. No other handler is tried: the method's handler failed, and `onError` did not run.

## Fail at startup

A malformed module graph fails during `ChoCommand.create`, before any command line is read. Framework error codes are strings, and `isChoError(error, code)` from `@chojs/command` tests for one. The numeric exit codes above apply when you run a command.

Save as `startup.ts`:

<<< @/examples/command/startup.ts

Run it as the files above (`deno run --allow-env startup.ts`, `npx tsx startup.ts` or `bun run startup.ts`). It prints:

```text
CHO_COMMAND_DUPLICATE_ACTION: Duplicate @Action("label"): declared on Catalog.label and Labels.print
```

Handlers and middleware are checked at the same moment, without creating anything:

| Mistake | Code |
| --- | --- |
| A handler or middleware class that the controller's module does not provide or import | `CHO_COMMAND_NOT_VISIBLE` |
| A handler or middleware class that two imports of the module export | `CHO_COMMAND_AMBIGUOUS_CLASS` |
| An error handler class with no `handle` method, or an `onError` that is neither a function nor a class | `CHO_CORE_INVALID_ERROR_HANDLER` |
| A middleware class with no `handle` method | `CHO_CORE_INVALID_MIDDLEWARE` |
| A second `@Catch` on one class or method | `CHO_CORE_DUPLICATE_CATCH` |

The message says what to do: `Error handler class ReportError is not visible in module Library. Provide it there or import a module that exports it.` Match on the code, not on the text of a message, which can change in any release. [Choose a command layout](/command/commands#named-actions) lists the codes for commands, and [Diagnose an application failure](/reference/errors) the codes of the framework. Neither a startup failure nor an unknown action calls a command's `@Catch`.

## After `close()`

Once the application is closed, a command no longer runs. `run` prints `Error: The injector is disposed` and resolves to `1`, for a command that ran before `close()` as for one that did not. [Embed or launch a command application](/command/application#release-resources) covers disposal. To verify the contract of this page in a test, see [Test the CLI contract](/command/testing).

## Try it: read the status in the shell

With `handlers.ts`, run a success and each failure, and print the status after each. The launcher passes the result of `await app.run(argv)` to `process.exit`, so the shell sees the number the handler returned.

```console
$ deno run --allow-env handlers.ts label "The Odyssey"; echo $?
[general] The Odyssey
0
$ deno run --allow-env handlers.ts label; echo $?
label: supply a title
2
$ deno run --allow-env handlers.ts shelve; echo $?
shelve: Error: Shelf C is full
70
```

With Node.js write `npx tsx handlers.ts`, and with Bun `bun run handlers.ts`. In an embedded caller, inspect the number `run` resolves to and let the surrounding process continue.
