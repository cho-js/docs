---
description: Install the cho command, create a workspace with cho new, run its first application and read what the generator wrote.
---

# Create a workspace with the chō CLI

Use `cho new` to create a workspace and its first application. Choose `web` for an HTTP service, `cli` for a command-line tool or `message` for a [Kafka consumer](/message/kafka#start-with-the-cli-template). For deployment to Cloudflare Workers, follow [Serve an HTTP application on Cloudflare Workers](/guide/cloudflare-workers).

The `cho` executable has five commands: `new`, `add`, `serve`, [`generate`](/guide/generate) and `help`. It runs on Deno, Node.js 24 or later and Bun 1.3.4 or later.

## Install the command

Install the `cho` executable with the runtime you use for development. Choose one command.

::: code-group

```sh [Deno]
deno install --global --allow-env --allow-read --allow-write --allow-run --name cho jsr:@chojs/cli
```

```sh [Node.js]
npm install --global @chojs/cli
```

```sh [Bun]
bun add --global @chojs/cli
```

:::

On Deno, the four flags are the permissions the commands need: they read and write the workspace, and run `git` and the installer. `cho --version` prints the installed version, as `cho version 3.9.1`.

To run a command without installing the tool, put the runner of your runtime before it. Everything after the package name is the `cho` command line.

::: code-group

```sh [Deno]
deno run --allow-env jsr:@chojs/cli --help
```

```sh [Node.js]
npx @chojs/cli --help
```

```sh [Bun]
bunx @chojs/cli --help
```

:::

## Create and start a web project

From the parent directory of your new workspace, run `cho new library`. It asks six questions. Press Enter on each to accept the answer shown here.

```console
$ cho new library
✔ What are you building? · A web application
✔ Runtime · Deno
✔ Project name · api
✔ Folder of the projects · apps
✔ Initialize a git repository? · Yes
✔ Install the dependencies? · Yes
Created library (10 files)
Running git init --quiet
Running deno install

  cd library
  cho serve api
```

The runtime it proposes is the one `cho` itself runs on, and the installer is the one of that runtime: `deno install`, `npm install` or `bun install`. Its output appears under its line. Inside an existing Git repository the Git question is not asked. The last lines are the commands to run next:

```console
$ cd library
$ cho serve api
Running deno run --allow-net --allow-env --watch main.ts
api is listening on http://localhost:3000
```

The first line is the command `cho serve` runs for the runtime of the workspace: `npx tsx watch main.ts` on Node.js, `bun --watch main.ts` on Bun. In a second terminal, request the generated route:

```console
$ curl http://localhost:3000/
{"message":"Hello from api"}
```

Edit the handler in `apps/api/app.ts` to change the JSON response. The server restarts when you save. Stop it with Ctrl+C.

## Start a command-line project

For a CLI starter, select **A command-line tool** in the first question, or pass `--kind cli`. Its default project name is `cli` and its first command is `hello`. `cho serve` passes the words after `--` to the tool, runs it once and ends with its exit code.

```console
$ cho serve cli -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada!
```

## What the generator wrote

```text
library/
  cho.json           the settings of the workspace, read by cho
  package.json       the workspace: its name, and the folders of its projects
  .npmrc             the JSR registry, for the @chojs packages
  .gitignore
  README.md          the commands of each runtime, for running without cho
  apps/
    api/
      package.json   the project: its name and its dependencies
      tsconfig.json  the TypeScript settings, for the editor and a type check
      main.ts        the entry point: creates the application and serves it
      app.ts         the application: a controller and the root module, AppModule
      app_test.ts    its tests
```

- **The workspace is the same on Deno, Node.js and Bun.** All three read `package.json` and its `workspaces`, and the chō packages come from JSR through its npm registry. There is no `deno.json`.
- **A project has no scripts.** No single command runs a project on the three runtimes, so there is no `npm start`. `cho serve` is that command. The generated `README.md` lists the commands of each runtime for running a project without `cho`.
- **Every project installs `tsx` and `@types/node`.** Node.js does not run TypeScript decorators, so `tsx` runs the project and its tests there. The tests import `node:test`, and the types are for that import.
- **No linter or formatter is installed.**

To use another runtime for one run, pass `--runtime`, as in `cho serve api --runtime bun`. That runtime must have installed the workspace first: each installer lays out `node_modules` in its own way, so run `bun install` at the root before the first Bun run.

### Run the application and its tests without cho

Run these from `apps/api`. They are the commands `cho serve` uses, and the ones in the generated `README.md`.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
deno test --allow-env
```

```sh [Node.js]
npx tsx main.ts
npx tsx --test
```

```sh [Bun]
bun main.ts
bun test
```

:::

On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without it, Deno stops and asks for the permission. The generated test calls the application's handler with a `Request`, so it opens no port. It uses `node:test`, which runs on the three runtimes.

## Choose all settings on the command line

For example, this creates a Bun command-line project in `library-tools/tools/catalog` and skips installation and Git initialization.

```console
$ cho new library-tools --kind cli --runtime bun --apps-dir tools --project catalog --no-install --no-git --yes
Created library-tools (10 files)

  cd library-tools
  bun install
  cho serve catalog -- hello
```

| Argument or flag | Meaning | Default |
| --- | --- | --- |
| `[name]` | New workspace folder | Asked interactively |
| `--kind` | First project template, `web`, `cli` or `message` | `web` |
| `--runtime` | Workspace runtime, `deno`, `node` or `bun` | Runtime hosting the CLI |
| `--project` | First project name | `api` for web, `cli` for commands, `worker` for messages |
| `--apps-dir` | Directory containing the projects | `apps` |
| `--no-git` | Skip Git initialization | Initialize when outside an existing repository |
| `--no-install` | Skip dependency installation | Install dependencies |
| `--dry-run` | Preview files and steps without writing or installing | Apply changes |
| `--yes`, `-y` | Accept defaults for unanswered questions | Ask for missing answers |

The workspace name, the project name and the projects folder follow one rule: a lowercase letter, then lowercase letters, digits or hyphens, 64 characters at most. The names Windows reserves for devices are refused: `con`, `prn`, `aux`, `nul`, `com1` to `com9` and `lpt1` to `lpt9`. Choose a new folder name, even if an existing folder is empty. The workspace name has no default, so for unattended use pass it together with `--yes`. Without a terminal, a question that is still open is an error and no default is taken silently. Ctrl+C during a question exits with status 130 before writing files. If installation or Git initialization fails later, the CLI keeps the generated workspace, exits with status 1 and prints the command to retry.

Use `cho help new` to see the options and `cho --version` to identify the installed executable.

## Read the workspace manifest

At the workspace root, `cho.json` records the runtime, the application and library directories and the location of each project. Project paths in `root` are relative to the workspace. The entry and module paths are relative to that project.

```json
{
  "$schema": "https://chojs.io/schema/cho.v1.json",
  "version": 1,
  "runtime": "node",
  "appsDir": "apps",
  "libsDir": "libs",
  "projects": {
    "api": { "type": "application", "kind": "web", "root": "apps/api", "entry": "main.ts", "module": "app.ts" }
  }
}
```

Existing application entries may omit `type`. A library entry uses `type: "library"` and defaults to `mod.ts` as its entry. Follow [Add and run workspace projects](/guide/workspace-projects) to add a shared library and consume it from another application.

Editors can use the [workspace schema](/schema/cho.v1.json) for completion and validation. To add a route or a command to the generated application, follow [Serve a book as JSON](/web/quick-start) or [Build a shelf-label CLI](/command/quick-start).
