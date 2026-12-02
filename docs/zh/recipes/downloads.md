---
description: "在 Deno、Node.js 和 Bun 上，从 chō 路由把生成的报告或磁盘上的文件作为下载发送，并设置 Content-Disposition。"
---

# 发送文件供下载

把 `Content-Disposition` 设为 `attachment`，并选择与这些字节相符的 `Content-Type`。响应体可以来自内存，也可以来自文件流。

这个示例是一个完整的文件，有自己的模块和监听器。它只需要一个带有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 的那个项目，但不使用该项目的 `app.ts`。把它保存为 `downloads.ts`。它有两条路由：一条是在内存中生成的小报告，另一条是用 `node:fs` 从磁盘流式读取的现有文件；Deno、Node.js 和 Bun 都提供 `node:fs`。

```ts
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

const archivePath = "./exports/catalog.zip"; // a fixed path the application owns

@Controller()
class Downloads {
  @Get("inventory.csv")
  inventory() {
    const report = "id,title\r\n41,The Iliad\r\n42,The Odyssey\r\n";
    return new Response(report, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="inventory.csv"',
      },
    });
  }

  @Get("archive")
  async archive() {
    let size: number;
    try {
      size = (await stat(archivePath)).size;
    } catch (error) {
      if ((error as { code?: string }).code === "ENOENT") {
        return new Response("Export unavailable", { status: 404 });
      }
      throw error;
    }
    const body = Readable.toWeb(createReadStream(archivePath)) as ReadableStream<Uint8Array>;
    return new Response(body, {
      headers: {
        "content-type": "application/zip",
        "content-length": String(size),
        "content-disposition": 'attachment; filename="catalog 2026.zip"',
      },
    });
  }
}

@Module({ controllers: [Downloads] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

为第二条路由创建一个文件，然后启动服务器。在 Deno 上，进程需要对该文件夹的读取权限。

```sh
mkdir -p exports
head -c 300000 /dev/urandom > exports/catalog.zip
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env --allow-read=exports downloads.ts
```

```sh [Node.js]
npx tsx downloads.ts
```

```sh [Bun]
bun run downloads.ts
```

:::

## 检查生成的报告 {#check-the-generated-report}

```console
$ curl -D - -o inventory.csv http://127.0.0.1:3000/inventory.csv
HTTP/1.1 200 OK
content-type: text/csv; charset=utf-8
content-disposition: attachment; filename="inventory.csv"
content-length: 40

$ cat inventory.csv
id,title
41,The Iliad
42,The Odyssey
```

这是 Deno 的输出，去掉了其中的 `date` 行。路由设置的两个响应头在 Node.js 和 Bun 上相同；其他响应头行因运行时而异。对于动态生成的 CSV，请用 CSV 写入器为字段值加引号并转义。

## 检查磁盘上的文件 {#check-the-file-from-disk}

```console
$ curl -s -D - -o got.zip http://127.0.0.1:3000/archive
HTTP/1.1 200 OK
content-type: application/zip
content-disposition: attachment; filename="catalog 2026.zip"
content-length: 300000

$ cmp got.zip exports/catalog.zip && echo identical
identical
$ mv exports/catalog.zip exports/away.zip
$ curl -i http://127.0.0.1:3000/archive
HTTP/1.1 404 Not Found
```

- `stat` 在创建响应之前运行，所以文件不存在时会得到 `404`。响应体开始发送之后，错误只能中断下载。
- `Readable.toWeb(createReadStream(path))` 给出 `Response` 接受的 `ReadableStream`。文件随着客户端的消费而读取，不会整个加载。
- 路由根据 `stat` 声明 `content-length`。Deno 和 Node.js 会发送它；Bun 以分块方式发送流，不带长度。
- 下载文件名的选择与存储路径无关。像这里这样带空格的名称必须放在双引号中。对于用户选择的导出，请通过标识符查找由应用掌管的路径；绝不要根据请求来构造路径。
- 如果浏览器内联显示了文件，先检查 `Content-Disposition`，再考虑修改流。

在 [Fastify](/zh/adapters/fastify) 上测试下载时，请使用原生监听器：`app.handler` 在那里会缓冲响应体。
