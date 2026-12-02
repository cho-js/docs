---
description: "把 NestJS 功能逐条路由地迁移到 chō：控制器、提供者、模块、请求管线和传输层。"
---

# 从 NestJS 迁移到 chō

从一个公开的操作开始。迁移实现时，保持它的 URL、输入、成功响应和失败行为不变。已经接受普通值并返回普通值的领域服务，是很好的第一个候选。大部分转换工作发生在控制器、依赖声明和进程入口上。

## 第一次移植之前先盘点功能 {#inventory-the-feature-before-the-first-port}

按可以独立路由的切片来工作。对于一个图书馆应用，第一个切片可以是一个读取端点。一次迁移整个 `BooksModule`，会连带迁移写入、权限，以及依赖其提供者的每个消费者。

- <label><input type="checkbox"> 选定第一个操作、它的负责人，以及一个可以把它切回 Nest 应用的路由开关。</label>
- <label><input type="checkbox"> 采集一次真实的成功响应和每一种公开的失败。对于 HTTP，记录方法、路径、前缀、版本、状态、响应头和响应体。对于消息，记录 subject、精确的字节、消息头、键、回复信封和超时。</label>
- <label><input type="checkbox"> 沿着处理函数的构造函数依赖，找到声明它们的模块。标出必须共享的资源、每个请求的数据、动态配置和初始化钩子。</label>
- <label><input type="checkbox"> 列出挂在功能之外的行为。包括全局管道、过滤器、守卫、拦截器、序列化、中间件和宿主插件。</label>
- <label><input type="checkbox"> 为这个切片选择运行时和适配器。切换期间，让两个部署都能访问现有的存储和上游契约。</label> [搭建 chō 项目](/zh/guide/getting-started) · [选择 HTTP 适配器](/zh/adapters/)

## 在不改变调用方的情况下移植一次查询 {#port-a-lookup-without-changing-the-caller}

现有的 NestJS 端点对 `GET /books/42` 返回 `{"id":"42","shelf":"B2"}`。对于未知的 ID，它返回 HTTP 404 和 `{"error":"Unknown book"}`。两种响应都是客户端契约的一部分。

```ts
import { Controller, Get, Injectable, Module, NotFoundException, Param } from "@nestjs/common";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller("books")
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  find(@Param("id") id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) throw new NotFoundException({ error: "Unknown book" });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}
```

在 chō 中，路由在方法上声明它的参数读取器。控制器按构造函数的顺序声明它的依赖。这适用于标准的 TypeScript 装饰器，并在启动时把实际的查找键交给注入器。catalog 的方法本身保持不变。[NestJS 控制器](https://docs.nestjs.com/controllers) · [配置装饰器](/zh/guide/decorators)

```ts
import {
  Args, ChoWeb, Controller, Get, Injectable, Module, Param,
} from "@chojs/web";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) return Response.json({ error: "Unknown book" }, { status: 404 });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

按一次查询使用它们的顺序，阅读这些改动过的声明。

1. `providers: [Catalog]` 注册 catalog 类。控制器声明 `dependencies: [Catalog]`，这样注入器会把 catalog 实例传给它的构造函数。TypeScript 在运行时会擦除参数类型。
2. `route: "books"` 和 `@Get(":id")` 保留了公开路径。`@Args(Param("id"))` 把参数读取器移到方法上。有多个读取器时，按参数顺序列出它们。
3. `shelf(id)` 留在领域服务中。从 `find` 返回一个对象，会产生成功的 JSON 响应。显式的 `Response.json` 同时提供原有的失败响应体和状态。
4. `createApp` 导出一个工厂，这样启动器和本地的契约检查可以各自创建并关闭自己的实例。

`ChoWeb.create` 准备一个带有 Fetch 处理函数的应用。可以直接把 `Request` 传给 `app.handler`，在服务器进程中把应用传给 `serve`，或者把处理函数导出为 Worker 的 fetch 入口。如果旧的引导代码设置了全局前缀，创建时提供 `{ prefix: "api" }`。对于写入端点，用 `Response.json(value, { status: 201 })` 显式设置所需的 `201`。Nest 默认的 POST 状态与 chō 普通 JSON 结果的状态不同。[设置响应状态、响应体和响应头](/zh/web/responses) · [在你的平台上运行 chō](/zh/guide/runtimes)

## 迁移依赖绑定和生存期 {#move-dependency-bindings-and-lifetimes}

两个框架都把功能组织成带有 imports、providers 和 exports 的模块。把**拥有**某个服务的模块迁移过来，并把它的令牌导出给使用它的模块。chō 用类或显式共享的令牌作为查找键。两边要导入同一个令牌对象。[NestJS 模块](https://docs.nestjs.com/modules) · [跨模块共享提供者](/zh/di/modules)

| 现有的 NestJS 绑定 | chō 的声明 |
| --- | --- |
| 类提供者 | 把类列在 `providers` 中。用 `@Injectable([A, B])` 声明它的构造函数输入 |
| `{ provide: T, useValue: value }` | `provider({ provide: T, factory: () => value })` |
| 带 `inject: [Config]` 的 `useFactory` | `provider({ provide: T, deps: [Config], factory: config => makeClient(config) })` |
| `useExisting: Client` | 注册 `Client`，然后用 `provider({ provide: T, deps: [Client], factory: client => client })` 为它取别名 |
| `useClass: Client` | 在令牌的工厂中构造实现，并在 `deps` 中声明它的输入。当两个令牌应解析为同一个实例时，使用别名 |
| `forRoot(options)` 这样的动态模块 | 通过 `configure(Module, { providers: [...] })` 绑定设置令牌，并导入返回的模块常量 |
| `exports: [SharedModule]`，即重新导出整个被导入的模块 | 不支持：启动时以 `CHO_CORE_INVALID_EXPORT` 失败。改为列出令牌，如 `exports: [Catalog]`。模块可以重新导出它导入的任何令牌 |
| 字符串令牌，`@Inject("CONFIG")` | 字符串不是令牌。用 `token<Config>("config")` 创建一个，导出它，并在两边导入这个对象 |
| `@Optional()` | 每个依赖都是必需的。改为给该令牌提供一个默认值 |
| `@Global()` 模块 | 没有全局作用域。在注入其导出内容的每个地方导入该模块 |

每个 chō 注入器为每个提供者声明缓存一个结果。把 Nest 中请求作用域的数据（例如当前用户）移到本次调用的 `ctx.state` 中，并把它传给服务方法。如果每次操作需要一个新对象，就注入一个工厂函数，并在那个边界处调用它。连接池和共享客户端仍由注入器拥有。[NestJS 自定义提供者](https://docs.nestjs.com/fundamentals/custom-providers) · [提供值、类、别名或工厂](/zh/di/recipes/bindings) · [共享实例或每次操作创建一个](/zh/di/recipes/lifetimes) · [为应用配置库模块](/zh/di/configured-modules)

### 移植配置和启动钩子 {#port-configuration-and-startup-hooks}

如果 Nest 的 `ConfigService` 是在数据库工厂中解析的，就在拥有该连接的模块中引入一个设置令牌。在设置的工厂中读取并校验环境。把这个令牌列在连接提供者的 `deps` 中。它的异步工厂可以等待连接就绪后再返回。这样消费者收到的就是一个已就绪的连接。对于由多个调用方配置的库，只创建一次配置好的模块，并在必须共享实例的每个地方导入同一个模块常量。[跨运行时读取配置](/zh/guide/environment) · [为应用配置库模块](/zh/di/configured-modules)

把 `onModuleInit` 或 `onApplicationBootstrap` 中的工作移到它所依赖的边界。资源的获取属于拥有它的提供者的工厂。需要整个应用初始化完成的任务，属于创建之后的启动器。消息消费者在它的 `start()` 完成后就绪。对于注入器拥有的资源，在工厂返回的值上实现释放。如果资源由启动器拥有，就在那里关闭它。[Nest 生命周期事件](https://docs.nestjs.com/fundamentals/lifecycle-events) · [依赖的初始化与释放](/zh/di/lifecycle)

- <label><input type="checkbox"> 为接口和配置值提供稳定的、共享的令牌对象。核对 `deps` 和构造函数依赖的顺序。</label>
- <label><input type="checkbox"> 用显式的 imports 和 exports 取代隐式或全局的提供者可见性。如果两个模块相互依赖，把共享的依赖抽取到只有一个所有者的第三个模块中。</label>
- <label><input type="checkbox"> 把请求作用域的字段移到上下文或显式参数中。对于有意为之的瞬态行为，用一个在调用处创建新值的工厂来保留它。</label> [Nest 注入作用域](https://docs.nestjs.com/fundamentals/injection-scopes) · [共享实例或每次操作创建一个](/zh/di/recipes/lifetimes)
- <label><input type="checkbox"> 明确在启动失败和关闭时，由谁排空入口流量，由谁释放每个连接池、客户端或后台任务。</label>

## 按行为转换请求管线 {#translate-the-request-pipeline-by-behavior}

| 现有路由中的 NestJS 特性 | 该行为在 chō 中的位置 |
| --- | --- |
| `@Body()`、`@Query()`、`@Param()` | 按方法参数的顺序把读取器放进 `@Args(...)`。要读取原始的 Fetch 输入，使用 `ctx.req` |
| DTO 加校验或转换管道 | 在读取器上放一个模式（schema），并应用 `@Middlewares(validate())`。处理函数收到模式（schema）的输出。把白名单、类型强制转换和未知字段的规则写进模式（schema） |
| 守卫 | 中间件可以检查请求，并在调用 `next()` 之前返回 `401` 或 `403` 响应。把已认证的主体放进请求状态 |
| 拦截器 | 在中间件中 await `next()`，以观察耗时、响应头或下游的响应。返回 JSON 时，在处理函数中映射特定的公开表示 |
| 异常过滤器 | 在所属的作用域中应用 `@Catch`，或设置应用的 `onError`。返回客户端期望的状态、响应头和响应体 |
| Express/Fastify 对 request 或 reply 的扩展 | 可移植的处理函数使用 Fetch API。当特性依赖原生插件时，选择特定的适配器并读取 `ctx.native` |

例如，用 `Query("page", schema)` 上的模式（schema）取代数字查询管道。要决定字段缺失意味着什么、`"02"` 是否有效，以及调用方收到怎样的错误响应体。chō 默认的校验响应包含参数来源和规范化后的问题。用 `onInvalid` 保留现有的响应信封。[校验并转换输入](/zh/web/validation) · [围绕路由运行中间件](/zh/web/middlewares) · [把路由失败转换为 HTTP 响应](/zh/web/error-handling)

### 让校验失败走通新的管线 {#carry-a-validation-failure-through-the-new-pipeline}

本例中的 NestJS 管道接受正整数的副本数量，并以 HTTP 422 和固定的 JSON 响应体拒绝无效输入。这个 chō 端点保留了该行为和 201 创建状态。把控制器加到拥有该功能的模块的 `controllers` 列表中。

```ts
import { Args, Body, Controller, Middlewares, Post, validate } from "@chojs/web";

const copies = {
  parse(value: unknown): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
      throw new Error("Expected a positive copy count");
    }
    return value;
  },
};

@Controller({ route: "shipments" })
class Shipments {
  @Post("")
  @Middlewares(validate({
    onInvalid: () => Response.json({ error: "Invalid copies" }, { status: 422 }),
  }))
  @Args(Body("copies", copies))
  receive(count: number) {
    return Response.json({ accepted: count }, { status: 201 });
  }
}
```

`@Args` 选取 JSON 请求体中的 `copies` 属性。`validate()` 在调用 `receive` 之前应用解析器。`"2"` 这样的字符串通不过数值检查。`onInvalid` 的响应保留了原有的错误信封。对于 `{"copies":2}`，方法收到该数值，并显式设置成功状态。请求体为 `{"copies":2}` 的 `POST /shipments` 返回 `201 {"accepted":2}`，请求体为 `{"copies":"2"}` 时返回 `422 {"error":"Invalid copies"}`。如果旧的 DTO 还会拒绝未知属性，就把校验器挂到 `Body(schema)` 上，让它看到整个对象。[校验并转换输入](/zh/web/validation)

- <label><input type="checkbox"> 重现认证、授权和输入解析的顺序。检查当一个请求既未授权又格式错误时，哪个响应胜出。</label>
- <label><input type="checkbox"> 逐条路由检查自动序列化、重定向、cookie、状态码和响应头。凡是旧客户端依赖的地方，都显式设置它们。</label>
- <label><input type="checkbox"> 把未匹配请求和预检请求所需的中间件放在路由器级别。只导入功能模块的根模块不会包裹它们的路由。</label> [内置中间件（`@chojs/vendor-cho`）](/zh/adapters/middlewares)

## 最后迁移宿主和传输层 {#move-the-host-and-transport-last}

Nest 的 HTTP 应用通常通过 `NestFactory` 在 Node.js 上启动。chō 提供 Web、Command 和 Message 三种入口，它们共用一套模块和 DI 模型。它的四个官方运行时是 Node.js、Deno、Bun 和 Cloudflare Workers。为每个入口选择兼容的宿主。Fastify 使用 Node.js，而基于 Fetch 的内置路由器和 Hono 路由器也可以服务 Workers。关闭时，先排空监听器，再关闭 chō 应用，使它的注入器可以释放自己初始化的资源。[选择 HTTP 适配器](/zh/adapters/) · [在释放资源之前排空 HTTP 请求](/zh/recipes/shutdown)

对于 Nest 的事件处理函数，先移植领域工作，再用 `@Subscribe` 声明新的订阅。对于请求/回复，定义一个共享的契约，并选择支持回复的传输层，例如 Core NATS。保留生产者实际使用的 subject、编码、消息头、确认策略和重试预期。chō 的类型化契约使用 JSON，并不意味着与现有的 Nest 传输信封兼容。Kafka 以 Node.js 为目标，在 Deno 和 Bun 上的兼容性经过了消息代理测试。[消息契约](/zh/message/contracts) · [NATS](/zh/message/nats) · [Kafka](/zh/message/kafka)

### 转换 Nest 微服务模式 {#translate-nest-microservice-patterns}

| 现有的边界 | chō 中的对应物 | 兼容性决策 |
| --- | --- | --- |
| `@EventPattern` 和 `ClientProxy.emit` | `@Subscribe` 加一个发布者 | 选择一个字面量主题。如果 Nest 的模式是一个对象，要定义现有生产者如何寻址它。保留事件 ID、键和负载格式 |
| `@MessagePattern` 和 `ClientProxy.send` | 一个共享的 `contract`、`@Subscribe(contract)`，以及 Core NATS 上的 `client.request` | 约定单个 JSON 回复和公开的错误码。如果旧的处理函数以流的方式返回多个 Observable 值，在调用方采用其他协议之前保留旧端点 |
| 原生上下文或自定义序列化器 | 在特定于适配器的边界中读取 `ctx.native`，或用自定义适配器转换 | 采集一次真实的旧请求和回复。显式映射消息头、负载、关联标识和状态 |
| Kafka 请求/回复，或没有随附 chō 适配器的传输层 | 保留一个桥接、[编写一个适配器](/zh/message/adapters)，或把调用方和服务一起迁移 | chō 的 Kafka 发送器发布的是事件。需要直接应答的服务可以使用 Core NATS |

Nest 为事件发布和请求/响应配备了不同的客户端 API。chō 的事件处理函数可以返回一个值，即使所在的传输层会丢弃它。移植任何一方之前，先把调用方的预期明确下来。[Nest 微服务](https://docs.nestjs.com/microservices/basics) · [比较投递和回复的支持情况](/zh/message/transports)

- <label><input type="checkbox"> 在两端设置主题和部署前缀。对于契约订阅，在必须运行请求模式（schema）的地方启用 `validate()`。</label>
- <label><input type="checkbox"> 选定组名或持久名称、重放位置、并发度和重试目的地。复用一个组，会把工作分摊给新旧消费者。新建一个组，则可能重复执行保留历史中的副作用。</label>
- <label><input type="checkbox"> 用旧的生产者测试新的消费者；对于请求，用旧的调用方分别测试成功和失败的回复。在传输层支持的情况下，覆盖无应答者、超时、重复和重新投递的情形。</label>
- <label><input type="checkbox"> 切换期间，为每个副作用指定唯一的所有者。对于 HTTP 与消息混合的应用，用 `ChoMessage.from(web.injector)` 共享注入器，并在关闭作为所有者的 Web 应用之前排空消费者。</label> [在 HTTP 和消息之间共享存储](/zh/message/with-web)

### 迁移定时任务、CLI 作业和生成的文档 {#move-scheduled-work-cli-jobs-and-generated-documentation}

如果应用用 Nest 的独立上下文做批处理，就把参数解析和退出状态放进一个 chō 命令控制器。让它的领域服务仍然可以从 HTTP 或消息调用。把定时器、cron 或队列消费者注册到它们实际的调度器上，并把关闭的责任交给该资源的所有者。对于现有的 Swagger 客户端，在发布替代文档之前，比较 OpenAPI 的路径、操作 ID、请求模式（schema）和响应模式（schema）。消息一侧的契约使用 AsyncAPI。[命令如何运行](/zh/command/) · [发布 OpenAPI 文档](/zh/web/openapi) · [为消息消费者发布 AsyncAPI 文档](/zh/message/asyncapi)

## 一次交接一条路由 {#hand-off-one-route-at-a-time}

对于 catalog 示例，分别针对 `/books/42` 和一个不存在的 ID，比较状态、内容类型和 JSON 响应体。如果原路由会处理未授权的请求和无效输入，也把它们包括进来。对于写入，还要比较副作用和 `Location` 等响应头。迁移后的功能在可观察的行为上一致之后，再把流量路由给它，然后迁移下一个导入 catalog 的功能。[在内存中测试 HTTP 应用](/zh/web/testing)

在一个安装了 `@chojs/web` 的项目中，把上面的 chō 查询保存为 `library.ts`，并把下面的脚本作为 `check.ts` 保存在它旁边。它不打开端口就能检查公开的结果。同样的两条预期也可以用于正在运行的 Nest 端点的响应。

```ts
import assert from "node:assert/strict";
import { createApp } from "./library.ts";

const app = await createApp();
try {
  for (const [id, status, body] of [
    ["42", 200, { id: "42", shelf: "B2" }],
    ["99", 404, { error: "Unknown book" }],
  ] as const) {
    const res = await app.handler(new Request("http://library/books/" + id));
    assert.equal(res.status, status);
    assert.match(res.headers.get("content-type") ?? "", /^application\/json\b/);
    assert.deepEqual(await res.json(), body);
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

两行都匹配时，脚本不打印任何内容，并以状态 0 退出。不匹配时，它以一个 `AssertionError` 结束，其中显示预期值和实际值。在 Deno 上，`--allow-env` 让 chō 读取它的调试变量 `CHO_DEBUG` 和 `CHO_DEBUGLOG`。没有这个标志时，Deno 会停下来请求该权限。

每一行检查现有 HTTP 契约的一部分。传入 Fetch 请求会走一遍路由和序列化。先检查状态再解析响应体，可以把找不到书与一个成功返回的 JSON 错误负载区分开。在 `finally` 中关闭，也能在检查失败时释放已初始化的资源。

### 切换检查清单 {#cutover-checklist}

- <label><input type="checkbox"> 用所属 chō 应用的 `create` 上的 `overrides` 取代 Nest 测试模块的覆盖。针对相同的测试数据，比较公开的输出和写入。</label>
- <label><input type="checkbox"> 让这个切片通过它实际的监听器或消息代理运行。确认就绪状态、优雅关闭，以及进行中的请求或投递的行为。</label>
- <label><input type="checkbox"> 有计划地切换选定的路由或消费者。把响应码、延迟、重试次数和存储的结果与移植前采集的基线进行比较。</label>
- <label><input type="checkbox"> 保留 Nest 的路由或 worker 以便回滚。对于消费者，在恢复旧的 worker 之前先排空当前活动的 worker，并使用兼容的检查点和负载格式。</label>
- <label><input type="checkbox"> 只有在所有调用方都已迁移、回滚窗口已关闭之后，才移除旧的注册、全局钩子和不再使用的 Nest 包。只要还有 Nest 代码依赖装饰器元数据设置，就保留这些设置。</label>
