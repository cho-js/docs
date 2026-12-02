---
description: "声明命令的标志，了解 @chojs/command 如何读取命令行中的每个词，以及它如何找到命令。"
---

# 解析标志和位置参数

对拼写或类型有要求的标志要加以声明。例如，目录标识符可能有前导零。把标志声明为 `string` 可以保留这些字符。

在已安装 `@chojs/command` 的项目中保存为 `import.ts`（安装命令见 [构建一个书架标签 CLI](/zh/command/quick-start)）。两个动作打印所运行的命令和它收到的参数。

<<< @/examples/command/import.ts

::: code-group

```sh [Deno]
deno run --allow-env import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Node.js]
npx tsx import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Bun]
bun run import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

:::

```text
import {"_":["books.csv"],"branch":"007","tag":["new","fiction"],"p":true,"preview":true,"color":false}
```

命令收到位置参数 `books.csv`、作为字符串 `"007"` 的分馆、放在数组里的两个标签、别名的两个名称下的 `true`，以及被取反的标志的 `false`。没有 `string` 时，看起来像数字的标志值可能变成数字。在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`，而不会让 Deno 停下来询问。

只有 `import books.csv` 时，使用默认值：

```text
import {"_":["books.csv"],"branch":"001","color":true,"preview":false,"p":false,"tag":[]}
```

## 选择标志声明 {#choose-a-flag-declaration}

`@Action` 的第二个参数，以及 `@Main` 的第一个参数，是一个 [`CommandFlags`](/api/command#symbol-CommandFlags) 对象。

| 设置 | 含义 |
| --- | --- |
| `boolean` | 不消耗下一个词的开关 |
| `string` | 保留所提供的文本 |
| `collect` | 把重复的值收集到数组中 |
| `negatable` | 让布尔选项接受 `--no-name` |
| `alias` | 映射其他名称，包括短标志 |
| `default` | 省略标志时使用的值 |
| `describe` | 显示在命令帮助中的文本 |

命令的标志在该命令运行时生效，也只在那时生效：上面的 `list` 对 `--branch` 一无所知。格式不正确的声明在类定义时抛出错误：列表或映射的类型不对时为 `CHO_COMMAND_INVALID_FLAGS`，键不在表格中时（比如 `strings`）为 `CHO_CORE_UNKNOWN_OPTION`，标志名为 `help` 或 `version` 时为 `CHO_COMMAND_RESERVED_FLAG`。

在命令或中间件内部检查必需的值和允许的组合。解析器处理语法。什么算作有效输入由你的命令定义。

## 每个词如何被读取 {#how-each-word-is-read}

未声明的标志也会到达处理函数，其类型仅根据命令行推断。表格给出写在 `import.ts` 之后的参数以及命令收到的内容。每一行都用上面的文件运行过。

| 参数 | 结果 |
| --- | --- |
| `import 007 0x10 1e3` | `_: ["007", "0x10", "1e3"]`。位置参数是字符串，与输入一致 |
| `import --branch 7` | `branch: "7"`。已声明的 `string` 按输入保留，`007` 仍是 `"007"` |
| `import --out dir --copies=007` | `out: "dir"`、`copies: 7`。未声明的标志把下一个词作为它的值，看起来像数字的值会变成数字 |
| `import -xp` | `x: true`、`p: true`、`preview: true`。短标志可以连写 |
| `import -5 3` | `_: ["-5", "3"]`。负数是位置参数。数字只有在被声明时才是标志（`-1` 对应 `boolean: ["1"]`） |
| `import --offset -5` | `offset: -5` |
| `import --branch ""` | `branch: ""`。空词也是一个值 |
| `import -p=false`、`import --preview=false` | `preview: false`，两种形式都是 |
| `import --no-color`、`import --color=false` | `color: false` |
| `import a -- --branch b` | `_: ["a", "--branch", "b"]`，`branch` 保持默认值。`--` 之后的词是位置参数 |
| `-- import a` | 没有命令：`--` 之后的词永远不会指定命令。打印全局帮助，状态码为 `0`。`bun run` 会自己吃掉开头的 `--`，所以在 Bun 上这一行运行 `import` |
| `--help import` | `import` 的帮助。`--help` 和 `--version` 从不带值，也从不传给命令 |
| `--no-help import x`、`--help=false import x` | 运行 `import`：两种形式都关闭这个保留标志 |
| `--profile list import books.csv` | 运行 `list`，带有 `profile: true` 和 `_: ["import", "books.csv"]`。下一节解释原因 |

## 查找命令 {#finding-the-command}

在动作模式下，命令是第一个满足以下条件的词：它是某个动作的名称，并且不是标志，不是应用所声明标志的值，也不在 `--` 之后。在找到命令之前，只有跟在应用声明为 `string` 或 `collect` 的标志之后的词才被认定为值。这就是 `--profile list import books.csv` 运行 `list` 的原因：没有任何声明说明 `--profile` 带值，而 `list` 是一个动作名。

把可能出现在命令之前并且带值的标志放进 `parseOptions`。在 `import.ts` 中，修改创建应用的调用：

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  parseOptions: { string: ["profile"], boolean: ["verbose"] },
});
```

同一条命令行现在选择 `import`，并把 `"list"` 作为 profile 的值：

```text
import {"_":["books.csv"],"profile":"list","branch":"001","color":true,"verbose":false,"preview":false,"p":false,"tag":[]}
```

动作选定之后，它的标志声明会与应用的解析器选项合并。[`ParserOptions`](/api/command#symbol-ParserOptions) 和命令一样接受 `boolean`、`string`、`collect`、`negatable`、`alias` 和 `default`，另外还接受解析器自己的 `stopEarly`、`"--"` 和 `unknown`。当没有任何词是动作名时，`--` 之前的第一个位置参数被报告为未知动作，状态码为 `1`。

## 读取上下文 {#read-the-context}

命令方法、它的中间件和它的错误处理函数在每次运行中收到同一个 [`ChoCommandContext`](/api/command#symbol-ChoCommandContext)。

| 属性 | 内容 |
| --- | --- |
| `args` | 解析后的命令行：`_` 中的位置参数，以及各个标志。在动作模式下，`_` 不包含动作名 |
| `argv` | 命令行，与传给 `run` 时一致 |
| `command` | 所运行的命令：`"main"`，或动作的名称 |
| `state` | 本次运行的一个 `Map`：中间件写入的内容，后面的中间件和命令可以读取 |

chō 会消耗保留的长标志 `--help` 和 `--version`：它们永远不会出现在 `args` 中。`-h` 和 `-v` 这样的短名称仍然可供应用使用。

## 试一试：保留标识符中的零 {#try-it-keep-the-zeros-of-an-identifier}

把同一个值分别传给一个已声明的 `string` 标志和一个未声明的标志。把参数写在你所用运行时的运行命令之后，例如 `deno run --allow-env import.ts`：

```console
$ deno run --allow-env import.ts import --branch 007 --copies 007
import {"_":[],"branch":"007","copies":7,"color":true,"preview":false,"p":false,"tag":[]}
```

`branch` 保留了它的零，`copies` 变成了数字 `7`。如果 `007` 和 `7` 标识不同的分馆，把它们区分开的就是 `string` 声明。只要这个标志可能出现在动作之前，就把它放在 `parseOptions` 中。
