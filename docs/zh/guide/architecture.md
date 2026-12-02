---
description: "模块如何决定控制器可以注入哪些依赖，以及 chō 在启动时和处理每个请求、命令或消息时分别准备什么。"
---

# 模块、依赖与分发

模块声明决定控制器可以使用哪些依赖。注入器在构造控制器时解析这些依赖。分发时，由 HTTP 方法和路径、命令名或消息主题选出要运行的控制器方法。

## 确定依赖归谁所有 {#decide-who-owns-a-dependency}

![Library 导入 CatalogModule 并声明 Books 控制器。CatalogModule 提供并导出 Catalog。这次导入让 Books 可以注入该令牌。](/diagrams/module-scope.svg)

`Library` 导入 `CatalogModule`，后者导出 `Catalog` 令牌。这样，在 `Library` 中声明的 `Books` 控制器就可以使用目录服务。在一个[已安装 `@chojs/web` 的项目](/zh/guide/getting-started)中，把下面的文件保存为 `library.ts`。

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
class Catalog {
  titles() { return ["The Odyssey"]; }
}

@Module({ providers: [Catalog], exports: [Catalog] })
class CatalogModule {}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get("")
  list() { return this.catalog.titles(); }
}

@Module({ imports: [CatalogModule], controllers: [Books] })
export class Library {}
```

1. `@Injectable()` 声明 `Catalog` 没有构造函数依赖。它的 `titles()` 方法实现目录操作。
2. `providers: [Catalog]` 是一种简写，表示这个类既是令牌又是构造函数。`exports: [Catalog]` 让导入 `CatalogModule` 的模块可以看到这个令牌。
3. `dependencies: [Catalog]` 告诉注入器把解析出的目录实例作为第一个参数传给 `Books` 的构造函数。处理函数在该实例上调用 `this.catalog.titles()`。
4. `@Get("")` 把 `list` 绑定到控制器的基础路由。对 `GET /books` 的请求以 JSON 返回这个列表。
5. `imports: [CatalogModule]` 让 `Library` 可以访问导出的目录服务。注入器在 `Library` 中解析 `Books`，因为声明这个控制器的是该模块。

要查看路由的响应，把下面的文件保存在它旁边，命名为 `main.ts`。它创建应用，并把一个请求交给应用的处理函数，不打开任何端口。

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./library.ts";

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/books"));
  console.log(response.status, await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

它会打印 `200 ["The Odyssey"]`。在 Deno 上，`--allow-env` 允许 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。不带这个标志时，Deno 会停下来请求该权限。

`Library` 是一个功能模块，也就是声明控制器的模块。另一个导入 `CatalogModule` 的功能模块可以在同一个注入器中使用同一个目录实例。在第二个功能模块中再次注册这个类，则会创建一个独立的声明。对于接口、数字或异步建立的连接，请用工厂注册一个带类型的令牌。[跨模块共享提供者](/zh/di/modules) · [用令牌和工厂提供值](/zh/di/providers)

## 根据这些类绘制依赖图 {#draw-the-dependency-graph-from-these-classes}

开发工具读取 `library.ts` 中的装饰器，并把它的依赖图打印为 Mermaid 图表源码。安装 `@chojs/dev`：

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

把下面的文件保存为 `graph.ts`，放在 `library.ts` 旁边：

```ts
import { toMermaid } from "@chojs/dev";
import { Library } from "./library.ts";

console.log(toMermaid(Library));
```

::: code-group

```sh [Deno]
deno run --allow-env graph.ts
```

```sh [Node.js]
npx tsx graph.ts
```

```sh [Bun]
bun run graph.ts
```

:::

```text
flowchart LR
  subgraph n0["Library"]
    n1(["Books"])
    n2[/"GET /books"/]
  end
  subgraph n3["CatalogModule"]
    n4["Catalog"]
  end
  n0 ==> n3
  n1 --> n4
  n1 --- n2
  classDef exported stroke-width:3px
  class n4 exported
```

先看从 `Library` 到 `CatalogModule` 的导入（`n0 ==> n3`），再看从 `Books` 到 `Catalog` 的注入（`n1 --> n4`）。这个工具不创建任何实例，也不启动任何应用。修改声明后，下次运行时图表随之改变。[检查应用](/zh/advanced/inspect-application)

## 区分启动时的工作与调用时的工作 {#separate-startup-work-from-invocation-work}

在这张表中，`App` 代表每个应用的根模块。上面的 `Library` 是一个 Web 根模块。命令应用需要一个带命令控制器的根模块：`ChoCommand.create(Library)` 会抛出 `No @Main or @Action methods found in the application`。

| 边界 | chō 准备什么 | 每个输入到来时发生什么 |
| --- | --- | --- |
| HTTP | `await ChoWeb.create(App)` 解析依赖并编译路由 | 路由器匹配方法和路径，创建上下文并运行匹配的管道 |
| 命令 | `ChoCommand.create(App)` 检查声明并构建解析器 | `run(argv)` 选出一个动作，并在首次使用时解析它的依赖。帮助和版本信息走更短的路径 |
| 消息 | `await ChoMessage.create(App)` 解析依赖并编译主题。`start()` 连接链接器，即适配器提供的、用来连接其消息代理的对象 | 由完全匹配的主题选出管道。适配器按照消息代理的规则处理完成、回复或失败 |

一个控制器可以同时处理多个输入。它的依赖属于注入器。当前请求的主体、命令的标志和一次投递的消息头属于那一次调用。中间件和处理函数可以通过上下文的状态映射交换派生出的值。[共享实例或每次操作创建一个](/zh/di/recipes/lifetimes)

## 为资源指定所有者 {#give-resources-an-owner}

要在一个进程中同时运行 HTTP API 和消息消费者，先创建 Web 应用，再把它的注入器传给 `ChoMessage.from(web.injector)`。这样两个控制器就可以调用同一个目录服务。分别调用两次 `create`，则每个应用各有自己的注入器。跨进程共享状态需要外部存储。

关闭时，先停止接收输入，等使用目录服务的工作全部完成，最后关闭拥有注入器的应用。注入器按创建的相反顺序释放可释放的值，因此服务可以在连接关闭之前用完这个连接。[在 HTTP 和消息之间共享存储](/zh/message/with-web) · [依赖的初始化与释放](/zh/di/lifecycle)
