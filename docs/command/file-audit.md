---
description: Build a single-command CLI that audits a catalog file for duplicate identifiers, and test it without reading the disk.
---

# Build a catalog audit command

A catalog import should stop if two records use the same identifier. Write a CLI that checks a file and reports a status suitable for a shell script. Then test duplicate detection without reading the filesystem. The same files run on Deno, Node.js and Bun.

This tutorial puts together what the earlier pages introduce one at a time. If a term is new, read its page first:

| Used here | Introduced in |
| --- | --- |
| `@Main`, one implicit command | [Choose a command layout](/command/commands) |
| `token` and `provider`, a value that is not a class | [Supply values with tokens and factories](/di/providers) |
| `overrides`, a replacement for a provider in a test | [Test the CLI contract](/command/testing) |
| The launcher `cli.ts` and the install command | [Build a shelf-label CLI](/command/quick-start) |

## 1. Inject the input operation

In a directory with `@chojs/command` installed, save the following as `app.ts`. The input file contains one identifier per nonempty line. The command receives a function for reading those identifiers through the `READ_CATALOG` token.

<<< @/examples/audit/app.ts

1. `READ_CATALOG` names a function that returns an array of IDs asynchronously. The controller declares that token as its constructor dependency.
2. In `factory: () => async () => …`, the injector calls the outer function once to obtain the reader. Each call to `this.read()` opens the current file and reads fresh contents. `readFile` comes from `node:fs/promises`, which the three runtimes provide.
3. `@Main()` selects `check` when the executable runs. `seen` belongs to this invocation, so two runs of the same application start with independent sets.
4. The duplicate branch writes a diagnostic and returns `1`. Reaching the end prints the count and returns `0`, which the launcher forwards to the shell.

## 2. Expose the status to the shell

Save the launcher as `cli.ts` beside `app.ts`. It is the launcher of the shelf-label tutorial, unchanged: both examples export a `createApp` function.

<<< @/examples/audit/cli.ts

Run the following in a POSIX shell:

::: code-group

```sh [Deno]
printf 'A17\nB21\n' > catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
printf 'A17\n' >> catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
echo $?
```

```sh [Node.js]
printf 'A17\nB21\n' > catalog.txt
npx tsx cli.ts
printf 'A17\n' >> catalog.txt
npx tsx cli.ts
echo $?
```

```sh [Bun]
printf 'A17\nB21\n' > catalog.txt
bun run cli.ts
printf 'A17\n' >> catalog.txt
bun run cli.ts
echo $?
```

:::

```text
Checked 2 identifiers
Duplicate identifier: A17
1
```

The first invocation prints `Checked 2 identifiers`. The second reports `Duplicate identifier: A17` on stderr and exits with status `1`. [`@Main`](/api/command#symbol-Main) receives the invocation directly, so there is no `audit` action word.

On Deno, `--allow-read=catalog.txt` lets the reader open that one file, and `--allow-env` lets chō read its two debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without either flag Deno stops and asks for the permission.

## 3. Replace disk access in a test

Save as `audit_test.ts`. The override supplies the file's contents in memory, so the test reads no catalog file and needs no read permission.

<<< @/examples/audit/audit_test.ts

::: code-group

```sh [Deno]
deno test audit_test.ts
```

```sh [Node.js]
npx tsx --test audit_test.ts
```

```sh [Bun]
bun test audit_test.ts
```

:::

Two tests pass. Only the data of the fake reader differs between the failing case and the passing one, and both run the real `check` method through `run([])`, the call the launcher makes. Neither duplicate detection nor the test depends on a filesystem API.

## Try it: audit a missing file

Delete `catalog.txt` and run the launcher again. The reader rejects, no error handler is declared, and chō prints the error with status `1`:

```console
$ rm catalog.txt
$ deno run --allow-env --allow-read=catalog.txt cli.ts
Error: ENOENT: no such file or directory, open 'catalog.txt'
$ echo $?
1
```

With Node.js write `npx tsx cli.ts`, and with Bun `bun run cli.ts`. To give this failure its own status and message, add `onError` to `ChoCommand.create`, as [Report failures and exit codes](/command/errors) shows.
