---
description: Test a command-line application with node:test on Deno, Node.js and Bun by calling run, asserting the exit code and capturing output.
---

# Test the CLI contract

Call `run` with the same words a shell would supply, assert the exit code and close the application. This exercises action selection and parsing without spawning a process.

The tests on this page use `node:test` and `node:assert/strict`, which Deno, Node.js and Bun all provide. One test file runs on the three.

## Test the shelf-label application

Save as `cli_test.ts` beside the `app.ts` of [Build a shelf-label CLI](/command/quick-start).

<<< @/examples/command/cli_test.ts

::: code-group

```sh [Deno]
deno test cli_test.ts
```

```sh [Node.js]
npx tsx --test cli_test.ts
```

```sh [Bun]
bun test cli_test.ts
```

:::

Each runner reports one passing test. The output of the four runs appears with it: the label, `Supply a book title.`, the unknown-action error and the help of `label`. The next section keeps that output out of the report, and asserts on it.

The test imports `app.ts`, not `cli.ts`: the launcher would read the arguments of the test runner and end the process. Create the application inside the test and close it in `finally`, so that a failed assertion still releases what the application created.

## Capture what a command prints

A command prints with `console.log`. Replace the function for the duration of a run, collect the lines and restore it. Save as `output_test.ts` beside `app.ts`:

<<< @/examples/command/output_test.ts

Run it as above, with `output_test.ts` as the file. Three tests pass, and nothing is printed besides the report.

- `run("label", "The Odyssey", "-s", "classics")` gives the title as one array element, as a shell does for a quoted argument.
- `run("label", "The", "Odyssey")` is what the shell passes for an unquoted title. The command prints `[general] The`: the second word is another positional. The test separates what belongs to shell tokenization from what belongs to the command.
- Diagnostics go through `console.error`. Capture it in the same way to assert on `Supply a book title.`.

The helper replaces a process-wide function, so keep such tests sequential. `node:test` runs the tests of a file one after the other.

## Verify side effects separately

When printing or persistence is part of the contract, inject a writer or store into the action. In the test, override its token with a factory that returns an in-memory implementation, then inspect what that implementation recorded. This lets tests run without patching a process-wide console. The `overrides` option of `ChoCommand.create` replaces declared providers, wherever they are in the module graph. An override that replaces nothing is an error, so a stale test fails loudly. [Build a catalog audit command](/command/file-audit#_3-replace-disk-access-in-a-test) overrides a file reader in this way.

Use a subprocess when the behavior under test is the executable itself, including how it forwards a status to the shell.

## Check what help creates

Help should succeed while leaving every factory untouched, and a command should create its dependencies once. An override that counts its calls verifies both. Save as `lazy_test.ts`:

<<< @/examples/command/lazy_test.ts

`overdue --help` returns `0` and the counter stays at zero. Two runs of `overdue` call the factory once. A real command that depends on a failing factory follows the error policy of [Report failures and exit codes](/command/errors).

## Try it: run every test of the folder

Without a file name, each runner finds the files whose names end in `_test.ts`.

::: code-group

```sh [Deno]
deno test
```

```sh [Node.js]
npx tsx --test
```

```sh [Bun]
bun test
```

:::

With the three files of this page, the report ends with five passing tests:

```text
ok | 5 passed | 0 failed (76ms)
```

That is the last line on Deno, where the time varies. Node.js prints `ℹ pass 5`, and Bun `5 pass`.
