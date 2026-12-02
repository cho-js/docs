---
description: "比较 chō Web 应用可用的内置路由器、Hono 和 Fastify，并选择传给 ChoWeb.create 的链接器。"
---

# 选择 HTTP 适配器

chō Web 应用会把每条路由编译成一个函数，这个函数运行该路由的中间件、处理函数和错误处理函数。把这些函数与传入的请求连接起来的东西，用三个词来称呼：

- **路由器**（router）把请求的动词和路径匹配到一条路由。`@chojs/web` 内置了一个，即 `ChoRouter`。Hono 和 Fastify 可以取代它。
- **链接器**（linker）是你传给 `ChoWeb.create` 的 `linker` 选项的对象。它把编译好的路由注册到路由器上：`ChoLinker` 注册到内置路由器，`HonoLinker` 注册到 Hono，`FastifyLinker` 注册到 Fastify。
- **适配器**（adapter）是为某个 HTTP 库提供链接器的包：`@chojs/vendor-hono` 和 `@chojs/vendor-fastify`。内置路由器不需要适配器。

根据接收请求的环境和应用需要的原生集成来选择链接器。

## 比较各适配器 {#compare-the-adapters}

| 使用场景 | 链接器 | 运行环境 | 在哪里提供服务 |
| --- | --- | --- | --- |
| 基于 Fetch 的服务，不使用 HTTP 库 | 内置的 `ChoLinker`，即默认值 | 带有 `URLPattern` 的运行时：Deno、Node.js 24、Bun 1.3.4、Cloudflare Workers | `serve(app)`，或 Worker 的 `fetch` 入口 |
| Hono 中间件、Hono 的上下文，或没有 `URLPattern` 的宿主环境 | `HonoLinker` | Deno、Node.js、Bun 和边缘运行时 | `serve(app)`，或 Worker 的 `fetch` 入口 |
| 使用 Fastify 插件和钩子的 Node.js 服务 | `FastifyLinker` | 仅 Node.js | `app.linked.instance.listen(...)` |

## 行为 {#behavior}

链接器收到的每条路由都带有完整的路径和方法。依赖注入、参数求值、校验、响应转换和路由级错误已经由 chō 处理，所以这些在三者上都相同。路由器决定哪条路由匹配，以及没有路由匹配时发送什么。

| 行为 | 内置 | Hono | Fastify |
| --- | --- | --- | --- |
| 静态路径与参数化路径相互竞争 | 先声明者优先 | 先声明者优先 | 静态路径优先 |
| `ctx.native` | `undefined` | Hono 的 `Context` | Fastify 的 request 和 reply |
| 自定义未匹配时的响应 | `notFound` 选项 | `hono.notFound` | `setNotFoundHandler` |
| 无法解码的路径参数（`/books/%`） | `400` | 按发送时的原样传递 | `400` |
| 既没有 `@Catch` 也没有 `onError` 的错误 | 用 `console.error` 记录，`500` | Hono 的错误处理函数：记录，`500` | Fastify 的错误处理函数：`500` |
| 作用于每个请求（包括未匹配的请求）的中间件 | `ChoLinker` 的 `middlewares` 选项 | `hono.use(...)` | 实例上的插件和钩子 |
| 在内存中测试请求 | `app.handler` | `app.handler` | `app.handler` 或 `inject` |
| 通过网络传输流 | Fetch 处理函数 | Fetch 处理函数 | Fastify 原生监听器 |
| `@Ws` 路由 | 支持 | 支持 | 创建时被拒绝 |
| 何时可以挂载路由（`app.mount`、`openApi`、`devRoutes`） | 任何时候，处理过请求之后也可以 | 第一个请求之前 | `ready()`、`listen()` 或第一个注入的请求之前 |

在这三者上，都应把字面量路由放在参数路由之前；如果想保留选择宿主环境的余地，就在控制器中使用 Web API。在 Cloudflare Workers 上，内置路由器和 Hono 都在 chō 的 `workerd` 测试套件中运行。[在 Cloudflare Workers 上提供 HTTP 应用](/zh/guide/cloudflare-workers) · [运行时兼容性](/zh/reference/compatibility)

## 接下来阅读 {#read-next}

- [配置内置路由器](/zh/adapters/cho)：未找到时的响应和路由器中间件。
- [内置中间件（`@chojs/vendor-cho`）](/zh/adapters/middlewares)：CORS、请求体大小限制、身份验证等，用于内置路由器，也用于任何链接器上的路由。
- [用 Hono 提供 chō 路由](/zh/adapters/hono)
- [用 Fastify 提供 chō 路由](/zh/adapters/fastify)
- [实现 HTTP 链接器](/zh/adapters/custom)：把路由注册到另一个路由器上。

## 试一试：一个请求，两个路由器 {#try-it-one-request-two-routers}

安装 `@chojs/vendor-hono` 之后（命令见 [用 Hono 提供 chō 路由](/zh/adapters/hono)），把下面的代码保存为 `compare.ts`，放在 [以 JSON 返回一本书](/zh/web/quick-start) 的 `app.ts` 旁边。它把应用创建两次，并向每个处理函数发送相同的三个请求。

```ts
import { ChoWeb } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const builtIn = await ChoWeb.create(Library, { prefix: "api" });
const onHono = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });

for (const path of ["/api/books/42", "/api/books/%", "/nowhere"]) {
  const line = [path];
  for (const app of [builtIn, onHono]) {
    const response = await app.handler(new Request("http://library" + path));
    line.push(response.status + " " + await response.text());
  }
  console.log(line.join(" | "));
}
await builtIn.close();
await onHono.close();
```

::: code-group

```sh [Deno]
deno run --allow-env compare.ts
```

```sh [Node.js]
npx tsx compare.ts
```

```sh [Bun]
bun run compare.ts
```

:::

```text
/api/books/42 | 200 {"id":"42","title":"The Odyssey"} | 200 {"id":"42","title":"The Odyssey"}
/api/books/% | 400 {"error":"The path parameter \"id\" cannot be decoded"} | 200 {"id":"%","title":"The Odyssey"}
/nowhere | 404 Not Found | 404 404 Not Found
```

匹配到的路由在两者上的响应相同。表格中与路由器有关的两行体现在另外两行输出里：格式错误的参数，以及未匹配时的响应。
