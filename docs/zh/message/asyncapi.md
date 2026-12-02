---
description: "为 chō 消息应用的主题提供 AsyncAPI 3.0 文档和页面，它们由 @Subscribe、@Args、@Doc 和契约生成。"
cover:
  src: /social/asyncapi.png
  alt: chō 现已支持 AsyncAPI 3.0。发布你的消息契约。
---


# 为消息消费者发布 AsyncAPI 文档

`@chojs/asyncapi` 把消息应用的订阅转换为 AsyncAPI 3.0.0 文档。消费方团队可以在浏览器中查阅某个主题及其负载、标头和回复。文档来自消息图，所以你可以在连接 Kafka 或 NATS 之前就发布它。

## 提供主题目录 {#serve-a-topic-catalog}

在[为你的运行时配置好的项目](/zh/guide/getting-started)中，添加这三个包。文档由 Web 应用提供，所以 `@chojs/web` 是其中之一。

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message jsr:@chojs/asyncapi
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

:::

在这个例子中，图书馆记录一本书的归还。处理函数声明它读取的字段和标头，并为它的操作起一个对客户端稳定的名称。把文件保存为 `catalog.ts`。

<<< @/examples/message/asyncapi.ts

1. `@Subscribe("returned")` 在 `books` 之下建立一个通道。`@Args` 声明生成器能够描述的负载字段和标头。
2. 控制器上的 `@Doc` 按标签对操作分组。方法级的 `operationId` 给这个操作一个稳定的标识符，与 TypeScript 方法名无关。
3. `ChoMessage.from(web.injector)` 构建消息图。`asyncApi(web, messages, …)` 读取这个图，并把目录挂载到 HTTP 应用上。
4. `serve` 暴露已挂载的页面。生成这个目录只需要声明和一个 Web 端点，所以这个例子不需要消息代理就能运行。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env catalog.ts
```

```sh [Node.js]
npx tsx catalog.ts
```

```sh [Bun]
bun run catalog.ts
```

:::

```text
Catalog on http://localhost:3000/asyncapi
```

打开 `http://localhost:3000/asyncapi`，找到 **Record a returned copy**。这个操作在 `books.returned` 上接收。它的消息描述了一个带有 `copyId` 属性和 `branch` 标头的对象。JSON 文档位于 `/asyncapi/asyncapi.json`。用 Ctrl+C 停止服务器。在 Deno 上，`--allow-net` 允许监听，`--allow-env` 让 chō 读取它的两个调试变量，而不弹出权限提示。

在两个应用都创建之后、`serve` **之前**调用 `asyncApi`。它在那一刻生成文档，只生成一次，有错误也在那里抛出，早于服务器启动。如果调用得更晚，Hono 和 Fastify 适配器会拒绝这些路由。

如果应用还要消费实时消息，就把消息代理的链接器交给 `ChoMessage.from`，并在 `serve` 之后启动消费者。[在 HTTP 和消息之间共享存储](/zh/message/with-web#run-a-listener-and-a-consumer-together) 给出了这样的入口及其关闭顺序。只处理消息的应用则专门为文档创建一个 `ChoWeb`。

## 描述线上格式 {#describe-the-wire-format}

| 处理函数声明的内容 | 读者看到的内容 |
| --- | --- |
| `@Subscribe("returned")` | 在完整限定的主题上的一个接收操作，主题包含消息应用的前缀。 |
| `Value(schema)` 或 `Value("copyId", schema)` | 一个 JSON 负载，或对象负载中的一个具名属性。仅凭具名读取器无法确定哪些字段是必需的。 |
| `Header("branch")`、`Header(schema)`、`Key(schema)` | 一个具名标头、一个标头对象，或 `x-key` 扩展下的消息键。 |
| `@Subscribe(contract)` | 来自[共享契约](/zh/message/contracts)的请求和回复模式。回复有自己的通道，其地址为 null，因为目的地由请求方提供。 |

直接读取上下文或使用自定义参数读取器的处理函数，不会从这些读取中推断出负载。

## 补充代码无法表达的内容 {#add-what-the-code-cannot-tell}

[`@Doc`](/api/message#symbol-Doc) 来自 `@chojs/message`，可以放在处理函数、控制器或功能模块上。

| 选项 | 用于 | 在文档中 |
| --- | --- | --- |
| `summary` | 处理函数 | 操作的摘要 |
| `description` | 处理函数 | 操作的描述。Markdown 按原样显示 |
| `reply` | 处理函数 | 它的回复：`{ description, schema }`。契约的处理函数已经有契约的模式 |
| `operationId` | 处理函数 | 它的键。默认是控制器加方法，即 `Returns.record`。键是唯一的 |
| `tags` | 处理函数、控制器、功能模块 | 其下各操作的标签。它们会叠加。默认是控制器的名称，去掉 `Controller` 后缀 |
| `hidden` | 处理函数、控制器、功能模块 | `true` 使其下的操作不出现在文档中。它只改变文档 |

图描述的是应用接收什么。用 `sends` 记录传出的消息：应用发送的契约，以你想要的操作 ID 为键。其他选项描述整个应用。

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  id: "urn:example:library:events",
  externalDocs: { url: "https://library.example/handbook" },
  tags: { circulation: "Loans, returns and reminders" },
  sends: { remindBorrower: ReminderDue },
  servers: {
    production: { host: "broker.example.com:9092", protocol: "kafka" },
  },
});
```

| 选项 | 默认值 | 含义 |
| --- | --- | --- |
| `info` | 必填 | Info 对象。`title` 和 `version` 是必填的 |
| `route` | `"asyncapi"` | 页面和文档的基础路由 |
| `ui` | 包自带的页面 | 一个生成你自己页面的函数，或用 `false` 表示不要页面 |
| `middlewares` | 无 | 用于这两个路由的 `@chojs/web` 中间件函数 |
| `servers` | 无 | 按名称列出的消息代理。每个都有 `host` 和 `protocol` |
| `tags` | 无 | 按名称给出的标签描述 |
| `sends` | 无 | 应用发送的契约，按操作 ID 列出 |
| `id` | 无 | 应用的标识符，一个 URI |
| `externalDocs` | 无 | 指向更多文档的链接：`{ url, description? }` |
| `toJsonSchema` | 无 | 为自身没有 JSON Schema 的校验器提供的转换 |

请求和回复的模式描述的都是校验器的**输入**，采用 JSON Schema draft-07。Standard JSON Schema 校验器自带转换。对于其他校验器，请提供 `toJsonSchema(validator, io)`。缺少转换时，那一部分不会出现在文档中，并在 `cho:asyncapi` 中记录一行日志。共享的定义会移入 `components.schemas`。

这个包有两个错误码，`asyncApi` 被调用时都可能抛出。`CHO_ASYNCAPI_INVALID_OPTION` 表示某个选项缺失或错误，例如 `info` 没有 `version`。`CHO_ASYNCAPI_DUPLICATE_OPERATION_ID` 表示两个操作使用了同一个键，例如 `sends` 中某一项的名称与某个处理函数的 `operationId` 相同。不存在的选项是 `CHO_CORE_UNKNOWN_OPTION`。

## 选择发布方式 {#choose-how-to-publish}

**私有目录。** 这两个路由是挂载的，而不是声明的。它们位于 Web 应用的前缀之外，Web 应用的中间件不会对它们运行。在 `middlewares` 中给它们自己的中间件，在 `route` 中给它们另一个地址。

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

const staffOnly: ChoWebMiddlewareFn = async (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") {
    return new Response(null, { status: 403 });
  }
  return await next();
};

asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  route: "internal/events",
  middlewares: [staffOnly],
});
```

这样页面位于 `/internal/events`，文档位于 `/internal/events/asyncapi.json`，没有该标头时两者都返回 `403`。如果某个部署中不需要文档，就不要在那里调用 `asyncApi`。

**只要 JSON，或使用自己的页面。** 设置 `ui: false`，只提供 `<route>/asyncapi.json`。默认的 HTML 页面内含自己的样式，不使用客户端 JavaScript 或外部资源。`ui` 中的函数返回另一个页面的 HTML。它接收文档、JSON 的 URL 和标题。

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  ui: ({ url, title }) =>
    `<!doctype html><title>${title}</title><a href="${url}">${title}</a>`,
});
```

**静态文件。** 单独使用 `asyncApiDocument` 和 `docsPage`。每次生成文档的调用都返回一个新的普通对象。

```ts
import { asyncApiDocument, docsPage } from "@chojs/asyncapi";

const spec = asyncApiDocument(messages, { info: { title: "Library events", version: "1.0" } });
const json = JSON.stringify(spec, null, 2);
const html = docsPage(spec, { url: "./asyncapi.json" });
// Write json and html to adjacent files when publishing a static catalog.
```

导出列在 [`@chojs/asyncapi` API](/api/asyncapi) 中。同一个应用的 HTTP 路由，请参阅 [发布 OpenAPI 文档](/zh/web/openapi)：两份目录并列存在。
