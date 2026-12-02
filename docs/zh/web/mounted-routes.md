---
description: "使用 @chojs/dev 的 printEndpoints 和 devRoutes，在终端中列出 chō HTTP 应用的路由，并浏览它的模块图。"
---

# 使用 `@chojs/dev` 检查路由

`@chojs/dev` 读取装饰器所声明的内容：它打印每个路由及其控制器方法、模块和中间件，并提供一个绘制应用结构的页面。在阅读代码之前，用它回答“哪个方法处理这个 URL？”。

本页建立在 [构建可写入的图书目录](/zh/web/example) 的 `app.ts`、`catalog.ts` 和 `main.ts` 之上。它添加两个文件 `health.ts` 和 `dev.ts`，并在 `app.ts` 中添加两行。

## 声明一个用来查找的端点 {#declare-an-endpoint-to-look-for}

健康检查是应用的一个端点。把它放在控制器上，并放进它自己的模块中，这样 chō 会像对待其他路由一样，为它加上应用前缀、注入依赖并运行中间件。把下面的代码保存为 `health.ts`，放在 `app.ts` 旁边。

```ts
import { Controller, Get, Module } from "@chojs/web";

@Controller({ route: "health" })
class Health {
  @Get("")
  status() {
    return { status: "ok" };
  }
}

@Module({ controllers: [Health] })
export class HealthModule {}
```

`@Controller` 声明共用的路径。`@Get("")` 处理该路径上的 GET。返回的对象成为响应体。`HealthModule` 拥有该控制器：声明控制器的模块就是 chō 所说的**功能模块**。

在 `app.ts` 中添加这条导入，并在 `Library` 现有的 `@Module` 中添加 `imports: [HealthModule]`。保留模块的其他所有选项：正是 `providers: [Catalog]` 这一行让 `Books` 能收到它的存储。

```ts
import { HealthModule } from "./health.ts"; // new

@Module({ imports: [HealthModule], providers: [Catalog], controllers: [Books] }) // imports is new
export class Library {}
```

如果你的 `app.ts` 仍是快速开始中的那个，它的模块没有 `providers`；以同样的方式添加 `imports: [HealthModule]`。

## 安装 `@chojs/dev` {#install-chojs-dev}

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

## 打印路由并提供模块图 {#print-the-routes-and-serve-the-graph}

把这个开发入口保存为 `dev.ts`，放在 `app.ts` 旁边。开发期间用它代替 `main.ts`。

```ts
import { devRoutes, printEndpoints } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
printEndpoints(app);
devRoutes(app);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

```text
HTTP
POST  /api/books      Books.create   Library       middleware
GET   /api/books/:id  Books.find     Library       middleware
GET   /api/health     Health.status  HealthModule
Graph on http://127.0.0.1:3000/__cho
```

1. `printEndpoints(app)` 为每个端点打印一行：方法和完整路径、控制器方法、声明它的模块，以及为它运行的中间件，以函数名表示（`middleware` 是 `validate()` 返回的函数）。用 `@Sse` 和 `@Ws` 声明的路由列在同一个标题下。
2. `devRoutes(app)` 向应用添加两个路由：位于 `/__cho` 的页面，以及位于 `/__cho/graph.json` 的 JSON 模型。打开页面并选择 `Health`，就能看到是哪个模块声明了它。
3. `serve` 在这些工具注册之后才打开监听器。

在第二个终端中检查新的端点和模型：

```console
$ curl http://127.0.0.1:3000/api/health
{"status":"ok"}
$ curl -s http://127.0.0.1:3000/__cho/graph.json | head -c 60
{"root":"Library","nodes":[{"id":"Library","kind":"module","
```

## 选择页面的位置，以及谁可以打开它 {#choose-where-the-page-is-and-who-can-open-it}

`devRoutes` 用 `app.mount` 添加它的两个路由：它们是**挂载路由**，添加到已创建的应用上，而不是由控制器声明。挂载路由不在应用前缀之下，模块或控制器的中间件也不会为它运行。[挂载路由](/zh/web/application#mount-a-route)

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `route` | `"__cho"` | 这两个路由的基础路由，写法与装饰器的路由相同 |
| `middlewares` | 无 | 为这两个路由运行的中间件函数 `(ctx, next)` |
| `title` | 根模块的名称 | 页面的标题 |
| `assets` | jsDelivr CDN | 存放页面三个脚本文件的文件夹的地址，用于自行托管这些文件 |

任何能访问该路由的人都能在页面上看到应用的结构。它是开发工具：不要在生产环境中调用 `devRoutes`，或者用 `middlewares` 给它加上访问检查。当 `NODE_ENV` 为 `production` 且没有给出中间件时，`devRoutes` 会用 `console.error` 写出一条警告，并且仍然挂载这些路由。

```ts
import { devRoutes } from "@chojs/dev";
import { type ChoWebMiddlewareFn, env } from "@chojs/web";
import { createApp } from "./app.ts";

const withToken: ChoWebMiddlewareFn = (ctx, next) => {
  const token = env("DEV_TOKEN");
  return token !== undefined && ctx.req.headers.get("x-dev-token") === token
    ? next()
    : new Response("Not Found", { status: 404 });
};

const app = await createApp();
devRoutes(app, { route: "internal/graph", title: "Library", middlewares: [withToken] });
```

环境中有 `DEV_TOKEN=s3cret` 时，`GET /internal/graph` 在没有 `x-dev-token: s3cret` 请求头时响应 `404`，带有它时响应 `200`。

## 不创建应用就读取声明 {#read-the-declarations-without-creating-the-application}

这些工具也接受根模块类。这时不会创建任何东西，因此应用本来要连接的数据库根本不会被用到。把下面的代码保存为 `routes.ts`，放在 `app.ts` 旁边。

```ts
import { printEndpoints } from "@chojs/dev";
import { Library } from "./app.ts";

printEndpoints(Library);
```

::: code-group

```sh [Deno]
deno run --allow-env routes.ts
```

```sh [Node.js]
npx tsx routes.ts
```

```sh [Bun]
bun run routes.ts
```

:::

```text
HTTP
POST  /books      Books.create   Library       middleware
GET   /books/:id  Books.find     Library       middleware
GET   /health     Health.status  HealthModule
```

这些路径没有 `/api`，因为前缀是 `ChoWeb.create` 的选项，不是声明的一部分。把 `{ types: ["http"] }` 作为第二个参数传入，可以隐藏其他类型的端点（`"sse"`、`"ws"`、`"message"`、`"command"`）。

要得到机器可读的列表，使用 `endpoints`。要根据同样的声明生成图表文件，使用 `graphPage` 或 `toMermaid`。[检查应用](/zh/advanced/inspect-application)
