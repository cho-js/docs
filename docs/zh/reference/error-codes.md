---
description: "chō 各个包的全部错误代码，每个包一张表，说明出了什么问题以及何时抛出。"
---

# 错误代码

chō 发现的每个错误都是一个 [`ChoError`](/api/core#symbol-ChoError)：带有字符串 `code` 的 `Error`。代码是 API 的一部分。它不会被改名，也不会再用于另一种错误。消息是写给人看的，任何版本都可能改写措辞，所以请匹配代码，绝不要匹配文本。

本页列出 chō 3.9.1 的 137 个代码，每个包一张表。如果想从症状而不是代码入手，请参阅 [诊断应用故障](/zh/reference/errors)。

## 匹配代码 {#match-a-code}

对于带有该代码的 `ChoError`，[`isChoError(error, code)`](/api/core#symbol-isChoError) 返回 `true`，并收窄 `error.code` 的类型。`isChoError(error)` 接受任何代码。用它代替 `instanceof`：它还能识别同一进程中该包的另一份副本创建的错误。`@chojs/web`、`@chojs/command` 和 `@chojs/message` 都导出 `ChoError` 和 `isChoError`，所以应用从它已经在用的包中导入即可。

将此文件保存为 `codes.ts`。两个方法的动词和路径都相同，所以 `ChoWeb.create` 会拒绝。

```ts
import { ChoWeb, Controller, Get, isChoError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  find() {
    return { title: "The Odyssey" };
  }

  @Get(":isbn")
  byIsbn() {
    return { title: "The Iliad" };
  }
}

@Module({ controllers: [Books] })
class Library {}

try {
  await ChoWeb.create(Library);
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.error(error.code);
  console.error(error.message);
}
```

::: code-group

```sh [Deno]
deno run --allow-env codes.ts
```

```sh [Node.js]
npx tsx codes.ts
```

```sh [Bun]
bun run codes.ts
```

:::

```text
CHO_WEB_DUPLICATE_ROUTE
Duplicate route "GET /books/:id": declared by Books.find and Books.byIsbn
```

在 Deno 上，`--allow-env` 让 chō 无需权限提示即可读取 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。[跟踪路由、注入和投递](/zh/reference/debugging)

有三种情况不是 `ChoError`，也没有代码：

- 你自己的代码抛出的错误。工厂、处理函数、中间件或校验器抛出的错误会原样传递，或者保留为某个 `ChoError` 的 `cause`。
- [`HttpError`](/zh/web/error-handling)。它是处理函数为响应请求而抛出的错误，带有状态码。[`ReplyError`](/zh/message/contracts) 对消息回复起同样的作用。
- `dispose()` 和 `app.close()` 的拒绝。它是原生的 `AggregateError`，其 `errors` 是代码为 [`CHO_CORE_DISPOSE_FAILED`](#CHO_CORE_DISPOSE_FAILED) 的 `ChoError`。

## 每个列表的类型 {#the-type-of-each-list}

每个包都把它的代码的联合导出为一个类型。用它为针对 `error.code` 的 `switch` 或一张消息表标注类型。

| 包 | 类型 | 代码数 |
| --- | --- | ---: |
| `@chojs/core` | [`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode)，`@chojs/web`、`@chojs/command` 和 `@chojs/message` 也导出它 | [30](#chojs-core) |
| `@chojs/web` | [`ChoWebErrorCode`](/api/web#symbol-ChoWebErrorCode) | [19](#chojs-web) |
| `@chojs/command` | [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode) | [12](#chojs-command) |
| `@chojs/message` | [`ChoMessageErrorCode`](/api/message#symbol-ChoMessageErrorCode) | [21](#chojs-message) |
| `@chojs/openapi` | [`ChoOpenApiErrorCode`](/api/openapi#symbol-ChoOpenApiErrorCode) | [4](#chojs-openapi) |
| `@chojs/asyncapi` | [`ChoAsyncApiErrorCode`](/api/asyncapi#symbol-ChoAsyncApiErrorCode) | [2](#chojs-asyncapi) |
| `@chojs/dev` | [`ChoDevErrorCode`](/api/dev#symbol-ChoDevErrorCode) | [3](#chojs-dev) |
| `@chojs/prompt` | [`ChoPromptErrorCode`](/api/prompt#symbol-ChoPromptErrorCode) | [4](#chojs-prompt) |
| `@chojs/vendor-cho` | [`ChoVendorErrorCode`](/api/vendor-cho#symbol-ChoVendorErrorCode) | [2](#chojs-vendor-cho) |
| `@chojs/vendor-hono` | [`ChoHonoErrorCode`](/api/vendor-hono#symbol-ChoHonoErrorCode) | [2](#chojs-vendor-hono) |
| `@chojs/vendor-fastify` | [`ChoFastifyErrorCode`](/api/vendor-fastify#symbol-ChoFastifyErrorCode) | [5](#chojs-vendor-fastify) |
| `@chojs/vendor-kafka` | [`ChoKafkaErrorCode`](/api/vendor-kafka#symbol-ChoKafkaErrorCode) | [8](#chojs-vendor-kafka) |
| `@chojs/vendor-nats` | [`ChoNatsErrorCode`](/api/vendor-nats#symbol-ChoNatsErrorCode) | [13](#chojs-vendor-nats) |
| `@chojs/cli` | `ChoCliErrorCode`，属于工具内部，不导出 | [12](#chojs-cli) |

代码以抛出它的包开头。核心替另一个包发现的错误保留核心的代码：`@Controller()` 的未知选项在 web、命令或消息应用中同样是 `CHO_CORE_UNKNOWN_OPTION`。

## 何时抛出错误 {#when-an-error-is-thrown}

每张表的第三列指出发现错误的步骤。

| 步骤 | 含义 |
| --- | --- |
| 装饰 | 类被定义时，也就是它的文件被导入时。装饰器，或在声明中调用的函数（如 `configure()`、`contract()` 或 `cors()`）抛出 |
| 创建 | `ChoWeb.create`、`ChoMessage.create` 和 `ChoMessage.from` 拒绝。`ChoCommand.create` 和 `new Injector()` 抛出 |
| 启动 | `serve()` 和 `app.start()` 拒绝 |
| 调用 | 应用创建之后，指明的函数在被调用时抛出 |
| 运行期 | 处理请求、命令或消息的过程中。除非该行另有说明，错误会交给路由、命令或订阅的错误处理函数 |
| 关闭 | `app.close()` 和 `injector.dispose()` 拒绝 |

## @chojs/core {#chojs-core}

依赖注入引擎。每个应用包都建立在它之上，所以这些代码会出现在 web、命令和消息应用中。[把服务注入控制器](/zh/di/overview)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_CORE_ALREADY_DECORATED">`CHO_CORE_ALREADY_DECORATED`</span> | 一个类带有 `@Injectable`、`@Module` 和 `@Controller` 中的第二个装饰器 | 装饰 |
| <span id="CHO_CORE_AMBIGUOUS_TOKEN">`CHO_CORE_AMBIGUOUS_TOKEN`</span> | 模块使用的令牌被它的两个导入导出为不同的实例 | 创建。对这样的令牌，`injector.resolve()` 也会拒绝 |
| <span id="CHO_CORE_CIRCULAR_DEPENDENCY">`CHO_CORE_CIRCULAR_DEPENDENCY`</span> | 模块之间循环导入，或同一模块的提供者之间循环依赖。消息会显示依赖链 | 创建 |
| <span id="CHO_CORE_CREATE_FAILED">`CHO_CORE_CREATE_FAILED`</span> | 工厂或构造函数抛出了错误。原始错误是 `cause` | 值被创建时。对 web 或消息应用是创建，它们会创建所有值。对命令是运行期，它只创建所选命令需要的值。`injector.init()` 和 `injector.resolve()` 会拒绝 |
| <span id="CHO_CORE_DISPOSED">`CHO_CORE_DISPOSED`</span> | 注入器已被释放，却又被请求一个值 | `dispose()` 之后，`injector.init()` 和 `injector.resolve()` 会拒绝。在已释放且有控制器需要解析的注入器上，`ChoMessage.from` 会拒绝 |
| <span id="CHO_CORE_DISPOSE_FAILED">`CHO_CORE_DISPOSE_FAILED`</span> | 某个值无法释放。原始错误是 `cause` | 关闭。拒绝的是一个 `AggregateError`，它的 `errors` 中每一项都带有此代码。其他值仍会被释放 |
| <span id="CHO_CORE_DUPLICATE_CATCH">`CHO_CORE_DUPLICATE_CATCH`</span> | 一个类或方法带有第二个 `@Catch` | 装饰 |
| <span id="CHO_CORE_DUPLICATE_OVERRIDE">`CHO_CORE_DUPLICATE_OVERRIDE`</span> | `overrides` 中有两项替换同一个令牌 | 创建 |
| <span id="CHO_CORE_DUPLICATE_TOKEN">`CHO_CORE_DUPLICATE_TOKEN`</span> | 一个令牌在同一模块中被声明了多次 | 创建 |
| <span id="CHO_CORE_INVALID_ERROR_HANDLER">`CHO_CORE_INVALID_ERROR_HANDLER`</span> | 错误处理函数既不是函数，也不是带有 `handle` 方法的类 | 对 `@Catch` 的参数是装饰。对 `onError` 选项以及没有 `handle` 的类是创建 |
| <span id="CHO_CORE_INVALID_EXPORT">`CHO_CORE_INVALID_EXPORT`</span> | 模块导出了它既不提供也不导入的令牌，或者导出了一个被导入的模块 | 创建 |
| <span id="CHO_CORE_INVALID_MIDDLEWARE">`CHO_CORE_INVALID_MIDDLEWARE`</span> | 中间件既不是函数，也不是带有 `handle` 方法的类 | 对 `@Middlewares` 的参数是装饰。对没有 `handle` 的类是创建 |
| <span id="CHO_CORE_INVALID_MIDDLEWARE_RESULT">`CHO_CORE_INVALID_MIDDLEWARE_RESULT`</span> | 中间件返回的值不是其应用的结果：HTTP 应为 `Response`，命令应为退出码 | 运行期 |
| <span id="CHO_CORE_INVALID_OPTION">`CHO_CORE_INVALID_OPTION`</span> | 装饰器或 `configure()` 的某个选项类型错误：列表选项不是数组，依赖或导出不是类、symbol 或令牌，导入或控制器不是类，`configure()` 的 `name` 不是非空字符串 | 装饰 |
| <span id="CHO_CORE_INVALID_OVERRIDE">`CHO_CORE_INVALID_OVERRIDE`</span> | `overrides` 中的某一项不是用 `provider()` 创建的提供者对象 | 创建 |
| <span id="CHO_CORE_INVALID_PROVIDER">`CHO_CORE_INVALID_PROVIDER`</span> | 提供者对象格式错误：它不是对象，没有 `provide` 或没有 `factory`，或者它的 `deps` 不是令牌列表 | 装饰，由 `@Module` 和 `configure()` 抛出 |
| <span id="CHO_CORE_INVALID_TARGET">`CHO_CORE_INVALID_TARGET`</span> | 装饰器用在了它不能装饰的对象上：`@Middlewares` 或 `@Catch` 用在静态、私有或以 symbol 命名的方法上，或者装饰器用在既不是类也不是方法的对象上 | 装饰 |
| <span id="CHO_CORE_METADATA_FORMAT">`CHO_CORE_METADATA_FORMAT`</span> | 类的元数据由另一种元数据格式的 `@chojs/core` 副本写入：同一进程中加载了两个版本的核心 | 装饰或创建，凡是读写记录的地方 |
| <span id="CHO_CORE_MISPLACED_PROVIDER">`CHO_CORE_MISPLACED_PROVIDER`</span> | 控制器或模块被列在了 `providers` 中 | 创建 |
| <span id="CHO_CORE_MISSING_MIDDLEWARE_RESULT">`CHO_CORE_MISSING_MIDDLEWARE_RESULT`</span> | HTTP 路由或命令的中间件什么也没返回，也没有调用 `next()` | 运行期 |
| <span id="CHO_CORE_NEXT_CALLED_TWICE">`CHO_CORE_NEXT_CALLED_TWICE`</span> | 中间件多次调用了 `next()` | 运行期 |
| <span id="CHO_CORE_NOT_A_CLASS">`CHO_CORE_NOT_A_CLASS`</span> | 传给 `create` 或 `new Injector()` 的根模块不是类。读取依赖图时，`controllers` 中不是类的项也使用同一个代码 | 创建 |
| <span id="CHO_CORE_NOT_A_CONTROLLER">`CHO_CORE_NOT_A_CONTROLLER`</span> | `controllers` 中的某个类没有 `@Controller` | 创建 |
| <span id="CHO_CORE_NOT_A_MODULE">`CHO_CORE_NOT_A_MODULE`</span> | 根模块或某个被导入的类没有 `@Module`，或者传给 `configure()` 的类不是模块 | 创建。对 `configure()` 是装饰 |
| <span id="CHO_CORE_NOT_INJECTABLE">`CHO_CORE_NOT_INJECTABLE`</span> | `providers` 中的某个类没有 `@Injectable` | 创建 |
| <span id="CHO_CORE_NOT_VISIBLE">`CHO_CORE_NOT_VISIBLE`</span> | `injector.resolve(token, module)` 请求的令牌不在该模块的作用域内 | `injector.resolve()` 拒绝 |
| <span id="CHO_CORE_UNKNOWN_MODULE">`CHO_CORE_UNKNOWN_MODULE`</span> | `injector.resolve(token, module)` 指明的模块不属于该应用 | `injector.resolve()` 拒绝 |
| <span id="CHO_CORE_UNKNOWN_OPTION">`CHO_CORE_UNKNOWN_OPTION`</span> | 装饰器或会检查选项的函数收到了不存在的选项，例如用 `deps` 代替 `dependencies`。消息会列出已知的选项 | 对装饰器是装饰。否则是在函数被调用时：`configure()`、`validate()`、`ChoMessage.create`、`app.mount`、`new HttpError()`、`openApi()`、链接器的构造函数等 |
| <span id="CHO_CORE_UNKNOWN_OVERRIDE">`CHO_CORE_UNKNOWN_OVERRIDE`</span> | `overrides` 中的某一项替换的令牌，应用中没有任何模块提供 | 创建 |
| <span id="CHO_CORE_UNRESOLVED_DEPENDENCY">`CHO_CORE_UNRESOLVED_DEPENDENCY`</span> | 提供者或控制器的某个依赖没有在其模块中提供，也没有被导入的模块导出它。消息会指出参数、使用方和模块 | 创建 |

## @chojs/web {#chojs-web}

HTTP 应用、内置路由器和 `serve`。[把路由失败转换为 HTTP 响应](/zh/web/error-handling)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_WEB_CLOSED">`CHO_WEB_CLOSED`</span> | 在已关闭的应用上调用了 `app.mount` | 调用：`app.mount`。发给已关闭应用的请求会得到 `503` 响应，不产生错误 |
| <span id="CHO_WEB_CREATE_FAILED">`CHO_WEB_CREATE_FAILED`</span> | 中间件类或错误处理函数类无法创建。注入器的错误是 `cause` | 创建 |
| <span id="CHO_WEB_DUPLICATE_DECORATOR">`CHO_WEB_DUPLICATE_DECORATOR`</span> | 一个方法带有第二个 HTTP 方法装饰器、第二个 `@Args` 或第二个 `@Doc`，或者同时带有请求装饰器和 socket 事件装饰器。一个类带有第二个 `@Doc` | 装饰 |
| <span id="CHO_WEB_DUPLICATE_ROUTE">`CHO_WEB_DUPLICATE_ROUTE`</span> | 两个处理函数的方法和路径相同，一个控制器被两个模块声明，或者 `app.mount` 添加了已存在的路由。仅参数名不同的两个路径是同一个路径 | 创建。调用：`app.mount` |
| <span id="CHO_WEB_INVALID_ARGUMENT">`CHO_WEB_INVALID_ARGUMENT`</span> | `@Args` 的某个参数不是函数。或者 `Param`、`Query`、`Header`、`Body` 或 `Form` 收到了不是字符串的键、不是校验器的校验器，或者校验器之后还有别的东西 | 装饰 |
| <span id="CHO_WEB_INVALID_EVENT">`CHO_WEB_INVALID_EVENT`</span> | `@Sse` 处理函数产出的不是事件：不是字符串或带有 `data` 的对象，`event` 或 `id` 含有换行，`retry` 不是整数毫秒数，或者 `data` 无法序列化为 JSON | 运行期。流被切断。不会调用错误处理函数，因为响应已经开始 |
| <span id="CHO_WEB_INVALID_HANDLER">`CHO_WEB_INVALID_HANDLER`</span> | 传给 `app.mount` 的处理函数不是函数。或者传给 `serve`、`bunOptions` 或 `nodeUpgrade` 的既不是应用也不是请求处理函数 | 调用：`app.mount`、`bunOptions`、`nodeUpgrade`。启动：`serve` |
| <span id="CHO_WEB_INVALID_METHOD">`CHO_WEB_INVALID_METHOD`</span> | 传给 `app.mount` 的方法不是 `GET`、`POST`、`PUT`、`PATCH`、`DELETE`、`HEAD` 或 `OPTIONS` | 调用：`app.mount` |
| <span id="CHO_WEB_INVALID_MIDDLEWARE">`CHO_WEB_INVALID_MIDDLEWARE`</span> | `app.mount` 或 `ChoLinker` 的选项中的某个中间件不是函数 | 调用：`app.mount`。对 `ChoLinker` 是创建 |
| <span id="CHO_WEB_INVALID_OPTION">`CHO_WEB_INVALID_OPTION`</span> | 某个选项的值不合法。`@Doc`：类上的处理函数选项、`operationId`、`security`、某个 `contentType`。`@Sse`：`method`、`keepAlive`。`new HttpError()`：消息、选项、标头。`serve`：`closeTimeout`、`maxPayload` | 对 `@Doc` 和 `@Sse` 是装饰。对 `new HttpError()` 是运行期，由构造函数抛出。对 `serve` 是启动 |
| <span id="CHO_WEB_INVALID_ROUTE">`CHO_WEB_INVALID_ROUTE`</span> | 路由不是字符串，或者违反了路由语法的规则：开头或结尾的 `/`，空的、`.` 或 `..` 段，URL 路径段不能包含的字符，通配符，格式错误的参数，重复使用的参数名 | 对处理函数的路由是装饰。对前缀、模块或控制器的路由以及完整路径是创建。调用：`app.mount` |
| <span id="CHO_WEB_INVALID_SOCKET">`CHO_WEB_INVALID_SOCKET`</span> | 控制器的 socket 声明有误：一个 socket 装饰器对应两个方法，有事件方法却没有 `@Ws` 方法，或者事件方法上有 `@Middlewares`、`@Catch`、`@Args` 或 `@Doc`。另外还有一次升级的 `accept()` 被调用两次 | 创建。对 `accept()` 是调用，只有自定义的服务器集成才会调用它 |
| <span id="CHO_WEB_INVALID_SOCKET_RESULT">`CHO_WEB_INVALID_SOCKET_RESULT`</span> | `@Ws` 处理函数或事件方法返回了无法在 socket 上发送的值，或者 `socket.send` 收到了这样的值。可接受的是字符串、字节和 JSON 能表示的值 | 运行期。来自 `@Ws` 处理函数时，请求失败并交给错误处理函数。来自事件方法或 `socket.send` 时，socket 以 `1011` 关闭 |
| <span id="CHO_WEB_INVALID_SSE_RESULT">`CHO_WEB_INVALID_SSE_RESULT`</span> | `@Sse` 处理函数返回的既不是异步可迭代对象也不是 `Response` | 运行期 |
| <span id="CHO_WEB_INVALID_STATUS">`CHO_WEB_INVALID_STATUS`</span> | 传给 `new HttpError(status)` 的状态码不是 400 到 599 之间的整数 | 运行期，由构造函数抛出 |
| <span id="CHO_WEB_INVALID_TARGET">`CHO_WEB_INVALID_TARGET`</span> | HTTP 方法装饰器或 socket 装饰器用在了静态、私有或以 symbol 命名的方法上 | 装饰 |
| <span id="CHO_WEB_NO_SERVER">`CHO_WEB_NO_SERVER`</span> | 在 `serve` 没有对应服务器的运行时上调用了它。它可在 Deno、Node.js 和 Bun 上提供服务 | 启动。在其他运行时上，把 `app.handler` 交给该运行时的入口 |
| <span id="CHO_WEB_NO_URL_PATTERN">`CHO_WEB_NO_URL_PATTERN`</span> | 内置路由器需要 URL Pattern API（`URLPattern`），而运行时没有 | 创建，使用默认链接器时。其他链接器（如 `HonoLinker`）不需要它 |
| <span id="CHO_WEB_UNKNOWN_PARAM">`CHO_WEB_UNKNOWN_PARAM`</span> | `@Args` 中的 `Param("x")` 指明的参数不在其路由的路径中 | 创建 |

## @chojs/command {#chojs-command}

命令行应用。`ChoCommand.create` 是同步的，所以它会抛出。[报告失败和退出码](/zh/command/errors)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_COMMAND_AMBIGUOUS_CLASS">`CHO_COMMAND_AMBIGUOUS_CLASS`</span> | 中间件类或错误处理函数类被使用它的模块的多个导入导出 | 创建 |
| <span id="CHO_COMMAND_DUPLICATE_ACTION">`CHO_COMMAND_DUPLICATE_ACTION`</span> | 两个 `@Action` 方法同名，或者一个带有动作的控制器被两个模块声明 | 创建 |
| <span id="CHO_COMMAND_DUPLICATE_DECORATOR">`CHO_COMMAND_DUPLICATE_DECORATOR`</span> | 一个方法带有第二个 `@Main` 或 `@Action` | 装饰 |
| <span id="CHO_COMMAND_DUPLICATE_MAIN">`CHO_COMMAND_DUPLICATE_MAIN`</span> | 应用有不止一个 `@Main` 方法 | 创建 |
| <span id="CHO_COMMAND_INVALID_ARGUMENT">`CHO_COMMAND_INVALID_ARGUMENT`</span> | `@Action` 的名称为空、不是字符串、含有空白字符或以 `-` 开头。或者 `@Help` 的文本为空或不是字符串 | 装饰 |
| <span id="CHO_COMMAND_INVALID_FLAGS">`CHO_COMMAND_INVALID_FLAGS`</span> | `@Main` 或 `@Action` 的标志不是对象，`boolean`、`string`、`collect` 或 `negatable` 不是标志名数组，或者 `alias`、`default` 或 `describe` 不是对象 | 装饰 |
| <span id="CHO_COMMAND_INVALID_METHOD">`CHO_COMMAND_INVALID_METHOD`</span> | 控制器实例在命令方法的名称下没有函数：有东西替换了它 | 运行期。没有错误处理函数时，`run()` 打印 `Error:` 加消息，并解析为 `1` |
| <span id="CHO_COMMAND_INVALID_TARGET">`CHO_COMMAND_INVALID_TARGET`</span> | `@Main` 或 `@Action` 用在了静态、私有或以 symbol 命名的方法上 | 装饰 |
| <span id="CHO_COMMAND_MIXED_COMMANDS">`CHO_COMMAND_MIXED_COMMANDS`</span> | 应用同时有 `@Main` 方法和 `@Action` 方法 | 创建 |
| <span id="CHO_COMMAND_NOT_VISIBLE">`CHO_COMMAND_NOT_VISIBLE`</span> | 中间件类或错误处理函数类没有在使用它的模块中提供，该模块的导入也都没有导出它。对 `onError` 选项，该模块是根模块 | 创建 |
| <span id="CHO_COMMAND_NO_COMMANDS">`CHO_COMMAND_NO_COMMANDS`</span> | 应用中没有任何控制器带有 `@Main` 或 `@Action` 方法 | 创建 |
| <span id="CHO_COMMAND_RESERVED_FLAG">`CHO_COMMAND_RESERVED_FLAG`</span> | 命令声明了标志 `help` 或 `version`，它们由应用自己保留 | 装饰 |

未知的动作不是错误。`run()` 打印一条消息并解析为 `1`。不会抛出任何东西，也没有代码。

## @chojs/message {#chojs-message}

消息消费者、契约和带类型的客户端。[决定失败的投递是否已结算](/zh/message/error-handling)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_MESSAGE_CLOSED">`CHO_MESSAGE_CLOSED`</span> | 在 `app.close()` 之后调用了 `app.start()` 或 `app.handle()` | `app.start()` 和 `app.handle()` 拒绝 |
| <span id="CHO_MESSAGE_CREATE_FAILED">`CHO_MESSAGE_CREATE_FAILED`</span> | 中间件类或错误处理函数类无法创建。注入器的错误是 `cause` | 创建 |
| <span id="CHO_MESSAGE_DUPLICATE_DECORATOR">`CHO_MESSAGE_DUPLICATE_DECORATOR`</span> | 一个方法带有第二个 `@Subscribe`、第二个 `@Args` 或第二个 `@Doc`，或者 `@Args` 用在了契约的处理函数上。一个类带有第二个 `@Doc` | 装饰 |
| <span id="CHO_MESSAGE_DUPLICATE_TOPIC">`CHO_MESSAGE_DUPLICATE_TOPIC`</span> | 两个处理函数的完整主题相同 | 创建 |
| <span id="CHO_MESSAGE_INVALID_ARGUMENT">`CHO_MESSAGE_INVALID_ARGUMENT`</span> | `@Args` 的某个参数不是函数。或者 `Value`、`Key` 或 `Header` 收到了它不接受的键或校验器。或者传给 `validate()` 的选项不是对象，或 `onInvalid` 不是函数 | 装饰 |
| <span id="CHO_MESSAGE_INVALID_CLIENT">`CHO_MESSAGE_INVALID_CLIENT`</span> | 传给 `new ChoMessageClient()` 的不是发送器，或选项无效。或者 `timeout` 不是大于 0 的毫秒数。或者传给 `localSender()` 的不是应用 | 调用：构造函数和 `localSender()` 抛出。单个请求的 `timeout` 错误会使 `client.request()` 拒绝 |
| <span id="CHO_MESSAGE_INVALID_CONTRACT">`CHO_MESSAGE_INVALID_CONTRACT`</span> | 传给 `contract()` 的选项不是对象，或者 `request` 或 `reply` 不是校验器。或者传给客户端的不是契约 | 对 `contract()` 是装饰。对客户端是运行期：`client.publish()` 和 `client.request()` 拒绝 |
| <span id="CHO_MESSAGE_INVALID_INJECTOR">`CHO_MESSAGE_INVALID_INJECTOR`</span> | 传给 `ChoMessage.from` 的不是注入器 | 创建 |
| <span id="CHO_MESSAGE_INVALID_MESSAGE">`CHO_MESSAGE_INVALID_MESSAGE`</span> | 带校验的处理函数的某个参数无效，或者它的值不是 JSON，而 `onInvalid` 没有结算该消息。`parse` 方法抛出的错误是 `cause` | 运行期。Kafka 和 JetStream 适配器不会再次投递这样的消息 |
| <span id="CHO_MESSAGE_INVALID_OPTION">`CHO_MESSAGE_INVALID_OPTION`</span> | 消息 `@Doc` 的某个选项的值不合法：类上的处理函数选项，不是字符串的 `operationId`，不是对象的 `reply`，不是校验器的 `schema`。或者 `@Doc` 为已有回复模式（schema）的契约的处理函数又指定了一个 | 装饰。对契约处理函数的回复模式（schema）是创建 |
| <span id="CHO_MESSAGE_INVALID_REPLY">`CHO_MESSAGE_INVALID_REPLY`</span> | 处理函数返回的内容不能作为回复：它不是字节、字符串或 JSON 能表示的值。或者传给 `new ChoMessageReply()` 的标头不是字符串、标头没有名称，或者它的值是另一个回复 | 运行期 |
| <span id="CHO_MESSAGE_INVALID_REPLY_ERROR">`CHO_MESSAGE_INVALID_REPLY_ERROR`</span> | 传给 `new ReplyError()` 的代码不是大于等于 1 的整数，或者描述或选项的类型错误 | 运行期，由构造函数抛出 |
| <span id="CHO_MESSAGE_INVALID_TARGET">`CHO_MESSAGE_INVALID_TARGET`</span> | `@Subscribe` 用在了静态、私有或以 symbol 命名的方法上 | 装饰 |
| <span id="CHO_MESSAGE_INVALID_TOPIC">`CHO_MESSAGE_INVALID_TOPIC`</span> | 主题不是字符串，或者违反了主题语法的规则：通配符，段中出现字母、数字、`_` 和 `-` 以外的字符，开头或结尾的 `.`，空段。或者处理函数在任何层级都没有主题，或者契约缺少主题 | 对 `@Subscribe` 和 `contract()` 是装饰。对前缀、模块或控制器的主题以及完整主题是创建 |
| <span id="CHO_MESSAGE_INVALID_VALUE">`CHO_MESSAGE_INVALID_VALUE`</span> | 投递的值既不是字节也不是字符串。或者传给客户端的值无法用 JSON 表示 | 运行期。`app.handle()`、`client.publish()` 和 `client.request()` 拒绝 |
| <span id="CHO_MESSAGE_NO_LINKER">`CHO_MESSAGE_NO_LINKER`</span> | 在创建时没有链接器的应用上调用了 `app.start()` | 启动 |
| <span id="CHO_MESSAGE_NO_REPLIES">`CHO_MESSAGE_NO_REPLIES`</span> | 在消息代理不支持回复的发送器（如 Kafka 发送器）上调用了 `client.request()` | 运行期。`client.request()` 拒绝 |
| <span id="CHO_MESSAGE_NO_RESPONDERS">`CHO_MESSAGE_NO_RESPONDERS`</span> | 没有人监听请求的主题。客户端库的错误是 `cause` | 运行期。`client.request()` 拒绝。由适配器的发送器创建 |
| <span id="CHO_MESSAGE_REQUEST_TIMEOUT">`CHO_MESSAGE_REQUEST_TIMEOUT`</span> | 请求没有及时得到应答 | 运行期。`client.request()` 拒绝。由适配器的发送器创建 |
| <span id="CHO_MESSAGE_UNEXPECTED_REPLY">`CHO_MESSAGE_UNEXPECTED_REPLY`</span> | 请求的回复不是 JSON，或者契约的回复校验器拒绝了它 | 运行期。`client.request()` 拒绝 |
| <span id="CHO_MESSAGE_UNKNOWN_TOPIC">`CHO_MESSAGE_UNKNOWN_TOPIC`</span> | 对没有处理函数的主题调用了 `app.handle()` | `app.handle()` 拒绝 |

## @chojs/openapi {#chojs-openapi}

`openApi` 在被调用时生成文档，所以 `openApiDocument` 抛出什么，它就抛出什么。无效或已被占用的路由使用 `app.mount` 的代码：[`CHO_WEB_INVALID_ROUTE`](#CHO_WEB_INVALID_ROUTE) 或 [`CHO_WEB_DUPLICATE_ROUTE`](#CHO_WEB_DUPLICATE_ROUTE)。[发布 OpenAPI 文档](/zh/web/openapi)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_OPENAPI_DUPLICATE_OPERATION_ID">`CHO_OPENAPI_DUPLICATE_OPERATION_ID`</span> | 两个操作的 `operationId` 相同 | 调用：`openApiDocument`、`openApi` |
| <span id="CHO_OPENAPI_INVALID_OPTION">`CHO_OPENAPI_INVALID_OPTION`</span> | 没有选项，或者 `info` 没有标题或版本。对 `docsPage`，没有 `url` | 调用：`openApiDocument`、`openApi`、`docsPage` |
| <span id="CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME">`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`</span> | 某个 `@Doc` 的 `security` 或 `security` 选项指明的方案不在 `securitySchemes` 中 | 调用：`openApiDocument`、`openApi` |
| <span id="CHO_OPENAPI_UNKNOWN_UI">`CHO_OPENAPI_UNKNOWN_UI`</span> | `ui` 不是 `"redoc"`、`"scalar"`、`"swagger"` 或返回 HTML 的函数。`openApi` 还接受 `false` | 调用：`openApi`、`docsPage` |

## @chojs/asyncapi {#chojs-asyncapi}

`asyncApi` 在被调用时生成文档，所以 `asyncApiDocument` 抛出什么，它就抛出什么。消息 `@Doc` 中的错误是 [`CHO_MESSAGE_INVALID_OPTION`](#CHO_MESSAGE_INVALID_OPTION)。[为消息消费者发布 AsyncAPI 文档](/zh/message/asyncapi)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_ASYNCAPI_DUPLICATE_OPERATION_ID">`CHO_ASYNCAPI_DUPLICATE_OPERATION_ID`</span> | 两个操作的 id 相同 | 调用：`asyncApiDocument`、`asyncApi` |
| <span id="CHO_ASYNCAPI_INVALID_OPTION">`CHO_ASYNCAPI_INVALID_OPTION`</span> | 某个参数或选项不符合要求。`asyncApiDocument`：第一个参数不是消息应用，没有选项，`info` 没有标题或版本，`servers` 不是由带有 `host` 和 `protocol` 的服务器组成的对象，`sends` 不是由契约组成的对象。`asyncApi`：第一个参数不是 web 应用，或者 `ui` 既不是函数也不是 `false`。`docsPage`：第一个参数不是 AsyncAPI 文档，或者 `title` 或 `url` 不是字符串 | 调用：`asyncApiDocument`、`asyncApi`、`docsPage` |

## @chojs/dev {#chojs-dev}

开发工具在被调用时抛出。依赖无法链接的应用不会抛出任何东西：它的错误在 `graph.error` 中。无效的元数据使用核心的代码，`devRoutes` 中无效或已被占用的路由使用 `app.mount` 的代码。[检查应用](/zh/advanced/inspect-application)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_DEV_INVALID_OPTION">`CHO_DEV_INVALID_OPTION`</span> | 选项或过滤器的某条规则不符合要求：`title` 或 `assets` 不是字符串，`types` 或 `kinds` 不是数组或指明了不存在的值，`search` 不是字符串，`around` 不是节点的 id，`depth` 不是大于等于 0 的整数 | 调用：每个接受选项或过滤器的函数 |
| <span id="CHO_DEV_INVALID_TARGET">`CHO_DEV_INVALID_TARGET`</span> | 目标不是根模块类、注入器、应用或由 `inspect` 生成的图 | 调用：该包的每个函数 |
| <span id="CHO_DEV_UNKNOWN_NODE">`CHO_DEV_UNKNOWN_NODE`</span> | `around` 指明的节点在图中不存在 | 调用：`filterGraph`，以及带过滤器的 `toMermaid`、`toDot` |

## @chojs/prompt {#chojs-prompt}

终端中的提问。[在终端中提问](/zh/command/prompts)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_PROMPT_BUSY">`CHO_PROMPT_BUSY`</span> | 在另一个问题尚未结束时又提出了一个问题 | 运行期。该问题拒绝 |
| <span id="CHO_PROMPT_CANCELLED">`CHO_PROMPT_CANCELLED`</span> | 问题被 Ctrl+C 取消，或在文本为空时被 Ctrl+D 取消 | 运行期。该问题拒绝 |
| <span id="CHO_PROMPT_INVALID_OPTION">`CHO_PROMPT_INVALID_OPTION`</span> | 问题的某个选项不符合要求：选项不是对象，`message` 为空或不是文本，`choices` 为空或不是列表，某个选项项不是带有 `value` 的对象，两个选项项的值相同，或者 `select` 的 `default` 不是某个选项项的值 | 运行期。在提出问题时、绘制任何内容之前抛出，而不是拒绝 |
| <span id="CHO_PROMPT_NO_TERMINAL">`CHO_PROMPT_NO_TERMINAL`</span> | 终端不是交互式的，所以没有人能回答 | 运行期。该问题拒绝 |

## @chojs/vendor-cho {#chojs-vendor-cho}

内置的 HTTP 中间件。被中间件拒绝的请求得到的是一个 `Response`，而不是错误。[内置中间件（`@chojs/vendor-cho`）](/zh/adapters/middlewares)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_VENDOR_BODY_TOO_LARGE">`CHO_VENDOR_BODY_TOO_LARGE`</span> | `bodyLimit` 在读取过程中计数的请求体超过了 `maxSize` | 运行期。处理函数中对请求体的读取以此错误失败。它绝不会成为请求的结果：`bodyLimit` 会用它的拒绝响应来应答，默认是 `413` |
| <span id="CHO_VENDOR_INVALID_OPTION">`CHO_VENDOR_INVALID_OPTION`</span> | `cors`、`bodyLimit`、`secureHeaders`、`timeout`、`basicAuth`、`bearerAuth` 或 `compress` 的某个选项未通过检查 | 装饰：中间件被创建时，也就是在声明应用的地方 |

## @chojs/vendor-hono {#chojs-vendor-hono}

Hono 适配器。Hono 针对挂载过晚的路由给出的错误，以及 Hono 中间件抛出的错误，都保持原样。[用 Hono 提供 chō 路由](/zh/adapters/hono)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_HONO_ALREADY_LINKED">`CHO_HONO_ALREADY_LINKED`</span> | 同一个 `HonoLinker` 被交给了第二个应用 | 创建 |
| <span id="CHO_HONO_WRONG_ADAPTER">`CHO_HONO_WRONG_ADAPTER`</span> | 由 `fromHono()` 创建的中间件运行在不是用 `HonoLinker` 创建的应用中 | 运行期 |

## @chojs/vendor-fastify {#chojs-vendor-fastify}

Fastify 适配器。[用 Fastify 提供 chō 路由](/zh/adapters/fastify)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_FASTIFY_ALREADY_LINKED">`CHO_FASTIFY_ALREADY_LINKED`</span> | 同一个 `FastifyLinker` 被交给了第二个应用 | 创建 |
| <span id="CHO_FASTIFY_HOOK_FAILED">`CHO_FASTIFY_HOOK_FAILED`</span> | 被 `fromFastify()` 包装的钩子抛出或拒绝时没有带错误值 | 运行期 |
| <span id="CHO_FASTIFY_MOUNT_TOO_LATE">`CHO_FASTIFY_MOUNT_TOO_LATE`</span> | 在 Fastify 应用就绪之后调用了 `app.mount`：在 `listen()`、`ready()` 或第一个请求之后 | 调用：`app.mount` |
| <span id="CHO_FASTIFY_NO_SOCKET">`CHO_FASTIFY_NO_SOCKET`</span> | 某个路由把它的请求升级为 WebSocket（`@Ws`），而此适配器不升级连接 | 创建。调用：`app.mount` |
| <span id="CHO_FASTIFY_WRONG_ADAPTER">`CHO_FASTIFY_WRONG_ADAPTER`</span> | 由 `fromFastify()` 创建的中间件运行在不是用 `FastifyLinker` 创建的应用中 | 运行期 |

## @chojs/vendor-kafka {#chojs-vendor-kafka}

Kafka 适配器。客户端库的错误如果不属于下列情况，会原样到达 `onFatal`，不带代码。[从 Kafka 消费库存事件](/zh/message/kafka)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_KAFKA_ALREADY_LINKED">`CHO_KAFKA_ALREADY_LINKED`</span> | 同一个 `KafkaLinker` 被交给了第二个应用 | 创建 |
| <span id="CHO_KAFKA_CONSUME_FAILED">`CHO_KAFKA_CONSUME_FAILED`</span> | 消息流结束了，而消费者无法重新订阅这些主题。原始错误是 `cause` | 运行期。消费者停止，错误到达 `onFatal` |
| <span id="CHO_KAFKA_DEAD_LETTER_FAILED">`CHO_KAFKA_DEAD_LETTER_FAILED`</span> | 死信消息无法发送到死信主题。偏移量不会提交 | 运行期。消费者停止，错误到达 `onFatal` |
| <span id="CHO_KAFKA_INVALID_DEAD_LETTER">`CHO_KAFKA_INVALID_DEAD_LETTER`</span> | 某个主题的死信主题就是该主题本身 | 创建 |
| <span id="CHO_KAFKA_INVALID_OPTION">`CHO_KAFKA_INVALID_OPTION`</span> | `KafkaLinker` 的某个选项缺失或错误，例如没有 `brokers` | 调用：`new KafkaLinker()` |
| <span id="CHO_KAFKA_INVALID_TOPIC">`CHO_KAFKA_INVALID_TOPIC`</span> | 主题长度超过了 Kafka 接受的 249 个字符 | 创建 |
| <span id="CHO_KAFKA_NO_DEAD_LETTER">`CHO_KAFKA_NO_DEAD_LETTER`</span> | 一条消息的每次尝试都失败了，而且没有 `deadLetter` 选项。偏移量不会提交。处理函数的错误是 `cause` | 运行期。消费者停止，错误到达 `onFatal` |
| <span id="CHO_KAFKA_NOT_LINKED">`CHO_KAFKA_NOT_LINKED`</span> | 在应用创建之前使用了 `linker.sender`：此时还没有生产者 | 运行期。发布拒绝 |

## @chojs/vendor-nats {#chojs-vendor-nats}

NATS 适配器，用于 Core NATS 和 JetStream。`connect` 选项的错误会原样使 `app.start()` 拒绝，不带代码。[通过 NATS 向服务请求回复](/zh/message/nats) · [用 NATS JetStream 投递库存事件](/zh/message/jetstream)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_NATS_ALREADY_LINKED">`CHO_NATS_ALREADY_LINKED`</span> | 同一个 `NatsLinker` 被交给了第二个应用 | 创建 |
| <span id="CHO_NATS_CONNECTION_CLOSED">`CHO_NATS_CONNECTION_CLOSED`</span> | 到 NATS 的连接已关闭，而客户端不会重新连接。应用不再收到消息 | 运行期。错误到达 `onFatal` |
| <span id="CHO_NATS_CONSUMER_FAILED">`CHO_NATS_CONSUMER_FAILED`</span> | 无法创建 JetStream 消费者。客户端的错误是 `cause` | 启动 |
| <span id="CHO_NATS_DEAD_LETTER_FAILED">`CHO_NATS_DEAD_LETTER_FAILED`</span> | 死信消息无法发布到它的死信 subject。该消息会被再次投递 | 运行期。它被记录到 `cho:nats`，不会使任何东西停止 |
| <span id="CHO_NATS_DUPLICATE_CONSUMER">`CHO_NATS_DUPLICATE_CONSUMER`</span> | 两个主题得出相同的持久消费者名称。主题中的 `.` 会变成名称中的 `_`，所以 `a.b_c` 和 `a_b.c` 会冲突 | 启动 |
| <span id="CHO_NATS_INVALID_CONNECTION">`CHO_NATS_INVALID_CONNECTION`</span> | `connect` 选项没有解析为 NATS 连接 | 启动 |
| <span id="CHO_NATS_INVALID_DEAD_LETTER">`CHO_NATS_INVALID_DEAD_LETTER`</span> | 某个主题的死信 subject 就是该主题本身 | 创建 |
| <span id="CHO_NATS_INVALID_JETSTREAM">`CHO_NATS_INVALID_JETSTREAM`</span> | `jetstream` 的 `client` 选项没有返回 JetStream 客户端 | 启动 |
| <span id="CHO_NATS_INVALID_OPTION">`CHO_NATS_INVALID_OPTION`</span> | `NatsLinker` 的某个选项缺失或错误，例如没有 `queue` | 调用：`new NatsLinker()` |
| <span id="CHO_NATS_NOT_STARTED">`CHO_NATS_NOT_STARTED`</span> | 在 `app.start()` 解析之前读取了 `app.linked.instance`，或者在调用 `app.start()` 之前使用了 `linker.sender` | 运行期。读取 `instance` 会抛出。发送器会拒绝 |
| <span id="CHO_NATS_REPLY_FAILED">`CHO_NATS_REPLY_FAILED`</span> | 回复无法发送给请求方，例如因为它超过了服务器接受的大小。客户端的错误是 `cause` | 运行期。它被记录并交给 `errorReply`，所以请求方会收到一个错误回复 |
| <span id="CHO_NATS_STREAM_NOT_FOUND">`CHO_NATS_STREAM_NOT_FOUND`</span> | `jetstream.streams` 中指明的某个流无法读取，或者无法连接 JetStream。适配器不会创建流 | 启动 |
| <span id="CHO_NATS_SUBSCRIPTION_FAILED">`CHO_NATS_SUBSCRIPTION_FAILED`</span> | 某个订阅或 JetStream 消费者失败了，或者自行结束了 | 运行期。应用停止接收，错误到达 `onFatal` |

## @chojs/cli {#chojs-cli}

`cho` 工具把错误打印为 `Error:` 加消息，并以 `1` 退出。它不打印代码：代码是工具在内部匹配的东西，也是其规范中指明的东西。被取消的问题（[`CHO_PROMPT_CANCELLED`](#CHO_PROMPT_CANCELLED)）会打印 `Cancelled.` 并以 `130` 退出。[用 chō CLI 创建工作区](/zh/guide/create-workspace) · [添加并运行工作区项目](/zh/guide/workspace-projects)

| 代码 | 出了什么问题 | 何时抛出 |
| --- | --- | --- |
| <span id="CHO_CLI_INVALID_CONFIG">`CHO_CLI_INVALID_CONFIG`</span> | `cho.json` 不是 JSON，含有未知或错误的字段，或者指明的入口不是文件。消息会指出该字段 | `cho add`、`cho serve`、`cho generate` |
| <span id="CHO_CLI_INVALID_MANIFEST">`CHO_CLI_INVALID_MANIFEST`</span> | 工作区根目录的 `package.json` 缺失、不是 JSON，或者没有工具可用的 `name` 或 `workspaces` | `cho add` |
| <span id="CHO_CLI_INVALID_NAME">`CHO_CLI_INVALID_NAME`</span> | 工作区、项目或生成部件的名称不符合其规则 | `cho new`、`cho add`、`cho generate` |
| <span id="CHO_CLI_INVALID_OPTION">`CHO_CLI_INVALID_OPTION`</span> | 命令没有的标志，不属于其标志可选值的值，多出的一个词，或者不是项目内文件夹的 `--path` | 每个命令，在读取其参数时 |
| <span id="CHO_CLI_NO_WORKSPACE">`CHO_CLI_NO_WORKSPACE`</span> | 当前文件夹及其上级文件夹中都没有 `cho.json` | `cho add`、`cho serve`、`cho generate` |
| <span id="CHO_CLI_NOT_AN_APPLICATION">`CHO_CLI_NOT_AN_APPLICATION`</span> | 该项目是一个库：它不能运行，也不会在其中生成部件 | `cho serve`、`cho generate` |
| <span id="CHO_CLI_NOT_INSTALLED">`CHO_CLI_NOT_INSTALLED`</span> | 工作区有 `package.json` 却没有 `node_modules`：包尚未安装 | `cho serve` |
| <span id="CHO_CLI_NOT_STARTED">`CHO_CLI_NOT_STARTED`</span> | 运行时的程序无法启动，通常是因为没有安装 | `cho serve` |
| <span id="CHO_CLI_PROJECT_EXISTS">`CHO_CLI_PROJECT_EXISTS`</span> | 工作区中已有同名项目 | `cho add` |
| <span id="CHO_CLI_TARGET_EXISTS">`CHO_CLI_TARGET_EXISTS`</span> | 要创建的文件夹或文件已经存在：工作区或项目的文件夹，部件的文件。不会写入任何内容 | `cho new`、`cho add`、`cho generate` |
| <span id="CHO_CLI_UNKNOWN_PROJECT">`CHO_CLI_UNKNOWN_PROJECT`</span> | 工作区中没有该名称的项目，或者没有给出名称，也无从判断指的是哪个项目 | `cho serve`、`cho generate` |
| <span id="CHO_CLI_WRITE_FAILED">`CHO_CLI_WRITE_FAILED`</span> | 文件无法写入。`cause` 说明原因。在此之前写入的内容会被撤销 | `cho new`、`cho add`、`cho generate` |
