---
description: Read environment variables and detect the runtime with env, envBool, envNum and engine, on Deno, Node.js, Bun and Cloudflare Workers.
---

# Read configuration across runtimes

Web, command and message applications can import the same environment helpers from their own package. For example, a message consumer can read its broker URL and configuration at startup. In a project with `@chojs/message` installed, save this as `config.ts`:

```ts
import { engine, env, envBool, envNum } from "@chojs/message";

const broker = env("NATS_URL") ?? "localhost:4222";
const verbose = envBool("VERBOSE");
const configured = envNum("BATCH_SIZE");
const batchSize = Number.isInteger(configured) && configured > 0 ? configured : 50;
if (verbose) console.log(engine(), broker, batchSize);
```

Run it with two variables set. On Deno, `--allow-env` grants access to the environment. chō itself reads `CHO_DEBUG` and `CHO_DEBUGLOG` there when an application is created, so the Deno commands on this site always pass the flag.

::: code-group

```sh [Deno]
VERBOSE=1 BATCH_SIZE=200 deno run --allow-env config.ts
```

```sh [Node.js]
VERBOSE=1 BATCH_SIZE=200 npx tsx config.ts
```

```sh [Bun]
VERBOSE=1 BATCH_SIZE=200 bun run config.ts
```

:::

The output is the runtime, the broker and the batch size: `deno localhost:4222 200` on Deno, with `node` or `bun` as the first word on the other two. With `BATCH_SIZE` empty or absent, the last value is the fallback, `50`.

| Export | Behavior |
| --- | --- |
| `env(key)` | Returns a string (including an empty string), or `undefined` if the variable is absent or inaccessible. |
| `envBool(key)` | Accepts `1`, `true`, `yes` and `on`, case-insensitively. All other values yield `false`. |
| `envNum(key)` | Applies JavaScript's `Number` conversion. A missing, empty or nonnumeric value yields `NaN`. |
| `engine(): EngineType` | Identifies the current host as `node`, `deno`, `bun`, `workerd`, `edge` or `unknown`. See [Runtime compatibility](/reference/compatibility) when choosing an adapter. |

Because `envNum` returns `NaN` for a variable that is not a number, check the result before using it, as `batchSize` does above.

## Supply Worker bindings before startup

A Worker has no `process.env`. In the entry point of a [Worker](/guide/cloudflare-workers), hand its bindings to `setEnv` first:

```ts
import { env as bindings } from "cloudflare:workers";
import { env, setEnv, type EnvSource } from "@chojs/web";

const source: EnvSource = bindings;
setEnv(source);
const branch = env("BRANCH") ?? "central";
```

Call `setEnv` before creating the application so startup code and newly created loggers see the bindings. The configured source is shared by all three application packages for the lifetime of the program. Supply deployment-wide settings here and keep request-specific values in the request context.

An `EnvSource` may also be a lookup function such as `key => settings.get(key)`. chō looks there first. If the result is not a string or the lookup throws, it tries `process.env` when available. Use `setEnv(undefined)` to restore the process lookup. The helpers are also exported by [`@chojs/core/utils`](/api/core-utils), the internal package the framework's own packages import them from. An application imports them from its application package. A project on a version before 3.8.0 does not have these exports: see the [upgrade notes](/guide/upgrade-notes).
