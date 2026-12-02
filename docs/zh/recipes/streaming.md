---
description: "从 chō 路由以 ReadableStream 返回换行分隔的 JSON，让客户端在下一条记录生成的同时读取每一条记录。"
---

# 在记录可用时流式传输响应

当客户端可以独立处理每条记录时，使用换行分隔的 JSON。返回一个响应体为 `ReadableStream<Uint8Array>` 的 `Response`。下面的每次拉取读取一条记录，所以生产方不必构建一个庞大的 JSON 数组。

## 编码异步数据源 {#encode-an-async-data-source}

这个示例是一个完整的文件，有自己的模块和监听器。它只需要一个带有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 的那个项目，但不使用该项目的 `app.ts`。把它保存为 `streaming.ts`。

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

function asNdjson(records: AsyncIterable<unknown>): Response {
  const iterator = records[Symbol.asyncIterator]();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const row = await iterator.next();
        if (row.done) controller.close();
        else controller.enqueue(encoder.encode(JSON.stringify(row.value) + "\n"));
      } catch (error) {
        controller.error(error);
        await iterator.return?.();
      }
    },
    async cancel() { await iterator.return?.(); },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8" },
  });
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Controller()
class Exports {
  @Get("export")
  export() {
    async function* books() {
      try {
        yield { id: "41", title: "The Iliad" };
        await pause(2000); // stands for a slow source
        yield { id: "42", title: "The Odyssey" };
      } finally {
        console.log("source released"); // also when the client leaves early
      }
    }
    return asNdjson(books());
  }
}

@Module({ controllers: [Exports] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

`asNdjson` 把任何 `AsyncIterable` 变成响应。`pull` 每次向数据源要一条记录，所以慢的客户端会让数据源慢下来。`cancel` 在客户端离开时运行，让数据源有机会释放它持有的东西。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env streaming.ts
```

```sh [Node.js]
npx tsx streaming.ts
```

```sh [Bun]
bun run streaming.ts
```

:::

## 试一试：观察记录到达 {#try-it-watch-the-records-arrive}

在第二个终端中，`-N` 让 `curl` 在字节到达时立即打印：

```console
$ curl -N http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
{"id":"42","title":"The Odyssey"}
```

第一行立刻出现，第二行在两秒后出现，此时请求仍然打开。流结束时，服务器终端打印 `source released`。

现在提前离开：`--max-time 1` 在一秒后关闭连接。

```console
$ curl -N --max-time 1 http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
curl: (28) Operation timed out after 1006 milliseconds with 32 bytes received
```

大约一秒后，服务器再次打印 `source released`：流被取消了，生成器的 `finally` 在它挂起的那一步结束时运行。

## 客户端和真实数据源需要什么 {#what-a-client-and-a-real-source-need}

每一行都可以单独解析，但网络分块可能把一行拆开，也可能包含好几行。客户端要在两次读取之间缓冲不完整的行。

对于数据库游标，把 `ctx.req.signal` 传给可能阻塞的操作，并像上面的生成器那样，在生产方的 `finally` 中释放游标。如果客户端需要有意义的 HTTP 状态码，请在返回流式响应**之前**检查权限并获取可能失败的资源。响应体一旦开始，状态码就已发出：生产方的错误只能结束流。

在 [Fastify](/zh/adapters/fastify) 上，`app.handler` 会缓冲响应体。请使用原生监听器来观察记录一条一条到达。
