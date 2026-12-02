---
description: "chō 需要哪种装饰器模式，各运行时运行带装饰器的 TypeScript 需要什么，以及参数读取器和中间件应放在哪里。"
---

# 配置装饰器

装饰器记录 chō 在启动时要装配在一起的类、方法和依赖。TypeScript 的类型检查这些声明是否与代码相符。在运行时，chō 使用实际传给装饰器的令牌。

## 选择编译器模式 {#select-a-compiler-mode}

要使用标准装饰器，请使用 TypeScript 5 或更高版本，并且不要设置 `experimentalDecorators`。如果已有项目启用了 `experimentalDecorators`，chō 也接受这种旧式调用约定。Deno、Bun 和 Node 项目可以共用带装饰器的类。

依赖注入不需要 `emitDecoratorMetadata`，也不需要导入 `reflect-metadata`。接口在编译时会消失，所以要为接口形状的值提供一个带类型的令牌。

```ts
import { Injectable, token } from "@chojs/web";

export const SHELF = token<string>("default shelf");

@Injectable([SHELF])
export class LabelPrinter {
  constructor(readonly shelf: string) {}
}
```

这个装饰器把 `SHELF` 关联到构造函数的第零个参数位置。模块仍然需要为这个令牌提供一个值：[用令牌和工厂提供值](/zh/di/providers) 补全了这个打印机并运行它。

## 各运行时需要什么 {#what-each-runtime-needs}

| 运行时 | 运行带装饰器的 TypeScript 需要什么 |
| --- | --- |
| Deno | 不需要任何东西。`deno run` 直接运行 TypeScript 装饰器。 |
| Bun | 不需要任何东西。`bun run` 直接运行 TypeScript 装饰器。 |
| Node.js | 一个能转换装饰器的工具。用 `tsx` 运行文件（先 `npm install --save-dev tsx`，再 `npx tsx main.ts`），或者用 TypeScript 5 或更高版本编译应用。 |
| Cloudflare Workers | Wrangler，它负责打包 TypeScript 入口。 |

正因如此，`cho new` 生成的项目在每个运行时上都会安装 `tsx`：它在 Node.js 上运行项目及其测试。[在你的平台上运行 chō](/zh/guide/runtimes) 提供了 Node.js 的命令和 `tsconfig.json`。

## 没有参数装饰器 {#no-parameter-decorators}

把 Web 参数读取器放在方法上。它们的顺序就是分发时所提供的值的顺序。方法还可以在这些值之后接收上下文。在一个已安装 `@chojs/web` 的项目中，把下面的文件保存为 `editions.ts`：

```ts
import { Args, ChoWeb, Controller, Get, Module, Param, Query } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"), Query("edition"))
  find(id: string, edition: string | undefined) {
    return { id, edition: edition ?? "first" };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  for (const path of ["/books/42?edition=second", "/books/42"]) {
    const response = await app.handler(new Request("http://library" + path));
    console.log(await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env editions.ts
```

```sh [Node.js]
npx tsx editions.ts
```

```sh [Bun]
bun run editions.ts
```

:::

```text
{"id":"42","edition":"second"}
{"id":"42","edition":"first"}
```

这个方法把 `GET /books/42?edition=second` 读取为 `"42"` 和 `"second"` 这一对值。在 Deno 上，`--allow-env` 允许 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。不带这个标志时，Deno 会停下来请求该权限。[把请求数据绑定到方法参数](/zh/web/arguments) 介绍了解析后的请求体和自定义读取器。

## 顺序与继承 {#order-and-inheritance}

当执行顺序很重要时，使用单个 `@Middlewares(first, second)`。把路由声明和输入声明一起放在公有实例方法上。派生的控制器可以复用基类中带装饰器的方法。重写的方法可以保留继承来的路由，也可以提供新的路由装饰器。

重构基类之后，用 `@chojs/dev` 的 `printEndpoints(app)` 查看实际生效的方法、路径和控制器。用 `deno add jsr:@chojs/dev`、`npx jsr add @chojs/dev` 或 `bunx jsr add @chojs/dev` 安装这个包，把下面的文件保存为 `inherit.ts`，并像上面那样运行它。

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { printEndpoints } from "@chojs/dev";

class Listing {
  @Get("")
  list() { return ["The Odyssey"]; }
}

@Controller({ route: "books" })
class Books extends Listing {}

@Controller({ route: "maps" })
class Maps extends Listing {
  @Get("all")
  override list() { return ["Ithaca"]; }
}

@Module({ controllers: [Books, Maps] })
class Library {}

const app = await ChoWeb.create(Library);
printEndpoints(app);
await app.close();
```

```text
HTTP
GET  /books     Books.list  Library
GET  /maps/all  Maps.list   Library
```

`Books` 继承 `Listing.list` 的路由。`Maps` 重写了这个方法，并声明了自己的路由。[检查应用](/zh/advanced/inspect-application)

## 在运行时之间迁移控制器 {#move-a-controller-between-runtimes}

把装饰器和显式的构造函数依赖列表保留在共享的源文件中。把特定于运行时的监听器或进程 API 放在启动文件中。当启动文件从 Deno 换成 Node.js 时，要确认它的 TypeScript 工具链仍然能转换所选的装饰器语法。
