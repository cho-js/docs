---
description: "用 @chojs/web 定义一条路由，在 Deno、Node.js 或 Bun 上提供服务，并用 curl 和在内存中检查响应。"
---

# 以 JSON 返回一本书

构建一个位于 `GET /api/books/:id` 的只读端点。你将定义一条路由、启动服务器并发送一个请求。从一个项目目录开始：[搭建 chō 项目](/zh/guide/getting-started) 为每个运行时创建一个。本教程只需要 `@chojs/web` 这一个包：

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
```

```sh [Node.js]
npx jsr add @chojs/web
```

```sh [Bun]
bunx jsr add @chojs/web
```

:::

在 Node.js 上，项目还必须是 ES 模块（`package.json` 中的 `"type": "module"`）并安装 `tsx`，就像项目搭建页面所做的那样：本站的入口使用顶层 `await`，而 `tsx` 负责运行 TypeScript 装饰器。

## 1. 定义应用 {#_1-define-the-application}

把这个文件保存为 `app.ts`。

<<< @/examples/web/app.ts

1. `@Controller({ route: "books" })` 提供控制器各方法共用的路径段。
2. `@Get(":id")` 再匹配一个路径段。`@Args(Param("id"))` 把它解码后的值读入 `find` 的第一个参数。因此 URL `/api/books/42` 提供的是字符串 `"42"`。
3. `return { id, title: "The Odyssey" }` 提供响应体。chō 序列化这个对象并设置 JSON 内容类型。
4. `@Module` 注册控制器。`ChoWeb.create(Library, { prefix: "api" })` 在公共前缀之下编译它的路由。

## 2. 启动本地服务器 {#_2-start-a-local-server}

把这个文件保存为 `main.ts`，放在它旁边。把监听放在单独的文件里，测试就可以直接导入 `app.ts`。

<<< @/examples/web/main.ts

`await createApp()` 在进程打开端口之前完成初始化。`serve(app, …)` 把传入的请求转发给应用的处理函数，也就是下文在内存中使用的同一个函数。返回的服务器对象暴露了监听端口。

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

每条命令都会打印 `Library listening on http://127.0.0.1:3000`。在 Deno 上需要 `--allow-env`，因为 chō 在创建应用时会读取 `CHO_DEBUG` 和 `CHO_DEBUGLOG` 变量；没有这个标志，Deno 会停下来请求该权限。

## 3. 检查路由 {#_3-check-the-route}

在第二个终端中运行：

```console
$ curl -i http://127.0.0.1:3000/api/books/42
HTTP/1.1 200 OK
content-type: application/json
content-length: 33

{"id":"42","title":"The Odyssey"}
```

这是 Deno 的输出，省略了它的 `date` 行。状态行和响应体在 Node.js 和 Bun 上相同；响应头的各行因运行时而异（例如，Node.js 发送 `Transfer-Encoding: chunked` 而不是长度）。请求不带应用前缀的 `/books/42`，可以看到路由器的 `404 Not Found`。按 Ctrl+C 停止服务器。

## 4. 在内存中发送同样的请求 {#_4-send-the-same-request-in-memory}

`app.handler` 接受标准的 `Request` 并返回 `Response`，因此不需要端口就能检查路由。把这个文件保存为 `check.ts`，放在 `app.ts` 旁边。

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  const response = await app.handler(new Request("http://library/api/books/42"));
  console.log(response.status, await response.text());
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

```text
200 {"id":"42","title":"The Odyssey"}
```

## 试一试：一次移动所有路由 {#try-it-move-every-route-at-once}

在 `app.ts` 中，把 `prefix: "api"` 改为 `prefix: "v2"`，重启服务器并运行：

```console
$ curl http://127.0.0.1:3000/v2/books/42
{"id":"42","title":"The Odyssey"}
$ curl http://127.0.0.1:3000/api/books/42
Not Found
```

前缀属于应用，所以所有控制器一起移动。如果只想移动图书相关的端点，应改为修改控制器的 `route`。在进入下一页之前，把前缀改回 `api`。

## 下一步 {#next}

- [构建可写入的图书目录](/zh/web/example) 为这个应用添加存储和一条 `POST` 路由。
- [在内存中测试 HTTP 应用](/zh/web/testing) 把上面的检查变成测试。
- [在 Cloudflare Workers 上提供 HTTP 应用](/zh/guide/cloudflare-workers) 把同一个处理函数导出为 Worker。
