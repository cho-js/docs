---
description: Add a library and a second application to a chō workspace with cho add, and run each application with cho serve.
---

# Add and run workspace projects

Start with a workspace created by [`cho new library`](/guide/create-workspace). The examples below assume its first application is named `api`. This page uses two commands, `cho add` and `cho serve`. Run them from the workspace root or a subdirectory: both find the workspace by looking up the directory tree for `cho.json`.

## Share a library between applications

Preview the files and manifest edits, then add the library and a second application.

```console
$ cho add shared --type library --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  libs/shared/package.json
  create  libs/shared/tsconfig.json
  create  libs/shared/mod.ts
  create  libs/shared/mod_test.ts
  update  cho.json

$ cho add shared --type library --yes
$ cho add labels --kind cli --yes
```

The generator puts the library in `libs/shared` and the CLI application in `apps/labels`. It updates `cho.json` and adds the workspace directory to the root `package.json` if needed. After each project it runs the installer of the workspace's runtime and prints what to run next: the test command of a library, `cho serve labels -- hello` for the CLI application.

The library exports plain TypeScript from `mod.ts`: one function, `greet`. To use it in the CLI, add this entry to the existing `dependencies` in `apps/labels/package.json`:

```json
"@library/shared": "*"
```

The package scope comes from the root package name. Substitute your workspace name for `library`. Run the workspace installer again at the root.

::: code-group

```sh [Deno]
deno install
```

```sh [Node.js]
npm install
```

```sh [Bun]
bun install
```

:::

In `apps/labels/app.ts`, import the function and call it from the generated `hello` action:

```ts
import { greet } from "@library/shared";

// in HelloCommands
hello(ctx: ChoCommandContext) {
  const name = typeof ctx.args.name === "string" ? ctx.args.name : "world";
  console.log(greet(name));
}
```

Run the command through `cho serve`. The first line is the command it runs, here on Deno:

```console
$ cho serve labels -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada, from shared
```

| `cho add [name]` option | Effect |
| --- | --- |
| `--type application\|library` | Choose a runnable project or shared package. The default is application. |
| `--kind web\|cli\|message` | Choose the application template. The default is web. Libraries have no kind. |
| `--no-install` | Write the files and manifests and defer package installation. |
| `--yes`, `-y` | Accept remaining defaults. Supply the name for unattended use. |
| `--dry-run` | Show the proposed file and manifest changes without writing files or running the installer. |

Choose a name that is free in both the workspace configuration and the target directory. The CLI reads the manifests as strict JSON and rolls back its file edits if a write fails. A workspace needs a named root `package.json`: the [upgrade notes](/guide/upgrade-notes) cover Deno workspaces created by the 3.7 CLI, which have none.

## Run the right application

```sh
cho serve api                       # restart the web app on file changes
cho serve api --no-watch            # start it once
cho serve api --runtime bun         # use Bun for this invocation
cho serve labels -- hello --name Ada
```

The CLI runs the configured entry file in the project's own directory. Web and message applications watch by default. The [generated message app](/message/kafka#start-with-the-cli-template) needs a reachable Kafka broker. CLI applications run once and receive the arguments after `--`, including flags such as `--name`. A flag before `--` belongs to `cho serve`, and one it does not have is an error. The launcher prints its command to standard error as `Running <command>` and leaves standard output to the application.

### What cho serve runs

| Project kind | Deno | Node.js | Bun |
| --- | --- | --- | --- |
| `web` | `deno run --allow-net --allow-env --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `message` | `deno run --allow-net --allow-env --allow-read --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `cli` | `deno run --allow-env main.ts` | `npx tsx main.ts` | `bun main.ts` |

On Deno, every kind gets `--allow-env`, because chō reads its debug variables from the environment. A kind that uses the network gets `--allow-net`. A message consumer also gets `--allow-read`: the Kafka client library reads a file when it loads. An application that needs another permission is asked for it by Deno in the terminal. With `--no-watch`, the watch flag is left out. A CLI application is never watched.

`--runtime` selects another runtime for one run. That runtime must have installed the workspace first: run its installer at the root.

### Exit codes

`cho serve` ends with the exit code of the project it ran. `cho serve labels -- hello` exits with `0`, and an action that returns `1` makes `cho serve` exit with `1`. For a project that a signal ended, the code is 128 plus the number of the signal. `cho serve` itself exits with `1` before running anything when there is no workspace, no such project, the project is a library, the entry file is missing, the packages are not installed or the runtime is not installed.

Without a project name, `cho serve` selects the project containing the current directory. From the root it selects the sole application, or asks you to name one when there are several. A library cannot be served. If the workspace dependencies are missing, run the indicated installation command at the workspace root:

```console
$ cho serve api
Error: The packages of the workspace are not installed. Run deno install at its root, then cho serve again.
```

`cho help add` and `cho help serve` show the available options. To scaffold a class inside an application, see [Generate a controller, service or module](/guide/generate).
