---
description: "在 chō 路由中用 ctx.req.formData() 接收 multipart 文件上传，并用 @chojs/vendor-cho 的 bodyLimit 限制请求大小。"
---

# 接收 multipart 文件上传

浏览器的文件上传使用 `multipart/form-data`。用 `ctx.req.formData()` 读取它。chō 的 [`Form`](/api/web#symbol-Form) 参数读取器用于 URL 编码的文本字段。

## 限制请求并检查文件 {#limit-the-request-and-inspect-the-file}

`@chojs/web` 中没有任何东西限制请求体的大小，所以上传路由需要 `@chojs/vendor-cho` 的 [`bodyLimit`](/zh/adapters/middlewares#bodylimit)。安装这个包：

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

这个示例是一个完整的文件，有自己的模块和监听器。它只需要一个带有 `@chojs/web` 和 `@chojs/vendor-cho` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 的那个项目，但不使用该项目的 `app.ts`。把它保存为 `uploads.ts`。

```ts
import { ChoWeb, type ChoWebContext, Controller, Middlewares, Module, Post } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { bodyLimit } from "@chojs/vendor-cho";

@Controller()
class Imports {
  @Middlewares(bodyLimit({ maxSize: 2 * 1024 * 1024 }))
  @Post("imports")
  async upload(ctx: ChoWebContext) {
    let form: FormData;
    try {
      form = await ctx.req.formData();
    } catch {
      return new Response("Expected a multipart form", { status: 400 });
    }
    const file = form.get("catalog");
    if (!(file instanceof File) || file.size === 0) {
      return new Response("Supply a file in the catalog field", { status: 400 });
    }
    return Response.json({ filename: file.name, bytes: file.size });
  }
}

@Module({ controllers: [Imports] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env uploads.ts
```

```sh [Node.js]
npx tsx uploads.ts
```

```sh [Bun]
bun run uploads.ts
```

:::

## 试一试：发送一个文件，再发送三个被拒绝的请求 {#try-it-send-a-file-then-three-requests-that-are-refused}

```console
$ printf 'id,title\n42,The Odyssey\n' > books.csv
$ curl -F 'catalog=@books.csv' http://127.0.0.1:3000/imports
{"filename":"books.csv","bytes":24}
$ curl -F 'other=@books.csv' http://127.0.0.1:3000/imports
Supply a file in the catalog field
$ curl -H 'content-type: text/plain' -d 'plain text' http://127.0.0.1:3000/imports
Expected a multipart form
$ head -c 3000000 /dev/zero > big.csv
$ curl -s -o /dev/null -w '%{http_code}\n' -F 'catalog=@big.csv' http://127.0.0.1:3000/imports
413
```

第二个和第三个响应是 `400`。最后一个请求声明的长度超过了 2 MiB 的限制，所以 `bodyLimit` 在方法运行之前就拒绝了它。这个限制按整个请求体计算，包括 multipart 的分隔结构。

没有声明长度的请求（`curl -H 'Transfer-Encoding: chunked' -F 'catalog=@big.csv' …`）在 `formData()` 读取它时计数。这时读取在方法内部失败，而无论方法返回了什么，中间件仍然响应 `413`。所以在持久化上传的文件之前，要依据响应来判断，而不是依据方法是否执行到了某一行。

## 不止一个小文件 {#beyond-one-small-file}

对于多文件字段，检查 `form.getAll("catalog")` 并校验每一项。把客户端提供的文件名当作仅供显示的元数据；如果要持久化这些字节，请生成一个存储键。`formData()` 把整个表单保存在内存中。对于大型的原始上传，请选择流式格式，并把 `ctx.req.body` 传给支持背压和取消的存储写入器。
