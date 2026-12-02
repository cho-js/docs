---
description: "chō 如何由四个层级构建路由的路径，两条路由都匹配时哪一条胜出，以及路由规则及其错误码。"
---

# 将方法映射到 URL

路由通过 HTTP 动词和路径来标识一个公开的实例方法。使用 [`@Get`](/api/web#symbol-Get)、[`@Post`](/api/web#symbol-Post)、[`@Put`](/api/web#symbol-Put)、[`@Patch`](/api/web#symbol-Patch)、[`@Delete`](/api/web#symbol-Delete)、[`@Head`](/api/web#symbol-Head) 或 [`@Options`](/api/web#symbol-Options)。传入 `""` 表示当前路径。所有层级都为空时，`@Get("")` 提供 `/`。

本页的示例都是完整的文件。它们只需要一个装有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 中的项目，并且不会修改其中的 `app.ts`。按给出的名称保存每个文件并运行：

::: code-group

```sh [Deno]
deno run --allow-env routing.ts
```

```sh [Node.js]
npx tsx routing.ts
```

```sh [Bun]
bun run routing.ts
```

:::

## 组装完整路径 {#assemble-the-full-path}

| 层级 | 示例 | 到此为止的结果 |
| --- | --- | --- |
| 应用的 `prefix` | `"api"` | `/api` |
| 声明模块的 `route` | `"v1"` | `/api/v1` |
| 控制器的 `route` | `"books"` | `/api/v1/books` |
| 方法路由 | `":id"` | `/api/v1/books/:id` |

声明模块是指在自己的 `controllers` 中列出该控制器的模块。chō 把这样的模块称为**功能模块**。只有这个模块会贡献路径：从另一个模块导入 `BooksModule`，并不会把它的路由嵌套到导入方的 `route` 之下。对于所有功能共用的路径段，请使用应用前缀。

## 匹配顺序 {#matching-order}

把下面的代码保存为 `routing.ts`。它在一个功能路由和一个应用前缀之下，声明了一个固定路径和一个与之同级的参数化路径，并在内存中发送十个请求。

```ts
import { Args, ChoWeb, Controller, Get, Module, Param } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }

  @Get(":id")
  @Args(Param("id"))
  byId(id: string) { return { id }; }
}

@Module({ route: "v1", controllers: [Books] })
class BooksModule {}

@Module({ route: "admin", imports: [BooksModule] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api" });
const send = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  console.log(method, path, "->", response.status, await response.text());
};
await send("GET", "/api/v1/books/featured");
await send("GET", "/api/v1/books/42");
await send("GET", "/api/v1/Books/42");
await send("GET", "/api/v1/books/42/");
await send("POST", "/api/v1/books/42");
await send("HEAD", "/api/v1/books/42");
await send("GET", "/api/v1/books/First%20Edition");
await send("GET", "/api/v1/books/a%2Fb");
await send("GET", "/api/v1/books/%");
await send("GET", "/api/admin/v1/books/42");
await app.close();
```

```text
GET /api/v1/books/featured -> 200 ["42"]
GET /api/v1/books/42 -> 200 {"id":"42"}
GET /api/v1/Books/42 -> 404 Not Found
GET /api/v1/books/42/ -> 404 Not Found
POST /api/v1/books/42 -> 404 Not Found
HEAD /api/v1/books/42 -> 200 
GET /api/v1/books/First%20Edition -> 200 {"id":"First Edition"}
GET /api/v1/books/a%2Fb -> 200 {"id":"a/b"}
GET /api/v1/books/% -> 400 {"error":"The path parameter \"id\" cannot be decoded"}
GET /api/admin/v1/books/42 -> 404 Not Found
```

把固定路径声明在同级的参数化路径之前。内置路由器和 Hono 选择第一条匹配的已声明路由。Fastify 无论声明位置如何，都优先选择静态路由。按上面的顺序，`GET /books/featured` 在三者上都会到达 `featured`。

其他各行在内置路由器上说明了什么：

- **大小写和末尾的斜杠都有区别**。`/Books/42` 和 `/books/42/` 什么也匹配不到。
- **已知路径配上另一个动词是 `404`，不是 `405`**。路由器把动词和路径放在一起匹配。
- **`HEAD` 回退到 `GET`**。没有显式的 `@Head` 路由时，由 `GET` 方法应答，并且不发送响应体。自带的三个链接器都是这样做的。
- **导入方模块的路由不会被加上**。`Library` 有 `route: "admin"`，但没有声明控制器，所以 `/api/admin/v1/…` 不存在。

## 路由规则及其错误码 {#route-rules-and-their-error-codes}

违反规则的路由会让应用在开始服务之前停止：方法路由在其类被定义时检查，其他层级在 `ChoWeb.create` 运行时检查。每种失败都是带有稳定 `code` 的 `ChoError`。

| 规则 | 违反时的错误码 |
| --- | --- |
| 写相对路径段，例如 `"books/:id"`：开头和末尾没有斜杠，没有空路径段，没有 `.` 或 `..` | `CHO_WEB_INVALID_ROUTE` |
| 参数是一个完整的路径段 `:name`，由字母、数字或下划线组成。没有通配符、可选路径段或模式匹配 | `CHO_WEB_INVALID_ROUTE` |
| 一个参数名在完整路径的全部四个层级中只出现一次：控制器上有 `:id`、方法上也有 `:id` 会被拒绝 | `CHO_WEB_INVALID_ROUTE` |
| 一个方法加路径只属于一个处理函数。参数名不算在内：`books/:id` 和 `books/:isbn` 是同一条路径 | `CHO_WEB_DUPLICATE_ROUTE` |
| `Param("name")` 指定的是该方法完整路径中的一个参数 | `CHO_WEB_UNKNOWN_PARAM` |

把下面的代码保存为 `route-errors.ts`，用同样的方式运行，可以看到其中三种：

```ts
import { Args, ChoWeb, Controller, Get, isChoError, Module, Param } from "@chojs/web";

@Controller({ route: "shelves/:id" })
class Twice {
  @Get("books/:id")
  find() { return "never"; }
}
@Module({ controllers: [Twice] })
class TwiceModule {}

@Controller({ route: "books" })
class Same {
  @Get(":id")
  byId() { return "a"; }
  @Get(":isbn")
  byIsbn() { return "b"; }
}
@Module({ controllers: [Same] })
class SameModule {}

@Controller({ route: "books" })
class Unknown {
  @Get(":id")
  @Args(Param("isbn"))
  find(isbn: string) { return isbn; }
}
@Module({ controllers: [Unknown] })
class UnknownModule {}

for (const root of [TwiceModule, SameModule, UnknownModule]) {
  try {
    await ChoWeb.create(root);
  } catch (error) {
    if (!isChoError(error)) throw error;
    console.log(error.code + ": " + error.message);
  }
}
```

```text
CHO_WEB_INVALID_ROUTE: Invalid route "/shelves/:id/books/:id" of Twice.find: the parameter ":id" is there twice, at two levels of the route. Give one of them another name
CHO_WEB_DUPLICATE_ROUTE: Duplicate route "GET /books/:id": declared by Same.byId and Same.byIsbn
CHO_WEB_UNKNOWN_PARAM: @Args() of Unknown.find: Param("isbn") is not a parameter of the route "/books/:id"
```

用 [`isChoError`](/api/core#symbol-isChoError) 匹配错误码，而不是错误消息：消息的措辞可能改变。[诊断应用故障](/zh/reference/errors)

## 从基类继承路由 {#inherit-routes-from-a-base-class}

控制器除了自己的路由，还拥有基类的路由。基类自己不需要装饰器；每个 `@Controller` 子类都会在自己的 `route` 之下得到继承来的方法。

- 重写的方法会**保留**继承的路由和继承的 `@Args`，除非它声明了自己的。
- 重写方法上的 `@Middlewares` 会**追加**到继承的中间件之后，继承的中间件先运行。
- 重写方法上的 HTTP 方法装饰器会**替换**继承的路由。

把下面的代码保存为 `inherit.ts`，用同样的方式运行。

```ts
import {
  Args, ChoWeb, type ChoWebMiddlewareFn, Controller, Get, Middlewares, Module, Param,
} from "@chojs/web";

const label = (name: string): ChoWebMiddlewareFn => async (_ctx, next) => {
  const response = await next();
  response.headers.append("x-ran", name);
  return response;
};

class Records {
  @Get("")
  list() { return [this.kind()]; }

  @Middlewares(label("base"))
  @Get(":id")
  @Args(Param("id"))
  find(id: string) { return { kind: this.kind(), id }; }

  kind() { return "record"; }
}

@Controller({ route: "books" })
class Books extends Records {
  override kind() { return "book"; }

  @Middlewares(label("books"))
  override find(id: string) { return { kind: "book", id: id.toUpperCase() }; }
}

@Controller({ route: "maps" })
class Maps extends Records {
  override kind() { return "map"; }

  @Get("all")
  override list() { return ["every map"]; }
}

@Module({ controllers: [Books, Maps] })
class Library {}

const app = await ChoWeb.create(Library);
for (const path of ["/books", "/books/a1", "/maps", "/maps/all", "/maps/m7"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text(), response.headers.get("x-ran") ?? "");
}
await app.close();
```

```text
/books -> 200 ["book"] 
/books/a1 -> 200 {"kind":"book","id":"A1"} books, base
/maps -> 404 Not Found 
/maps/all -> 200 ["every map"] 
/maps/m7 -> 200 {"kind":"map","id":"m7"} base
```

`Books.find` 保留了路由 `:id` 和 `Param("id")`，并在两个中间件之内运行：`base` 包裹着 `books`，所以在返回途中 `books` 先添加它的响应头。`Maps.list` 移到了 `/maps/all`，`/maps` 不再存在。

## 找出从不运行的路由 {#find-a-route-that-never-runs}

遇到 `404` 时，先看注册了什么，再去调试处理函数。有两个工具可以查看。

**调试日志**。设置 `CHO_DEBUGLOG=cho:web` 后，chō 会在创建应用时把每条路由连同它的方法、完整路径和处理函数写到 stderr。对于上面的 `routing.ts`：

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web deno run --allow-env routing.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web npx tsx routing.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web bun run routing.ts
```

:::

```text
15:53:00.719 cho:web GET /api/v1/books/featured -> Books.featured
15:53:00.720 cho:web GET /api/v1/books/:id -> Books.byId
15:53:00.720 cho:web application Library created +3ms
```

把动词、前缀、大小写以及固定路由和参数化路由的顺序，与你发送的请求进行比较。同一份日志还会报告错误处理函数收到的每个错误。[跟踪路由、注入和投递](/zh/reference/debugging)

**端点表**。`@chojs/dev` 的 `printEndpoints(app)` 打印同样的路由，并附上它们的模块和中间件。调用时不要加 `types` 过滤器，这样 `@Sse` 和 `@Ws` 路由也会被列出。[使用 `@chojs/dev` 检查路由](/zh/web/mounted-routes) 有安装命令和完整示例。

```ts
import { printEndpoints } from "@chojs/dev";

printEndpoints(app);
```

如果预期的方法和路径都在，就通过 `app.handler` 发送同样的请求并检查响应。固定路由和参数化路由重叠时，检查哪一条先声明：决定哪一条胜出的是路由器，而不是 chō。

## 百分号编码的路径参数 {#percent-encoded-path-parameters}

对于上面的 `byId` 处理函数，`GET /books/First%20Edition` 向 `Param("id")` 提供 `"First Edition"`。内置路由器对捕获的路径段解码一次，所以 `/books/a%2Fb` 提供的是一个 ID：`"a/b"`。把这个值直接传给查找逻辑。

格式错误的编码如何处理取决于路由器。使用内置路由器时，`GET /books/%` 在路由处理函数运行之前就产生 HTTP 400。路由器级别的中间件仍然可以包裹这个响应。直接调用 `ChoRouter.match` 会抛出状态为 400 的 `HttpError`。Fastify 也以 400 应答。Hono 把格式错误的参数原样传递。
