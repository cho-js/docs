---
description: "@chojs/vendor-cho 的十个中间件，从 cors 和 bodyLimit 到 bearerAuth 和 compress，以及它们的选项、作用域和错误码。"
---

# 内置中间件（`@chojs/vendor-cho`）

`@chojs/vendor-cho` 提供通常由 HTTP 库带来的那些中间件，它们针对标准的 `Request` 和 `Response` 编写。每一个都是返回 chō 中间件 `(ctx, next)` 的函数。

| 中间件 | 用途 |
| --- | --- |
| [`cors`](#cors) | 来自浏览器的跨源请求 |
| [`bodyLimit`](#bodylimit) | 拒绝超过指定大小的请求体 |
| [`secureHeaders`](#secureheaders) | 浏览器用来保护站点的响应头 |
| [`logger`](#logger) | 每个请求记录一行 |
| [`timeout`](#timeout) | 响应耗时过长的请求 |
| [`requestId`](#requestid) | 给每个请求一个 ID，以便在日志中跟踪它 |
| [`etag`](#etag) | `ETag` 和 `304 Not Modified` |
| [`basicAuth`](#basicauth) | 用户名和密码，使用 HTTP Basic 身份验证 |
| [`bearerAuth`](#bearerauth) | 令牌，以 `Authorization: Bearer` 发送 |
| [`compress`](#compress) | 压缩响应体 |

## 安装 {#install}

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-cho
```

```sh [Node.js]
npx jsr add @chojs/vendor-cho
```

```sh [Bun]
bunx jsr add @chojs/vendor-cho
```

:::

## 设置作用域和顺序 {#scope-and-order}

这个包的中间件放在两个位置之一。

| 作用域 | 位置 | 对哪些请求运行 | 适用于 |
| --- | --- | --- | --- |
| **路由器中间件** | `new ChoLinker({ middlewares: [...] })` | 每个请求，包括没有路由匹配的请求 | 内置路由器 |
| **路由中间件** | 功能模块、控制器或方法上的 [`@Middlewares`](/api/web#symbol-Middlewares) | 匹配这些路由的请求 | 内置路由器、Hono 和 Fastify |

它们是普通的 chō 中间件，所以在 [Hono](/zh/adapters/hono) 和 [Fastify](/zh/adapters/fastify) 上，用 `@Middlewares` 声明后就会运行。要在这些路由器上作用于每个请求，请使用路由器自己的中间件或插件。路由作用域的说明见 [围绕路由运行中间件](/zh/web/middlewares)。

列表中的第一个中间件在最外层。这个示例在路由器上放了五个，在一个控制器上放了一个。它是一个完整的文件，需要 `@chojs/web` 和 `@chojs/vendor-cho`，不使用教程中的 `app.ts`。把它保存为 `vendor.ts`。

```ts
import {
  Args, Body, ChoLinker, ChoWeb, type ChoWebContext, Controller, Get, isChoError, Middlewares,
  Module, Post,
} from "@chojs/web";
import {
  basicAuth, bearerAuth, bodyLimit, cors, logger, REQUEST_ID, requestId, secureHeaders,
} from "@chojs/vendor-cho";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured(ctx: ChoWebContext) {
    return { id: "42", request: ctx.state.get(REQUEST_ID) };
  }

  @Post("")
  @Args(Body("title"))
  create(title: unknown) { return { title }; }
}

@Middlewares(bearerAuth({ token: "desk-token" })) // these routes only
@Controller({ route: "loans" })
class Loans {
  @Get("")
  list() { return []; }
}

@Module({ controllers: [Books, Loans] })
class Library {}

const app = await ChoWeb.create(Library, {
  linker: new ChoLinker({
    middlewares: [ // every request, in this order: the first is the outermost
      logger({ format: ({ method, path, status }) => `log: ${method} ${path} ${status}` }),
      requestId(),
      cors({ origin: "https://catalog.example" }),
      secureHeaders(),
      bodyLimit({ maxSize: 64 }),
    ],
  }),
});

const send = async (label: string, request: Request, ...headers: string[]) => {
  const response = await app.handler(request);
  const seen = headers.map((name) => name + "=" + response.headers.get(name));
  console.log(label, "->", response.status, await response.text(), seen.join(" "));
};
const origin = { origin: "https://catalog.example" };

await send("preflight", new Request("http://library/no/such/path", {
  method: "OPTIONS",
  headers: { ...origin, "access-control-request-method": "POST" },
}), "access-control-allow-origin", "access-control-allow-methods");
await send("read", new Request("http://library/books/featured", {
  headers: { ...origin, "x-request-id": "desk-7" },
}), "x-request-id", "access-control-allow-origin", "x-frame-options", "vary");
const large = JSON.stringify({ title: "A".repeat(100) });
await send("large", new Request("http://library/books", {
  method: "POST",
  headers: { "content-length": String(large.length) },
  body: large,
}));
await send("no token", new Request("http://library/loans"), "www-authenticate");
await send("token", new Request("http://library/loans", {
  headers: { authorization: "Bearer desk-token" },
}));

for (const make of [() => cors({ credentials: true }), () => basicAuth({ username: "desk", password: "" })]) {
  try {
    make();
  } catch (error) {
    if (!isChoError(error)) throw error;
    console.log(error.code + ": " + error.message);
  }
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env vendor.ts
```

```sh [Node.js]
npx tsx vendor.ts
```

```sh [Bun]
bun run vendor.ts
```

:::

```text
log: OPTIONS /no/such/path 204
preflight -> 204  access-control-allow-origin=https://catalog.example access-control-allow-methods=GET, HEAD, PUT, POST, DELETE, PATCH
log: GET /books/featured 200
read -> 200 {"id":"42","request":"desk-7"} x-request-id=desk-7 access-control-allow-origin=https://catalog.example x-frame-options=SAMEORIGIN vary=Origin
log: POST /books 413
large -> 413 Payload Too Large 
log: GET /loans 401
no token -> 401 Unauthorized www-authenticate=Bearer
log: GET /loans 200
token -> 200 [] 
CHO_VENDOR_INVALID_OPTION: cors(): credentials needs an origin that is not "*": list the origins that may send credentials, or give a function
CHO_VENDOR_INVALID_OPTION: basicAuth(): the username and the password must not be empty
```

这些输出行说明：

- **`preflight`**：路由器上的 `cors` 响应了一个 `OPTIONS` 请求，它的路径没有任何路由声明。排在第一位的 `logger` 看到了它。
- **`read`**：`requestId` 保留了客户端发送的 ID，处理函数从 `ctx.state` 读到了它，响应带有 `cors` 和 `secureHeaders` 的响应头。
- **`large`**：`bodyLimit` 在处理函数运行之前拒绝了一个 112 字节的请求体。
- **`no token`** 和 **`token`**：`bearerAuth` 只保护 `Loans` 控制器。
- 最后两行是选项错误，在创建中间件时抛出。

路由器中间件放进 `ctx.state` 的东西，例如请求 ID 或已通过身份验证的用户，路由的中间件和处理函数都能读到。

## `cors` {#cors}

跨源资源共享（Cross-Origin Resource Sharing）让其他源的页面可以从浏览器调用应用。

```ts
cors({
  origin: ["https://example.com", "https://admin.example.com"],
  credentials: true,
  maxAge: 600,
});
```

| 选项 | 默认值 | 用途 |
| --- | --- | --- |
| `origin` | `"*"` | 允许的源：`"*"`、一个字符串、一个列表，或一个返回 `true` 的函数 `(origin, ctx)`（可以是 `async`） |
| `methods` | `GET`、`HEAD`、`PUT`、`POST`、`DELETE`、`PATCH` | 跨源请求可以使用的方法 |
| `allowedHeaders` | 预检请求所要求的请求头 | 跨源请求可以发送的请求头 |
| `exposedHeaders` | 无 | 脚本可以读取的响应头 |
| `credentials` | `false` | 请求是否可以携带 cookie 或授权信息。它需要一个不是 `"*"` 的 `origin` |
| `maxAge` | 不发送 | 浏览器可以把预检响应保留多久，以秒为单位 |

它的行为：

- **预检请求**（带有 `Access-Control-Request-Method` 的 `OPTIONS` 请求）由中间件自己响应 `204`。处理函数不运行。
- **其他任何请求**照常运行，CORS 响应头被添加到它的响应上。
- 没有 `Origin` 请求头的请求会运行，不会得到 CORS 响应头。来自不被允许的源的请求也会运行，同样得不到：拒绝把响应交给页面的是浏览器。
- **`credentials: true` 需要一个不是 `"*"` 的 `origin`。** 如示例所示，`cors({ credentials: true })` 在创建中间件时抛出 `CHO_VENDOR_INVALID_OPTION`。浏览器会拒绝带凭据的 `*`，而如果改为回显每个请求的源，任何站点都能带着用户的 cookie 读取响应。请列出允许的源，或提供一个函数。
- 只要 `origin` 不是 `"*"`，每个响应都会加上 `Vary: Origin`，包括对没有 `Origin` 请求头的请求的响应。这样缓存就会把这些响应分开保存。

**把它放在路由器上。** 浏览器把预检请求发送到真实请求的路径，方法为 `OPTIONS`。路由中间件只对匹配到路由的请求运行，所以放在那里时，它只在存在 [`@Options`](/api/web#symbol-Options) 路由的地方响应预检请求。放在路由器上，它对每个路径都响应预检请求。

## `bodyLimit` {#bodylimit}

用 `413 Payload Too Large` 拒绝请求体超过限制的请求。基于标准 `Request` 的服务器自身没有限制：没有它，读取请求体的处理函数会把请求体全部读完。

```ts
bodyLimit({ maxSize: 1024 * 1024 }); // 1 MB
```

| 选项 | 默认值 | 用途 |
| --- | --- | --- |
| `maxSize` | 必填 | 请求体的最大大小，以字节为单位 |
| `onExceeded` | `413`，`Payload Too Large` | 一个 `(ctx)` 函数，由它代为响应 |

- 声明了大小（`Content-Length`）且超过限制的请求会立即被拒绝，什么也不读取。
- 没有声明大小的请求（分块的请求体）在读取时计数。超过限制时，处理函数中的读取会以一个错误码为 `CHO_VENDOR_BODY_TOO_LARGE` 的 `ChoError` 失败，并且无论调用链的其余部分如何处理这个错误，请求都会得到 `413`。
- 用 `@Middlewares` 给某个处理函数（例如上传）设置更大的限制。[接收 multipart 文件上传](/zh/recipes/uploads)

## `secureHeaders` {#secureheaders}

添加浏览器用来保护站点的响应头。

```ts
secureHeaders({
  "content-security-policy": "default-src 'self'",
  "x-frame-options": "DENY",
  "strict-transport-security": false, // leave this default out
});
```

| 响应头 | 默认值 |
| --- | --- |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Origin-Agent-Cluster` | `?1` |
| `Referrer-Policy` | `no-referrer` |
| `Strict-Transport-Security` | `max-age=15552000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `X-DNS-Prefetch-Control` | `off` |
| `X-Download-Options` | `noopen` |
| `X-Frame-Options` | `SAMEORIGIN` |
| `X-Permitted-Cross-Domain-Policies` | `none` |
| `X-XSS-Protection` | `0` |

选项按名称对应响应头：字符串设置一个响应头（默认的或其他任何的），`false` 去掉一个默认值。响应已有的响应头会被保留。默认没有 `Content-Security-Policy`。

## `logger` {#logger}

每个请求完成时写出一行：`GET /books/42 200 3ms`。查询字符串不包含在内。失败的请求也会被记录（`GET /books/42 failed 3ms`），它的错误继续向外传递。

```ts
logger({
  log: (line) => log.info(line), // default: console.log
  format: ({ method, path, status, ms }) =>
    JSON.stringify({ method, path, status, ms }),
});
```

`format` 收到 `method`、`path`、`status`（请求失败时为 `undefined`）、`ms`、`error` 和上下文。

## `timeout` {#timeout}

当调用链的其余部分耗时超过限制时，响应 `504 Gateway Timeout`。

```ts
timeout({ ms: 5000 });
```

| 选项 | 默认值 | 用途 |
| --- | --- | --- |
| `ms` | 必填 | 限制，以毫秒为单位 |
| `onTimeout` | `504`，`Gateway Timeout` | 一个 `(ctx)` 函数，由它代为响应 |

请求在到达限制时得到响应，但正在运行的代码不会被停止：JavaScript 没有办法停止它。它的结果或错误会被丢弃。

## `requestId` {#requestid}

给每个请求一个 ID。如果请求自带的 ID（`x-request-id` 请求头）是一个简短、安全的字符串，就使用它：最多 255 个字母、数字和 `_ - . = + / :`。否则就是一个新的 UUID。它保存在 `ctx.state` 中，并随响应发回。

```ts
import { REQUEST_ID, requestId } from "@chojs/vendor-cho";

requestId(); // or requestId({ header: "x-trace-id", generate: (ctx) => … })

// later, in a middleware or a handler
ctx.state.get(REQUEST_ID);
```

## `etag` {#etag}

用响应体的哈希给每个响应打上标签（`ETag`），并对已经持有该标签的请求（`If-None-Match`）响应不带响应体的 `304 Not Modified`。

```ts
etag(); // or etag({ weak: true })
```

- 它作用于得到 `200` 响应的 `GET` 和 `HEAD` 请求。
- 为了计算哈希，响应体会被完整读取：不要把它用在流式传输的路由上。
- 服务器发送事件的流（[`@Sse`](/api/web#symbol-Sse) 处理函数）原样传递：它的响应体不会被读取。
- 已经有 `ETag` 的响应保留原有的标签。

## `basicAuth` {#basicauth}

使用 HTTP Basic 身份验证要求提供用户名和密码。其他情况一律响应 `401`，并带上让浏览器提示输入的 `WWW-Authenticate` 响应头。只在 HTTPS 上使用它。

```ts
basicAuth({ username: "ada", password: "secret" });

basicAuth({
  realm: "Admin",
  verify: async (username, password, ctx) => {
    const user = await users.login(username, password);
    if (user) ctx.state.set("user", user);
    return user !== undefined;
  },
});
```

| 选项 | 默认值 | 用途 |
| --- | --- | --- |
| `username`、`password` | 没有 `verify` 时必填 | 唯一被接受的用户。它们以恒定时间比较 |
| `verify` | 无 | 一个 `(username, password, ctx)` 函数，返回是否接受，用来代替上面这一对值。可以是 `async` |
| `realm` | `Secure Area` | 质询 `WWW-Authenticate: Basic realm="…"` 中的名称，浏览器会在提示框中显示它 |

**空的 `username` 或 `password` 会**在创建中间件时**抛出** `CHO_VENDOR_INVALID_OPTION`，如示例的最后一行所示。用 `env("ADMIN_PASSWORD") ?? ""` 读取密码而环境变量未设置时，得到的就是这种情况：应用在启动时停止，不会带着空密码提供服务。

## `bearerAuth` {#bearerauth}

要求提供令牌，以 `Authorization: Bearer <token>` 发送。没有这个请求头的请求得到 `401` 和 `WWW-Authenticate: Bearer`；令牌不被接受的请求得到 `401` 和 `error="invalid_token"`。

```ts
bearerAuth({ token: "s3cret" }); // or a list of tokens

bearerAuth({
  verify: async (token, ctx) => {
    const claims = await tokens.verify(token); // a JWT, say
    if (claims) ctx.state.set("claims", claims);
    return claims !== undefined;
  },
});
```

## `compress` {#compress}

为接受压缩的客户端用 `gzip` 或 `deflate` 压缩响应体。

```ts
compress(); // or compress({ threshold: 4096 })
```

- 响应满足以下条件时可以压缩：响应体是文本类型（文本、JSON、XML、JavaScript、SVG），尚未压缩，没有声明 `Cache-Control: no-transform`，也没有声明小于 `threshold`（默认 1024 字节）的长度。
- 这项判断忽略媒体类型的参数：`application/ld+json; charset=utf-8` 符合条件。
- **响应体的片段永远不会被压缩：** `206` 响应，或带有 `Content-Range` 响应头的响应，会原样传递。
- 服务器发送事件的流（`@Sse` 处理函数）永远不会被压缩：事件一产生就发出。
- **每个可以压缩的响应都会加上 `Vary: Accept-Encoding`**，对拿到未压缩响应的客户端也是如此，这样缓存就会把两者分开保存。
- **强 `ETag` 只在响应体被压缩时才变成弱 `ETag`。** 未压缩的响应保留它的标签。
- 响应体以流的方式压缩，所以流式响应仍然是流式的。
- 它使用标准的 `CompressionStream`；在没有它的运行时上，这个中间件什么也不改变。不支持 Brotli。

## 错误 {#errors}

| 错误码 | 何时抛出 | 位置 |
| --- | --- | --- |
| `CHO_VENDOR_INVALID_OPTION` | 中间件的某个选项有误：`cors({ credentials: true })`、`basicAuth` 的空密码、不是整数字节数的 `maxSize` | 创建中间件时，也就是应用提供服务之前 |
| `CHO_VENDOR_BODY_TOO_LARGE` | 没有声明长度的请求体超过了 `bodyLimit` 的限制 | 在处理函数中读取请求体的地方。中间件响应 `413` |

两者都是 `ChoError`；用 [`isChoError`](/api/core#symbol-isChoError) 匹配错误码。拒绝请求的中间件返回一个 `Response`（`401`、`413`、`504`）：不会抛出任何东西，也不会调用错误处理函数。

每个中间件的所有规则见 [`@chojs/vendor-cho` 的规范](https://github.com/cho-js/cho/blob/main/vendor/cho/specs.md)。
