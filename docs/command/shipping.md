---
description: Turn the launcher of a chō command-line application into an executable named after the tool, compiled or installed through a bin entry.
---

# Ship a CLI

The tutorials run `deno run --allow-env cli.ts label …`. A user of the tool types `library label …`. This page shows three ways to get from the first to the second, with the `app.ts` and `cli.ts` of [Build a shelf-label CLI](/command/quick-start): a compiled executable, an executable launcher, and a `bin` entry of an npm package.

Give `ChoCommand.create` the name the executable will have. The usage lines of the help and the output of `--version` print the `name` option, not the name of the file.

## Compile one executable

Deno and Bun can each write a single file that contains the application and the runtime. The user needs neither the runtime nor the project.

::: code-group

```sh [Deno]
deno compile --allow-env --output library cli.ts
```

```sh [Bun]
bun build --compile cli.ts --outfile library
```

:::

```console
$ ./library label "The Odyssey" -s classics
[classics] The Odyssey
$ ./library label
Supply a book title.
$ echo $?
2
$ ./library --version
library version 1.0.0
```

The file runs from any directory. Move it to a directory of the `PATH` to type `library` alone.

With Deno, the permissions given to `deno compile` are the permissions of the executable. `--allow-env` lets chō read its two debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Add what the commands need, such as `--allow-read` for a tool that reads files.

## Make the launcher executable

On a machine that has the runtime and the project, a first line in `cli.ts` tells the shell how to run the file.

::: code-group

```ts [Deno]
#!/usr/bin/env -S deno run --allow-env
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Node.js]
#!/usr/bin/env -S npx tsx
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Bun]
#!/usr/bin/env bun
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

:::

`-S` makes `env` split the rest of the line into a command and its arguments. Mark the file executable and run it:

```console
$ chmod +x cli.ts
$ ./cli.ts label "The Odyssey" -s classics
[classics] The Odyssey
```

The file stays in its project, where its imports resolve.

- With Deno and with Bun, the file can be run by its full path from any directory.
- With Bun, a symbolic link named `library` in a directory of the `PATH` works. With Deno it does not: the import of `./app.ts` is resolved beside the link, and fails with `Module not found`. Use the full path, a shell alias, or the compiled executable.
- With Node.js, run the file from the project directory, where `npx` finds the project's `tsx`. To install the tool for use anywhere, bundle it, as the next section does.

## Install through a `bin` entry

npm, and the tools that read its packages, install a command from the `bin` entry of a `package.json`. The file it names must be JavaScript that `node` can run, and start with `#!/usr/bin/env node`. The application is TypeScript with decorators, so bundle it first: the launcher, the application and the framework become one JavaScript file with no dependency.

::: code-group

```sh [Deno]
deno bundle --platform=node --output=dist/library.js cli.ts
printf '#!/usr/bin/env node\n' | cat - dist/library.js > dist/tmp && mv dist/tmp dist/library.js
chmod +x dist/library.js
```

```sh [Bun]
bun build cli.ts --target=node --outfile dist/library.js --banner '#!/usr/bin/env node'
chmod +x dist/library.js
```

:::

`deno bundle` is experimental and says so when it runs. Its second line puts the shebang before the bundle. The imports of `node:process` stay as they are: Node.js has them.

Name the file in `package.json`:

```json
{
  "name": "library",
  "version": "1.0.0",
  "type": "module",
  "bin": { "library": "dist/library.js" },
  "files": ["dist/library.js"]
}
```

`"type": "module"` says that the bundle is an ES module. Without it Node.js prints a warning before it runs the file. Check the bundle with Node.js alone, then install the package from its directory:

```console
$ node dist/library.js label "The Odyssey" -s classics
[classics] The Odyssey
$ npm install --global .
$ library label "The Odyssey" -s classics
[classics] The Odyssey
$ library
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

`npm pack --dry-run` lists what the package would publish: `dist/library.js` and `package.json`. chō's own `cho` command is shipped to npm in this way, as one bundled file behind a `bin` entry.

## The exit code survives

In each form the last line of the launcher is still `process.exit(code)`, so a script that calls `library` reads the status of the command:

```console
$ library shelve; echo $?
Error: Action 'shelve' not found. Use --help for usage information.
1
```

[Report failures and exit codes](/command/errors) lists every status.
