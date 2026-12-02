---
description: "在 Node.js 上用 FastifyLinker 把 chō Web 应用的路由注册到 Fastify，并使用 Fastify 的插件、钩子和原生监听器。"
---

# 用 Fastify 提供 chō 路由

当服务依赖 Fastify 的插件、钩子或原生服务器时，使用 Fastify。`@chojs/vendor-fastify` 是**适配器**：这个包提供 [`FastifyLinker`](/api/vendor-fastify#symbol-FastifyLinker)，即把 chō 编译好的路由注册到 Fastify 应用上的链接器。之后由 Fastify 负责匹配并持有 HTTP 服务器。处理函数、中间件、错误处理函数和响应转换仍然是 chō 的。

**这个适配器只在 Node.js 上运行。** 在 Deno、Bun 和边缘运行时上，请使用[内置路由器](/zh/adapters/cho)或 [Hono](/zh/adapters/hono)。

## 安装 {#install}

本页基于 [以 JSON 返回一本书](/zh/web/quick-start) 的 `app.ts`，在它的 Node.js 项目中进行。

```sh
npx jsr add @chojs/vendor-fastify
npm install fastify
```

适配器自带 Fastify。第二行让 Fastify 成为你自己的依赖，下面的示例需要它，因为它们导入 `fastify` 来自己创建实例。

## 启动原生监听器 {#start-the-native-listener}

把 `main.ts` 替换为：

```ts
import Fastify from "fastify";
import { ChoWeb } from "@chojs/web";
import { FastifyLinker } from "@chojs/vendor-fastify";
import { Library } from "./app.ts";

const native = Fastify({ logger: true });
const app = await ChoWeb.create(Library, {
  prefix: "api",
  linker: new FastifyLinker(native),
});

try {
  await native.listen({ port: 3000, host: "127.0.0.1" });
} catch (error) {
  await native.close();
  await app.close();
  throw error;
}
```

```sh
npx tsx main.ts
```

Fastify 的日志器在开始监听时写出一行 JSON。在第二个终端中：

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

随后第一个终端显示这个请求，这里做了缩略：

```text
{"level":30,…,"msg":"Server listening at http://127.0.0.1:3000"}
{"level":30,…,"reqId":"req-1","req":{"method":"GET","url":"/api/books/42",…},"msg":"incoming request"}
{"level":30,…,"reqId":"req-1","res":{"statusCode":200},"responseTime":17.5,"msg":"request completed"}
```

用 Fastify 自己的 `listen` 提供服务，不要用 `serve(app)`：服务器由 Fastify 持有。关闭时，先关闭 `native`，确保没有请求在运行，再关闭 `app`。chō 在一个 Fastify 插件中注册它的路由，Fastify 在这个插件里不解析请求体，所以请求体原封不动地到达 `ctx.req`。

## 使用 Fastify 的选项、插件和钩子 {#using-fastify-options-plugins-and-hooks}

Fastify 的插件和钩子是针对 Fastify 的 request 和 reply 编写的。它们有两个安放的位置。

- **作用于每条路由。** 在把 `native` 传给链接器之前，在它上面配置插件和钩子。它的未找到处理函数和错误处理函数也在那里设置。
- **作用于某个功能模块、控制器或方法。** 用 [`fromFastify`](/api/vendor-fastify#symbol-fromFastify) 包装钩子，把结果传给 [`@Middlewares`](/api/web#symbol-Middlewares)。钩子是处理函数之前的一个步骤，例如预处理检查；它不能修改处理函数的响应。要做到这一点，以及对于不是钩子的插件（`@fastify/cors`、`@fastify/helmet`），请把插件注册在 `native` 上。

处理函数、中间件和错误处理函数收到一个 [`ChoWebContext`](/api/web#symbol-ChoWebContext)，其中有一个根据 Fastify 的请求构建的标准 `Request`。Fastify 的 request 和 reply 是它的 `native` 属性：把 `ctx.native` 收窄为 [`FastifyNative`](/api/vendor-fastify#symbol-FastifyNative)，以使用只有 Fastify 才能做的事，例如 `request.ip`。使用它的处理函数只能在这个适配器上运行。chō 路由的请求体从 `ctx.req` 读取；`request.body` 没有被设置。

`@chojs/vendor-cho` 的中间件是普通的 chō 中间件，在这个适配器上通过 `@Middlewares` 运行，不需要包装。[内置中间件（`@chojs/vendor-cho`）](/zh/adapters/middlewares)

## 适配一个请求钩子 {#adapt-a-request-hook}

对于要求特定媒体类型的路由，在 chō 读取请求体之前运行一个钩子。这个示例使用 Fastify 的请求头，并用它的 reply 对象响应。它还有一个通过 `ctx.native` 读取 `request.ip` 的处理函数，以及 Fastify 实例上的一个未找到处理函数。它是一个完整的文件，不使用 `app.ts`。把它保存为 `fastify-hook.ts`。

```ts
import Fastify from "fastify";
import {
  ChoWeb, type ChoWebContext, Controller, Get, Middlewares, Module, Post,
} from "@chojs/web";
import { type FastifyNative, FastifyLinker, fromFastify } from "@chojs/vendor-fastify";

@Controller()
class Imports {
  @Middlewares(fromFastify(async (request, reply) => {
    const type = request.headers["content-type"]?.split(";")[0]?.trim();
    if (type !== "application/json") {
      return reply.code(415).send({ error: "Use application/json" });
    }
  }))
  @Post("imports")
  create() { return { accepted: true }; }

  @Get("ip")
  ip(ctx: ChoWebContext) {
    return { ip: (ctx.native as FastifyNative).request.ip };
  }
}

@Module({ controllers: [Imports] })
class Library {}

const native = Fastify();
native.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: "Unknown route" }));
const app = await ChoWeb.create(Library, { linker: new FastifyLinker(native) });

const send = async (method: "GET" | "POST", url: string, type?: string) => {
  const result = type
    ? await native.inject({ method, url, headers: { "content-type": type }, payload: "{}" })
    : await native.inject({ method, url });
  console.log(method, url, type ?? "", "->", result.statusCode, result.body);
};
await send("POST", "/imports", "text/plain");
await send("POST", "/imports", "application/json");
await send("GET", "/ip");
await send("GET", "/nowhere");

const response = await app.handler(new Request("http://library/ip"));
console.log("app.handler ->", response.status, await response.text());

await native.close();
await app.close();
```

```sh
npx tsx fastify-hook.ts
```

```text
POST /imports text/plain -> 415 {"error":"Use application/json"}
POST /imports application/json -> 200 {"accepted":true}
GET /ip  -> 200 {"ip":"127.0.0.1"}
GET /nowhere  -> 404 {"error":"Unknown route"}
app.handler -> 200 {"ip":"127.0.0.1"}
```

`text/plain` 请求收到了 `415`，`create` 没有被调用；JSON 请求到达了控制器。如果一项检查也应在其他路由器上运行，就改为在 chō 中间件里读取 `ctx.req.headers`。

| 在钩子中 | 结果 |
| --- | --- |
| 它的 promise 兑现，或者它调用 `done()` | chō 调用链的其余部分继续运行 |
| `reply.send()`、`reply.redirect()` | 钩子已作出响应：调用链的其余部分不运行。包裹它的 chō 中间件能看到状态码和响应头，但不能修改 |
| 它抛出、拒绝，或调用 `done(error)` | 错误先交给 chō 的错误处理函数，再交给 Fastify 的 |

## 不用套接字进行测试 {#test-without-a-socket}

上面的示例用了两种不需要端口就能发送请求的方式：

- `native.inject({ method, url })` 是 Fastify 自己的接口，返回 Fastify 的结果对象。
- `app.handler(new Request(…))` 接收并返回 Fetch 对象，与其他链接器上一样。在这个适配器上，它同样经过 `inject`。

两者都会完整读取请求体和响应体。`@Sse` 流会被收集到结束为止，所以这种方式只能测试有限的流。要验证下载、打开的事件流和客户端断开连接，请使用原生监听器。给每个应用各自的链接器和 Fastify 实例。

## 在实例就绪之前注册 {#register-before-the-instance-becomes-ready}

Fastify 在就绪时注册路由：调用 `listen()`、`ready()`、`inject()` 时，以及第一次调用 `app.handler` 时。请在那之前注册原生插件和钩子，并调用 `openApi`、`devRoutes` 或 `app.mount`。之后 `app.mount` 会抛出 `CHO_FASTIFY_MOUNT_TOO_LATE`。

## 与内置路由器不同的行为 {#behavior-that-differs-from-the-built-in-router}

| 主题 | 在 Fastify 上 |
| --- | --- |
| 匹配顺序 | 无论声明在哪里，静态路径都优先于参数：`featured` 优先于 `:id` |
| 路径参数 | 由 Fastify 解码，路径无法解码时它响应 `400` |
| 未匹配的请求 | 由 Fastify 的未找到处理函数响应 |
| 既没有 `@Catch` 也没有 `onError` 的错误 | 交给 Fastify 的错误处理函数：`500`，启用日志器时会记录 |
| 客户端断开连接 | 连接在响应发送之前关闭时，`ctx.req.signal` 被中止 |
| WebSocket | 不支持。应用创建时 `@Ws` 路由会被拒绝。[添加 WebSocket 端点](/zh/web/websockets) |

## 错误 {#errors}

每个错误都是带有稳定 `code` 的 `ChoError`；用 [`isChoError`](/api/core#symbol-isChoError) 匹配。

| 错误码 | 何时抛出 | 位置 |
| --- | --- | --- |
| `CHO_FASTIFY_ALREADY_LINKED` | 同一个 `FastifyLinker` 被传给第二次 `ChoWeb.create` | 创建时 |
| `CHO_FASTIFY_NO_SOCKET` | 应用有 `@Ws` 路由 | 创建时 |
| `CHO_FASTIFY_MOUNT_TOO_LATE` | 在 Fastify 就绪之后挂载路由 | 来自 `app.mount` |
| `CHO_FASTIFY_WRONG_ADAPTER` | 用 `fromFastify` 创建的中间件在用其他链接器创建的应用中运行 | 请求期间：交给路由的错误处理函数 |
| `CHO_FASTIFY_HOOK_FAILED` | 钩子抛出或拒绝时没有错误值 | 请求期间：交给路由的错误处理函数 |

钩子自己提供的错误会原样传递。所有规则见 [Fastify 适配器规范](https://github.com/cho-js/cho/blob/main/vendor/fastify/specs.md)。
