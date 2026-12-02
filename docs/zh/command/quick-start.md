---
description: "用 @chojs/command 声明一个命令，在 Deno、Node.js 或 Bun 上运行它，并读懂它的输出、帮助和退出码。"
---

# 构建一个书架标签 CLI

命令 `library label "The Odyssey" --shelf classics` 会打印一张标签。书名缺失时，它还会让 shell 脚本知道。从一个项目目录开始：[搭建 chō 项目](/zh/guide/getting-started) 为每种运行时创建一个。本教程只需要 `@chojs/command` 这一个包：

::: code-group

```sh [Deno]
deno add jsr:@chojs/command
```

```sh [Node.js]
npx jsr add @chojs/command
```

```sh [Bun]
bunx jsr add @chojs/command
```

:::

在 Node.js 上，项目还必须是 ES 模块（`package.json` 中有 `"type": "module"`），并安装了 `tsx`，就像项目设置页面所做的那样：下面的启动器使用顶层 `await`，而 `tsx` 负责运行 TypeScript 装饰器。

## 1. 声明命令 {#_1-declare-the-command}

保存为 `app.ts`。

<<< @/examples/command/app.ts

1. `@Help` 描述这个工具及其动作。`@Action("label", …)` 让第一个参数 `label` 选中这个方法。
2. `string: ["shelf"]` 把书架的值保留为文本。`alias` 让调用者可以写 `-s`。`default` 在该选项缺失时提供 `general`，`describe` 在帮助中解释它。
3. `const [title] = args._` 读取第一个位置参数。如果它缺失，动作向 stderr 写入并返回状态 `2`。成功时它打印标签并自然结束，产生状态 `0`。
4. `@Module` 注册控制器。`ChoCommand.create` 给解析器一个用于显示的程序名和版本。

## 2. 连接进程 {#_2-connect-the-process}

在 `app.ts` 旁边保存为 `cli.ts`。只有这个入口知道进程把参数放在哪里，以及它如何报告退出码。

<<< @/examples/command/cli.ts

`node:process` 在 Deno、Node.js 和 Bun 上都存在，所以一个启动器可用于这三者。`process.argv.slice(2)` 是去掉运行时和脚本名之后的参数列表。`run` 解析为一个退出码，自身从不结束进程。`finally` 关闭应用，释放它创建的东西，随后 `process.exit(code)` 把状态报告给 shell。

## 3. 尝试成功、帮助和失败 {#_3-try-success-help-and-failure}

::: code-group

```sh [Deno]
deno run --allow-env cli.ts label "The Odyssey" -s classics
deno run --allow-env cli.ts label --help
deno run --allow-env cli.ts label
```

```sh [Node.js]
npx tsx cli.ts label "The Odyssey" -s classics
npx tsx cli.ts label --help
npx tsx cli.ts label
```

```sh [Bun]
bun run cli.ts label "The Odyssey" -s classics
bun run cli.ts label --help
bun run cli.ts label
```

:::

在 Deno 上需要 `--allow-env`，因为 chō 在创建应用时会读取 `CHO_DEBUG` 和 `CHO_DEBUGLOG` 变量；没有这个标志，Deno 会停下来请求权限。`--allow-env=CHO_DEBUG,CHO_DEBUGLOG` 只授权这两个变量，不包括其他变量。

第一次调用打印标签：

```text
[classics] The Odyssey
```

第二次打印 chō 根据声明生成的帮助：

```text
Usage: library label [options] [args]

Print a label for a book

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

最后一次向 stderr 打印 `Supply a book title.`。在 POSIX shell 中，紧接着运行 `echo $?` 可以看到状态 `2`。

## 试一试：chō 自己给出的应答 {#try-it-the-answers-cho-gives-itself}

有三种命令行永远到不了 `label`。应用自行应答它们，状态则告诉脚本遇到的是哪一种。把它们写在你的运行时的运行命令之后（`deno run --allow-env cli.ts`、`npx tsx cli.ts` 或 `bun run cli.ts`）：

| 参数 | 输出 | 状态 |
| --- | --- | --- |
| 无 | 全局帮助，见下 | `0` |
| `--version` | `library version 1.0.0` | `0` |
| `shelve` | stderr 上的 `Error: Action 'shelve' not found. Use --help for usage information.` | `1` |

```text
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

## 下一步 {#next}

- [选择命令布局](/zh/command/commands)：用 `@Main` 定义一个隐式命令，或定义多个具名动作。
- [解析标志和位置参数](/zh/command/flags) 和 [编写与 CLI 一致的帮助](/zh/command/help) 介绍上面用到的声明。
- [测试 CLI 契约](/zh/command/testing)：用参数列表调用 `run` 并断言状态。
- [构建目录审计命令](/zh/command/file-audit)：一个完整的单命令项目，带有注入的文件读取器。
- [发布 CLI](/zh/command/shipping)：`cli.ts` 如何变成名为 `library` 的可执行文件。
