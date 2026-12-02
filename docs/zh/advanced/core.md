---
description: "不借助 HTTP、CLI 或消息分发器，直接使用 chō 注入器，面向运行器和扩展的作者。"
---

# 直接使用注入器

::: warning 面向运行器和扩展的作者
本页面向要在 chō 的依赖图上构建一种新入口或扩展的人。应用不需要它：`@chojs/web`、`@chojs/command` 和 `@chojs/message` 导出了应用用到的每一个装饰器和提供者辅助函数。`@chojs/core` 是内部包。它的 API，尤其是那些 `snake_case` 函数，可能在任何版本中改变，而不发布主版本。固定你构建时所用的版本，并在升级时检查你的扩展。
:::

当运行器需要 chō 的依赖图，却不需要 HTTP、CLI 或消息分发器时，使用 `@chojs/core`。

## 解析服务 {#resolve-a-service}

安装 `@chojs/core`。

::: code-group

```sh [Deno]
deno add jsr:@chojs/core
```

```sh [Node.js]
npx jsr add @chojs/core
```

```sh [Bun]
bunx jsr add @chojs/core
```

:::

把这个文件保存为 `main.ts`。

```ts
import { Injectable, Injector, Module, provider, token } from "@chojs/core";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Stamp {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Stamp],
})
class Library {}

const injector = new Injector(Library);
try {
  const stamp = await injector.resolve(Stamp);
  console.log(stamp.branch); // central
} finally {
  await injector.dispose();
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

它打印 `central`。在 Deno 上，`--allow-env` 让注入器读取 `CHO_DEBUG` 和 `CHO_DEBUGLOG`，而不弹出权限提示。

构造函数同步地校验声明和依赖边。`resolve(token, owner?)` 初始化所需的依赖。owner 默认为根模块。调用 `await injector.init()` 可以提前初始化整个依赖图。释放时按创建的相反顺序释放值。

## 检查或扩展依赖图 {#inspect-or-extend-the-graph}

| 入口 | 用途 |
| --- | --- |
| [`@chojs/core`](/api/core) | `Injector`、装饰器、提供者和令牌的辅助函数 |
| [`@chojs/core/di`](/api/core-di) | 图类型、装饰器规范化、元数据记录和可注入处理函数的辅助函数 |
| [`@chojs/core/utils`](/api/core-utils) | 中间件组合、运行时检测、环境访问和调试日志 |
| [`@chojs/core/utils/test_utils`](/api/core-utils-test_utils) | 用于检验装饰器调用约定和捕获控制台输出的辅助函数 |

`injector.meta` 描述声明，`injector.graph` 描述它们解析后的链接。`injector.modules()` 先给出被导入的模块，再给出导入者。`injector.controllers()` 在各自的声明作用域中枚举控制器。解析从该迭代器得到的控制器时，使用 `node.owner`。

## 在模块的作用域中解析 {#resolve-in-the-scope-of-a-module}

`resolve(token, owner)` 在 `owner` 的作用域中查找令牌：该模块提供的，以及它的导入所导出的。把这个文件保存为 `scope.ts`，并像运行 `main.ts` 那样运行它。`Accounts` 提供 `Ledger` 但没有导出它，所以根模块看不到它。

```ts
import { Injectable, Injector, isChoError, Module } from "@chojs/core";

@Injectable()
class Ledger {}

@Module({ providers: [Ledger] })
class Accounts {}

@Module({ imports: [Accounts] })
class Library {}

const injector = new Injector(Library);
try {
  const ledger = await injector.resolve(Ledger, Accounts);
  console.log(ledger instanceof Ledger);
  await injector.resolve(Ledger);
} catch (error) {
  if (!isChoError(error, "CHO_CORE_NOT_VISIBLE")) throw error;
  console.log(error.message);
} finally {
  await injector.dispose();
}
```

```text
true
Ledger is not visible in module Library
```

给 `Accounts` 加上 `exports: [Ledger]`，第二次 `resolve` 就会成功。自定义分发器用 `injector.resolve(controller.token, controller.owner)` 在控制器的声明作用域中解析它。[`CHO_CORE_NOT_VISIBLE`](/zh/reference/error-codes#CHO_CORE_NOT_VISIBLE)

## 查看哪个模块拥有提供者 {#see-which-module-owns-a-provider}

开发工具读取同样的声明，而不创建任何东西。用与 `@chojs/core` 相同的方式安装 `@chojs/dev`，把导入语句加到 `main.ts` 的顶部，并把另外两行加到它的末尾。

```ts
import { inspect, toMermaid } from "@chojs/dev";

const graph = inspect(Library);
console.log(toMermaid(graph));
```

在 `central` 之后，这次运行把依赖图打印为 Mermaid 源码：

```text
flowchart LR
  subgraph n0["Library"]
    n1["InjectionToken(branch)"]
    n2["Stamp"]
  end
  n2 --> n1
```

`inspect(Library)` 读取提供者声明和依赖边，而不运行 `BRANCH` 的工厂。箭头从 `Stamp` 指向它注入的分馆令牌，两者都在 `Library` 内。[检查应用](/zh/advanced/inspect-application) · [`ModuleScope`](/api/core#symbol-ModuleScope)

## 组合中间件 {#compose-middleware}

`compose(middlewares, endpoint)` 构建一条不带结果完成的链，就像消息消费者中那样。接受结果描述符的重载还会检查中间件可以返回哪些值来代替下游结果。HTTP 用它处理响应，CLI 用它处理退出码。同一个中间件第二次调用 `next()` 会被拒绝。

任务运行器可以用数值结果区分已完成的任务和被跳过的任务。把上下文类型、端点和一个识别有效结果的谓词交给 `compose`。把这个文件保存为 `skip.ts`，并像运行 `main.ts` 那样运行它。被禁用的任务在端点运行之前就以状态 2 完成，所以这个文件打印 `2`。

```ts
import { compose, type MiddlewareFn, type ResultKind } from "@chojs/core/utils";

type Job = { name: string; enabled: boolean };
const exitStatus: ResultKind<number> = {
  is: (value): value is number => typeof value === "number" && Number.isInteger(value),
  noun: "exit status",
  name: "an exit status",
};
const skipDisabled: MiddlewareFn<Job, number> = (job, next) =>
  job.enabled ? next() : 2;

const run = compose([skipDisabled], async (job: Job) => {
  console.log(job.name);
  return 0;
}, exitStatus);

console.log(await run({ name: "inventory", enabled: false })); // 2
```

对于只会成功或抛出错误的投递，省略结果描述符并使用 void 重载。这样中间件可以在调用 `next` 之前返回，从而结束这次投递。每次调用中只调用一次 `next`。[`compose`](/api/core-utils#symbol-compose)

自定义方法发现的完整示例见 [为带装饰器的方法构建运行器](/zh/advanced/cho-module)。
