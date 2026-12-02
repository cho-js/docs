---
description: "@chojs/command 如何把参数列表变成解析后的命令、一条中间件管线和一个退出码。"
---

# 命令如何运行

shell 把一个有序的字符串列表传给可执行文件。启动器把可执行文件名和脚本名之后的参数交给 chō。chō 解析这些字符串，运行选中的操作，并返回一个数字。打印的输出和退出状态彼此独立。人可以在 stdout 上读到书架标签，而脚本用状态来决定是否继续。

![参数解析器可以为帮助、版本或未知动作立即返回。对于选中的命令，它先解析依赖，然后模块、控制器和方法中间件包裹该动作。](/diagrams/command.svg)

命令是控制器的一个方法，而控制器列在模块的 `controllers` 中：模块是用 `@Module` 装饰的类，它把控制器和它们依赖的提供者组织在一起。`ChoCommand.create` 接收根模块。命令行应用需要的一切都由 `@chojs/command` 导出，包括依赖注入的装饰器。[术语表](/zh/guide/introduction#glossary)列出了与其他应用类型共用的术语。

## 选择命令布局 {#choose-a-command-layout}

当可执行文件本身就指明了操作时，使用单个 `@Main`，例如文件审计。当用户要选择一个动词时，使用具名的 `@Action` 方法，例如 `library label`。一个应用只使用一种布局。在具名动作模式下，不带参数的调用也会打印全局帮助并返回零。每个方法声明其解析器接受的标志。这些声明也用于生成帮助。[选择命令布局](/zh/command/commands) · [解析标志和位置参数](/zh/command/flags) · [编写与 CLI 一致的帮助](/zh/command/help)

## 跟踪一次调用 {#follow-one-invocation}

对于 `library label "The Odyssey" --shelf classics`，shell 把带引号的书名保留为一个参数。解析器消耗 `label` 来选择动作。在该动作内，`ctx.args._[0]` 是书名，`ctx.args.shelf` 是字符串 `classics`。中间件可以为这次运行计时，或者用一个退出码终止它。动作结束后，等待 `next()` 的中间件按方法、控制器、模块的顺序恢复执行。成功结束且没有返回值的动作产生状态零。抛出的错误交给最近配置的 `@Catch` 或应用的 `onError`。由启动器决定进程如何报告该状态。[构建一个书架标签 CLI](/zh/command/quick-start)

`ChoCommand.create` 同步检查装配。运行动作时才按需解析它的控制器和依赖。因此帮助和版本无需打开数据库连接就能完成。应用在多次运行之间复用已初始化的依赖，并在关闭时释放它们。[嵌入或启动命令应用](/zh/command/application) · [报告失败和退出码](/zh/command/errors) · [包裹一次命令调用](/zh/command/middlewares)

## 本节的页面 {#pages-of-this-section}

| 页面 | 内容 |
| --- | --- |
| [构建一个书架标签 CLI](/zh/command/quick-start) | 第一个命令：安装、声明、启动、运行 |
| [选择命令布局](/zh/command/commands) | `@Main` 或 `@Action`、名称、分组、继承 |
| [解析标志和位置参数](/zh/command/flags) | 标志声明、每个词如何被读取、如何找到命令 |
| [编写与 CLI 一致的帮助](/zh/command/help) | `@Help`，以及 `--help` 打印的文本 |
| [报告失败和退出码](/zh/command/errors) | 退出码、失败时打印的内容、`@Catch` 和 `onError` |
| [包裹一次命令调用](/zh/command/middlewares) | `@Middlewares`、顺序、类中间件、每次运行的状态 |
| [嵌入或启动命令应用](/zh/command/application) | 选项、命令之前的准备、环境、释放 |
| [测试 CLI 契约](/zh/command/testing) | 在测试中调用 `run`、捕获输出、覆盖 |
| [构建目录审计命令](/zh/command/file-audit) | 一个完整的 `@Main` 项目，带有注入的文件读取器 |
| [在终端中提问](/zh/command/prompts) | `@chojs/prompt`：text、select、confirm，以及脚本化终端 |
| [发布 CLI](/zh/command/shipping) | 编译出的可执行文件，或带 shebang 的 `bin` 条目 |
