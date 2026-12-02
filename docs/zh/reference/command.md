---
description: "@chojs/command API 的一屏概览，每个部分都附有指南页面和 API 条目的链接。"
---

# 命令 API 参考

`@chojs/command` 的一屏概览。每一行列出一项 API，并链接到讲解它的页面。这个包只有一个入口，下面的所有内容都从它导入。签名、选项和类型见 [`@chojs/command`](/api/command) API 页面。

## 应用 {#application}

| API | 作用 | 延伸阅读 |
| --- | --- | --- |
| [`ChoCommand.create(Root, options?)`](/api/command#symbol-ChoCommand) | 校验模块图并返回应用。它是同步的。[选项](/api/command#symbol-ChoCommandOptions)：`name`（默认 `"chojs"`）、`version`、`parseOptions`、`overrides`、`onError` | [嵌入或启动命令应用](/zh/command/application) |
| `await app.run(argv)` | 运行一条命令行，并解析为退出码。传入可执行文件和脚本之后的那些词。它从不退出进程 | [选择命令布局](/zh/command/commands) |
| `await app.close()`、`app[Symbol.asyncDispose]()` | 释放命令创建的内容 | [嵌入或启动命令应用](/zh/command/application) |

应用自己响应 `--help` 和 `--version`。

## 声明 {#declarations}

| API | 声明的内容 | 延伸阅读 |
| --- | --- | --- |
| [`@Main(flags?)`](/api/command#symbol-Main) | 应用唯一的隐式命令 | [选择命令布局](/zh/command/commands) |
| [`@Action(name, flags?)`](/api/command#symbol-Action) | 一个具名命令。名称必须唯一，不含空白字符，且不以 `-` 开头 | [选择命令布局](/zh/command/commands) |
| [`@Help(text)`](/api/command#symbol-Help) | 控制器或方法的帮助文本。第一行是它的摘要 | [编写与 CLI 一致的帮助](/zh/command/help) |
| [`@Middlewares(...items)`](/api/command#symbol-Middlewares) | 模块、控制器或方法的中间件 | [包裹一次命令调用](/zh/command/middlewares) |
| [`@Catch(handler)`](/api/command#symbol-Catch) | 模块、控制器或方法的错误处理函数 | [报告失败和退出码](/zh/command/errors) |
| [`@Module`](/api/command#symbol-Module)、[`@Controller`](/api/command#symbol-Controller)、[`@Injectable`](/api/core#symbol-Injectable)、[`token`](/api/core#symbol-token)、[`provider`](/api/core#symbol-provider)、[`configure`](/api/core#symbol-configure) | 模块、控制器、提供者和已配置的模块 | [把服务注入控制器](/zh/di/overview) · [为应用配置库模块](/zh/di/configured-modules) |

## 标志与上下文 {#flags-and-context}

| API | 包含的内容 | 延伸阅读 |
| --- | --- | --- |
| [`CommandFlags`](/api/command#symbol-CommandFlags) | 一个命令的标志：`boolean`、`string`、`collect`、`negatable`、`alias`、`default`，以及 [`describe`](/api/command#symbol-CommandFlags)，即每个标志的帮助文本 | [解析标志和位置参数](/zh/command/flags) |
| [`ParserOptions`](/api/command#symbol-ParserOptions) | 整个应用的标志，通过 `parseOptions` 传入，另有 `stopEarly` 和 `"--"` 等解析器设置 | [解析标志和位置参数](/zh/command/flags) |
| [`ChoCommandContext`](/api/command#symbol-ChoCommandContext) | `args`（一个 [`ChoArgs`](/api/command#symbol-ChoArgs)：`_` 存放位置参数的词，每个标志各有一个字段）、`argv`、`command`（`"main"` 或动作名称）、`state`（单次运行使用的 `Map`） | [选择命令布局](/zh/command/commands) |
| [`ChoCommandMiddlewareFn`](/api/command#symbol-ChoCommandMiddlewareFn)、[`ChoCommandMiddleware`](/api/command#symbol-ChoCommandMiddleware)、[`ChoCommandNext`](/api/command#symbol-ChoCommandNext) | 中间件函数、函数或带 `handle` 的类，以及对下游的调用 | [包裹一次命令调用](/zh/command/middlewares) |
| [`ChoCommandErrorHandlerFn`](/api/command#symbol-ChoCommandErrorHandlerFn)、[`ChoCommandErrorHandler`](/api/command#symbol-ChoCommandErrorHandler) | 错误处理函数，以及函数或带 `handle` 的类 | [报告失败和退出码](/zh/command/errors) |

## 错误与环境 {#errors-and-environment}

| API | 说明 | 延伸阅读 |
| --- | --- | --- |
| [`ChoError`](/api/core#symbol-ChoError)、[`isChoError`](/api/core#symbol-isChoError) | 框架的错误，以及匹配其错误码的守卫函数 | [错误码](/zh/reference/error-codes#match-a-code) |
| [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode)、[`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode) | 这个包和核心包的错误码 | [错误码](/zh/reference/error-codes#chojs-command) |
| [`env`](/api/command#symbol-env)、[`envNum`](/api/command#symbol-envNum)、[`envBool`](/api/command#symbol-envBool)、[`setEnv`](/api/command#symbol-setEnv)、[`engine`](/api/command#symbol-engine) | 环境变量和运行时的名称，在每个运行时上都相同 | [跨运行时读取配置](/zh/guide/environment) |

## 退出码 {#exit-codes}

命令成功时，`run` 解析为 `0`；命令失败或动作未知时解析为 `1`；错误处理函数也失败时解析为 `2`。命令、中间件或错误处理函数可以返回一个非负整数来选择其他退出码，上限为 `255`。完整的表格见 [报告失败和退出码](/zh/command/errors)。

要在终端中提问，请参阅 [在终端中提问](/zh/command/prompts) 和 `@chojs/prompt`。
