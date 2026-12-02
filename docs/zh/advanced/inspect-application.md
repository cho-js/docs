---
description: "用 @chojs/dev 列出 chō 应用的端点，并绘制它的模块和依赖，无需启动应用。"
---

# 检查应用

`@chojs/dev` 列出应用暴露的处理函数，并展示它的模块和依赖如何相连。把根模块交给它：它读取装饰器元数据，不启动应用，也不调用提供者的工厂。

本页的示例从 [构建可写入的图书目录](/zh/web/example) 的 `app.ts` 中导入 `Library` 和 `createApp`。[以 JSON 返回一本书](/zh/web/quick-start) 的 `app.ts` 导出同样的两个名称，也可以使用，只是只有一个路由，没有提供者。把每个示例保存在 `app.ts` 旁边。

## 安装开发工具 {#install-the-development-tools}

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

## 列出端点 {#list-the-endpoints}

把这个文件保存为 `inspect.ts`。

```ts
import { endpoints, printEndpoints } from "@chojs/dev";
import { createApp, Library } from "./app.ts";

printEndpoints(Library);

const app = await createApp();
try {
  printEndpoints(app, { types: ["http"] });
  for (const endpoint of endpoints(app)) {
    console.log(endpoint.type, endpoint.method, endpoint.path, endpoint.handler);
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
HTTP
POST  /books      Books.create  Library  middleware
GET   /books/:id  Books.find    Library  middleware
HTTP
POST  /api/books      Books.create  Library  middleware
GET   /api/books/:id  Books.find    Library  middleware
http POST /api/books create
http GET /api/books/:id find
```

每一行包含访问到的目标、处理它的方法、所在的模块，以及为它运行的中间件的名称。这里的 `middleware` 是 `validate()` 返回的函数的名称。

第一张表只从根模块读取，所以什么都不会被创建。第二张表从应用读取，它补充了只有应用才知道的信息：`api` 前缀，以及对 Web 应用来说已经用 `app.mount` 添加的路由。可以传入 Web 应用或消息应用。对于命令行应用，传入根模块。

| 函数 | 给出 |
| --- | --- |
| `printEndpoints(target, options?)` | 表格，用 `console.log` 输出 |
| `formatEndpoints(target, options?)` | 表格，作为字符串 |
| `endpoints(target)` | 端点，作为 `ChoDevEndpoint` 类型的记录 |

唯一的选项是 `types`：要显示的端点类型，可选 `"http"`、`"sse"`、`"ws"`、`"message"` 和 `"command"`。

## 追踪依赖 {#trace-a-dependency}

把这个文件保存为 `graph.ts`，并像运行 `inspect.ts` 那样运行它。

```ts
import { filterGraph, inspect, toMermaid } from "@chojs/dev";
import { Library } from "./app.ts";

const graph = inspect(Library);
if (graph.error) console.error(graph.error.code, graph.error.message);

for (const edge of graph.edges) {
  console.log(edge.kind + ": " + edge.from + " -> " + edge.to);
}

const controller = graph.nodes.find((node) => node.kind === "controller");
if (controller) {
  const nearby = filterGraph(graph, { around: controller.id, depth: 1 });
  console.log(toMermaid(nearby));
}
```

```text
injects: Library/Books -> Library/Catalog
flowchart LR
  subgraph n0["Library"]
    n1["Catalog"]
    n2(["Books"])
    n3[/"POST /books"/]
    n4[/"GET /books/:id"/]
  end
  n2 --> n1
  n2 --- n3
  n2 --- n4
```

第一行是这个目录应用唯一的依赖：控制器 `Books` 注入提供者 `Catalog`，两者都在 `Library` 中声明。其余部分是 Mermaid 源码，描述这个控制器以及与它相距一步的内容。把它粘贴到 GitHub 上的 Markdown 文件中，或任何 Mermaid 查看器中，就能看到图。

`inspect` 接受一个 `ChoDevTarget`（根模块、注入器、Web 应用或消息应用，或一个已有的图），返回可序列化的 `ChoDevGraph`。图中包含根 ID、节点、边，以及 `error` 中可选的诊断信息。缺失或有歧义的依赖会留下一个带诊断信息的不完整的图：找到 kind 为 `missing` 的节点，沿着它的入边查看是谁请求了它。无效的模块元数据（包括循环导入）会在图可用之前抛出错误。

`filterGraph` 接受一个 `ChoDevFilter`。把 `kinds` 与不区分大小写的 `search` 组合起来，搜索名称、路由、主题或命令。要得到某个节点的邻域，在 `around` 中给出该节点的 ID。默认的 `depth` 是一步。匹配的端点会保留它的控制器和模块作为上下文。`toMermaid` 和 `toDot` 接受同样的过滤器，返回 Mermaid 或 Graphviz 的图表源码。

| 模型类型 | 读取什么 |
| --- | --- |
| `ChoDevNode`, `ChoDevNodeKind` | 按 `kind` 收窄类型。每个节点都有 ID、显示名称和所属模块 |
| `ChoDevModule`, `ChoDevController` | 中间件名称和指定的错误处理函数。模块还会说明自己是否为根模块 |
| `ChoDevProvider`, `ChoDevMissing` | 已声明的令牌，或图无法解析的依赖 |
| `ChoDevEndpoint`, `ChoDevSocketEvent` | 处理函数及其路径、主题或命令。socket 端点还会列出它处理的事件 |
| `ChoDevEdge` | `imports`、`exports` 或 `injects` 关系的 `from` 和 `to` |
| `ChoDevInjector`, `ChoDevApplication` | 用于检查已有注入器或应用的结构化接口 |
| `ChoDevErrorCode` | [这个包的错误代码](/zh/reference/error-codes#chojs-dev)：无效的目标、无效的选项、未知的节点 ID |

## 在浏览器中打开图 {#open-the-graph-in-a-browser}

`devRoutes` 在 Web 应用上挂载一个交互式页面。把这个文件保存为 `dev.ts`。它是 `main.ts` 之外的第二个启动器，供你在自己的机器上使用。

```ts
import { devRoutes } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
devRoutes(app, { title: "Library application" });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-env --allow-net dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

它打印 `Graph on http://127.0.0.1:3000/__cho`。打开这个地址查看图表，或打开 `/__cho/graph.json` 获取 JSON 格式的图。页面从 CDN 加载绘图库，所以浏览器需要联网。按 Ctrl+C 停止服务器。

::: warning 不要在生产环境中挂载它
这个页面会把应用的模块、提供者和路由展示给任何能访问该路由的人。把 `devRoutes` 留在开发用的启动器中，或者在 `middlewares` 选项中用认证中间件保护它的两个路由。当它在没有 `middlewares` 的情况下挂载，且 `NODE_ENV` 为 `production` 时，`devRoutes` 会向 `console.error` 写入一条警告，但仍然挂载这些路由。
:::

这两个路由都位于应用的全局前缀之外：这里是 `/__cho`，不是 `/api/__cho`。设置 `route` 可以改变它们共同的基础路径。模块或控制器的中间件都不会为它们运行。它们只有选项中的 `middlewares`。图只在调用 `devRoutes` 时读取一次：它列出调用之前已挂载的路由，所以如果希望 `openApi` 的路由出现，先调用 `openApi`。

要得到一份独立的报告，保存 `graphPage(Library, { title: "Library" })` 返回的 HTML 字符串。页面内嵌了图，并从 CDN 加载查看器的库。要自己托管这些库，把 `GraphPageOptions` 或 `DevRoutesOptions` 中的 `assets` 设置为一个包含 `cytoscape.min.js`、`elk.bundled.js` 和 `cytoscape-elk.js` 的目录。导出的 `PAGE_VERSIONS` 列出了查看器使用的版本。
