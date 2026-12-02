# Add and run workspace projects

Start with a workspace created by [`cho new library`](/guide/create-workspace). The examples below assume its first application is named `api`. Run them from the workspace root or a subdirectory. Both commands find the workspace by looking up the directory tree for `cho.json`.

## Share a library between applications

Preview the files and manifest edits, then add the library and a second application.

```sh
cho add shared --type library --yes --dry-run
cho add shared --type library --yes
cho add labels --kind cli --yes
```

The generator puts the library in `libs/shared` and the CLI application in `apps/labels`. It updates `cho.json` and adds the workspace directory to the root `package.json` if needed. The library exports plain TypeScript from `mod.ts`. To use it in the CLI, add this entry to the existing `dependencies` in `apps/labels/package.json`:

```json
"@library/shared": "*"
```

Run the workspace installer again at the root.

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

A command handler in the labels project can now use the generated function:

```ts
import { greet } from "@library/shared";

console.log(greet("Ada"));
```

The package scope comes from the root package name. Substitute your workspace name for `library`.

| `cho add [name]` option | Effect |
| --- | --- |
| `--type application\|library` | Choose a runnable project or shared package. The default is application. |
| `--kind web\|cli\|message` | Choose the application template. The default is web. Libraries have no kind. |
| `--no-install` | Write the files and manifests and defer package installation. |
| `--yes`, `-y` | Accept remaining defaults. Supply the name for unattended use. |
| `--dry-run` | Show the proposed file and manifest changes without writing files or running the installer. |

Choose a name that is free in both the workspace configuration and the target directory. The CLI reads the manifests as strict JSON and rolls back its file edits if a write fails. Older Deno-only workspaces with just a root `deno.json` need a named root `package.json` workspace before using `cho add`.

## Run the right application

```sh
cho serve api                       # restart the web app on file changes
cho serve api --no-watch            # start it once
cho serve api --runtime bun         # use Bun for this invocation
cho serve labels -- hello --name Ada
```

The CLI runs the configured entry file in the project's own directory. Web and message applications watch by default. The [generated message app](/message/kafka#start-with-the-cli-template) needs a reachable Kafka broker. CLI applications run once and receive the arguments after `--`, including flags such as `--name`. The launcher prints its command to standard error, leaves standard output to the application and propagates its exit code.

Without a project name, `cho serve` selects the project containing the current directory. From the root it selects the sole application, or asks you to name one when there are several. A library cannot be served. If the workspace dependencies are missing, run the indicated installation command at the workspace root. `cho help add` and `cho help serve` show the available options. To scaffold a class inside an application, see [Generate a controller, service or module](/guide/generate).
