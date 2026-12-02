---
description: "在模块、控制器或方法上用函数或类中间件包裹路由，并了解各层的运行顺序。"
---

# 围绕路由运行中间件

web 中间件接收请求上下文和一个 `next` 函数。调用 `next()` 会运行其余的中间件，最终运行处理函数，并解析为它们的 `Response`。等待它完成，就可以测量耗时或修改最终的响应。

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

export const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};
```

## 两个作用域：路由和路由器 {#two-scopes-the-route-and-the-router}

| 作用域 | 声明方式 | 为哪些请求运行 |
| --- | --- | --- |
| **路由** | 方法、控制器或功能模块（声明控制器的模块）上的 [`@Middlewares`](/api/web#symbol-Middlewares) | 匹配其下某个路由的请求。从不为没有匹配任何路由的请求运行 |
| **路由器** | `new ChoLinker({ middlewares: [...] })`，内置路由器自己的选项 | 每个请求，包括 CORS 预检请求和未匹配的请求 |

本页讲的是路由作用域。路由器作用域，以及两个作用域都可用的现成函数（`cors`、`bodyLimit`、`requestId`、`bearerAuth` 等），见 [内置中间件（`@chojs/vendor-cho`）](/zh/adapters/middlewares)。

## 查看顺序 {#see-the-order}

对于匹配的路由，进入方向的工作按以下顺序进行：

1. 功能模块中间件。
2. 控制器中间件。
3. 方法中间件。
4. 参数读取器和方法。

在 `await next()` 之后，执行按相反的顺序返回。同一个 `@Middlewares` 中的多个中间件从左到右运行。只导入功能模块的根模块不为它们的路由贡献任何中间件。

这个示例是一个完整的文件，每个层级有一个函数中间件，另有一个类中间件。它只需要一个带有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 中的项目，并且不修改其中的 `app.ts`。把它保存为 `middlewares.ts`。

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, type ChoWebNext, Controller, Get,
  Injectable, Middlewares, Module,
} from "@chojs/web";

const order: string[] = [];
const label = (name: string): ChoWebMiddlewareFn => async (_ctx, next) => {
  order.push(name + " enter");
  const response = await next();
  order.push(name + " leave");
  return response;
};

const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};

@Injectable()
class Desks {
  readonly open = new Set(["desk-1"]);
}

@Injectable([Desks])
class DeskOnly {
  constructor(readonly desks: Desks) {}

  handle(ctx: ChoWebContext, next: ChoWebNext) {
    const desk = ctx.req.headers.get("x-desk") ?? "";
    if (!this.desks.open.has(desk)) {
      return new Response("Unknown desk", { status: 403 }); // answers early
    }
    ctx.state.set("desk", desk); // for the handler
    return next();
  }
}

@Middlewares(label("controller"))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(label("method"))
  @Get("")
  list() {
    order.push("handler");
    return [];
  }

  @Middlewares(DeskOnly)
  @Get("mine")
  mine(ctx: ChoWebContext) {
    return { desk: ctx.state.get("desk") };
  }
}

@Middlewares(timing, label("module"))
@Module({ providers: [Desks, DeskOnly], controllers: [Loans] })
class Library {}

const app = await ChoWeb.create(Library);
await app.handler(new Request("http://library/loans"));
console.log(order.join(" > "));

const refused = await app.handler(new Request("http://library/loans/mine"));
console.log(await refused.text());
const allowed = await app.handler(
  new Request("http://library/loans/mine", { headers: { "x-desk": "desk-1" } }),
);
console.log(await allowed.text(), allowed.headers.has("x-time"));
await app.handler(new Request("http://library/missing"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts
```

```sh [Node.js]
npx tsx middlewares.ts
```

```sh [Bun]
bun run middlewares.ts
```

:::

```text
GET /loans 200
module enter > controller enter > method enter > handler > method leave > controller leave > module leave
GET /loans/mine 403
Unknown desk
GET /loans/mine 200
{"desk":"desk-1"} true
```

最后一个请求发往 `/missing`，什么都没有打印：没有路由匹配，因此 `timing` 没有运行。

## 短路或继续 {#short-circuit-or-continue}

中间件可以在调用 `next()` 之前返回它自己的 `Response`，就像 `DeskOnly` 对未知的服务台所做的那样：内层、参数读取器和处理函数都会被跳过，只有已经调用过 `next()` 的外层中间件会恢复执行。在 `next()` 之后返回一个 `Response` 会替换下游的响应。在 `next()` 之后什么都不返回，会把下游的响应继续传下去，因此只写 `await next();` 就够了。

有三种错误会使请求失败，并交给路由的[错误处理函数](/zh/web/error-handling)：

| 错误 | 错误码 |
| --- | --- |
| 调用 `next()` 两次 | `CHO_CORE_NEXT_CALLED_TWICE` |
| 没有调用 `next()` 却什么都不返回 | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` |
| 返回不是 `Response` 的东西 | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` |

## 向中间件注入提供者 {#inject-a-provider-into-a-middleware}

需要提供者的中间件是一个带有 `handle(ctx, next)` 方法的类，就像上面的 `DeskOnly`。注入器在功能模块的作用域内，连同它的依赖一起，只创建它一次。有两点要求：

- 用 `@Injectable` 标记该类，并写明它的依赖，然后把它列在声明模块的 `providers` 中，或列在把它导出给该模块的模块的 `providers` 中。
- 传给 `@Middlewares` 的是类本身，不是实例。

无法创建的类会使 `ChoWeb.create` 以 `CHO_WEB_CREATE_FAILED` 停止；没有 `handle` 的类，则是 `CHO_CORE_INVALID_MIDDLEWARE`。通过 [`ctx.state`](/zh/web/context) 共享每个请求独有的数据，绝不要通过类的字段：一个实例为所有请求服务。

## 使用为 Hono 或 Fastify 编写的中间件 {#use-a-middleware-written-for-hono-or-fastify}

为某个 HTTP 库编写的中间件使用的是该库的签名，不是 chō 的签名。每个适配器包都有一个函数，可以把这样的中间件包装起来供 `@Middlewares` 使用：[`fromHono`](/zh/adapters/hono#using-hono-middlewares) 和 [`fromFastify`](/zh/adapters/fastify#adapt-a-request-hook)。只有当应用是用该适配器的链接器创建时，这样的中间件才会运行。
