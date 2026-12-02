---
description: "模块如何导出令牌，导入它的模块可以注入什么，以及令牌是私有的、有歧义的或被再导出时 chō 报告什么。"
---

# 跨模块共享提供者

模块控制其他模块可以解析哪些依赖令牌。在这个例子中，目录模块导出 `Catalog` 令牌，并把分馆设置保持为私有。报表模块导入目录模块来使用这个存储。

## 作用域规则 {#scope-rules}

在[已安装 `@chojs/web` 的项目](/zh/guide/getting-started)中，把这个文件保存为 `reports.ts`。

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Catalog {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Catalog],
  exports: [Catalog],
})
class CatalogModule {}

@Injectable([Catalog])
class Reports {
  constructor(readonly catalog: Catalog) {}
}

@Controller({ route: "reports", dependencies: [Reports] })
class ReportsDesk {
  constructor(readonly reports: Reports) {}

  @Get("branch")
  branch() {
    return this.reports.catalog.branch;
  }
}

@Module({ imports: [CatalogModule], providers: [Reports], controllers: [ReportsDesk] })
export class ReportsModule {}

const app = await ChoWeb.create(ReportsModule);
try {
  const response = await app.handler(new Request("http://library/reports/branch"));
  console.log(await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env reports.ts
```

```sh [Node.js]
npx tsx reports.ts
```

```sh [Bun]
bun run reports.ts
```

:::

它打印 `central`。在 Deno 上，`--allow-env` 让 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。没有这个标志，Deno 会停下来请求权限。

`Reports` 可以注入 `Catalog`，因为它所在的模块直接导入了 `CatalogModule`，而该模块导出了这个令牌。`BRANCH` 保持私有。即使报表模块为 `BRANCH` 声明了另一个提供者，目录得到的仍是它自己模块的设置。

要看到这条边界，从外部请求这个私有令牌。把 `Reports` 改为 `@Injectable([Catalog, BRANCH])`，并加上第二个构造函数参数 `readonly branch: string`，然后再次运行文件。应用无法启动：

```text
ChoError: Cannot resolve InjectionToken(branch) (argument #1) of Reports in module ReportsModule. Provide it there or import a module that exports it.
```

[解读装配错误](/zh/di/overview#read-a-wiring-error)解释了这条消息的每个部分。

## 跟随一次查找 {#follow-a-lookup}

1. 从声明使用者的模块开始。本地声明优先。
2. 检查它直接导入的模块的导出。模块可以再导出一个可见的令牌，让它再向外一层可用。
3. 如果两个导入为所请求的令牌导出了不同的声明，解析就有歧义。为不同的值使用不同的令牌，或者声明一个本地提供者来选定想要的值。

通过两条路径导入同一个模块，会共享它的声明。在两个模块中注册同一个提供者类，会创建两个实例。这个区别对连接池和内存存储很重要。

这些规则带来两条限制，每条在启动时都有自己的错误。

| 声明 | 代码 | 消息 |
| --- | --- | --- |
| 在导入 `CatalogModule` 的模块中写 `exports: [CatalogModule]` | `CHO_CORE_INVALID_EXPORT` | `Module Shared exports the imported module CatalogModule. Re-exporting a module is not supported; export the tokens you need instead.` |
| 两个导入 `CatalogModule` 和 `Archive` 各自提供并导出 `Catalog` | `CHO_CORE_AMBIGUOUS_TOKEN` | `Catalog is ambiguous in module Library: CatalogModule, Archive export different instances of it. Provide Catalog in Library to choose which one to use.` |

模块再导出的是令牌，不是模块：在导入 `CatalogModule` 的模块中写 `exports: [Catalog]`。有歧义的令牌只有在被注入或被导出时才是错误。

## 添加控制器 {#add-a-controller}

把控制器注册在拥有其入口的模块的 `controllers` 列表中。把它的服务注册在 `providers` 中，或从另一个模块导入。模块可以在 `dependencies` 中列出可见的令牌，在自己的构造函数中接收解析后的值。

模块导入控制的是可见性，不是 URL。要把一个模块的路由放在同一个路径段下，给模块一个路由：使用 `@Module({ route: "v1", controllers: [Books] })` 时，路由为 `books` 的控制器在 `/v1/books` 响应。消息模块以同样的方式接受 `topic` 选项。对于应用中所有模块共用的路径段，使用 Web 应用的 `prefix`；对于共用的主题命名空间，使用消息应用的 `prefix`。[将方法映射到 URL](/zh/web/routing) · [为主题命名](/zh/message/topics)

## 配置同一个客户端的两个实例 {#configure-two-instances-of-one-client}

一个类令牌标识一个可见的声明。当模块需要两个配置不同的客户端时，给每个客户端一个不同的令牌，并在一个模块中同时提供。类型保持相同，而身份区分了两次查找。这个模块可以在类似上面的文件中替换 `CatalogModule`。

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

class CatalogClient {
  constructor(readonly base: URL) {}
}

const ARCHIVE = token<CatalogClient>("archive catalog");
const CURRENT = token<CatalogClient>("current catalog");

@Injectable([ARCHIVE, CURRENT])
class CompareEditions {
  constructor(readonly archive: CatalogClient, readonly current: CatalogClient) {}
}

@Module({
  providers: [
    provider({ provide: ARCHIVE, factory: () => new CatalogClient(new URL("https://archive.example")) }),
    provider({ provide: CURRENT, factory: () => new CatalogClient(new URL("https://catalog.example")) }),
    CompareEditions,
  ],
  exports: [CompareEditions],
})
class EditionsModule {}
```

使用它的模块可以导入 `EditionsModule` 并注入 `CompareEditions`。那里的控制器如果返回 `[compare.archive.base.host, compare.current.base.host]`，响应就是 `["archive.example","catalog.example"]`。把客户端令牌保持为私有，拥有它们的模块就可以修改连接细节，而不必改动每个导入者。如果某个导入者需要不同的配置，为它单独声明一个提供者，并显式使用那个提供者的令牌。

当库模块拥有一个默认提供者时，使用[模块配置](/zh/di/configured-modules)来提供部署设置，并在各使用者之间共享配置好的实例。
