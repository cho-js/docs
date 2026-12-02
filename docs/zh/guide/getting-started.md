---
description: "在 Deno、Node.js 或 Bun 上手动搭建 chō 项目，从运行时版本到第一个教程。"
---

# 搭建 chō 项目

本页在一个空目录或你已有的项目中手动搭建项目。如果想让工具替你写好这些文件，请改用 [用 chō CLI 创建工作区](/zh/guide/create-workspace)：它生成一个可以直接运行的 Web 应用、命令行工具或 Kafka 消费者。

## 1. 检查运行时 {#_1-check-the-runtime}

| 运行时 | 版本 |
| --- | --- |
| Deno | 2 或更高版本 |
| Node.js | 24 或更高版本 |
| Bun | 1.3.4 或更高版本 |

chō 在这些版本上经过测试。内置的 HTTP 路由器需要全局的 `URLPattern` API，这些版本都提供它。

:::: details 检查不是你自己安装的运行时

运行与你的运行时对应的那一行。结果为 `function` 表示内置路由器可用。在没有 `URLPattern` 的运行时上，请使用 [Hono 适配器](/zh/adapters/hono)。命令行应用和内存中的消息投递不使用 HTTP 路由器。

::: code-group

```sh [Deno]
deno eval 'console.log(typeof URLPattern)'
```

```sh [Node.js]
node -p 'typeof URLPattern'
```

```sh [Bun]
bun -e 'console.log(typeof URLPattern)'
```

:::

::::

## 2. 创建目录 {#_2-create-a-directory}

```sh
mkdir library
cd library
```

## 3. 初始化项目 {#_3-initialize-the-project}

::: code-group

```sh [Deno]
deno init
```

```sh [Node.js]
npm init -y
npm pkg set type=module
npm install --save-dev tsx typescript @types/node
```

```sh [Bun]
bun init -y
```

:::

在 Node.js 上，第二行把 `"type": "module"` 写入 `package.json`。本站的入口使用顶层 `await`，没有这一行时，`tsx` 会报错 `Top-level await is currently not supported with the "cjs" output format` 并停止。`tsx` 用来运行 TypeScript 文件：Node.js 自身不能运行 TypeScript 装饰器。`typescript` 和 `@types/node` 供编辑器和[类型检查](/zh/guide/runtimes#node-js)使用。

## 4. 安装应用对应的包 {#_4-install-the-package-of-your-application}

每种应用对应一个包，它带来应用需要导入的一切。运行与你要构建的应用对应的那一行。以后要给应用增加第二种接口时，再添加相应的包。

::: code-group

```sh [Deno]
deno add jsr:@chojs/web        # an HTTP API, or a Cloudflare Worker
deno add jsr:@chojs/command    # a command-line tool
deno add jsr:@chojs/message    # a message consumer
```

```sh [Node.js]
npx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
npx jsr add @chojs/command    # a command-line tool
npx jsr add @chojs/message    # a message consumer
```

```sh [Bun]
bunx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
bunx jsr add @chojs/command    # a command-line tool
bunx jsr add @chojs/message    # a message consumer
```

:::

## 5. 删除初始文件 {#_5-remove-the-starter-files}

教程会写明它们用到的每个文件，最常见的是 `app.ts` 和 `main.ts`。清理运行时生成的文件，以免它们造成干扰。

| 运行时 | 生成的文件 | 怎么处理 |
| --- | --- | --- |
| Deno | `main.ts` 和 `main_test.ts` | 删除 `main_test.ts`：它测试的是生成的 `main.ts`，教程替换该文件后它就无法编译了。教程要求时再替换 `main.ts`。保留 `deno.json`。 |
| Node.js | `package.json` | 没有需要删除的文件。 |
| Bun | `index.ts` 等文件 | 删除 `index.ts`：教程不使用它。保留 `package.json` 和 `tsconfig.json`。 |

在 Deno 上，用教程给出的命令运行教程，不要用 `deno init` 写入 `deno.json` 的 `dev` 任务。本站的命令都带 `--allow-env`：chō 在创建应用时读取它的两个调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`，不带这个标志时，Deno 会在终端中停下来请求该权限。

## 6. 运行你的第一个应用 {#_6-run-your-first-application}

打开与你安装的包对应的教程。每个教程都有一个完整的应用、在各运行时上运行它的命令，以及预期的结果。

| 构建目标 | 包 | 第一个教程 |
| --- | --- | --- |
| HTTP API | `@chojs/web` | [以 JSON 返回一本书](/zh/web/quick-start) |
| Cloudflare Worker | `@chojs/web` | [在 Cloudflare Workers 上提供 HTTP 应用](/zh/guide/cloudflare-workers) |
| 命令行工具 | `@chojs/command` | [构建一个书架标签 CLI](/zh/command/quick-start) |
| 消息消费者 | `@chojs/message` | [接收一条库存消息](/zh/message/quick-start) |

HTTP 教程还演示了如何在应用打开端口之前向它发送请求。
