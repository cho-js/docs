---
description: "在 Deno、Node.js、Bun 和 Cloudflare Workers 上，用 env、envBool、envNum 和 engine 读取环境变量并检测运行时。"
---

# 跨运行时读取配置

Web、命令和消息应用都可以从各自的包中导入同一组环境辅助函数。例如，消息消费者可以在启动时读取消息代理的 URL 和配置。在一个已安装 `@chojs/message` 的项目中，把下面的文件保存为 `config.ts`：

```ts
import { engine, env, envBool, envNum } from "@chojs/message";

const broker = env("NATS_URL") ?? "localhost:4222";
const verbose = envBool("VERBOSE");
const configured = envNum("BATCH_SIZE");
const batchSize = Number.isInteger(configured) && configured > 0 ? configured : 50;
if (verbose) console.log(engine(), broker, batchSize);
```

设置两个变量后运行它。在 Deno 上，`--allow-env` 授予访问环境的权限。chō 自身在创建应用时会读取其中的 `CHO_DEBUG` 和 `CHO_DEBUGLOG`，所以本站的 Deno 命令总是带上这个标志。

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

输出依次是运行时、消息代理和批大小：在 Deno 上是 `deno localhost:4222 200`，在另外两个运行时上第一个词是 `node` 或 `bun`。`BATCH_SIZE` 为空或不存在时，最后一个值是回退值 `50`。

| 导出 | 行为 |
| --- | --- |
| `env(key)` | 返回一个字符串（包括空字符串）；变量不存在或无法访问时返回 `undefined`。 |
| `envBool(key)` | 接受 `1`、`true`、`yes` 和 `on`，不区分大小写。其他所有值都得到 `false`。 |
| `envNum(key)` | 使用 JavaScript 的 `Number` 转换。缺失、为空或非数字的值得到 `NaN`。 |
| `engine(): EngineType` | 把当前宿主识别为 `node`、`deno`、`bun`、`workerd`、`edge` 或 `unknown`。选择适配器时请参阅 [运行时兼容性](/zh/reference/compatibility)。 |

对于不是数字的变量，`envNum` 返回 `NaN`，所以要在使用结果之前先检查它，就像上面的 `batchSize` 那样。

## 在启动前提供 Worker 绑定 {#supply-worker-bindings-before-startup}

Worker 没有 `process.env`。在 [Worker](/zh/guide/cloudflare-workers) 的入口中，先把它的绑定交给 `setEnv`：

```ts
import { env as bindings } from "cloudflare:workers";
import { env, setEnv, type EnvSource } from "@chojs/web";

const source: EnvSource = bindings;
setEnv(source);
const branch = env("BRANCH") ?? "central";
```

在创建应用之前调用 `setEnv`，这样启动代码和新创建的日志记录器都能看到这些绑定。配置好的来源在程序的整个生命周期内由三个应用包共享。在这里提供整个部署范围的设置，针对单个请求的值则保留在请求上下文中。

`EnvSource` 也可以是一个查找函数，例如 `key => settings.get(key)`。chō 先在那里查找。如果结果不是字符串，或者查找抛出异常，它会在 `process.env` 可用时再尝试 `process.env`。用 `setEnv(undefined)` 恢复为进程查找。这些辅助函数也由 [`@chojs/core/utils`](/api/core-utils) 导出，框架自己的包就是从这个内部包导入它们的。应用则从它的应用包导入。3.8.0 之前版本的项目没有这些导出：请参阅[升级说明](/zh/guide/upgrade-notes)。
