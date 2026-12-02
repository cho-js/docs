---
description: "用 configure 为库模块提供设置，在使用者之间共享配置后的模块，并了解 configure 不会改变什么。"
---

# 为应用配置库模块

使用 [`configure`](/api/core#symbol-configure) 为模块提供应用特定的设置。在这个例子中，`LabelsModule` 注册了一个打印器和一个默认的分馆名。应用覆盖分馆，并复用打印器类。

## 发布默认值 {#publish-a-default}

在[已安装 `@chojs/web` 的项目](/zh/guide/getting-started)中，把这个文件保存为 `labels.ts`。它是库的一侧。

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

export const BRANCH = token<string>("branch");

@Injectable([BRANCH])
export class Labels {
  constructor(readonly branch: string) {}
  print(title: string) {
    return "[" + this.branch + "] " + title;
  }
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Labels],
  exports: [Labels],
})
export class LabelsModule {}
```

模块导出打印器。它的设置仍然是模块注入器作用域内私有的，尽管 TypeScript 文件导出了这个令牌，以便调用方配置它。

## 提供分馆并使用打印器 {#supply-the-branch-and-use-the-printer}

把应用保存在它旁边，命名为 `main.ts`。

```ts
import { ChoWeb, configure, Controller, Get, Module, provider } from "@chojs/web";
import { BRANCH, Labels, LabelsModule } from "./labels.ts";

export const EastLabels = configure(LabelsModule, {
  name: "EastLabels",
  providers: [provider({ provide: BRANCH, factory: () => "east" })],
});

@Controller({ dependencies: [Labels] })
class Desk {
  constructor(readonly labels: Labels) {}

  @Get("label")
  label() {
    return this.labels.print("Odyssey");
  }
}

@Module({ imports: [EastLabels], controllers: [Desk] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/label"));
  console.log(await response.text());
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

它打印 `[east] Odyssey`。把 `EastLabels` 换成 `imports: [LabelsModule]`，它打印 `[central] Odyssey`。在 Deno 上，`--allow-env` 让 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。没有这个标志，Deno 会停下来请求权限。

替换项按令牌与原提供者匹配。配置后的类继承模块的控制器、导出、中间件和选项。如果替换用的工厂需要一个设置服务，在同一次 `configure` 调用的 `imports` 中加入它的模块，并在提供者的 `deps` 中列出该服务的令牌。被导入的模块必须导出这个令牌。

## 决定哪些使用者共享实例 {#decide-which-consumers-share-the-instance}

凡是使用者应当共享打印器的地方，都导入同一个 `EastLabels` 常量。每次调用 `configure` 都会创建一个不同的模块，带有它自己的提供者。导入原始 `LabelsModule` 的模块得到的仍是 central 分馆。给不同的配置起有意义的名字，这样依赖诊断信息能指出相关的那一个。

对于要在整个应用依赖图中替换某个提供者的测试，在创建应用时传入 `overrides`。对于属于某一个模块的生产配置，在使用它的地方导入配置后的模块。[依赖的初始化与释放](/zh/di/lifecycle) · [配置 API](/api/core#symbol-configure)

## configure 不做什么 {#what-configure-does-not-do}

- **它只接受 `imports`、`providers` 和 `name`，别无其他**。控制器、导出以及 `route` 等选项保持模块声明的样子。其他键无法通过编译，在运行时会抛出 `CHO_CORE_UNKNOWN_OPTION`：`configure(): unknown option "controllers". Known options: imports, name, providers`。
- **它不改变原模块**。结果是一个扩展原模块的新模块。导入原模块的模块不会得到配置后的提供者。
- **原模块和配置后的模块不能在同一个导入者中混用**。使用 `imports: [LabelsModule, EastLabels]` 时，两者在同一个令牌下导出不同的打印器，注入 `Labels` 会在启动时失败，报告 `CHO_CORE_AMBIGUOUS_TOKEN`：

  ```text
  Labels is ambiguous in module Library: LabelsModule, EastLabels export different instances of it. Provide Labels in Library to choose which one to use.
  ```

  把 `configure` 的结果保存在一个导出的常量中，并在所有地方导入这个常量。

## 要求提供设置而不是给出默认值 {#require-a-setting-instead-of-defaulting-it}

`LabelsModule` 自带一个默认分馆。没有合理默认值的库模块会声明一个占位符：一个工厂会抛出错误的提供者，错误消息说明需要提供什么。`configure` 会替换这个占位符，所以在配置过该模块的应用中它永远不会运行。

```ts
provider({
  provide: BRANCH,
  factory: (): string => {
    throw new Error("Give BRANCH to LabelsModule with configure()");
  },
}),
```

导入该模块却没有配置它的应用无法启动。创建它时会拒绝，报告 `CHO_CORE_CREATE_FAILED`，消息为 `Failed to create InjectionToken(branch) in module LabelsModule`。工厂抛出的错误是它的 `cause`。
