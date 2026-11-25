# Read configuration across runtimes

Web, command and message applications can import the same environment helpers from their own package. For example, a message consumer can read its broker URL and configuration at startup:

```ts
import { engine, env, envBool, envNum } from "@chojs/message";

const broker = env("NATS_URL") ?? "localhost:4222";
const verbose = envBool("VERBOSE");
const configured = envNum("BATCH_SIZE");
const batchSize = Number.isInteger(configured) && configured > 0 ? configured : 50;
if (verbose) console.log(engine(), broker, batchSize);
```

| Export | Behavior |
| --- | --- |
| `env(key)` | Returns a string (including an empty string), or `undefined` if the variable is absent or inaccessible. |
| `envBool(key)` | Accepts `1`, `true`, `yes` and `on`, case-insensitively. All other values yield `false`. |
| `envNum(key)` | Applies JavaScript's `Number` conversion. A missing or nonnumeric value yields `NaN`. An empty string yields zero. |
| `engine(): EngineType` | Identifies the current host as `node`, `deno`, `bun`, `workerd`, `edge` or `unknown`. See [runtime support](/reference/compatibility) when choosing an adapter. |

The application-package exports were added after 3.7.1. In projects pinned to 3.7.1, import `engine`, `env`, `env_bool`, `env_num` and `set_env` from `@chojs/core/utils`.

## Supply Worker bindings before startup

```ts
import { env as bindings } from "cloudflare:workers";
import { env, setEnv, type EnvSource } from "@chojs/web";

const source: EnvSource = bindings;
setEnv(source);
const branch = env("BRANCH") ?? "central";
```

Call `setEnv` before creating the application so startup code and newly created loggers see the bindings. The configured source is shared by all three application packages for the lifetime of the program. Supply deployment-wide settings here and keep request-specific values in the request context.

An `EnvSource` may also be a lookup function such as `key => settings.get(key)`. CHO looks there first. If the result is not a string or the lookup throws, it tries `process.env` when available. Use `setEnv(undefined)` to restore the process lookup. The helpers are also exported by [`@chojs/core/utils`](/api/core-utils).
