# Create a workspace with the CHO CLI

Use `cho new` to create a workspace and its first application. Choose **web** for an HTTP service or **cli** for a command-line application. For a message consumer or a Cloudflare Worker, start with the [consumer guide](/message/quick-start) or the [Worker entry point](/guide/cloudflare-workers).

This guide follows the CLI source at [71ae544](https://github.com/cho-js/cho/commit/71ae544b12ab848ab462878702cf89f897188e64). Run `cho help` to see which commands your installed version supports. The multi-project layout and `cho add` and `cho serve` commands were added after 3.7.1.

## Create and start a web project

Install the `cho` executable with the runtime you use for development. Choose one command.

```sh
# Deno
deno install --global --allow-env --allow-read --allow-write --allow-run --name cho jsr:@chojs/cli
# Node.js
npm install --global @chojs/cli
# Bun
bun add --global @chojs/cli
```

From the parent directory of your new workspace, run `cho new library`. Select **web**, choose your runtime, and accept the project and folder defaults. The generator writes the application under `library/apps/api`. Enter the workspace and run the application by name:

```sh
cd library
cho serve api
```

Deno, Node.js and Bun share the same `package.json` workspace and JSR registry configuration. The runtime in `cho.json` selects the installer and default launcher. Use `cho serve api --runtime bun` to switch for one run. To launch the generated web entry directly from `apps/api`, use `deno run --allow-net --allow-env main.ts`, `npx tsx main.ts` or `bun main.ts`.

Open `http://localhost:3000/` to reach the generated controller. Edit the handler in `app.ts` to change the JSON response. The separate `main.ts` creates the application and starts its listener. For a CLI starter, select **cli** instead. Its default project directory is `apps/cli` and its first command is `hello`.

## Choose all settings on the command line

For example, this creates a Bun command-line project in `library-tools/tools/catalog` and skips installation and Git initialization.

```sh
cho new library-tools --kind cli --runtime bun --apps-dir tools --project catalog --no-install --no-git --yes
```

| Argument or flag | Meaning | Default |
| --- | --- | --- |
| `[name]` | New workspace folder | Asked interactively |
| `--kind` | First project template, `web` or `cli` | `web` |
| `--runtime` | Workspace runtime, `deno`, `node` or `bun` | Runtime hosting the CLI |
| `--project` | First project name | `api` for web, `cli` for commands |
| `--apps-dir` | Directory containing the projects | `apps` |
| `--no-git` | Skip Git initialization | Initialize when outside an existing repository |
| `--no-install` | Skip dependency installation | Install dependencies |
| `--dry-run` | Preview files and steps without writing or installing | Apply changes |
| `--yes`, `-y` | Accept defaults for unanswered questions | Ask for missing answers |

Names start with a lowercase letter and contain lowercase letters, digits or hyphens. Choose a new folder name, even if an existing folder is empty. For unattended use, pass a workspace name and `--yes`. Ctrl+C during a question exits with status 130 before writing files. If installation or Git initialization fails later, the CLI keeps the generated workspace, exits with status 1 and prints the command to retry.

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

Editors can use the [workspace schema](/schema/cho.v1.json) for completion and validation. To add a route or a command to the generated application, follow the [HTTP guide](/web/quick-start) or the [command guide](/command/quick-start).
