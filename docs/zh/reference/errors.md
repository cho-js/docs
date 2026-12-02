---
description: "根据错误码或症状找出 chō 故障的原因，以及应对办法。"
---

# 诊断应用故障

从你看到的现象入手。chō 报告的故障是一个带 `code` 的 [`ChoError`](/api/core#symbol-ChoError)：在下面各表格的第一列中查找这个错误码。如果没有抛出任何错误，就按症状查找。这些表格收录了最常遇到的故障。[错误代码](/zh/reference/error-codes) 列出了每个包的全部错误码。

## 找到错误码 {#find-the-code}

未捕获的 `ChoError` 会结束进程，并由运行时打印出来。Node.js 和 Bun 会在消息下方打印 `code`。Deno 只打印消息。要在每个运行时上都读到错误码，请捕获错误并打印 `error.code`，做法见[匹配错误码](/zh/reference/error-codes#match-a-code)。

在测试和恢复逻辑中，用 [`isChoError(error, code)`](/api/core#symbol-isChoError) 匹配错误码。把消息记录下来，留给修复问题的人看：它的措辞在任何版本中都可能改变。

你自己的代码抛出的异常没有错误码。它会原样到达你手中，或者作为框架错误的 `cause`。抛出的 [`HttpError`](/zh/web/error-handling) 描述的是给客户端的响应。[命令的退出码](/zh/command/errors)是返回给进程的数字状态。

## 找到失败的步骤 {#find-the-step-that-failed}

被拒绝的 `create` 调用、未匹配的 HTTP 请求和失败的消息投递，各有不同的负责方。先确定是哪一步，再决定在哪里处理故障。

| 故障发生在…… | 首先检查 | 恢复办法 |
| --- | --- | --- |
| 导入源文件时 | 装饰器的目标和选项 | 修正声明或编译器配置 |
| 创建应用时 | 模块作用域、重复的名称、链接器、立即执行的工厂 | 修正模块图或配置，然后创建一个新的应用 |
| 执行路由、命令或订阅时 | 输入、中间件和选定的错误策略 | 在相应的入口处理故障 |
| 关闭资源时 | 释放函数和嵌套的错误 | 检查清理错误中的每个原因 |

在能够对其采取行动的边界上捕获预期内的故障，让意外的错误继续向上传播。当响应只暴露一条公开消息时，在服务器日志中保留原始的 `cause`。

## 依赖注入 {#dependency-injection}

| 错误码或症状 | 原因 | 应对办法 |
| --- | --- | --- |
| [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/zh/reference/error-codes#CHO_CORE_UNRESOLVED_DEPENDENCY) | 某个依赖没有在使用它的模块中提供，也没有任何被导入的模块导出它 | 从消息指出的模块开始。检查它的提供者，以及它直接导入的模块的导出。比较令牌是否是同一个：两次 `token()` 调用即使描述相同，也是两个令牌 |
| [`CHO_CORE_AMBIGUOUS_TOKEN`](/zh/reference/error-codes#CHO_CORE_AMBIGUOUS_TOKEN) | 两个导入导出了同一个令牌的不同声明 | 共用原始声明，使用各自独立的令牌，或者在使用方模块中提供该令牌以选定其中一个 |
| [`CHO_CORE_NOT_INJECTABLE`](/zh/reference/error-codes#CHO_CORE_NOT_INJECTABLE)、[`CHO_CORE_NOT_A_CONTROLLER`](/zh/reference/error-codes#CHO_CORE_NOT_A_CONTROLLER)、[`CHO_CORE_NOT_A_MODULE`](/zh/reference/error-codes#CHO_CORE_NOT_A_MODULE) | 某个类被列在模块中，却没有对应的装饰器 | 给 `providers` 中的类加上 `@Injectable()`，给 `controllers` 中的类加上 `@Controller()`，给 `imports` 中的类加上 `@Module()` |
| [`CHO_CORE_MISPLACED_PROVIDER`](/zh/reference/error-codes#CHO_CORE_MISPLACED_PROVIDER) | 控制器或模块被列在了 `providers` 中 | 把控制器移到 `controllers`，把模块移到 `imports` |
| [`CHO_CORE_CIRCULAR_DEPENDENCY`](/zh/reference/error-codes#CHO_CORE_CIRCULAR_DEPENDENCY) | 模块之间循环导入，或者提供者之间循环依赖 | 顺着消息中的链条排查。把共享的值移到一个双方都能导入、又不必相互依赖的模块中 |
| [`CHO_CORE_UNKNOWN_OPTION`](/zh/reference/error-codes#CHO_CORE_UNKNOWN_OPTION) | 传给装饰器或函数的选项不存在，通常是拼写错误 | 使用消息列出的已知选项之一 |
| [`CHO_CORE_CREATE_FAILED`](/zh/reference/error-codes#CHO_CORE_CREATE_FAILED) | 工厂或构造函数抛出了异常 | 从 `error.cause` 读取原始异常。失败的声明会缓存在该注入器中，所以修复之后要创建一个新的应用 |
| [`CHO_CORE_UNKNOWN_OVERRIDE`](/zh/reference/error-codes#CHO_CORE_UNKNOWN_OVERRIDE) | 某个覆盖项要替换的令牌没有任何模块提供 | 替换一个已有的提供者，并导入其声明中使用的那个令牌本身 |
| [`CHO_CORE_DISPOSED`](/zh/reference/error-codes#CHO_CORE_DISPOSED) | 注入器被释放之后，仍有代码向它请求值 | 检查所有者的存活时间是否长于每个使用方。为下一个测试创建一个新的应用 |
| 关闭时出现 `AggregateError`，其中包含 [`CHO_CORE_DISPOSE_FAILED`](/zh/reference/error-codes#CHO_CORE_DISPOSE_FAILED) 条目 | 一个或多个值在释放时抛出了异常 | 对 `error.errors` 的每个条目匹配错误码，并读取它的 `cause`。其他资源仍会被释放 |

[跨模块共享提供者](/zh/di/modules) · [依赖的初始化与释放](/zh/di/lifecycle)

## HTTP {#http}

| 错误码或症状 | 原因 | 应对办法 |
| --- | --- | --- |
| [`CHO_WEB_INVALID_ROUTE`](/zh/reference/error-codes#CHO_WEB_INVALID_ROUTE) | 路由不符合路由语法 | 根路径用 `""`，其他用 `"books/:id"` 这样的相对片段。去掉开头和结尾的斜杠以及通配符 |
| [`CHO_WEB_DUPLICATE_ROUTE`](/zh/reference/error-codes#CHO_WEB_DUPLICATE_ROUTE) | 两个处理函数，或者一个处理函数和一条挂载路由，具有相同的动词和完整路径 | 检查完整路径和动词。参数名不参与比较：`books/:id` 和 `books/:isbn` 是同一条路由 |
| [`CHO_WEB_UNKNOWN_PARAM`](/zh/reference/error-codes#CHO_WEB_UNKNOWN_PARAM) | `Param("x")` 指定的参数不在它所属路由的路径中 | 使用处理函数、其控制器或其模块的路由中写在 `:` 后面的名称 |
| [`CHO_WEB_NO_URL_PATTERN`](/zh/reference/error-codes#CHO_WEB_NO_URL_PATTERN) | 内置路由器需要 `URLPattern`，而运行时没有提供 | 在提供服务的运行时中检查 `typeof URLPattern`，或者把 [Hono](/zh/adapters/hono) 适配器的链接器传给 `ChoWeb.create` |
| [`CHO_CORE_MISSING_MIDDLEWARE_RESULT`](/zh/reference/error-codes#CHO_CORE_MISSING_MIDDLEWARE_RESULT)、[`CHO_CORE_NEXT_CALLED_TWICE`](/zh/reference/error-codes#CHO_CORE_NEXT_CALLED_TWICE) | 中间件没有调用 `next()` 就什么也不返回，或者调用了两次 `next()` | 返回一个 `Response`，或者返回 `next()` 且只调用一次 |
| [`CHO_FASTIFY_MOUNT_TOO_LATE`](/zh/reference/error-codes#CHO_FASTIFY_MOUNT_TOO_LATE) | 在 Fastify 应用就绪之后才调用 `app.mount` | 在 `listen()`、`ready()` 和第一个请求之前挂载。使用 Hono 时，在第一个请求之前挂载：Hono 在这种情况下抛出它自己的错误，没有错误码 |
| [`CHO_OPENAPI_DUPLICATE_OPERATION_ID`](/zh/reference/error-codes#CHO_OPENAPI_DUPLICATE_OPERATION_ID)、[`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`](/zh/reference/error-codes#CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME) | 两个操作共用一个 `operationId`，或者某个 `security` 指定了未声明的方案 | 给每个可见的操作一个唯一的 ID，并在 `securitySchemes` 中声明每个被引用的方案。[为工具描述 HTTP API](/zh/web/api-docs) |
| 经过校验的参数以原始文本的形式到达 | 校验中间件没有覆盖这条路由 | 把 `validate()` 放在路由、其控制器或其模块上。检查 `app.graph` 中的 `method.validated`，或者启用 `cho:web` |
| `@Catch` 记录了错误，但客户端收到 `500` | 错误处理函数什么也没有返回，所以错误仍未被处理 | 返回一个明确的 `Response` 来处理错误 |
| `404` 的响应体是适配器的默认内容 | 没有选中任何路由 | 把请求的动词和完整路径与 [`@chojs/dev`](/zh/advanced/inspect-application) 中 `printEndpoints(app, { types: ["http"] })` 输出的表格对照 |
| 生产者出错后，事件流以状态 `200` 结束 | 响应头在生产者失败之前就已发出 | 在返回迭代器之前处理预期内的故障，并单独跟踪生产者的故障 |

### WebSocket {#websocket}

| 错误码或症状 | 原因 | 应对办法 |
| --- | --- | --- |
| [`CHO_WEB_INVALID_SOCKET`](/zh/reference/error-codes#CHO_WEB_INVALID_SOCKET) | 控制器的套接字声明有误 | 每个带套接字事件的控制器要有一条 `@Ws` 路由，每种事件最多一个方法。把 `@Middlewares`、`@Catch` 和 `@Args` 放在 `@Ws` 方法上 |
| [`CHO_WEB_INVALID_SOCKET_RESULT`](/zh/reference/error-codes#CHO_WEB_INVALID_SOCKET_RESULT) | 套接字方法返回了无法发送的值，或者把这样的值传给了 `socket.send` | 发送字符串、字节或 JSON 能表示的值 |
| [`CHO_FASTIFY_NO_SOCKET`](/zh/reference/error-codes#CHO_FASTIFY_NO_SOCKET) | Fastify 适配器不升级连接 | 带 `@Ws` 路由的应用请选用内置链接器或 Hono 链接器 |
| 在 Node.js 或 Bun 上，WebSocket 客户端被 `426` 拒绝 | 传给服务器的是 `app.handler`，它在这些运行时上无法升级连接 | 把应用传给 `serve(app)`。[添加 WebSocket 端点](/zh/web/websockets) |

[将方法映射到 URL](/zh/web/routing) · [校验并转换输入](/zh/web/validation) · [把路由失败转换为 HTTP 响应](/zh/web/error-handling)

## 消息消费者与消息代理 {#message-consumers-and-brokers}

| 错误码或症状 | 原因 | 应对办法 |
| --- | --- | --- |
| [`CHO_MESSAGE_INVALID_TOPIC`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC)、[`CHO_MESSAGE_DUPLICATE_TOPIC`](/zh/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC) | 主题为空或不符合主题语法，或者两个处理函数具有相同的完整主题 | 检查拼装后的主题和声明它的模块。每个订阅只注册一次 |
| [`CHO_MESSAGE_NO_LINKER`](/zh/reference/error-codes#CHO_MESSAGE_NO_LINKER) | 在没有链接器的应用上调用了 `app.start()` | 手动投递时直接调用 `app.handle`。使用消息代理时，把链接器传给 `ChoMessage.create` |
| [`CHO_MESSAGE_UNKNOWN_TOPIC`](/zh/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) | 用一个没有处理函数的主题调用了 `app.handle` | 用 `@chojs/dev` 的 `printEndpoints(app, { types: ["message"] })` 对照完整的主题，包括它的部署前缀 |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) | 带校验的处理函数有一个参数无效 | 检查 `error.cause`，以及参数读取器或契约的请求校验器。未处理的校验失败会直接交给消息代理的无效消息策略 |
| [`CHO_MESSAGE_INVALID_REPLY`](/zh/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) | 处理函数返回的内容不能作为回复 | 检查负载的编码。如果你返回的是 `ChoMessageReply`，检查是否有嵌套的回复、空的头名称和非字符串的头值。[从订阅返回回复](/zh/message/replies) |
| [`CHO_MESSAGE_UNEXPECTED_REPLY`](/zh/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) | 请求的回复不是 JSON，或者被回复校验器拒绝 | 检查响应方服务的 JSON 编码，以及共享契约中的回复校验器 |
| [`CHO_MESSAGE_NO_RESPONDERS`](/zh/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS)、[`CHO_MESSAGE_REQUEST_TIMEOUT`](/zh/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) | 没有任何一方监听请求的主题，或者没有及时收到回答 | 检查响应方服务是否已启动，客户端和服务是否使用相同的前缀。处理函数较慢时调大 `timeout` |
| [`CHO_MESSAGE_NO_REPLIES`](/zh/reference/error-codes#CHO_MESSAGE_NO_REPLIES) | 在消息代理不支持回复（例如 Kafka）的发送器上调用了 `client.request()` | 改为发布消息，或者使用消息代理支持回复的适配器，例如 NATS |
| `onFatal` 中的 [`CHO_KAFKA_NO_DEAD_LETTER`](/zh/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER)、[`CHO_KAFKA_DEAD_LETTER_FAILED`](/zh/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED) | 一条消息每次尝试都失败，又无法被移到一旁。消费者已停止，偏移量没有提交 | 设置 `deadLetter` 选项，检查它的主题是否可写，并在 `onFatal` 中决定进程是否结束。[从 Kafka 消费库存事件](/zh/message/kafka) |
| [`CHO_KAFKA_NOT_LINKED`](/zh/reference/error-codes#CHO_KAFKA_NOT_LINKED) | 在应用创建之前使用了 `linker.sender` | 在 `ChoMessage.create` 解析之后再发布 |
| [`CHO_NATS_NOT_STARTED`](/zh/reference/error-codes#CHO_NATS_NOT_STARTED) | 在应用启动之前使用了连接 | 先等待 `app.start()`，再从 `app.linked.instance` 读取 NATS 连接或用 `linker.sender` 发送 |
| [`CHO_NATS_STREAM_NOT_FOUND`](/zh/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) | 无法读取某个指定名称的流，或者无法连接 JetStream | 在服务器上启用 JetStream，并在启动应用之前创建每个指定名称的流。适配器不会创建流 |
| [`CHO_NATS_DUPLICATE_CONSUMER`](/zh/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) | 两个主题得出了相同的持久消费者名称 | 检查由队列和主题派生出的名称。点号会变成下划线，所以不同的主题可能产生相同的名称。重命名其中一个主题 |
| [`CHO_NATS_REPLY_FAILED`](/zh/reference/error-codes#CHO_NATS_REPLY_FAILED) | 回复无法发送给请求方 | 检查服务器的负载大小限制和回复头。头名称使用可打印的 ASCII 字符，不含空格和冒号，头值为单行 |
| 消费者确认了一条你以为会重试的记录 | 没有任何东西告诉适配器这次投递失败了 | 查找正常返回的处理函数、跳过 `next()` 的中间件，或者返回 `true` 或后备回复的 `@Catch` |
| 已有的 Kafka 消费者组忽略 `from: "earliest"` | 适配器从已提交的偏移量继续消费 | `from` 只对该组从未读过的主题生效。要从头读取，请使用新的 `groupId` |

[决定失败的投递是否已结算](/zh/message/error-handling) · [通过 NATS 向服务请求回复](/zh/message/nats) · [从 Kafka 消费库存事件](/zh/message/kafka)

## 命令行 {#command-line}

| 错误码或症状 | 原因 | 应对办法 |
| --- | --- | --- |
| [`CHO_COMMAND_NO_COMMANDS`](/zh/reference/error-codes#CHO_COMMAND_NO_COMMANDS) | 没有任何可达的控制器带有 `@Main` 或 `@Action` 方法 | 把带装饰器的方法所在的控制器列在根模块所导入的某个模块的 `controllers` 中 |
| [`CHO_COMMAND_MIXED_COMMANDS`](/zh/reference/error-codes#CHO_COMMAND_MIXED_COMMANDS)、[`CHO_COMMAND_DUPLICATE_MAIN`](/zh/reference/error-codes#CHO_COMMAND_DUPLICATE_MAIN)、[`CHO_COMMAND_DUPLICATE_ACTION`](/zh/reference/error-codes#CHO_COMMAND_DUPLICATE_ACTION) | 应用混用了 `@Main` 和 `@Action`，有两个 `@Main` 方法，或者有两个同名的动作 | 整个模块图只选用一种模式。给每个动作一个唯一的名称 |
| [`CHO_COMMAND_RESERVED_FLAG`](/zh/reference/error-codes#CHO_COMMAND_RESERVED_FLAG) | 命令声明了 `help` 或 `version` 标志 | 重命名该标志。应用自己响应 `--help` 和 `--version` |
| [`CHO_COMMAND_NOT_VISIBLE`](/zh/reference/error-codes#CHO_COMMAND_NOT_VISIBLE) | 中间件类或错误处理类没有在使用它的地方提供 | 在使用它的模块中提供这个类，或者导入一个导出它的模块 |
| 帮助可以正常显示，但运行动作时打印 `Error: Failed to create …` 并以 `1` 退出 | 提供者在它的命令运行时才创建，而它的工厂或构造函数抛出了异常：[`CHO_CORE_CREATE_FAILED`](/zh/reference/error-codes#CHO_CORE_CREATE_FAILED) | 阅读 `Caused by:` 那一行，并检查该动作的提供者或中间件类 |
| 未知的动作以 `1` 退出 | 第一个词不是某个动作的名称。没有抛出任何错误，也没有错误码 | 只把参数的词传给 `run`。与全局的 `--help` 对照 |
| 标志吞掉了动作名称，或者丢失了前导零 | 解析器不知道该标志需要一个值，或者把值当成了数字 | 在 `parseOptions` 中声明需要值的全局标志，并把标识符类的值声明为 `string` |
| 命令失败时意外地以 `2` 退出 | 错误处理函数自身抛出了异常，或者某个处理函数返回了 `2` | 检查选中的错误处理函数是否抛出了异常，以及是否显式返回了 `2` |

[选择命令布局](/zh/command/commands) · [解析标志和位置参数](/zh/command/flags) · [跟踪路由、注入和投递](/zh/reference/debugging)

## 工作区 CLI {#workspace-cli}

`cho` 打印 `Error:` 加上消息，并以 `1` 退出。它不打印错误码，所以要按原因查找对应的行。

| 错误码 | 原因 | 应对办法 |
| --- | --- | --- |
| [`CHO_CLI_NO_WORKSPACE`](/zh/reference/error-codes#CHO_CLI_NO_WORKSPACE) | 当前文件夹及其上级目录中都没有 `cho.json` | 在包含 `cho.json` 的目录之下运行 `cho add`、`cho serve` 和 `cho generate` |
| [`CHO_CLI_INVALID_CONFIG`](/zh/reference/error-codes#CHO_CLI_INVALID_CONFIG)、[`CHO_CLI_INVALID_MANIFEST`](/zh/reference/error-codes#CHO_CLI_INVALID_MANIFEST) | `cho.json` 或根目录的 `package.json` 无法使用 | 查看消息中指出的字段。使用严格的 JSON。`cho add` 需要根目录的 `package.json` 带有 `name` 和 `workspaces` 数组 |
| [`CHO_CLI_INVALID_NAME`](/zh/reference/error-codes#CHO_CLI_INVALID_NAME)、[`CHO_CLI_INVALID_OPTION`](/zh/reference/error-codes#CHO_CLI_INVALID_OPTION) | 名称不符合规则，或者标志或值不是该命令所支持的 | 查看命名规则和该命令的帮助。提供服务时，把应用的标志放在 `--` 之后 |
| [`CHO_CLI_TARGET_EXISTS`](/zh/reference/error-codes#CHO_CLI_TARGET_EXISTS)、[`CHO_CLI_PROJECT_EXISTS`](/zh/reference/error-codes#CHO_CLI_PROJECT_EXISTS) | 文件夹、文件或项目名称已被占用 | 选择一个未使用的工作区文件夹，或者未使用的项目名称和目录 |
| [`CHO_CLI_UNKNOWN_PROJECT`](/zh/reference/error-codes#CHO_CLI_UNKNOWN_PROJECT)、[`CHO_CLI_NOT_AN_APPLICATION`](/zh/reference/error-codes#CHO_CLI_NOT_AN_APPLICATION) | 项目不在 `cho.json` 中，或者它是一个库 | 指定 `cho.json` 中一个可运行的应用。库公开的是供其他项目导入的模块 |
| [`CHO_CLI_NOT_INSTALLED`](/zh/reference/error-codes#CHO_CLI_NOT_INSTALLED)、[`CHO_CLI_NOT_STARTED`](/zh/reference/error-codes#CHO_CLI_NOT_STARTED) | 包没有安装，或者运行时程序无法启动 | 在工作区根目录安装依赖，并检查所选运行时的可执行文件是否可用 |
| [`CHO_CLI_WRITE_FAILED`](/zh/reference/error-codes#CHO_CLI_WRITE_FAILED) | 文件无法写入 | 检查报告的文件操作，修正目录或其权限后再重试 |

如果安装程序在文件写入之后失败，生成的项目会保留在原处。在工作区根目录重新执行打印出的安装命令。[添加并运行工作区项目](/zh/guide/workspace-projects)
