---
description: "用 cho add 向 chō 工作区添加一个库和第二个应用，并用 cho serve 运行每个应用。"
---

# 添加并运行工作区项目

从用 [`cho new library`](/zh/guide/create-workspace) 创建的工作区开始。下面的示例假定它的第一个应用名为 `api`。本页使用两个命令：`cho add` 和 `cho serve`。在工作区根目录或某个子目录中运行它们：两者都会沿目录树向上查找 `cho.json` 来定位工作区。

## 在应用之间共享一个库 {#share-a-library-between-applications}

先预览文件和清单的改动，然后添加库和第二个应用。

```console
$ cho add shared --type library --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  libs/shared/package.json
  create  libs/shared/tsconfig.json
  create  libs/shared/mod.ts
  create  libs/shared/mod_test.ts
  update  cho.json

$ cho add shared --type library --yes
$ cho add labels --kind cli --yes
```

生成器把库放在 `libs/shared`，把 CLI 应用放在 `apps/labels`。它会更新 `cho.json`，并在需要时把工作区目录加入根 `package.json`。每添加一个项目后，它会运行工作区运行时的安装程序，并打印接下来要运行的命令：库是它的测试命令，CLI 应用是 `cho serve labels -- hello`。

库从 `mod.ts` 导出普通的 TypeScript：一个函数 `greet`。要在 CLI 中使用它，把这个条目加到 `apps/labels/package.json` 现有的 `dependencies` 中：

```json
"@library/shared": "*"
```

包的作用域来自根包的名称。请把 `library` 替换为你的工作区名称。然后在根目录再次运行工作区安装程序。

::: code-group

```sh [Deno]
deno install
```

```sh [Node.js]
npm install
```

```sh [Bun]
bun install
```

:::

在 `apps/labels/app.ts` 中导入该函数，并在生成的 `hello` 动作中调用它：

```ts
import { greet } from "@library/shared";

// in HelloCommands
hello(ctx: ChoCommandContext) {
  const name = typeof ctx.args.name === "string" ? ctx.args.name : "world";
  console.log(greet(name));
}
```

通过 `cho serve` 运行该命令。第一行是它实际运行的命令，这里以 Deno 为例：

```console
$ cho serve labels -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada, from shared
```

| `cho add [name]` 选项 | 作用 |
| --- | --- |
| `--type application\|library` | 选择可运行的项目或共享包。默认是应用。 |
| `--kind web\|cli\|message` | 选择应用模板。默认是 web。库没有 kind。 |
| `--no-install` | 写入文件和清单，推迟安装包。 |
| `--yes`, `-y` | 接受其余的默认值。无人值守使用时请提供名称。 |
| `--dry-run` | 显示拟定的文件和清单改动，不写入文件，也不运行安装程序。 |

选择一个在工作区配置和目标目录中都未被占用的名称。CLI 把清单按严格的 JSON 读取，如果某次写入失败，会回滚它对文件的修改。工作区需要一个带名称的根 `package.json`：[升级说明](/zh/guide/upgrade-notes)介绍了由 3.7 CLI 创建的 Deno 工作区，它们没有这个文件。

## 运行正确的应用 {#run-the-right-application}

```sh
cho serve api                       # restart the web app on file changes
cho serve api --no-watch            # start it once
cho serve api --runtime bun         # use Bun for this invocation
cho serve labels -- hello --name Ada
```

CLI 在项目自己的目录中运行配置的入口文件。Web 和消息应用默认监视文件变化。[生成的消息应用](/zh/message/kafka#start-with-the-cli-template)需要一个可访问的 Kafka 消息代理。CLI 应用只运行一次，并接收 `--` 之后的参数，包括 `--name` 这样的标志。`--` 之前的标志属于 `cho serve`，如果它没有这个标志，就是一个错误。启动器把它的命令以 `Running <command>` 的形式打印到标准错误，把标准输出留给应用。

### cho serve 运行什么 {#what-cho-serve-runs}

| 项目种类 | Deno | Node.js | Bun |
| --- | --- | --- | --- |
| `web` | `deno run --allow-net --allow-env --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `message` | `deno run --allow-net --allow-env --allow-read --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `cli` | `deno run --allow-env main.ts` | `npx tsx main.ts` | `bun main.ts` |

在 Deno 上，每种项目都带有 `--allow-env`，因为 chō 从环境中读取它的调试变量。使用网络的项目带有 `--allow-net`。消息消费者还带有 `--allow-read`：Kafka 客户端库在加载时会读取一个文件。如果应用需要其他权限，Deno 会在终端中向你请求。使用 `--no-watch` 时，监视标志会被省略。CLI 应用从不被监视。

`--runtime` 为单次运行选择另一个运行时。该运行时必须先安装过工作区：在根目录运行它的安装程序。

### 退出码 {#exit-codes}

`cho serve` 以它所运行项目的退出码结束。`cho serve labels -- hello` 以 `0` 退出，而返回 `1` 的动作会让 `cho serve` 以 `1` 退出。对于被信号终止的项目，退出码是 128 加上信号编号。在以下情况中，`cho serve` 本身会在运行任何东西之前以 `1` 退出：没有工作区、没有这个项目、项目是一个库、入口文件缺失、包未安装，或运行时未安装。

不带项目名时，`cho serve` 选择包含当前目录的项目。在根目录下，它选择唯一的应用；有多个应用时，会要求你指定一个。库不能被 serve。如果工作区的依赖缺失，请在工作区根目录运行提示的安装命令：

```console
$ cho serve api
Error: The packages of the workspace are not installed. Run deno install at its root, then cho serve again.
```

`cho help add` 和 `cho help serve` 显示可用的选项。要在应用内生成一个类的骨架，见 [生成控制器、服务或模块](/zh/guide/generate)。
