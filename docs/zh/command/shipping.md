---
description: "把 chō 命令行应用的启动器变成以工具命名的可执行文件：编译得到，或通过 bin 条目安装。"
---

# 发布 CLI

教程中运行的是 `deno run --allow-env cli.ts label …`。工具的用户输入的是 `library label …`。本页用 [构建一个书架标签 CLI](/zh/command/quick-start) 中的 `app.ts` 和 `cli.ts`，展示从前者到后者的三种方式：编译出的可执行文件、可执行的启动器，以及 npm 包的 `bin` 条目。

把可执行文件将要使用的名称传给 `ChoCommand.create`。帮助中的用法行和 `--version` 的输出打印的是 `name` 选项，而不是文件名。

## 编译成一个可执行文件 {#compile-one-executable}

Deno 和 Bun 都能生成一个同时包含应用和运行时的单一文件。用户既不需要运行时，也不需要项目。

::: code-group

```sh [Deno]
deno compile --allow-env --output library cli.ts
```

```sh [Bun]
bun build --compile cli.ts --outfile library
```

:::

```console
$ ./library label "The Odyssey" -s classics
[classics] The Odyssey
$ ./library label
Supply a book title.
$ echo $?
2
$ ./library --version
library version 1.0.0
```

这个文件可以在任何目录下运行。把它移到 `PATH` 中的某个目录，就可以只输入 `library`。

使用 Deno 时，传给 `deno compile` 的权限就是可执行文件的权限。`--allow-env` 让 chō 读取它的两个调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。再加上命令需要的权限，例如读取文件的工具需要 `--allow-read`。

## 让启动器可执行 {#make-the-launcher-executable}

在装有运行时和项目的机器上，`cli.ts` 的第一行告诉 shell 如何运行这个文件。

::: code-group

```ts [Deno]
#!/usr/bin/env -S deno run --allow-env
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Node.js]
#!/usr/bin/env -S npx tsx
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Bun]
#!/usr/bin/env bun
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

:::

`-S` 让 `env` 把该行的其余部分拆分成一个命令及其参数。把文件标记为可执行并运行它：

```console
$ chmod +x cli.ts
$ ./cli.ts label "The Odyssey" -s classics
[classics] The Odyssey
```

这个文件留在它的项目中，在那里它的导入才能解析。

- 使用 Deno 和 Bun 时，可以在任何目录下通过完整路径运行这个文件。
- 使用 Bun 时，在 `PATH` 中的某个目录里放一个名为 `library` 的符号链接是可行的。使用 Deno 时则不行：`./app.ts` 的导入会相对于链接所在位置解析，并以 `Module not found` 失败。请使用完整路径、shell 别名，或编译出的可执行文件。
- 使用 Node.js 时，请在项目目录中运行这个文件，`npx` 在那里才能找到项目的 `tsx`。要安装这个工具以便在任何地方使用，请像下一节那样把它打包。

## 通过 `bin` 条目安装 {#install-through-a-bin-entry}

npm 以及读取其包的工具，根据 `package.json` 的 `bin` 条目安装命令。它指定的文件必须是 `node` 能运行的 JavaScript，并以 `#!/usr/bin/env node` 开头。应用是带装饰器的 TypeScript，所以要先打包：启动器、应用和框架合并成一个没有依赖的 JavaScript 文件。

::: code-group

```sh [Deno]
deno bundle --platform=node --output=dist/library.js cli.ts
printf '#!/usr/bin/env node\n' | cat - dist/library.js > dist/tmp && mv dist/tmp dist/library.js
chmod +x dist/library.js
```

```sh [Bun]
bun build cli.ts --target=node --outfile dist/library.js --banner '#!/usr/bin/env node'
chmod +x dist/library.js
```

:::

`deno bundle` 是实验性的，运行时会给出提示。它的第二行把 shebang 放到打包结果之前。`node:process` 的导入保持原样：Node.js 自带它们。

在 `package.json` 中指定这个文件：

```json
{
  "name": "library",
  "version": "1.0.0",
  "type": "module",
  "bin": { "library": "dist/library.js" },
  "files": ["dist/library.js"]
}
```

`"type": "module"` 表明打包结果是 ES 模块。没有它，Node.js 在运行文件之前会打印一条警告。先只用 Node.js 检查打包结果，然后从包的目录安装它：

```console
$ node dist/library.js label "The Odyssey" -s classics
[classics] The Odyssey
$ npm install --global .
$ library label "The Odyssey" -s classics
[classics] The Odyssey
$ library
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

`npm pack --dry-run` 列出这个包将要发布的内容：`dist/library.js` 和 `package.json`。chō 自己的 `cho` 命令就是这样发布到 npm 的：一个打包后的文件，放在一个 `bin` 条目后面。

## 退出码得以保留 {#the-exit-code-survives}

无论哪种形式，启动器的最后一行仍然是 `process.exit(code)`，所以调用 `library` 的脚本读到的是命令的状态：

```console
$ library shelve; echo $?
Error: Action 'shelve' not found. Use --help for usage information.
1
```

[报告失败和退出码](/zh/command/errors) 列出了每一种状态。
