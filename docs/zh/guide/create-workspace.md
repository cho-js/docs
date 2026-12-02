---
description: "安装 cho 命令，用 cho new 创建工作区，运行其中的第一个应用，并了解生成器写入了哪些文件。"
---

# 用 chō CLI 创建工作区

使用 `cho new` 创建工作区及其第一个应用。HTTP 服务选择 `web`，命令行工具选择 `cli`，[Kafka 消费者](/zh/message/kafka#start-with-the-cli-template)选择 `message`。要部署到 Cloudflare Workers，请参照 [在 Cloudflare Workers 上提供 HTTP 应用](/zh/guide/cloudflare-workers)。

`cho` 可执行文件有五个命令：`new`、`add`、`serve`、[`generate`](/zh/guide/generate) 和 `help`。它可以在 Deno、Node.js 24 或更高版本以及 Bun 1.3.4 或更高版本上运行。

## 安装命令 {#install-the-command}

用你开发时使用的运行时安装 `cho` 可执行文件。选择其中一条命令。

::: code-group

```sh [Deno]
deno install --global --allow-env --allow-read --allow-write --allow-run --name cho jsr:@chojs/cli
```

```sh [Node.js]
npm install --global @chojs/cli
```

```sh [Bun]
bun add --global @chojs/cli
```

:::

在 Deno 上，这四个标志是各命令所需的权限：它们读写工作区，并运行 `git` 和安装程序。`cho --version` 打印已安装的版本，形如 `cho version 3.9.1`。

要在不安装这个工具的情况下运行命令，在命令前加上你所用运行时的运行器。包名之后的所有内容都是 `cho` 的命令行。

::: code-group

```sh [Deno]
deno run --allow-env jsr:@chojs/cli --help
```

```sh [Node.js]
npx @chojs/cli --help
```

```sh [Bun]
bunx @chojs/cli --help
```

:::

## 创建并启动 Web 项目 {#create-and-start-a-web-project}

在新工作区的上级目录中运行 `cho new library`。它会问六个问题。每个问题都按 Enter，接受这里显示的答案。

```console
$ cho new library
✔ What are you building? · A web application
✔ Runtime · Deno
✔ Project name · api
✔ Folder of the projects · apps
✔ Initialize a git repository? · Yes
✔ Install the dependencies? · Yes
Created library (10 files)
Running git init --quiet
Running deno install

  cd library
  cho serve api
```

它建议的运行时就是 `cho` 自身所在的运行时，安装程序也是该运行时的安装程序：`deno install`、`npm install` 或 `bun install`。安装程序的输出显示在它那一行下面。在已有的 Git 仓库内不会询问 Git 的问题。最后几行是接下来要运行的命令：

```console
$ cd library
$ cho serve api
Running deno run --allow-net --allow-env --watch main.ts
api is listening on http://localhost:3000
```

第一行是 `cho serve` 针对工作区的运行时所执行的命令：在 Node.js 上是 `npx tsx watch main.ts`，在 Bun 上是 `bun --watch main.ts`。在第二个终端中请求生成的路由：

```console
$ curl http://localhost:3000/
{"message":"Hello from api"}
```

编辑 `apps/api/app.ts` 中的处理函数，可以修改 JSON 响应。保存后服务器会重启。按 Ctrl+C 停止它。

## 创建命令行项目 {#start-a-command-line-project}

要生成 CLI 起始项目，在第一个问题中选择 **A command-line tool**，或传入 `--kind cli`。它的默认项目名是 `cli`，第一个命令是 `hello`。`cho serve` 把 `--` 之后的词传给这个工具，运行一次，并以它的退出码结束。

```console
$ cho serve cli -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada!
```

## 生成器写入了什么 {#what-the-generator-wrote}

```text
library/
  cho.json           the settings of the workspace, read by cho
  package.json       the workspace: its name, and the folders of its projects
  .npmrc             the JSR registry, for the @chojs packages
  .gitignore
  README.md          the commands of each runtime, for running without cho
  apps/
    api/
      package.json   the project: its name and its dependencies
      tsconfig.json  the TypeScript settings, for the editor and a type check
      main.ts        the entry point: creates the application and serves it
      app.ts         the application: a controller and the root module, AppModule
      app_test.ts    its tests
```

- **工作区在 Deno、Node.js 和 Bun 上是相同的。** 三者都读取 `package.json` 及其 `workspaces`，chō 的包通过 JSR 的 npm 注册表从 JSR 获取。没有 `deno.json`。
- **项目没有脚本。** 没有哪一条命令能在三个运行时上都运行项目，所以没有 `npm start`。`cho serve` 就是这条命令。生成的 `README.md` 列出了各运行时的命令，用于不通过 `cho` 运行项目。
- **每个项目都安装 `tsx` 和 `@types/node`。** Node.js 不能运行 TypeScript 装饰器，所以在 Node.js 上由 `tsx` 运行项目及其测试。测试导入 `node:test`，这些类型就是为这个导入准备的。
- **不安装任何 linter 或格式化工具。**

要在某一次运行中使用另一个运行时，传入 `--runtime`，例如 `cho serve api --runtime bun`。该运行时必须先安装过这个工作区：每个安装程序以各自的方式布置 `node_modules`，所以第一次用 Bun 运行之前，先在根目录运行 `bun install`。

### 不用 cho 运行应用及其测试 {#run-the-application-and-its-tests-without-cho}

在 `apps/api` 中运行这些命令。它们就是 `cho serve` 使用的命令，也是生成的 `README.md` 中列出的命令。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
deno test --allow-env
```

```sh [Node.js]
npx tsx main.ts
npx tsx --test
```

```sh [Bun]
bun main.ts
bun test
```

:::

在 Deno 上，`--allow-env` 允许 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。不带这个标志时，Deno 会停下来请求该权限。生成的测试用一个 `Request` 调用应用的处理函数，所以不打开端口。它使用 `node:test`，在三个运行时上都能运行。

## 在命令行上指定所有设置 {#choose-all-settings-on-the-command-line}

例如，下面的命令在 `library-tools/tools/catalog` 中创建一个 Bun 命令行项目，并跳过安装和 Git 初始化。

```console
$ cho new library-tools --kind cli --runtime bun --apps-dir tools --project catalog --no-install --no-git --yes
Created library-tools (10 files)

  cd library-tools
  bun install
  cho serve catalog -- hello
```

| 参数或标志 | 含义 | 默认值 |
| --- | --- | --- |
| `[name]` | 新工作区的文件夹 | 交互式询问 |
| `--kind` | 第一个项目的模板，`web`、`cli` 或 `message` | `web` |
| `--runtime` | 工作区的运行时，`deno`、`node` 或 `bun` | 运行 CLI 的运行时 |
| `--project` | 第一个项目的名称 | Web 为 `api`，命令为 `cli`，消息为 `worker` |
| `--apps-dir` | 存放项目的目录 | `apps` |
| `--no-git` | 跳过 Git 初始化 | 不在已有仓库内时进行初始化 |
| `--no-install` | 跳过依赖安装 | 安装依赖 |
| `--dry-run` | 预览文件和步骤，不写入也不安装 | 应用更改 |
| `--yes`, `-y` | 对未回答的问题采用默认值 | 询问缺少的答案 |

工作区名、项目名和项目文件夹遵循同一条规则：以一个小写字母开头，后面是小写字母、数字或连字符，最多 64 个字符。Windows 为设备保留的名称会被拒绝：`con`、`prn`、`aux`、`nul`、`com1` 到 `com9` 以及 `lpt1` 到 `lpt9`。请选择一个新的文件夹名，即使已有的文件夹是空的也不行。工作区名没有默认值，所以在无人值守的情况下使用时，要把它和 `--yes` 一起传入。没有终端时，仍未回答的问题会导致错误，不会悄悄采用默认值。在提问期间按 Ctrl+C，会在写入文件之前以状态 130 退出。如果之后安装或 Git 初始化失败，CLI 会保留已生成的工作区，以状态 1 退出，并打印用于重试的命令。

用 `cho help new` 查看选项，用 `cho --version` 确认已安装的可执行文件的版本。

## 阅读工作区清单 {#read-the-workspace-manifest}

工作区根目录下的 `cho.json` 记录运行时、应用目录和库目录，以及每个项目的位置。`root` 中的项目路径相对于工作区。入口路径和模块路径相对于该项目。

```json
{
  "$schema": "https://chojs.io/schema/cho.v1.json",
  "version": 1,
  "runtime": "node",
  "appsDir": "apps",
  "libsDir": "libs",
  "projects": {
    "api": { "type": "application", "kind": "web", "root": "apps/api", "entry": "main.ts", "module": "app.ts" }
  }
}
```

已有的应用条目可以省略 `type`。库条目使用 `type: "library"`，入口默认为 `mod.ts`。要添加一个共享库并在另一个应用中使用它，请参照 [添加并运行工作区项目](/zh/guide/workspace-projects)。

编辑器可以使用[工作区 schema](/schema/cho.v1.json) 进行补全和校验。要给生成的应用添加路由或命令，请参照 [以 JSON 返回一本书](/zh/web/quick-start) 或 [构建一个书架标签 CLI](/zh/command/quick-start)。
