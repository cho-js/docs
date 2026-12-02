---
description: "chō 3.4 到 3.9 之间有哪些变化，固定在较早 3.x 版本的项目在按本站操作前需要了解这些。"
---

# 升级说明

本站描述的是 chō 3.9。各框架包共用一个版本号，`cho --version` 打印 CLI 的版本。固定在较早 3.x 版本的项目，在下列地方与本站页面不同。每一行都注明了页面所用内容是从哪个版本引入的。

| 起始版本 | 页面使用的内容 | 在较早的项目中 |
| --- | --- | --- |
| 3.9.0 | 来自 `@chojs/asyncapi` 的 [AsyncAPI 文档](/zh/message/asyncapi) | 不可用。 |
| 3.8.0 | 由 `@chojs/web`、`@chojs/command` 和 `@chojs/message` 导出的 `env`、`envBool`、`envNum`、`setEnv` 和 `engine`（[跨运行时读取配置](/zh/guide/environment)） | 在 3.7.1 中，从 `@chojs/core/utils` 导入 `engine`、`env`、`env_bool`、`env_num` 和 `set_env`。 |
| 3.8.0 | `cho add`、`cho serve` 和 `cho generate` | 3.7 的 CLI 只有 `cho new`。 |
| 3.6.0 | [Standard Schema 校验器](/zh/guide/standard-schema)、[模块配置](/zh/di/configured-modules)和 [WebSocket](/zh/web/websockets) | 不可用。 |
| 3.5.0 | [`HttpError`](/zh/web/error-handling) 以及 [`ChoError`](/zh/reference/errors) 的错误码 | 在 3.4.0 中不可用。 |

## 3.6.0 之前的校验器类型 {#validator-types-from-before-3-6-0}

把对 `ChoWebValidator<T>` 和 `ChoMessageValidator<T>` 的导入替换为来自 `@chojs/web` 或 `@chojs/message` 的 `ChoValidator<T>`。当你自己的代码确实需要调用 `parse` 时，使用 `ChoParseValidator<T>`。现有的基于 parse 的对象不需要包装：带有 `parse(value)` 方法的对象仍然是校验器。

## 由 3.7 CLI 创建的工作区 {#workspaces-created-by-the-3-7-cli}

- 由 `cho new` 3.7 创建的 **Deno 工作区**有根目录的 `deno.json`，没有 `package.json`。`cho serve` 仍然可以运行其中的应用。`cho add` 会拒绝它，并给出说明原因的消息：现在的工作区由一个带名称、含 `workspaces` 的根 `package.json` 描述，Deno、Node.js 和 Bun 都能读取它。使用 `cho add` 之前先添加这个文件。
- 由 3.7 创建的 **Node.js 或 Bun 工作区**可以直接使用。它的 `workspaces` 列表只有 `apps/*`，第一次添加库时，`cho add` 会加上 `libs/*`。
- `cho.json` 中**没有 `type` 的项目条目**是一个应用。不需要做任何修改。
