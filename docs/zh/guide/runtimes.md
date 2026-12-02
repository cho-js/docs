---
description: "Deno、Node.js、Bun 和 Cloudflare Workers 运行 chō 应用各自需要什么：版本、命令、TypeScript 设置和入口。"
---

# 在你的平台上运行 chō

chō 有四个官方支持的运行时：**Deno、Node.js、Bun 和 Cloudflare Workers**。HTTP 控制器在这四个运行时上使用同一个 Fetch 处理函数。服务器进程会打开监听器。Cloudflare 调用 Worker 导出的 `fetch` 处理函数。根据每个入口所用的适配器，为它选择运行时。

| 平台 | 版本 | 执行带装饰器的 TypeScript | 接收 HTTP 请求 | 读取 CLI 参数 |
| --- | --- | --- | --- | --- |
| Deno | 2 或更高 | `deno run` | `serve(app)` | `process.argv.slice(2)` |
| Node.js | 24 或更高 | `tsx` 或编译后的 ESM | `serve(app)` 或 Fastify | `process.argv.slice(2)` |
| Bun | 1.3.4 或更高 | `bun run` | `serve(app)` | `process.argv.slice(2)` |
| Cloudflare Workers | CI 中的兼容日期为 `2025-09-01` | 用 Wrangler 打包 | 导出 `{ fetch: app.handler }` | — |

## 三个运行时共用一个入口 {#one-entry-point-for-three-runtimes}

`@chojs/web/serve` 中的 [`serve`](/api/web-serve#symbol-serve) 会选用当前运行时的服务器：Deno 上是 `Deno.serve`，Bun 上是 `Bun.serve`，Node.js 上是 `node:http` 服务器。因此同一个 `main.ts` 可以在这三个运行时上运行。

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const server = await serve(app, { port: 3000 });
console.log("Library listening on http://localhost:" + server.port);
```

这里的 `app.ts` 导出根模块 `Library`，与 [以 JSON 返回一本书](/zh/web/quick-start) 中的 `app.ts` 一样。把应用传给 `serve`。它也接受单独的处理函数，即 `serve(app.handler)`，但在 Node.js 和 Bun 上，这样启动的服务器不会把任何连接升级为 [WebSocket](/zh/web/websockets)。

命令行启动器也以同样的方式可移植。从 `node:process` 导入 `process`（Deno、Node.js 和 Bun 都提供它），把 `process.argv.slice(2)` 传给 `run`，再把它的结果交给 `process.exit`。[构建一个书架标签 CLI](/zh/command/quick-start)

## Deno {#deno}

用 `deno add jsr:@chojs/web` 安装应用包。用下面的命令运行监听器：

```sh
deno run --allow-net --allow-env main.ts
```

`--allow-net` 用于打开端口。`--allow-env` 是 chō 自身需要的：创建应用时，它会读取调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`，没有这个标志，Deno 会在终端中停下来请求该权限。不打开端口的应用，例如在内存中运行的快速开始示例或命令行工具，用 `deno run --allow-env` 运行。Deno 直接运行 TypeScript 装饰器，不需要 `tsconfig.json`。用 `deno check main.ts` 做类型检查。

## Node.js {#node-js}

使用 Node.js 24 或更高版本，以及 ESM 项目（`package.json` 中有 `"type": "module"`）。用 `npx jsr add @chojs/web` 安装，并用 `tsx` 运行 TypeScript 文件：

```sh
npm install --save-dev tsx typescript @types/node
npx tsx main.ts
```

Node.js 不能运行 TypeScript 装饰器，所以由 `tsx` 转换它们。它也支持本站入口文件中的顶层 `await`。要做类型检查，保存 `cho new` 为每个项目写入的 `tsconfig.json`，然后运行 `npx tsc --noEmit`。

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Preserve",
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true,
    "types": ["node"]
  }
}
```

这些文件带着 `.ts` 扩展名相互导入，并且不会编译到任何文件夹，这正是 `allowImportingTsExtensions` 和 `noEmit` 的含义。`types` 指定来自 `@types/node` 的 Node.js 类型。新项目不设置 `experimentalDecorators`：chō 是为标准装饰器编写的，同时也接受旧式装饰器。[配置装饰器](/zh/guide/decorators)

在 Node.js 上，`serve` 把原生 HTTP 服务器桥接到 Fetch。使用 [Fastify](/zh/adapters/fastify) 时，Fastify 实例可以直接监听。在没有 `URLPattern` 的 Node.js 版本上，选择 [Hono 适配器](/zh/adapters/hono)来代替内置路由器。

## Bun {#bun}

使用 Bun 1.3.4 或更高版本，它为内置路由器提供 `URLPattern`。用 `bunx jsr add @chojs/web` 安装，并运行 `bun run main.ts`。Bun 直接运行 TypeScript 装饰器。调试适配器之间的差异时，请在你部署所用的同一运行时中调用 `app.handler`。

## Cloudflare Workers {#cloudflare-workers}

Worker 没有监听器可以打开：把应用的处理函数导出为 `fetch`，由 Wrangler 打包 TypeScript。[在 Cloudflare Workers 上提供 HTTP 应用](/zh/guide/cloudflare-workers) 提供了完整的入口、Wrangler 设置、绑定，以及在第一个请求到来时创建应用的入口。

各个包的支持情况、WebSocket 托管细节和特定版本的例外，见 [运行时兼容性](/zh/reference/compatibility)。

## 开发者工具 {#developer-tools}

[应用检查器](/zh/advanced/inspect-application)在全部四个运行时上读取元数据，包括在 Worker 内部。[工作区 CLI](/zh/guide/create-workspace) 和[交互式提问](/zh/command/prompts)在 Deno、Node.js 或 Bun 的终端中运行。以 Workers 为目标时，在本地创建项目，并使用 [Worker 的 fetch 入口](/zh/guide/cloudflare-workers)。

## 各运行时的能力 {#capabilities-by-runtime}

| 能力 | Node.js | Deno | Bun | Cloudflare Workers |
| --- | --- | --- | --- | --- |
| 内置 HTTP 路由器、Hono、OpenAPI 和依赖注入 | 是 | 是 | 是 | 在 `workerd` 中测试过 |
| 通过 `app.handle` 进行的 `@chojs/message` 本地投递 | 是 | 是 | 是 | 在 `workerd` 中测试过 |
| Kafka 生产者和消费者 | 客户端的原生运行时 | 在 2.9 上测试过 | 在 1.4 上测试过 | — |
| NATS 消息代理适配器 | 是 | 是 | 是 | — |
| Fastify HTTP 适配器 | 是 | — | — | — |

Kafka 在 Deno 和 Bun 上使用 Node 兼容层。安装、Deno 权限和消息代理验证，请按 [从 Kafka 消费库存事件](/zh/message/kafka) 操作。对于 NATS，请提供[适用于你的运行时的传输层](/zh/message/nats)。

## 按部署选择入口 {#choose-entry-points-per-deployment}

一个服务可以从 Cloudflare Workers 公开 HTTP，同时在 Node.js、Bun 或 Deno 进程中消费同一个 catalog 的 Kafka 事件。在各个部署之间共享服务代码和契约。每个部署的连接和绑定，在它自己的模块配置中提供。
