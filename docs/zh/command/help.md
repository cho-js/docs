---
description: "用 @Help 和标志声明来描述命令，并了解 --help 和 --version 打印的确切文本。"
---

# 编写与 CLI 一致的帮助

帮助由控制器和方法的元数据生成。即使某个命令的处理函数通常需要的服务处于离线状态，用户也能查看已安装的命令。chō 在启动时检查声明，在命令真正运行时才构造命令的依赖。

## 只描述一次操作 {#describe-an-operation-once}

在已安装 `@chojs/command` 的项目中保存为 `help.ts`（安装命令见 [构建一个书架标签 CLI](/zh/command/quick-start)）。

<<< @/examples/command/help.ts

::: code-group

```sh [Deno]
deno run --allow-env help.ts --help
deno run --allow-env help.ts label --help
```

```sh [Node.js]
npx tsx help.ts --help
npx tsx help.ts label --help
```

```sh [Bun]
bun run help.ts --help
bun run help.ts label --help
```

:::

在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`，而不会让 Deno 停下来询问。帮助打印到 stdout，状态码为 `0`。

## 全局帮助 {#the-global-help}

`help.ts --help`，以及不带参数的 `help.ts`，打印所有动作：

```text
Usage: library <command> [options] [args]

Catalog:
  label   Print a shelf label
  import  Import books from a file

Commands:
  overdue

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

- 用法行以传给 `ChoCommand.create` 的 `name` 开头。
- 动作按其控制器 `@Help` 的第一行分组。没有 `@Help` 的控制器，其动作列在 `Commands` 下。
- 每个动作显示它自己的 `@Help` 的第一行。没有 `@Help` 的动作，例如 `overdue`，只列出名称。
- 分组和动作保持它们的声明顺序。
- 未知动作加上 `--help` 也打印这段文本：`help.ts nope --help`。没有 `--help` 时，未知动作是一个错误，状态码为 `1`。

## 单个动作的帮助 {#the-help-of-one-action}

`help.ts label --help` 打印完整的描述和该动作声明的标志：

```text
Usage: library label [options] [args]

Print a shelf label
Pass the book title as one quoted argument.

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

`help.ts import --help` 展示标志的其他写法：

```text
Usage: library import [options] [args]

Import books from a file

Options:
  -p, --preview     Read the file and change nothing
  --tag <value>...  Attach a tag
  --[no-]color
  --help            Show this help
  --version         Show the version
```

| 选项中的写法 | 含义 |
| --- | --- |
| `-p, --preview` | 一个标志及其来自 `alias` 的其他名称，最短的在前 |
| `--shelf <value>` | `string` 标志：它带一个值 |
| `--tag <value>...` | `collect` 标志：它可以重复 |
| `--[no-]color` | `negatable` 标志：`--color` 或 `--no-color` |
| `(default: general)` | 该标志在 `default` 中的条目，位于描述之后 |
| `--help`、`--version` | 两个保留标志，在每份帮助中都列在最后 |

当 `boolean`、`string`、`collect` 或 `negatable` 中出现某个标志的名称时，它就会被列出。只由 `negatable` 声明的标志，例如上面的 `color`，列为不带值的 `--[no-]color`。只在 `alias`、`default` 或 `describe` 中出现的标志不会被列出：单独一个 `describe` 条目不会增加一行。`describe` 映射是 [`CommandFlags`](/api/command#symbol-CommandFlags) 的一个键。标志按 `boolean`、`string`、`collect`、`negatable` 的顺序排列。

## 单个命令 {#a-single-command}

在 `@Main` 模式下只有一份帮助文本：用法、控制器的 `@Help`、方法的 `@Help`，然后是选项。[选择命令布局](/zh/command/commands#one-implicit-command) 中的 `count.ts` 有这两段文本和一个标志。`deno run --allow-env count.ts --help` 打印：

```text
Usage: count [options] [args]

Count words

Print the number of arguments
Quote an argument to keep its spaces.

Options:
  -q, --quiet  Print nothing
  --help       Show this help
  --version    Show the version
```

用控制器的帮助写程序描述，用方法的帮助写用法细节。在动作模式下，给每个方法写一个放在命令列表中也讲得通的第一行。

## 检查公开接口 {#check-the-public-interface}

| 调用 | 输出 |
| --- | --- |
| 带具名动作的 `library` | 全局用法和命令分组 |
| `library --help` | 全局帮助，在 `@Main` 模式下则是那个唯一命令的帮助 |
| `library label --help`、`library --help label` | `label` 的用法、描述和标志 |
| `library nope --help` | 全局帮助 |
| `library --version` | 配置了该版本时为 `library version 1.0.0` |
| 没有 `version` 选项时的 `library --version` | `library (no version)` |

`@Help` 的文本必须是非空字符串。命令行同时有 `--help` 和 `--version` 时，`--help` 优先。审查别名、默认值和参数示例时，要运行真正的帮助命令。

## 试一试：为没有描述的标志添加描述 {#try-it-describe-the-flag-without-a-description}

`--[no-]color` 在 `import` 的帮助中没有文本。在 `help.ts` 中，给该动作的 `describe` 映射添加一个条目：

```ts
describe: {
  preview: "Read the file and change nothing",
  tag: "Attach a tag",
  color: "Colour the report",
},
```

再次运行 `import --help`。这一行变为：

```text
  --[no-]color      Colour the report
```
