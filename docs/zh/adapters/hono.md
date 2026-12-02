---
description: "用 HonoLinker 把 chō Web 应用的路由注册到 Hono 上，使用 Hono 中间件，并在处理函数中访问 Hono 的上下文。"
---

# 用 Hono 提供 chō 路由

[`HonoLinker`](/api/vendor-hono#symbol-HonoLinker) 把 chō 应用编译好的路由注册到一个 [Hono](https://hono.dev) 应用上。`@chojs/vendor-hono` 是**适配器**：提供这个链接器的包。之后由 Hono 负责匹配，控制器则可以使用 Hono 的中间件和它的原生上下文。处理函数、中间件、错误处理函数和响应转换仍然是 chō 的，所以 [以 JSON 返回一本书](/zh/web/quick-start) 的控制器不用改动就能运行。

## 安装并运行 {#install-and-run}

本节基于 [以 JSON 返回一本书](/zh/web/quick-start) 的 `app.ts`。添加适配器：

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-hono
```

```sh [Node.js]
npx jsr add @chojs/vendor-hono
```

```sh [Bun]
bunx jsr add @chojs/vendor-hono
```

:::

适配器自带 Hono。如果某个文件自己从 `hono` 导入（本页后面的示例就是这样），就需要把 Hono 列入项目自己的依赖：

::: code-group

```sh [Deno]
deno add npm:hono
```

```sh [Node.js]
npm install hono
```

```sh [Bun]
bun add hono
```

:::

把 `main.ts` 替换为：

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library on Hono, http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

控制器和之前一样收到路径参数。`app.linked.instance` 就是 Hono 应用。一个链接器只服务一个应用：每次 `ChoWeb.create` 都创建一个新的 `HonoLinker`。

## 使用 Hono 中间件 {#using-hono-middlewares}

Hono 中间件（`cors()`、`basicAuth()`、`etag()` 等）是针对 Hono 的上下文编写的。它们有两个安放的位置。

- **作用于每个请求，包括未匹配的请求。** 把中间件添加到一个 Hono 应用上，再把这个应用交给链接器。路由在它之后注册，所以它包裹每一条路由，也响应没有路由匹配的请求，例如 CORS 预检请求。你的 `notFound` 处理函数也设置在同一个 Hono 应用上。
- **作用于某个功能模块、控制器或方法。** 用 [`fromHono`](/api/vendor-hono#symbol-fromHono) 包装中间件，把结果传给 [`@Middlewares`](/api/web#symbol-Middlewares)。它在 chō 中间件中的那个位置运行，并收到 Hono 自己的上下文。

这个示例两种都用了。它是一个完整的文件，需要 `@chojs/web`、`@chojs/vendor-hono` 和 `hono`，不使用 `app.ts`。把它保存为 `hono-middleware.ts`。

```ts
import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { cors } from "hono/cors";
import { etag } from "hono/etag";
import { ChoWeb, Controller, Get, Middlewares, Module } from "@chojs/web";
import { fromHono, HonoLinker } from "@chojs/vendor-hono";

@Middlewares(fromHono(basicAuth({ username: "desk", password: "s3cret" })))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(fromHono(etag()))
  @Get("report")
  report() { return { open: 3 }; }
}

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }
}

@Module({ controllers: [Loans, Books] })
class Library {}

const hono = new Hono();
hono.use(cors({ origin: "https://catalog.example" })); // every request, matched or not
hono.notFound((c) => c.json({ error: "Unknown route" }, 404));

const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });

const show = async (label: string, request: Request, ...headers: string[]) => {
  const response = await app.handler(request);
  const seen = headers.map((name) => name + "=" + response.headers.get(name));
  console.log(label, "->", response.status, await response.text(), seen.join(" "));
};
const origin = { origin: "https://catalog.example" };
const desk = { authorization: "Basic " + btoa("desk:s3cret") };

await show("books", new Request("http://library/books/featured", { headers: origin }), "access-control-allow-origin");
await show("missing", new Request("http://library/nowhere", { headers: origin }), "access-control-allow-origin");
await show("preflight", new Request("http://library/loans/report", {
  method: "OPTIONS",
  headers: { ...origin, "access-control-request-method": "GET" },
}), "access-control-allow-origin");
await show("no password", new Request("http://library/loans/report"), "www-authenticate");
await show("desk", new Request("http://library/loans/report", { headers: desk }), "etag");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-middleware.ts
```

```sh [Node.js]
npx tsx hono-middleware.ts
```

```sh [Bun]
bun run hono-middleware.ts
```

:::

```text
books -> 200 ["42"] access-control-allow-origin=https://catalog.example
missing -> 404 {"error":"Unknown route"} access-control-allow-origin=https://catalog.example
preflight -> 204  access-control-allow-origin=https://catalog.example
no password -> 401 Unauthorized www-authenticate=Basic realm="Secure Area"
desk -> 200 {"open":3} etag="bf527e2eff1c874d6a34cb96dedb6632a025ce4f"
```

Hono 应用上的 `cors` 覆盖了匹配到的路由、未知路径和预检请求。`basicAuth` 只保护 `Loans`，`etag` 只作用于 `report`。

在用 `fromHono` 包装的中间件内部：

| 在 Hono 中间件中 | 结果 |
| --- | --- |
| `await next()` | chō 调用链的其余部分运行，`c.res` 是它的响应 |
| 修改 `c.res`，或调用 `c.header()` | 修改响应，与在 Hono 中一样 |
| 返回一个 `Response` | 响应这个请求 |
| 抛出 `HTTPException` | 用该异常的响应作答，与 Hono 的做法一样 |
| 抛出其他任何东西 | 错误交给 chō 的错误处理函数（`@Catch`、`onError`） |

`@chojs/vendor-cho` 的中间件，例如 `bodyLimit` 和 `timeout`，是普通的 chō 中间件，在这个适配器上通过 `@Middlewares` 运行，不需要包装。[内置中间件（`@chojs/vendor-cho`）](/zh/adapters/middlewares)

## 使用原生绑定 {#use-native-bindings}

`ctx.native` 包含 Hono 的 `Context`，宿主环境提供 `env` 时也包括它的 `env` 属性。使用它的处理函数只能在这个适配器上运行；只需要标准请求的控制器使用 `ctx.req`，保持可移植。未匹配的请求在 Hono 上配置，路由的失败则通过 [chō 的错误处理函数](/zh/web/error-handling)处理。

### 转发 Worker 绑定 {#forward-worker-bindings}

在 Cloudflare Worker 上，绑定作为 `fetch` 的第二个参数传入。下面这个入口接受一个 `BRANCH` 绑定，把每个请求的绑定转发给 Hono，并把编译好的路由保留在 Worker 实例中。把它保存为 `worker.ts`。

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Bindings = { BRANCH: string };

@Controller()
class Branch {
  @Get("branch")
  current(ctx: ChoWebContext) {
    const native = ctx.native as Context<{ Bindings: Bindings }>;
    return { branch: native.env.BRANCH };
  }
}

@Module({ controllers: [Branch] })
class Library {}

const router = new Hono();
const ready = ChoWeb.create(Library, { linker: new HonoLinker(router) });

export default {
  async fetch(request: Request, env: Bindings) {
    await ready;
    return router.fetch(request, env);
  },
};
```

Worker 上设置了 `BRANCH=central` 时，`GET /branch` 返回 `{"branch":"central"}`。如果某个中间件需要 `waitUntil`，还要把 Worker 的执行上下文作为 `router.fetch` 的第三个参数转发。

无论用哪个路由器，工厂函数或控制器中的代码也可以从 `cloudflare:workers` 导入 `env` 和 `waitUntil`。当某个服务需要绑定而又不想依赖 Hono 的上下文时，就这样做。[在 Cloudflare Workers 上提供 HTTP 应用](/zh/guide/cloudflare-workers#connect-a-binding-to-a-provider)

## 把 Hono 变量传给 chō 处理函数 {#pass-a-hono-variable-to-a-cho-handler}

如果某个 Hono 中间件已经分配了请求 ID，就在控制器内从 Hono 的上下文中读取它。`HonoLinker` 接受的是普通的 `Hono` 应用，所以要在上下文类型上声明变量，并在两处使用这个类型：中间件的上下文参数上，以及控制器的类型断言中。把下面这个完整的文件保存为 `hono-variable.ts`。

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Env = { Variables: { requestId: string } };

@Controller()
class Diagnostics {
  @Get("trace")
  trace(ctx: ChoWebContext) {
    const native = ctx.native as Context<Env>;
    return { id: native.get("requestId") };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const hono = new Hono();
hono.use(async (c: Context<Env>, next) => {
  c.set("requestId", crypto.randomUUID());
  await next();
});
const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });
const first = await app.handler(new Request("http://library/trace"));
const second = await app.handler(new Request("http://library/trace"));
const a = await first.json(), b = await second.json();
console.log(first.status, typeof a.id, a.id.length, a.id !== b.id ? "distinct" : "same");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-variable.ts
```

```sh [Node.js]
npx tsx hono-variable.ts
```

```sh [Bun]
bun run hono-variable.ts
```

:::

```text
200 string 36 distinct
```

两个请求收到了不同的 ID，因为中间件为每个 Hono 上下文分别设置这个变量。对于 chō 中间件要跨路由器共享的值，请使用 `ctx.state`。[读取请求上下文](/zh/web/context)

## 与内置路由器不同的行为 {#behavior-that-differs-from-the-built-in-router}

| 主题 | 在 Hono 上 |
| --- | --- |
| 匹配顺序 | 声明顺序，与内置路由器一样：把 `@Get("featured")` 声明在 `@Get(":id")` 之前 |
| 路径参数 | 由 Hono 解码。格式错误的编码按发送时的原样传递：`GET /books/%` 把 `"%"` 交给处理函数，而内置路由器和 Fastify 响应 `400`。[百分号编码的路径参数](/zh/web/routing#percent-encoded-path-parameters) |
| 未匹配的请求 | 由 Hono 的 `notFound` 响应 |
| 既没有 `@Catch` 也没有 `onError` 的错误 | 交给 Hono 的错误处理函数，它记录错误并响应 `500` |
| `app.mount`、`openApi`、`devRoutes` | 在 Hono 应用响应第一个请求之前都可以接受。之后 Hono 会抛出它自己的错误：请在提供服务之前挂载 |
| WebSocket | `@Ws` 路由是 Hono 的一条 `GET` 路由，由 chō 升级连接：与任何链接器一样，用 `serve(app)` 提供服务 |
| 运行时 | Deno、Node.js、Bun 和边缘运行时。在没有 `URLPattern`（内置路由器需要它）的宿主环境上选择它 |

## 错误 {#errors}

每个错误都是带有稳定 `code` 的 `ChoError`；用 [`isChoError`](/api/core#symbol-isChoError) 匹配。

| 错误码 | 何时抛出 |
| --- | --- |
| `CHO_HONO_ALREADY_LINKED` | 同一个 `HonoLinker` 被传给第二次 `ChoWeb.create`：它的 Hono 应用已经持有第一个应用的路由。创建时抛出 |
| `CHO_HONO_WRONG_ADAPTER` | 用 `fromHono` 创建的中间件在用其他链接器创建的应用中运行。它使请求失败，并交给路由的错误处理函数 |

匹配、中间件和原生上下文的所有规则见 [Hono 适配器规范](https://github.com/cho-js/cho/blob/main/vendor/hono/specs.md)。
