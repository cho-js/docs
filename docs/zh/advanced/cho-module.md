---
description: "用方法装饰器和基于注入器的运行器，在 chō 上构建一种新的入口：具名任务。"
---

# 为带装饰器的方法构建运行器

::: warning 面向运行器和扩展的作者
本页面向要为 chō 添加一种新入口的人。应用不需要它。它使用 `@chojs/core`，这是内部包：它的 API，尤其是那些 `snake_case` 函数，可能在任何版本中改变，而不发布主版本。固定你构建时所用的版本，并在升级时检查你的扩展。
:::

传输适配器使用的是 chō 已经理解的路由。引入一种新入口的包还需要自己描述并发现这些方法。这个例子实现一种按需运行的具名任务。

## 声明任务 {#declare-a-job}

按 [直接使用注入器](/zh/advanced/core#resolve-a-service) 中的方式安装 `@chojs/core`。把装饰器保存为 `job.ts`。

<<< @/examples/jobs/job.ts

`@Job("refresh")` 调用 [`decorated_method`](/api/core-di#symbol-decorated_method) 来规范化标准装饰器和旧式装饰器的参数。它把一个包专用的 symbol 写入方法的元数据。

## 发现并运行任务 {#discover-and-run-the-jobs}

把运行器保存在它旁边，命名为 `main.ts`。

<<< @/examples/jobs/main.ts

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

```text
Jobs: refresh, reindex
Catalog refreshed
```

1. `injector.controllers()` 逐个给出控制器及声明它的模块。运行器只读取带有任务 symbol 的方法，并拒绝重复的公开名称。
2. 名称列表在任何控制器被创建之前打印。因此列出任务不依赖于任务所需的资源。
3. 调用已注册的函数时，会在 `node.owner` 中解析控制器，并在实例上调用方法，保留 `this`。
4. 无论成功还是失败，`finally` 都会释放注入器。

## 试一试 {#try-it}

把 `@Job("reindex")` 改为 `@Job("refresh")`，再次运行 `main.ts`。发现阶段在任何任务运行之前就失败了：进程以未捕获的 `Error: Duplicate job: refresh` 结束，既不打印列表，也不打印 `Catalog refreshed`。

## 扩展契约 {#extend-the-contract}

要支持中间件，先决定下游调用返回什么。按声明模块、控制器、方法的顺序收集中间件。对可注入的中间件类使用 [`resolve_handle`](/api/core-di#symbol-resolve_handle)，用 `@chojs/core/utils` 中的 [`compose`](/api/core-utils#symbol-compose) 进行分发。明确错误是向上传播、被转换，还是视为已结算。把这些语义连同你的装饰器和上下文类型一起发布。

用标准装饰器和旧式装饰器、继承的方法、重复的名称以及一个失败的异步任务来测试扩展。

## 检验两种装饰器约定 {#exercise-both-decorator-conventions}

core 的测试辅助函数可以用两种受支持的调用形式把 `Job` 应用到普通方法上。每种情况使用一个新的方法或类，这样一种情况留下的元数据不会让另一种情况通过。把这个文件保存为 `conventions.ts`，放在 `job.ts` 旁边，并像运行 `main.ts` 那样运行它。

```ts
import { read_method_metadata } from "@chojs/core/di";
import { legacy, tc39, tc39_record } from "@chojs/core/utils/test_utils";
import { Job } from "./job.ts";

class OlderJobs { refresh() {} }
legacy(Job("refresh"), OlderJobs, "refresh");
console.log(read_method_metadata(OlderJobs, "refresh"));

class StandardJobs { refresh() {} }
const method = StandardJobs.prototype.refresh;
tc39(Job("refresh"), method, "refresh");
console.log(tc39_record(method, "refresh"));
```

两条记录都带有任务的 symbol 和名称 `refresh`。在 Deno 上输出为：

```text
{ Symbol(library.jobs.name): "refresh" }
{ Symbol(library.jobs.name): "refresh" }
```

Node.js 和 Bun 以各自的格式打印同样的两条记录。

## 捕获一次运行的输出 {#capture-the-output-of-a-run}

对于 CLI 扩展，把公开输出和数值结果一起捕获。把这个文件保存为 `capture.ts`，并以同样的方式运行。它打印结果 `0` 和记录下来的各行组成的数组 `Catalog refreshed`。

```ts
import { capture } from "@chojs/core/utils/test_utils";

const { result, output } = await capture(async () => {
  console.log("Catalog refreshed");
  return 0;
});
console.log(result, output.log); // 0, ["Catalog refreshed"]
```

[`@chojs/core/utils/test_utils`](/api/core-utils-test_utils)
