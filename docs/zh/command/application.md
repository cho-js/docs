---
description: "创建命令应用，用它运行多条命令行，准备命令所需的依赖，读取环境变量并释放资源。"
---

# 嵌入或启动命令应用

`ChoCommand.create(Root, options)` 在检查模块连接和命令声明之后同步返回。`run` 是异步的。用同一个应用运行多次，这些运行已经初始化的服务也会被复用。

## 配置可执行程序 {#configure-the-executable}

| 选项 | 用途 |
| --- | --- |
| `name` | 用法说明和版本输出中的程序名。默认为 `chojs` |
| `version` | `--version` 报告的版本。省略时，chō 打印 `<name> (no version)` |
| `parseOptions` | 所有命令共用的解析器选项 |
| `onError` | 命令没有更近的 `@Catch` 时使用的错误处理函数 |
| `overrides` | 已声明提供者的替代品，通常是测试替身 |

每个选项都是可选的。[解析标志和位置参数](/zh/command/flags#finding-the-command) 介绍 `parseOptions`，[报告失败和退出码](/zh/command/errors) 介绍 `onError`，[测试 CLI 契约](/zh/command/testing) 介绍 `overrides`。

## 在命令之前做准备 {#set-up-before-a-command}

要在命令之前运行准备代码，例如打开连接或读取配置文件，就把它放进一个提供者，并让控制器依赖它。工厂函数可以是异步的。注入器在创建控制器之前创建这个值，每个应用只创建一次，并且只在需要它的命令运行时才创建。

在已安装 `@chojs/command` 的项目中保存为 `loans.ts`（安装命令见 [构建一个书架标签 CLI](/zh/command/quick-start)）。`LEDGER` 是一个令牌：给非类的值起的名字。它的提供者用异步工厂函数打开账本，`Desk` 依赖它。

<<< @/examples/command/loans.ts

[用令牌和工厂提供值](/zh/di/providers) 解释 `token` 和 `provider`。

## 传入参数列表 {#pass-an-argument-list}

在它旁边保存为 `embed.ts`。它用一个应用运行四条命令行，关闭应用，然后尝试第五条。

<<< @/examples/command/embed.ts

::: code-group

```sh [Deno]
deno run --allow-env embed.ts
```

```sh [Node.js]
npx tsx embed.ts
```

```sh [Bun]
bun run embed.ts
```

:::

第一次 `run` 打印全局帮助，在它之后的输出是：

```text
0 after help
open ledger.json
open desk
0 after lend
0 after lend
The Odyssey, The Iliad
0 after list
close desk
close ledger
Error: The injector is disposed
1 after close
```

- 打印帮助没有打开任何东西。账本由第一个需要它的命令打开，在 `0 after help` 之后。
- 账本和服务台各只创建了一次。第二次 `lend` 和 `list` 复用它们，所以 `list` 能看到两本书。
- `close()` 先释放服务台，再释放账本：与创建顺序相反。
- `close()` 之后，命令不再运行：`run` 打印 `Error: The injector is disposed` 并解析为 `1`。

每个 shell 参数对应一个字符串。带引号的书名是一个数组元素。不要包含运行时和脚本名。在进程入口中传入来自 `node:process` 的 `process.argv.slice(2)`，Deno、Node.js 和 Bun 都提供它。参见 [构建一个书架标签 CLI](/zh/command/quick-start#_2-connect-the-process) 中的启动器。在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`，而不会让 Deno 停下来询问。

## 读取环境变量 {#read-the-environment}

`loans.ts` 用 `env("LIBRARY_LEDGER")` 读取账本的路径。`@chojs/command` 导出五个辅助函数，在每个运行时上以相同的方式读取环境：

| 函数 | 返回 |
| --- | --- |
| [`env(key)`](/api/command#symbol-env) | 该变量，未设置时为 `undefined` |
| [`envNum(key)`](/api/command#symbol-envNum) | 作为数字的变量。未设置、为空或不是数字时为 `NaN` |
| [`envBool(key)`](/api/command#symbol-envBool) | 值为 `1`、`true`、`yes` 和 `on` 时为 `true`，不区分大小写。否则为 `false` |
| [`setEnv(source)`](/api/command#symbol-setEnv) | 指定先从哪里读取：一个变量记录，或一个函数。之后才读取 `process.env` |
| [`engine()`](/api/command#symbol-engine) | 运行时：`"deno"`、`"node"`、`"bun"`、`"workerd"`、`"edge"` 或 `"unknown"` |

因为变量缺失时 `envNum` 返回 `NaN`，所以使用数字之前先检查变量是否存在：`env("COPIES") ? envNum("COPIES") : 1`。

```console
$ LIBRARY_LEDGER=archive.json deno run --allow-env embed.ts
…
open archive.json
```

在 Deno 上，只有获得权限才能读取变量。`--allow-env` 授予所有变量的权限。如果你把它收窄为 `--allow-env=CHO_DEBUG,CHO_DEBUGLOG`，就要加上应用读取的每个变量，这里是 `LIBRARY_LEDGER`。`setEnv` 对整个程序生效，所以测试可以在创建应用之前提供一个变量记录。[跨运行时读取配置](/zh/guide/environment)

## 释放资源 {#release-resources}

最后一次运行结束后关闭应用。`run` 从不这样做：实例在多次运行之间保留。

- `close()` 释放每个已创建且带有 `[Symbol.asyncDispose]()` 方法的值，没有该方法时则使用 `[Symbol.dispose]()` 方法：提供者、提供者工厂函数的返回值、控制器和模块。这些是显式资源管理的标准方法，所以不需要实现任何 chō 接口。`Ledger` 有前一个方法，`Desk` 有后一个。
- 值按创建的相反顺序释放：一个值先于它所依赖的值被释放。
- 从未创建的值不会被释放。如果一个连接的工厂函数只有动作才需要，打印帮助就不会打开它，所以也没有什么要关闭的。
- `close()` 之后，`run` 打印 `Error: The injector is disposed` 并解析为 `1`。`--help` 和 `--version` 仍然有响应。
- 应用本身有 `[Symbol.asyncDispose]()`，它调用 `close()`。

在运行时和 TypeScript 工具链支持显式资源管理的地方，`await using` 会在代码块结束时关闭应用。在 `loans.ts` 旁边保存为 `using.ts`：

<<< @/examples/command/using.ts

```text
open ledger.json
open desk
close desk
close ledger
done
```

一次失败不会中止其他的释放。之后 `close()` 以一个 `AggregateError` 拒绝，其中每次失败对应一个错误，每个错误的 `cause` 是原始错误。保存为 `close.ts`：

<<< @/examples/command/close.ts

```text
Failed to dispose Printer in module Library: The printer is jammed
```

每次失败都是一个代码为 `CHO_CORE_DISPOSE_FAILED` 的 `ChoError`。再次调用 `close()` 不会重复释放任何东西：它返回同一次释放，如果第一次调用被拒绝，它也再次拒绝。

使用 `CHO_DEBUGLOG=cho:command` 查看命令的选择和退出码，使用 `CHO_DEBUGLOG=cho:*` 还能看到每个实例的创建和释放。[跟踪路由、注入和投递](/zh/reference/debugging) · [依赖的初始化与释放](/zh/di/lifecycle)

## 试一试：选择哪些东西在多次运行之间保留 {#try-it-choose-what-survives-multiple-runs}

在 `embed.ts` 中，为 `list` 创建第二个应用：

```ts
const other = createApp();
console.log(await other.run(["list"]) + " after list, in another application");
await other.close();
```

把这三行加到 `try` 块的末尾并运行文件。在 `0 after list` 之后，第二个应用打开它自己的账本，它的列表是一个空行：

```text
open ledger.json
open desk

0 after list, in another application
close desk
close ledger
```

提供者在每个应用中有一个实例，由该应用的所有命令和所有运行共享。只属于单次运行的值，例如 verbose 标志，应该放在那次运行的参数或 `ctx.state` 中。
