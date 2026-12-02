---
description: "用 CHO_DEBUGLOG 开启 chō 的调试上下文，跟踪路由、依赖注入、命令和消息投递。"
---

# 跟踪路由、注入和投递

在创建应用之前选择调试上下文。chō 把诊断信息写到 stderr，命令的 stdout 因此只包含它自己的输出。

| 上下文 | 用它来查看 |
| --- | --- |
| `cho:di` | 模块作用域、解析过程、提供者的创建和失败 |
| `cho:web` | 已注册的方法与路径组合、启动错误和路由异常 |
| `cho:openapi` | OpenAPI 文档中没有模式（schema）描述的校验器，以及转换器失败时的错误 |
| `cho:asyncapi` | AsyncAPI 文档中没有模式（schema）描述的校验器，以及转换器失败时的错误 |
| `cho:command` | 发现的动作、每次运行的参数、选中的命令、它的耗时和退出状态 |
| `cho:message` | 完整的主题、图的创建、缺少 `validate()` 的路由上的校验器，以及投递失败 |
| `cho:kafka` | 订阅、重试、死信处理、提交失败和关闭 |
| `cho:nats` | 核心订阅、持久的流消费者、重试、死信投递和关闭 |

`CHO_DEBUGLOG` 接受一个或多个名称，用逗号分隔。以 `*` 结尾的名称会选中所有以它开头的上下文，所以 `CHO_DEBUGLOG='cho:*'` 会选中全部上下文。`CHO_DEBUG=1` 也会开启所有上下文。

## 跟踪 HTTP 应用 {#trace-an-http-application}

在 HTTP 快速开始 [以 JSON 返回一本书](/zh/web/quick-start) 的文件夹中，带上两个上下文运行它的 `main.ts`。这些命令适用于 POSIX shell。

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web,cho:di deno run --allow-env --allow-net main.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web,cho:di npx tsx main.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web,cho:di bun run main.ts
```

:::

跟踪输出显示模块图、已创建的实例，以及路由和它的处理函数。最后一行是 `main.ts` 的 stdout。每次运行的时间都不同。

```text
15:58:56.238 cho:di module Library: 2 declarations
15:58:56.239 cho:di graph of Library built: 1 modules +1ms
15:58:56.239 cho:di created Books in module Library +0ms
15:58:56.239 cho:di created Library in module Library +0ms
15:58:56.240 cho:di module Library initialized +0ms
15:58:56.240 cho:di resolve Books in module Library
15:58:56.240 cho:web GET /api/books/:id -> Books.find
15:58:56.241 cho:web application Library created +3ms
Library listening on http://127.0.0.1:3000
```

在 Deno 上，chō 需要读取 `CHO_DEBUG` 和 `CHO_DEBUGLOG` 的权限。无论你是否设置了它们，创建应用时都会读取这两个变量。`--allow-env` 授予所有变量的权限。不会停在权限提示上的最窄标志是 `--allow-env=CHO_DEBUG,CHO_DEBUGLOG`：只给 `CHO_DEBUGLOG` 时，Deno 仍会询问 `CHO_DEBUG`。

如果宿主直接提供环境绑定，请在创建应用之前，从你的应用包中调用 [`setEnv(bindings)`](/zh/guide/environment)。环境来源在整个进程范围内生效，日志记录器在构造时读取这项设置。

## 跟踪命令 {#trace-a-command}

在命令快速开始 [构建一个书架标签 CLI](/zh/command/quick-start) 的文件夹中，带上 `cho:command` 运行它的 `cli.ts`。

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:command deno run --allow-env cli.ts label "The Odyssey" -s classics
```

```sh [Node.js]
CHO_DEBUGLOG=cho:command npx tsx cli.ts label "The Odyssey" -s classics
```

```sh [Bun]
CHO_DEBUGLOG=cho:command bun run cli.ts label "The Odyssey" -s classics
```

:::

```text
15:59:08.461 cho:command actions mode: label (Catalog.label)
15:59:08.462 cho:command run [ "label", "The Odyssey", "-s", "classics" ]
[classics] The Odyssey
15:59:08.462 cho:command label (Catalog.label) exited 0 +0ms
```

第一行列出应用找到的动作。第二行显示 `run` 收到的词，最后一行给出选中的方法和它的退出状态。只有 `[classics] The Odyssey` 在 stdout 上：在命令后加上 `2>/dev/null` 就只看到这行输出。运行 `label` 时不带书名，最后一行会以 `exited 2` 结尾。

## 用跟踪输出定位故障 {#use-the-trace-to-isolate-a-failure}

1. **某个 HTTP 方法从不执行。** 在 `cho:web` 中找到它完整的方法和路径。比较动词、应用前缀，以及字面量路由和参数路由的顺序。路径不匹配时，适配器会在路由中间件之前作出响应。
2. **某个依赖无法创建。** 在 `cho:di` 中找到第一个失败。其中指出的模块就是该依赖必须可见的地方。如果是工厂失败，请查看原始错误的 `cause`。
3. **一条 Kafka 消息出现两次。** 在 `cho:message` 中查看处理函数的失败，在 `cho:kafka` 中查看重试或提交错误。处理函数成功之后，偏移量提交仍可能失败。
4. **CLI 返回了意外的状态。** 检查 `cho:command` 选中了哪个动作。然后把命令、中间件和错误处理函数的返回值与 [报告失败和退出码](/zh/command/errors) 中的退出码表格对照。

按错误码和症状分组的故障，见 [诊断应用故障](/zh/reference/errors)。
