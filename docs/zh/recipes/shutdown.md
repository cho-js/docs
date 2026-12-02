---
description: "收到 SIGINT 或 SIGTERM 时停止 chō HTTP 服务器：先用 server.close() 排空进行中的请求，再由 app.close() 释放提供者。"
---

# 在释放资源之前排空 HTTP 请求

HTTP 监听器管理客户端连接。应用的注入器管理它所创建的提供者的生命周期，例如数据库连接池。先停止监听器，这样仍在使用某个存储的请求可以在存储关闭之前完成。

## 安装关闭处理函数 {#install-a-shutdown-handler}

这个示例是一个完整的文件，有自己的模块和监听器。它只需要一个带有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 的那个项目，但不使用该项目的 `app.ts`。把它保存为 `shutdown.ts`。这个入口在 Deno、Node.js 和 Bun 上不用改动就能运行：`node:process` 在三者上都可用。它同时处理 Ctrl+C（`SIGINT`）和服务管理器的终止信号（`SIGTERM`）。`Store` 提供者和那条慢路由是为了让顺序看得见。

```ts
import process from "node:process";
import { ChoWeb, Controller, Get, Injectable, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Injectable()
class Store {
  open = true;
  read() {
    if (!this.open) throw new Error("the store is closed");
    return { id: "42", title: "The Odyssey" };
  }
  [Symbol.asyncDispose]() {
    this.open = false;
    console.log("store closed");
    return Promise.resolve();
  }
}

@Controller({ route: "books", dependencies: [Store] })
class Books {
  constructor(readonly store: Store) {}

  @Get("slow")
  async slow() {
    await new Promise((resolve) => setTimeout(resolve, 3000)); // a long lookup
    return this.store.read(); // still needs the store
  }
}

@Module({ providers: [Store], controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000, closeTimeout: 10_000 });
console.log("Listening on http://127.0.0.1:" + server.port);
let closing: Promise<void> | undefined;

async function shutdown() {
  console.log("draining");
  try {
    await server.close(); // 1. no new request, and the active ones finish
  } finally {
    await app.close(); //    2. then the providers are disposed of
  }
  console.log("stopped");
}

function stop() {
  closing ??= shutdown().catch((error) => {
    console.error("Shutdown failed", error);
    process.exitCode = 1;
  });
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env shutdown.ts
```

```sh [Node.js]
npx tsx shutdown.ts
```

```sh [Bun]
bun run shutdown.ts
```

:::

## 试一试：在请求进行中停止进程 {#try-it-stop-the-process-during-a-request}

在第二个终端中发起那个慢请求。三秒之内，在第一个终端中按 Ctrl+C。

```console
$ curl http://127.0.0.1:3000/books/slow
{"id":"42","title":"The Odyssey"}
```

请求完成了，第一个终端显示出顺序：

```text
Listening on http://127.0.0.1:3000
draining
store closed
stopped
```

`store closed` 出现在响应之后：`server.close()` 等待了进行中的请求，之后 `app.close()` 才释放存储。如果两个调用的顺序反过来，慢请求会发现存储已经关闭。随后进程自行退出，因为已经没有打开的东西了。

排空期间发来的新请求不会被处理：Deno 对它响应 `503`，在 Node.js 和 Bun 上连接会被拒绝。

## 选择排空超时 {#choose-a-drain-timeout}

`closeTimeout` 是服务器留给进行中的请求的时间，以毫秒为单位，超过之后它会切断仍然打开的连接。没有它时，`server.close()` 会一直等到请求运行结束，而一个打开的事件流会让它永远挂起。请根据预期最长的请求来选择它，并让它低于宿主环境的终止期限，给 `app.close()` 留出时间：如果监管程序先杀死了进程，释放就会被跳过。

对于长连接，让处理函数观察 `ctx.req.signal`，并在客户端断开连接时释放订阅或游标。

## 其他监听器 {#other-listeners}

使用 Fastify 时没有 `serve`：先 await `app.linked.instance.close()` 来停止它的原生监听器，再调用 `app.close()`。如果某个消息消费者借用了 Web 应用的注入器，请先关闭它并等待它进行中的投递完成，再调用 `app.close()`。[依赖的初始化与释放](/zh/di/lifecycle) · [在 HTTP 和消息之间共享存储](/zh/message/with-web)
