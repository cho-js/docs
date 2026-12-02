---
description: "把 @Middlewares 应用到命令、控制器或模块，了解它们的运行顺序，并用退出码终止或改变一次运行。"
---

# 包裹一次命令调用

命令中间件用于多个动作共有的行为，例如计时、检查配置档，或打开某个操作专用的上下文。每次调用都会得到一个新的 `state` 映射，即使应用复用同一个控制器实例。

中间件是一个函数 `(ctx, next)`。它包裹链的其余部分：后面的中间件，然后是命令。

```ts
import type { ChoCommandMiddlewareFn } from "@chojs/command";

const report: ChoCommandMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const code = await next();
  console.error(ctx.command, code, Math.round(performance.now() - start) + "ms");
  return code;
};
```

## 应用中间件 {#apply-it}

在已安装 `@chojs/command` 的项目中保存为 `middlewares.ts`（安装命令见 [构建一个书架标签 CLI](/zh/command/quick-start)）。该文件用 [`@Middlewares`](/api/command#symbol-Middlewares) 在一个模块、一个控制器和两个方法上应用了 `report` 和另外四个中间件。

<<< @/examples/command/middlewares.ts

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts label "The Odyssey"
```

```sh [Node.js]
npx tsx middlewares.ts label "The Odyssey"
```

```sh [Bun]
bun run middlewares.ts label "The Odyssey"
```

:::

```text
> module
> controller
> method
[classics] The Odyssey
< method 0
< controller 0
< module 0
```

带 `>` 和 `<` 的行在 stderr 上，标签在 stdout 上。在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`，而不会让 Deno 停下来询问。

## 选择它在哪里运行 {#choose-where-it-runs}

把 `@Middlewares(...)` 附加到命令上，只作用于单个操作；附加到控制器上，作用于它的动作；附加到声明控制器的模块上，作用于它的控制器。进入的顺序是模块、控制器、方法、命令，同一个装饰器中的多个中间件按书写顺序运行。`await next()` 之后，中间件按相反的顺序恢复执行，如上面的跟踪输出所示。

中间件属于各自的命令。`list` 在同一个控制器中，有自己的方法中间件 `report`：

```console
$ deno run --allow-env middlewares.ts list
> module
> controller
The Odyssey
list 0 0ms
< controller 0
< module 0
```

时间每次运行都不同。`label` 的中间件没有运行。对于 `--help`、`--version` 或未知动作，任何中间件也都不会运行：应用在管线之前自行应答。

## 结束一次运行，或改变它的退出码 {#end-a-run-or-change-its-exit-code}

中间件的返回值决定这次运行的结果：

| 中间件 | 效果 |
| --- | --- |
| 不调用 `next()`，返回一个非负整数 | 命令不运行。该整数就是退出码 |
| 调用 `next()`，不返回任何值 | 链的其余部分的退出码被原样传递。只写 `await next();` 就够了 |
| 调用 `next()`，并返回一个非负整数 | 该整数替换退出码 |

`requireTitle` 是第一种情况。它在命令运行之前打印一条诊断信息并返回 `2`。外层的中间件仍会带着这个退出码恢复执行：

```console
$ deno run --allow-env middlewares.ts label
> module
> controller
> method
label: supply a title
< method 2
< controller 2
< module 2
$ echo $?
2
```

`strict` 是第三种情况。`label` 成功，并在书名超过 20 个字符时在 `ctx.state` 中留下一条警告，`strict` 把这次成功变成 `4`：

```console
$ deno run --allow-env middlewares.ts label "The Left Hand of Darkness"
> module
> controller
> method
[classics] The Left Hand of Darkness
< method 4
< controller 4
< module 4
```

对 `next()` 或返回值的任何其他用法都会使运行失败。错误交给命令的错误处理函数，否则打印为 `Error: <message>`，状态为 `1`：

| 中间件 | 错误码 | 消息 |
| --- | --- | --- |
| 调用 `next()` 两次 | `CHO_CORE_NEXT_CALLED_TWICE` | `middleware <name>: next() called more than once` |
| 不调用 `next()`，也不返回任何值 | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` | `middleware <name> returned no exit code: return an exit code or call next()` |
| 返回的不是退出码 | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` | `middleware <name> must return an exit code or nothing, got <typeof>` |

## 注入依赖 {#inject-a-dependency}

当检查需要配置或服务时，使用带有 `handle(ctx, next)` 方法的可注入类。上面的 `FindShelf` 依赖 `Shelves`。把这个类注册为提供者，使它在声明控制器的模块中可见，并把这个类传给 `@Middlewares`。管线在它所作用的命令第一次运行时创建它，并保留下来。帮助和版本输出完全绕过管线，所以它们不创建任何东西。

模块无法注入的类属于装配错误，由 `ChoCommand.create` 报告，而不是等到第一次运行：没有提供者或导入提供它时是 `CHO_COMMAND_NOT_VISIBLE`，两个导入都导出它时是 `CHO_COMMAND_AMBIGUOUS_CLASS`，类没有 `handle` 方法时是 `CHO_CORE_INVALID_MIDDLEWARE`。

关于中间件中的异常，见 [报告失败和退出码](/zh/command/errors)。中间件抛出的错误与其命令的错误一样，交给同一个 `@Catch` 或 `onError`。

## 试一试：让一次运行的状态保持局部 {#try-it-keep-one-run-s-state-local}

`ctx.state` 属于一次运行，而控制器属于应用。下面的测试在一个应用中把同一个命令运行两次。中间件在 state 中统计自己被访问的次数，控制器在一个字段中统计自己运行的次数。保存为 `state_test.ts`：

<<< @/examples/command/state_test.ts

::: code-group

```sh [Deno]
deno test state_test.ts
```

```sh [Node.js]
npx tsx --test state_test.ts
```

```sh [Bun]
bun test state_test.ts
```

:::

测试通过：第二次运行返回 `21`，而不是 `22`。控制器记住了第一次运行，而 state 没有。属于一次运行的东西放进 `ctx.state`，属于应用的东西放进提供者。
