---
description: "编写一个链接器，对每次匹配调用 route.handle，把 chō Web 应用编译好的路由注册到你自己的路由器上。"
---

# 实现 HTTP 链接器

**链接器**把 chō 应用编译好的路由注册到路由器上；`ChoWeb.create` 的 `linker` 选项接受的就是它。要让一个没有适配器的路由器提供 chō 路由，就自己写一个。链接器不用做任何底层衔接工作：它收到的每条路由都可以直接调用。`route.handle` 创建请求上下文、运行中间件、解析参数、调用控制器并转换结果。你的代码只需把请求匹配到路由，并把路径参数传下去。

## 契约 {#the-contract}

这些类型来自 `@chojs/web/linker`。

| `Route` 成员 | 保存的内容 |
| --- | --- |
| `method` | HTTP 方法，大写：`"GET"` |
| `path` | 完整路径，包含应用前缀，参数写作 `:name`：`"/api/books/:id"` |
| `name` | 路由声明的位置，用于日志：`"Books.find"` |
| `handle(req, params?, native?, state?)` | 用一个 `Promise<Response>` 响应匹配的请求 |
| `socket` | `@Ws` 路由为 `true`；否则不存在 |

`Linker<T>` 只有一个方法 `link(routes)`，它按声明顺序接收路由，并返回一个 `Linked<T>`：

| `Linked<T>` 成员 | 含义 |
| --- | --- |
| `instance` | 你的路由器自身的对象。应用把它暴露为 `app.linked.instance` |
| `handler` | 一个 `(req: Request) => Promise<Response>` 函数。它成为 `app.handler` |
| `mount(route)` | 在 `link` 之后再注册一条路由。`app.mount` 调用的就是它，`openApi` 和 `devRoutes` 也通过它 |

## 连接一个路由器 {#connect-a-router}

下面的路由器是手写的，这样契约的每一次调用都看得见：一个路由列表，逐段比较。换成现有的 HTTP 库时，`add` 就是它的注册调用，`fetch` 就是它的请求处理函数。把代码保存为 `table-linker.ts`。

```ts
import type { Linked, Linker, Route } from "@chojs/web/linker";

/** What handlers of an application on this router see as `ctx.native`. */
export type TableNative = { readonly matched: string };

/** A router written by hand: a list of routes, compared segment by segment. */
export class TableRouter {
  readonly #routes: Route[] = [];

  add(route: Route): void {
    this.#routes.push(route);
  }

  #find(method: string, pathname: string) {
    const actual = pathname.split("/");
    for (const route of this.#routes) {
      const expected = route.path.split("/");
      if (route.method !== method || expected.length !== actual.length) continue;
      const params: Record<string, string> = {};
      const matches = expected.every((segment, index) => {
        if (!segment.startsWith(":")) return segment === actual[index];
        if (actual[index] === "") return false;
        params[segment.slice(1)] = decodeURIComponent(actual[index]!);
        return true;
      });
      if (matches) return { route, params };
    }
    return undefined;
  }

  readonly fetch = async (req: Request): Promise<Response> => {
    const { pathname } = new URL(req.url);
    let found;
    try {
      // This router's choice: HEAD is answered by the GET route.
      found = this.#find(req.method, pathname) ??
        (req.method === "HEAD" ? this.#find("GET", pathname) : undefined);
    } catch {
      return new Response("Bad Request", { status: 400 }); // decodeURIComponent threw
    }
    if (!found) return new Response("Not Found", { status: 404 });

    const native: TableNative = { matched: found.route.name };
    const state = new Map<PropertyKey, unknown>([["router", "table"]]);
    try {
      // The contract: the same Request, the decoded parameters, and optionally
      // this router's own context and the state of the request.
      const response = await found.route.handle(req, found.params, native, state);
      return req.method === "HEAD" ? new Response(null, response) : response;
    } catch (error) {
      // The route rejected: it failed and no error handler answered.
      console.error(found.route.name, "failed:", (error as Error).message);
      return new Response("Internal Server Error", { status: 500 });
    }
  };
}

export class TableLinker implements Linker<TableRouter> {
  link(routes: readonly Route[]): Linked<TableRouter> {
    const instance = new TableRouter();
    const mount = (route: Route) => instance.add(route);
    routes.forEach(mount); // the declared routes, in declaration order
    return { instance, handler: instance.fetch, mount }; // mount: for app.mount, later
  }
}
```

`route.handle` 的四个参数：

1. **`req`**：路由器收到的 `Request`，是同一个对象，不是副本。
2. **`params`**：这次匹配的路径参数，已经解码。`Param("id")` 读取它们。
3. **`native`**，可选：路由器自身的请求上下文。处理函数通过 `ctx.native` 看到它。
4. **`state`**，可选：这个请求的一个 `Map`，用于在路由之前运行的代码有值要传下去的情况。处理函数通过 `ctx.state` 看到它。不传时，路由从一个空的 `Map` 开始。

`handle` 以响应兑现，对 `HttpError` 也是如此：路由自己响应它。只有当路由失败且没有错误处理函数作出响应时，它才会**拒绝**。这时发送什么由路由器决定；自带的链接器发送 `500`。

## 运行 {#run-it}

把下面的代码保存为 `table-check.ts`，放在 `table-linker.ts` 旁边。两个文件都只需要 `@chojs/web`。

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param,
} from "@chojs/web";
import { TableLinker, type TableNative } from "./table-linker.ts";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }

  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    const native = ctx.native as TableNative;
    return { id, matched: native.matched, router: ctx.state.get("router") };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api", linker: new TableLinker() });
app.mount("GET", "health", () => ({ status: "ok" })); // goes through Linked.mount

const send = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  console.log(method, path, "->", response.status, await response.text());
};
await send("GET", "/api/books/featured");
await send("GET", "/api/books/First%20Edition");
await send("GET", "/api/books/%");
await send("HEAD", "/api/books/42");
await send("GET", "/api/shelves");
await send("GET", "/api/books/broken");
await send("GET", "/health");
console.log(app.routes.map((route) => route.method + " " + route.path).join(", "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env table-check.ts
```

```sh [Node.js]
npx tsx table-check.ts
```

```sh [Bun]
bun run table-check.ts
```

:::

```text
GET /api/books/featured -> 200 ["42"]
GET /api/books/First%20Edition -> 200 {"id":"First Edition","matched":"Books.find","router":"table"}
GET /api/books/% -> 400 Bad Request
HEAD /api/books/42 -> 200 
GET /api/shelves -> 404 Not Found
Books.broken failed: shelf index is corrupt
GET /api/books/broken -> 500 Internal Server Error
GET /health -> 200 {"status":"ok"}
GET /api/books/featured, GET /api/books/broken, GET /api/books/:id, GET /health
```

这七个请求是任何新链接器都应通过的检查：声明在参数化兄弟路由之前的字面量路由、百分号编码的参数、格式错误的参数、`HEAD`、未知路径、没有错误处理函数时抛出错误的方法，以及通过 `mount` 后注册的路由。处理函数读到的 `ctx.native` 和 `ctx.state` 正是路由器提供的。如果路由器承诺支持流式传输，再加一条流式路由。

## 由路由器决定的事 {#what-the-router-decides}

chō 把下面这些交给路由器决定，自带的三个链接器在其中一些上并不相同。把你的选择写在链接器的使用者会读到的地方。自带链接器的做法见 [选择 HTTP 适配器](/zh/adapters/)。

- 字面量路径和参数化路径同时匹配时，**哪条路由胜出**。`TableRouter` 取先声明的那条。
- **没有 `@Head` 路由时的 `HEAD`。** 自带的链接器让 `@Get` 路由响应，但不带响应体。
- **未匹配时的响应**，以及路径参数无法解码时的响应。
- **被拒绝的 `handle` 变成什么**，以及记录在哪里。
- **参数语法。** 如果路由器的参数写法不同，就在注册时转换 chō 的 `:name` 段。
- **`mount` 何时不再可用。** `mount` 必须与 `link` 完全一样地注册路由：相同的 `HEAD` 响应、相同的 `ctx.native`，并排在已有路由之后匹配。它是同步的。如果路由器因为服务器已就绪或已经处理过请求而不能再接受路由，就从 `mount` 中抛出错误，这样 `app.routes` 才保持准确。

## 升级为 WebSocket 的路由 {#routes-that-upgrade-to-a-websocket}

`@Ws` 路由带着 `socket: true` 到来。像注册任何 `GET` 路由一样注册它。升级由 chō 在 `app.handler`、`app.upgrade` 或 `serve(app)` 中完成，只要下面两条规则成立，链接器就不需要再做什么：

- **路由收到的是路由器收到的那个 `Request`。** chō 靠这个对象识别已被接受的升级。如果路由器交给路由的是请求的副本，每次升级都会被拒绝。
- **路由的响应带着它的状态码发出。** 接受了升级的路由响应 `426`，执行升级的一方会替换这个响应。可以复制响应来添加响应头，只要状态码不变。

`TableRouter` 两条都遵守，`@Ws` 控制器不用改动就能通过它工作。自己持有服务器的路由器不能把升级交给 `serve`：它要么用 `app.upgrade` 升级连接，要么像 `FastifyLinker` 那样在 `link` 中拒绝这类路由。[添加 WebSocket 端点](/zh/web/websockets)
