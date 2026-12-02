# Build a catalog audit command

A catalog import should stop if two records use the same identifier. Write a Deno CLI that checks a file and reports a status suitable for a shell script. Then test duplicate detection without reading the filesystem.

## 1. Inject the input operation

In a directory with `@chojs/command` installed, save the following as `app.ts`. The input file contains one identifier per nonempty line. The command receives a function for reading those identifiers through the `READ_CATALOG` token.

<<< @/examples/audit/app.ts

1. `READ_CATALOG` names a function that returns an array of IDs asynchronously. The controller declares that token as its constructor dependency.
2. In `factory: () => async () => …`, the injector calls the outer function once to obtain the reader. Each call to `this.read()` opens the current file and reads fresh contents.
3. `@Main()` selects `check` when the executable runs. `seen` belongs to this invocation, so two runs of the same application start with independent sets.
4. The duplicate branch writes a diagnostic and returns `1`. Reaching the end prints the count and returns `0`, which the launcher forwards to the shell.

## 2. Expose the status to the shell

Copy the **Deno** version of `cli.ts` from the [shelf-label tutorial](/command/quick-start). Both examples export a `createApp` function. Run the following in a POSIX shell:

```sh
printf 'A17\nB21\n' > catalog.txt
deno run --allow-read=catalog.txt cli.ts
printf 'A17\n' >> catalog.txt
deno run --allow-read=catalog.txt cli.ts
echo $?
```

The first invocation prints `Checked 2 identifiers`. The second reports `Duplicate identifier: A17` and exits with status `1`. [`@Main`](/api/command#symbol-Main) receives the invocation directly, so there is no `audit` action word.

## 3. Replace disk access in a test

Save as `audit_test.ts`. Run `deno test audit_test.ts`. The override supplies the file's contents in memory and the test needs no read permission for a catalog file.

```ts
import assert from "node:assert/strict";
import { ChoCommand, provider } from "@chojs/command";
import { AuditModule, READ_CATALOG } from "./app.ts";

Deno.test("a duplicate identifier fails the audit", async () => {
  const app = ChoCommand.create(AuditModule, {
    overrides: [provider({
      provide: READ_CATALOG,
      factory: () => async () => ["A17", "B21", "A17"],
    })],
  });
  try {
    assert.equal(await app.run([]), 1);
  } finally {
    await app.close();
  }
});
```

To reuse the command on Node or Bun, provide a reader for that runtime under the same token and use its process entry point. Neither duplicate detection nor the test depends on the filesystem API.

## Separate file access from the audit

Override `READ_CATALOG` with a factory that returns a reader for sample data containing a duplicate ID. Run the same action used by the process launcher and inspect its exit code. Change only the fake's data for the success case. Both cases exercise the real parser and audit logic.
