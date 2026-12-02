---
description: "把 chō HTTP 应用作为 Cloudflare Worker 运行：一个 Wrangler 项目、一个由提供者读取的绑定，以及一个延迟创建应用的入口。"
---

# 在 Cloudflare Workers 上提供 HTTP 应用

Cloudflare Workers 是继 Node.js、Deno 和 Bun 之后，chō 官方支持的第四个运行时。Worker 从平台接收 Fetch `Request`。把 `app.handler` 导出为 `fetch`，监听由 Cloudflare 负责。Worker 上没有 `serve()`。内置路由器和 Hono 都支持这种模型。

## 创建 Worker 项目 {#create-a-worker-project}

Worker 项目是一个 npm 项目，并把 Cloudflare 的命令行工具 Wrangler 作为开发依赖。Wrangler 打包 TypeScript 入口，并在 Workers 的运行时 `workerd` 中本地运行它。

```sh
mkdir library-api
cd library-api
npm init -y
npm pkg set type=module
npm install --save-dev wrangler
npx jsr add @chojs/web
```

运行 Worker 不需要 `tsconfig.json`。

## 把绑定连接到提供者 {#connect-a-binding-to-a-provider}

把这个入口保存为 `src/index.ts`。

<<< @/examples/web/worker.ts

把下面的内容保存为项目根目录下的 `wrangler.toml`。它指定入口并提供绑定。

```toml
name = "library-api"
main = "src/index.ts"
compatibility_date = "2025-09-01"
keep_names = true

[vars]
BRANCH = "central"
```

在本地启动 Worker：

```sh
npx wrangler dev
```

在第二个终端中请求这个路由：

```console
$ curl http://localhost:8787/branch
{"branch":"central"}
```

在 `ChoWeb.create(Library)` 期间，注入器构造 `BranchConfig`。它的 `name` 字段读取 `BRANCH` 绑定，控制器在每个响应中使用这个值。如果有工作需要在返回响应之后继续进行，从 `cloudflare:workers` 导入 `waitUntil`，并在处理请求时把对应的 promise 传给它。使用 Hono 时，[原生上下文](/zh/adapters/hono#forward-worker-bindings)也可以提供绑定和执行上下文。

`keep_names` 在打包时保留类名和函数名，这样日志、诊断信息和生成的 OpenAPI 标签中的控制器名称不会丢失。要配置 chō 的调试选项，在创建应用之前把相关的环境值传给 `@chojs/web` 的 [`setEnv`](/zh/guide/environment#supply-worker-bindings-before-startup)。[跟踪路由、注入和投递](/zh/reference/debugging)

## 在第一个请求到来时创建应用 {#create-the-application-on-the-first-request}

Worker 在请求之外不执行 I/O。上面的入口在模块作用域创建应用，当每个构造函数和工厂都只计算值或读取绑定时，这样做没有问题。如果其中某一个要打开连接或执行其他 I/O，就在 fetch 处理函数内创建应用，并保留它的 promise。

下面的入口对 [以 JSON 返回一本书](/zh/web/quick-start) 中的 `app.ts`（保存为 `src/app.ts`）就是这样做的。把它保存为 `src/index.ts`。

```ts
import { createApp } from "./app.ts";

let ready: ReturnType<typeof createApp> | undefined;
export default {
  async fetch(request: Request) {
    ready ??= createApp().catch((error) => {
      ready = undefined;
      throw error;
    });
    return (await ready).handler(request);
  },
};
```

第一个请求创建应用。并发的请求共享同一个初始化 promise，同一个 isolate 中之后的请求复用这个应用。如果创建失败，promise 会被清除，下一个请求会重试。在 `npx wrangler dev` 运行时，`curl http://localhost:8787/api/books/42` 返回 `{"id":"42","title":"The Odyssey"}`。

isolate 随时可能被丢弃。需要比它存续更久的持久状态，应放在外部绑定或服务中。

## 运行仓库中的示例 {#run-the-example-of-the-repository}

框架仓库包含一个更大的 Worker，以及它的 Wrangler 配置和指向本地 chō 包的 TypeScript 路径。在克隆下来的 [chō 仓库](https://github.com/cho-js/cho)中运行：

```sh
cd examples/worker
npx wrangler dev
```

在第二个终端中请求问候语。控制器读取查询参数 `name`，并使用注入的 `Config` 实例中的问候语。

```console
$ curl 'http://localhost:8787/hello?name=Ada'
{"message":"Hello, Ada"}
```

试试 `/hello?name=`，会得到 `400` 响应。这个示例还用 `waitUntil` 安排了一次访问计数器的更新。这项工作完成后，`GET /visits` 显示当前 isolate 中的计数。要在多个 isolate 之间共享计数器，请使用持久化的绑定。[示例源码和 Wrangler 配置](https://github.com/cho-js/cho/tree/main/examples/worker)

## 哪些部分在 workerd 中运行 {#what-runs-in-workerd}

chō 有一个专门的 CI 任务，在 Cloudflare 的 `workerd` 运行时中运行 core、web、message、内置 HTTP 中间件、Hono 和 OpenAPI 的测试。测试套件使用的兼容性日期是 `2025-09-01`。测试工具为 Node 断言启用了 `nodejs_compat`。另有单独的应用测试和绑定测试不带这个标志运行，上面的 Worker 也是如此。

在 Workers 上，用 `app.handle` 在本地投递消息。Kafka 和 NATS 的消息代理连接应放在 Node.js、Deno 或 Bun 进程中运行。CLI、Fastify 以及 [`serve()`](/api/web-serve#symbol-serve) 这类进程监听器不在 Workers 测试套件的范围内。要在 chō 的检出目录中重现这些运行时检查，运行 `tools/workerd/run.sh`。[框架的测试工具](https://github.com/cho-js/cho/tree/main/tools/workerd)
