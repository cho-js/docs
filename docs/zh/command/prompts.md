---
description: "用 @chojs/prompt 提出 text、select 和 confirm 问题，处理取消，并在脚本化终端上测试命令。"
---

# 在终端中提问

当命令需要运行它的人做出决定时，使用 `@chojs/prompt`。终端输入可在 Deno、Node.js 和 Bun 上使用。Worker 可以导入这个包，但没有交互式终端。对于也会在自动化环境中运行的命令，应接受标志，并在询问缺失的输入之前使用 `isInteractive()`。

把 prompt 包添加到命令项目中。

::: code-group

```sh [Deno]
deno add jsr:@chojs/prompt
```

```sh [Node.js]
npx jsr add @chojs/prompt
```

```sh [Bun]
bunx jsr add @chojs/prompt
```

:::

同一个包还包含下文使用的脚本化终端。

## 收集并校验回答 {#collect-and-validate-answers}

保存为 `ask.ts`。

<<< @/examples/command/ask.ts

::: code-group

```sh [Deno]
deno run ask.ts
```

```sh [Node.js]
npx tsx ask.ts
```

```sh [Bun]
bun run ask.ts
```

:::

在终端中运行它。输入 `poetry` 并按 Enter，按上方向键和 Enter，然后按 `y` 和 Enter。每个已回答的问题占一行，下一段输出从它下面开始：

```text
✔ Catalog name · poetry
✔ Export format · JSON
✔ Continue with export? · Yes
poetry json
```

三个问题在打开时是这样的：

```text
? Catalog name › poetry
```

```text
? Export format
  JSON (For another application)
❯ CSV (For a spreadsheet)
```

```text
? Continue with export? › ○ Yes / ● No
```

当输入或输出是管道或文件时，`isInteractive()` 为 `false`，脚本打印 `Not a terminal: nobody can answer.`。可以试试 `deno run ask.ts < /dev/null`。这个文件不创建 chō 应用，所以 Deno 在这里不需要 `--allow-env`，读取键盘也不需要权限。

等一个问题完成后再打开下一个。

## 三种问题 {#the-three-questions}

### `text` {#text}

`text(options: TextOptions)` 解析为输入的字符串，与键入的内容完全一致：空格会保留。

| 选项 | 含义 |
| --- | --- |
| `message` | 问题。必填 |
| `default` | 空行对应的回答，显示在括号中：`? Catalog name › (central)` |
| `placeholder` | 回答的示例，以暗色显示。它永远不是回答，不支持颜色的终端也不显示它 |
| `validate` | 检查回答：返回错误的文本，或不返回任何值。它可以是异步的 |

错误显示在问题下方，问题保持打开，直到文本发生变化。校验函数的结果类型是 `ChoPromptMistake`。在 `ask.ts` 中对空行按 Enter，会在问题下方显示错误，其中 `central` 是暗色的占位文本：

```text
? Catalog name › central
✖ Enter a catalog name
```

| 按键 | 作用 |
| --- | --- |
| 字符 | 在光标所在位置输入 |
| Backspace | 删除光标前的字符 |
| Delete、Ctrl+D | 删除光标处的字符 |
| 左、右方向键 | 移动光标 |
| Home、Ctrl+A；End、Ctrl+E | 移到开头，移到末尾 |
| Ctrl+U | 删除光标前的内容 |
| Enter | 回答 |
| 空行上的 Ctrl+D | 取消 |

### `select` {#select}

`select(options: SelectOptions<T>)` 解析为所选选项的 `value`。回答的类型是各选项的值：在 `ask.ts` 中是 `"json" | "csv"`。

| 选项 | 含义 |
| --- | --- |
| `message` | 问题。必填 |
| `choices` | 可选项，至少一个。每个 `ChoPromptChoice<T>` 是 `{ value, label?, hint? }` |
| `default` | 起始选中的可选项的值。默认是第一个 |

没有 `label` 的可选项显示它的值。`hint` 写在它后面的括号中。两个可选项不能有相同的值。

| 按键 | 作用 |
| --- | --- |
| 上方向键、`k` | 移到上一个可选项。在第一个上则移到最后一个 |
| 下方向键、`j` | 移到下一个可选项。在最后一个上则移到第一个 |
| Enter | 用指针所在的可选项回答 |

### `confirm` {#confirm}

`confirm(options: ConfirmOptions)` 解析为一个布尔值。

| 选项 | 含义 |
| --- | --- |
| `message` | 问题。必填 |
| `default` | 问题起始时选中的回答 |

| 按键 | 作用 |
| --- | --- |
| `y`、左方向键 | 选择是 |
| `n`、右方向键 | 选择否 |
| Enter | 在已选择是或否之后回答 |

没有 `default` 时，起初两者都未选中：`○ Yes / ○ No`。此时按 Enter 不会回答，问题会显示 `✖ Press y for yes, or n for no`。

## 取消，以及没有终端 {#cancel-and-no-terminal}

Ctrl+C 取消一个问题，在空文本上按 Ctrl+D 也一样。终端恢复原状，问题留下一行 `✖ Catalog name`，并以 `CHO_PROMPT_CANCELLED` 拒绝。进程不会结束：由应用决定取消意味着什么。`ask.ts` 没有捕获这次拒绝，所以在那里按 Ctrl+C 会以未捕获的错误 `text(): "Catalog name" was cancelled` 结束脚本。下一节的命令会捕获它。

这个包的每个错误都是带错误码的 `ChoError`：错误码是 `ChoPromptErrorCode` 之一，或核心的 `CHO_CORE_UNKNOWN_OPTION`。`@chojs/prompt` 不导出 `isChoError`：请从 `@chojs/command` 导入它。

| 错误码 | 何时 | 方式 |
| --- | --- | --- |
| `CHO_PROMPT_CANCELLED` | 问题被取消：Ctrl+C，或在空文本上按 Ctrl+D | 拒绝 |
| `CHO_PROMPT_NO_TERMINAL` | 在无人能回答的地方提出了问题。不会悄悄采用默认值 | 拒绝 |
| `CHO_PROMPT_BUSY` | 在另一个问题还打开时提出了问题 | 拒绝 |
| `CHO_PROMPT_INVALID_OPTION` | 某个选项不符合要求：空的 `message`、空的 `choices` | 抛出 |
| `CHO_CORE_UNKNOWN_OPTION` | 某个选项不存在 | 抛出 |

选项中的错误在提出问题时、绘制任何内容之前抛出。其他的则是 promise 的拒绝。

## 在命令中提问 {#ask-inside-a-command}

`createPrompts(terminal?)` 把三种问题作为一个对象 `ChoPrompts` 提供，它绑定到传入的 `ChoPromptTerminal`，默认绑定到进程的终端。把它放在一个令牌后面提供，让命令通过它提问。这样测试就可以替换这个令牌。

在已安装 `@chojs/command` 和 `@chojs/prompt` 的项目中保存为 `export.ts`。

<<< @/examples/command/export.ts

1. `ASK` 是 `ChoPrompts` 的令牌。它的提供者调用 `createPrompts()`，即进程的终端。
2. 给出标志时，命令从标志取得相应的回答，否则就提问。`export --name poetry --format csv` 什么都不问。
3. 方法上的 `@Catch` 决定退出码。取消是 `130`，即被中断的命令的状态。没有终端时提问是 `2`，并附带一条指出相应标志的消息。

用 [构建一个书架标签 CLI](/zh/command/quick-start#_2-connect-the-process) 中的 `cli.ts` 启动它，并把其中的导入改为 `./export.ts`。

::: code-group

```sh [Deno]
deno run --allow-env cli.ts export
```

```sh [Node.js]
npx tsx cli.ts export
```

```sh [Bun]
bun run cli.ts export
```

:::

在 Deno 上，`--allow-env` 让 chō 读取它的两个调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`，而不会让 Deno 停下来询问。回答这两个问题，或在第一个问题处按 Ctrl+C：

```console
$ deno run --allow-env cli.ts export
✖ Catalog name
Cancelled: nothing was exported.
$ echo $?
130
```

没有终端时，命令不会等待回答：

```console
$ deno run --allow-env cli.ts export < /dev/null
Not a terminal: pass --name and --format.
$ echo $?
2
$ deno run --allow-env cli.ts export --name poetry --format csv < /dev/null
Exported poetry.csv
```

## 编写终端脚本 {#script-a-terminal}

`@chojs/prompt/testing` 的 `scriptedTerminal(keys?, options?)` 返回一个 `ScriptedTerminal`：一个按脚本按键的终端。问题像在真实终端上一样运行，使用相同的按键和相同的转义码，终端会保留绘制过的内容。用绑定到它的 prompts 覆盖 `ASK`。

在 `export.ts` 旁边保存为 `export_test.ts`。

<<< @/examples/command/export_test.ts

::: code-group

```sh [Deno]
deno test export_test.ts
```

```sh [Node.js]
npx tsx --test export_test.ts
```

```sh [Bun]
bun test export_test.ts
```

:::

四个测试通过。第一个回答了两个问题，并比较最终的屏幕。第二个让一个问题保持打开，下方带有一条错误。当脚本的按键用完而问题仍然打开时，问题会被取消，所以测试永远不会等待一个不会到来的按键。第三个按下 Ctrl+C，第四个使用一个无人能回答的终端。

脚本中的每个 `ScriptedKey` 是以下之一：

| 脚本中的按键 | 按下的内容 |
| --- | --- |
| `"return"`, `"enter"`, `"up"`, `"down"`, `"left"`, `"right"`, `"backspace"`, `"delete"`, `"home"`, `"end"`, `"tab"`, `"escape"`, `"space"` | 该名称对应的按键 |
| `"ctrl+c"` | 字母加 Ctrl |
| 任何其他文本：`"poetry"` | 它的各个字符，每个字符一次按键 |
| `{ name, text, ctrl }` | 该按键，一个 `ChoPromptKey` |

要输入一个恰好是按键名称的单词，请给出它的各个字符：`[..."home"]`。

| 终端的成员 | 含义 |
| --- | --- |
| `screen()` | 屏幕当前显示的内容：它的各行，不带颜色 |
| `screens` | 问题打开时的屏幕，以及每次按键后问题仍然打开时的屏幕 |
| `written` | 写出的全部内容，带转义码 |
| `cursor` | 光标的位置，以及它是否被隐藏 |
| `left` | 尚未按下的按键数量 |
| `reading` | 是否有问题打开 |

`ScriptedTerminalOptions` 有三个选项：`columns`（默认 `80`）、`colors`（默认 `false`）和 `interactive`（默认 `true`；`false` 表示无人能回答的终端）。

## 颜色与限制 {#colours-and-limits}

支持颜色的终端会得到颜色。没有任何东西依赖颜色：标记 `?`、`✔`、`✖`、`❯` 和 `●` 在没有颜色时表达同样的意思。当输出不是终端，或设置了 [`NO_COLOR`](https://no-color.org) 时，不写出任何颜色。

这个包在 Deno、Node.js 和 Bun 上经过测试。它没有在 Windows 上测试过。这个版本有三种问题。它没有列表多选、没有密文输入、没有数字问题，也没有长列表中的搜索。比屏幕长的列表不会滚动。

## 试一试：用默认值回答 {#try-it-answer-with-the-default}

在 `export_test.ts` 中添加一个测试，在第一个问题处只按 Enter：

```ts
test("an empty line answers the default", async () => {
  const { code, terminal } = await exportWith(["return", "return"]);
  assert.equal(code, 0);
  assert.deepEqual(terminal.screen(), [
    "✔ Catalog name · central",
    "✔ Export format · JSON",
  ]);
});
```

再次运行这个文件：五个测试通过。空行采用了 `default: "central"`，随后 `validate` 接受了它，第二次 Enter 选择了第一个可选项。
