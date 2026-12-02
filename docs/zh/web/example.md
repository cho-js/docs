---
description: "在快速开始的基础上加入注入的存储、带校验的 POST 路由和 Location 响应头，然后用 curl 检查每个响应。"
---

# 构建可写入的图书目录

扩展 [以 JSON 返回一本书](/zh/web/quick-start) 的应用，让客户端可以创建一本书，跟随它的 `Location`，并取回存储的记录。你要添加 `catalog.ts`，替换 `app.ts`，并保留 `main.ts`。这个示例把状态保存在内存中，只在一个应用的生存期内有效。

## 1. 为存储指定所有者 {#_1-give-the-store-an-owner}

在 `main.ts` 旁边创建 `catalog.ts`。存储负责分配标识符并拥有这些记录。它可以脱离 HTTP 单独测试。

<<< @/examples/catalog/catalog.ts

## 2. 注册存储和路由 {#_2-register-the-store-and-routes}

用下面的内容替换 `app.ts`；`main.ts` 保持不变。两个方法使用同一个注入的 `Catalog` 实例。POST 处理函数只有在校验器成功之后才会收到去除首尾空白的标题。它的 [`@Doc`](/api/web#symbol-Doc) 声明为读取 API 描述的工具记录了 `201` 响应。

<<< @/examples/catalog/app.ts

1. `dependencies: [Catalog]` 告诉注入器把注册在 `Library` 中的存储传给控制器的构造函数。因此 POST 和之后的 GET 能找到同一个生成的标识符。
2. `Body("title", bookTitle)` 选取该字段。`validate()` 调用 `bookTitle.parse`，并把去除首尾空白的字符串传给 `create`。无效的输入在映射发生变化之前就被拦下。
3. `this.catalog.add(title)` 创建记录。`Response.json` 设置实际的状态码和 `Location` 响应头。`@Doc` 为 OpenAPI 描述该响应。
4. `Param("id")` 在 GET 时读取标识符。只有在查找不到记录时，`??` 后备值才给出 404。

## 3. 创建并取回记录 {#_3-create-and-retrieve-a-record}

用快速开始的 `main.ts` 启动服务器，不做任何修改：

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

在另一个终端中创建一本书：

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" The Odyssey "}'
HTTP/1.1 201 Created
location: /api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
Content-Type: application/json

{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

这是 Deno 的输出，去掉了其中的 `date` 和 `content-length` 行；其他运行时写出相同的状态码、`Location` 和响应体。你的标识符会不同：存储为每本书生成一个。标题在到达时已去除首尾空白。复制 `Location` 响应头中的路径，并向同一个服务器请求它：

```console
$ curl http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

## 4. 检查两种不同的失败 {#_4-check-two-distinct-failures}

只有空格的标题会在 `create` 运行之前被校验中间件拒绝：

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" "}'
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":"Invalid request","source":"body","key":"title","issues":[{"message":"Supply a non-empty title"}]}
```

未知的标识符能匹配路由，由控制器响应：

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

| 发送 | 预期的响应 | 由哪个组件响应 |
| --- | --- | --- |
| `POST /api/books`，带有 `{"title":" "}` | `400`，带有 `key: "title"` | 校验中间件 |
| `GET /api/books/missing` | `404`，带有 `{"error":"Book not found"}` | 路由匹配成功之后的控制器 |

## 试一试：重启进程 {#try-it-restart-the-process}

用 Ctrl+C 停止服务器，再次启动它，并请求你在第 3 步复制的路径：

```console
$ curl -i http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

新进程有一个新的 `Catalog`，其中的映射是空的。要添加持久存储，在 `Catalog` 令牌下注册一个由数据库支持的存储，并在拥有连接的对象上实现[释放](/zh/di/lifecycle)。

## 下一步 {#next}

- [在内存中测试 HTTP 应用](/zh/web/testing) 不使用端口就检查这次写入和读取。
- [发布 OpenAPI 文档](/zh/web/openapi) 提供一个页面，客户端可以在其中探索这两个操作。
