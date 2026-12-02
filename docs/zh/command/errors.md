---
description: "命令每种结果对应的退出码，失败时打印的内容，以及 @Catch 和 onError 如何把错误转换为状态码。"
---

# 报告失败和退出码

命令的返回值就是 `await app.run(argv)` 得到的状态码。进程入口把这个数字传给操作系统。把命令输出写到 stdout，把诊断信息写到 stderr，这样调用方可以分别用管道处理它们。

## 退出码 {#exit-codes}

| 结果 | 代码 |
| --- | --- |
| 命令不返回任何值，或返回其他不是代码的值 | `0` |
| 命令或中间件返回一个非负整数 | 该整数，上限为 `255` |
| 帮助、版本，或动作模式下的空输入 | `0` |
| 未知动作，或命令中未处理的异常 | `1` |
| 错误处理函数返回一个非负整数 | 该整数，上限为 `255` |
| 错误处理函数没有返回可用的代码 | `1` |
| 被选中的错误处理函数自身失败 | `2` |

进程报告的退出码会对 256 取模，所以 `256` 会被读作成功：这就是较大的代码被限制上限的原因。

## 未处理的失败会打印什么 {#what-an-unhandled-failure-prints}

在已安装 `@chojs/command` 的项目中保存为 `errors.ts`（安装命令见 [构建一个书架标签 CLI](/zh/command/quick-start)）。它没有错误处理函数。缺少书名时 `label` 抛出错误，`overdue` 依赖一个工厂函数会抛出错误的提供者。

<<< @/examples/command/errors.ts

::: code-group

```sh [Deno]
deno run --allow-env errors.ts label
```

```sh [Node.js]
npx tsx errors.ts label
```

```sh [Bun]
bun run errors.ts label
```

:::

在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`，而不会让 Deno 停下来询问。下面的会话用 `errors.ts` 代表这条运行命令中到文件名为止的部分。它们展示打印到 stderr 的内容和状态码。

```console
$ errors.ts label
Error: label needs a title
$ echo $?
1
```

任何层级都没有处理函数时，`run` 打印 `Error: <message>` 并解析为 `1`。带有 `cause` 的错误后面会为每个原因跟一行，最多五行：

```console
$ errors.ts overdue
Error: Failed to create InjectionToken(loans) in module Library
  Caused by: loans.json is missing
$ echo $?
1
```

第一行来自 chō：一个代码为 `CHO_CORE_CREATE_FAILED` 的 `ChoError`，表示命令的某个依赖无法创建。原因是工厂函数抛出的错误。`errors.ts --help` 仍然打印帮助，状态码为 `0`：帮助不创建任何东西，所以出错的工厂函数从未被调用。

未知动作不是命令的错误。它由应用报告，不运行任何错误处理函数，也不抛出任何东西：

```console
$ errors.ts shelve
Error: Action 'shelve' not found. Use --help for usage information.
$ echo $?
1
```

## 为可恢复的错误指定代码 {#assign-a-code-to-a-recoverable-error}

`onError` 是应用的处理函数：没有任何 `@Catch` 覆盖的命令都由它兜底。在 `errors.ts` 中，修改创建应用的调用：

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  onError(error, ctx) {
    if (error instanceof MissingTitle) {
      console.error(ctx.command + ": supply a title");
      return 2;
    }
    console.error(ctx.command + ": " + error);
    return 1;
  },
});
```

```console
$ errors.ts label
label: supply a title
$ echo $?
2
$ errors.ts overdue
overdue: ChoError: Failed to create InjectionToken(loans) in module Library
$ echo $?
1
```

处理函数被调用时收到抛出的原始错误和本次运行的上下文。它返回的非负整数就是退出码，其他任何值都得到 `1`。此时输出由处理函数负责：对于处理函数已收到的错误，chō 什么也不打印。

## 在命令附近处理错误 {#handle-an-error-near-its-command}

要使用局部策略，把 [`@Catch`](/api/command#symbol-Catch) 附加到方法、控制器或模块上。chō 按这个顺序选择最近的处理函数，然后才是 `onError`。被选中的处理函数还会看到命令的中间件中的失败，以及创建命令所需依赖时的失败。一个类或一个方法最多有一个 `@Catch`。

处理函数是一个函数 `(error, ctx)`，或者是一个带有 `handle(error, ctx)` 方法的类。注入器在第一次有错误要处理时创建这个类，所以它可以有依赖。它必须是在声明该控制器的模块中可见的提供者。`onError` 也接受类，这个类必须在根模块中可见。

保存为 `handlers.ts`：

<<< @/examples/command/handlers.ts

像上面的 `errors.ts` 那样运行它，文件换成 `handlers.ts`。表格的每一行是一条命令行：

| 参数 | 处理者 | 打印到 stderr | 状态码 |
| --- | --- | --- | --- |
| `label` | 方法上的函数 | `label: supply a title` | `2` |
| `overdue` | `ReportError`，控制器上的类 | `journal: overdue failed: Failed to create InjectionToken(loans) in module Library` | `3` |
| `shelve` | `onError`：`shelve` 在任何层级都没有 `@Catch` | `shelve: Error: Shelf C is full` | `70` |
| `label`，书名超过 40 个字符 | 方法上的函数，它抛出错误 | `Error: The title does not fit on a label` | `2` |

最后一行是一个失败的处理函数。当被选中的处理函数抛出错误，或者它的类无法创建时，`run` 像打印未处理的错误一样打印原始错误，并解析为 `2`。不会再尝试其他处理函数：方法的处理函数失败了，`onError` 没有运行。

## 在启动时失败 {#fail-at-startup}

格式不正确的模块图会在 `ChoCommand.create` 期间失败，早于读取任何命令行。框架的错误代码是字符串，`@chojs/command` 中的 `isChoError(error, code)` 用来检查某个代码。上面的数字退出码适用于运行命令的时候。

保存为 `startup.ts`：

<<< @/examples/command/startup.ts

像上面的文件那样运行它（`deno run --allow-env startup.ts`、`npx tsx startup.ts` 或 `bun run startup.ts`）。它打印：

```text
CHO_COMMAND_DUPLICATE_ACTION: Duplicate @Action("label"): declared on Catalog.label and Labels.print
```

处理函数和中间件在同一时刻被检查，不创建任何东西：

| 错误 | 代码 |
| --- | --- |
| 控制器所在模块既没有提供也没有导入的处理函数类或中间件类 | `CHO_COMMAND_NOT_VISIBLE` |
| 模块的两个导入都导出了的处理函数类或中间件类 | `CHO_COMMAND_AMBIGUOUS_CLASS` |
| 没有 `handle` 方法的错误处理函数类，或者既不是函数也不是类的 `onError` | `CHO_CORE_INVALID_ERROR_HANDLER` |
| 没有 `handle` 方法的中间件类 | `CHO_CORE_INVALID_MIDDLEWARE` |
| 同一个类或方法上的第二个 `@Catch` | `CHO_CORE_DUPLICATE_CATCH` |

消息会说明该怎么做：`Error handler class ReportError is not visible in module Library. Provide it there or import a module that exports it.` 按代码匹配，不要按消息文本匹配，消息文本在任何版本中都可能改变。[选择命令布局](/zh/command/commands#named-actions) 列出命令的代码，[诊断应用故障](/zh/reference/errors) 列出框架的代码。启动失败和未知动作都不会调用命令的 `@Catch`。

## `close()` 之后 {#after-close}

应用一旦关闭，命令就不再运行。`run` 打印 `Error: The injector is disposed` 并解析为 `1`，无论该命令在 `close()` 之前是否运行过。[嵌入或启动命令应用](/zh/command/application#release-resources) 介绍释放。要在测试中验证本页的契约，参见 [测试 CLI 契约](/zh/command/testing)。

## 试一试：在 shell 中读取状态码 {#try-it-read-the-status-in-the-shell}

用 `handlers.ts` 运行一次成功和每种失败，并在每次之后打印状态码。启动器把 `await app.run(argv)` 的结果传给 `process.exit`，所以 shell 看到的是处理函数返回的数字。

```console
$ deno run --allow-env handlers.ts label "The Odyssey"; echo $?
[general] The Odyssey
0
$ deno run --allow-env handlers.ts label; echo $?
label: supply a title
2
$ deno run --allow-env handlers.ts shelve; echo $?
shelve: Error: Shelf C is full
70
```

使用 Node.js 时写 `npx tsx handlers.ts`，使用 Bun 时写 `bun run handlers.ts`。在嵌入式的调用方中，检查 `run` 解析出的数字，并让外层进程继续运行。
