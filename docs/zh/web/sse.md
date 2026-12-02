---
description: "用 @Sse 声明服务器发送事件流，在流开始之前拒绝请求，保持连接存活，并在内存中和用 curl 测试它。"
---

# 发送服务器发送事件

当客户端需要通过一个 HTTP 响应接收多个事件时，使用 [`@Sse`](/api/web#symbol-Sse)。异步生成器是一种方便的生产方式。每个 `yield` 写出一个事件，迭代器完成时响应结束。

本页使用自己的三个文件：`sse.ts`、`sse-main.ts` 和 `sse_test.ts`。它们只需要一个装有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 中的项目，并且不会修改其中的 `app.ts` 或 `main.ts`。

## 声明三个流 {#declare-three-streams}

把下面的代码保存为 `sse.ts`。

```ts
import {
  Args, Body, ChoWeb, type ChoWebContext, Controller, Header, Module, Param, Sse,
} from "@chojs/web";

const imports = new Set(["7"]);

@Controller({ route: "imports" })
class Imports {
  // A finite stream: every yield is one event.
  @Sse("progress")
  async *progress() {
    yield { event: "progress", id: "1", data: { rows: 25 } };
    yield { event: "complete", id: "2", data: { rows: 50 } };
  }

  // A plain method can refuse before the stream starts.
  @Sse(":id/events")
  @Args(Param("id"), Header("last-event-id"))
  events(id: string, last: string | undefined) {
    if (!imports.has(id)) return new Response("No such import", { status: 404 });
    if (last === "2") return new Response(null, { status: 204 }); // nothing more: stop reconnecting
    return this.progress();
  }

  // A stream that answers a POST, stays open and keeps the connection alive.
  @Sse("watch", { method: "POST", keepAlive: 1000 })
  @Args(Body<{ shelf: string }>())
  async *watch(body: { shelf: string }, ctx: ChoWebContext) {
    try {
      yield { event: "watching", data: body.shelf };
      await new Promise((resolve) => ctx.req.signal.addEventListener("abort", resolve));
    } finally {
      console.log("stopped watching", body.shelf);
    }
  }
}

@Module({ controllers: [Imports] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

把这个入口保存为 `sse-main.ts`，放在它旁边，然后启动它。

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./sse.ts";

const app = await createApp();
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env sse-main.ts
```

```sh [Node.js]
npx tsx sse-main.ts
```

```sh [Bun]
bun run sse-main.ts
```

:::

## 观察事件流 {#observe-the-event-stream}

在第二个终端中请求有限的流。`-N` 标志禁用 curl 的输出缓冲。

```console
$ curl -iN http://127.0.0.1:3000/imports/progress
HTTP/1.1 200 OK
content-type: text/event-stream
cache-control: no-cache, no-transform
x-accel-buffering: no

event: progress
id: 1
data: {"rows":25}

event: complete
id: 2
data: {"rows":50}

```

运行时会添加自己的行，例如 `date` 和 `transfer-encoding`。chō 在每个事件流上设置三个响应头：

| 响应头 | 值 | 原因 |
| --- | --- | --- |
| `content-type` | `text/event-stream` | `EventSource` 期望的类型 |
| `cache-control` | `no-cache, no-transform` | 途中没有任何环节会保留或改写事件 |
| `x-accel-buffering` | `no` | 作为反向代理的 nginx 会立即转发每个事件，而不是攒起整个响应。其他环节都会忽略这个响应头 |

浏览器订阅具名事件：

```js
const source = new EventSource("/imports/progress");
source.addEventListener("progress", (event) => console.log(JSON.parse(event.data)));
source.addEventListener("complete", () => source.close());
```

**`EventSource` 在正常结束后会重新连接**。迭代器完成时响应结束，浏览器会再次打开这个流。要让它停止，可以像上面那样由客户端调用 `source.close()`，也可以由服务器以状态 `204` 应答下一个请求，就像示例中的 `events` 在客户端报告了最后一个事件之后所做的那样：

```console
$ curl -i -H 'Last-Event-ID: 2' http://127.0.0.1:3000/imports/7/events
HTTP/1.1 204 No Content
```

## 选择事件字段 {#choose-the-event-fields}

| 字段 | 在线路上的含义 |
| --- | --- |
| `data` | 必填。字符串直接写出，其他值以 JSON 编码 |
| `event` | 浏览器事件的名称。没有它时，浏览器触发 `message` |
| `id` | 最后一个事件的标识符。重新连接的客户端会把它作为 `Last-Event-ID` 发回 |
| `retry` | 客户端重新连接的延迟，以毫秒为单位 |

yield 一个普通字符串，是只带 `data` 的事件的简写。要支持断点续传，读取 `Header("last-event-id")`，并从你自己数据源中的对应位置继续。yield 其他任何东西都会以 `CHO_WEB_INVALID_EVENT` 中断这个流。

## 在流开始之前拒绝 {#refuse-before-the-stream-starts}

在处理函数之前运行的一切，都和普通路由一样工作：中间件、`@Args` 和 [`validate()`](/zh/web/validation) 会以 `401` 或 `400` 应答它们拒绝的请求。

`async *` 方法的方法体则不同。它在迭代时才开始执行，此时 chō 已经发送了 `200`，所以它无法再以其他状态应答。必须能够拒绝请求的处理函数，应该是一个用 `@Sse` 装饰的普通方法，返回 `Response` 或异步可迭代对象，就像 `events` 那样：

```console
$ curl -i http://127.0.0.1:3000/imports/9/events
HTTP/1.1 404 Not Found
Content-Type: text/plain;charset=UTF-8

No such import
$ curl -N http://127.0.0.1:3000/imports/7/events
event: progress
id: 1
data: {"rows":25}

event: complete
id: 2
data: {"rows":50}

```

迭代过程中的失败会终止这个流。不会调用任何 `@Catch` 和 `onError`，因为响应已经开始：请在生成器内部捕获错误，以便记录它，或者 `yield` 一个事件来告知客户端。chō 会把被中断的流报告给 `cho:web` 调试上下文。[把路由失败转换为 HTTP 响应](/zh/web/error-handling)

## 处理长连接 {#handle-long-lived-connections}

`@Sse(route, options)` 接受两个选项：

| 选项 | 默认值 | 用途 |
| --- | --- | --- |
| `method` | `"GET"` | HTTP 方法：`GET`、`POST`、`PUT`、`PATCH` 或 `DELETE`。`EventSource` 只发送 `GET`；应答带请求体的请求的流要用 `fetch` 读取 |
| `keepAlive` | 无 | 当经过这么多毫秒而没有发送任何内容时，发送一行注释，这样代理就不会关闭空闲的连接。客户端会忽略它 |

示例中的 `watch` 两者都用了。它读取 JSON 请求体，发送一个事件，然后一直等到客户端离开。几秒钟后按 Ctrl+C 停止 curl：

```console
$ curl -N -d '{"shelf":"B7"}' http://127.0.0.1:3000/imports/watch
event: watching
data: B7

:

:

^C
```

每个 `:` 行都是一条保活注释，这里每秒一条；生产环境中常用的值是 `15000`。curl 停止时，服务器的终端打印：

```text
stopped watching B7
```

客户端断开连接时，chō 结束迭代，于是生成器的 `finally` 运行，服务器也会中止 `ctx.req.signal`。正在等待的 `async *` 方法只有在它所等待的东西完成后才会结束，所以要像 `watch` 那样把长时间的等待与这个信号关联起来，并在 `finally` 中释放订阅。在 Deno 上，第一次读取 `request.signal` 会让运行时打印一条只出现一次的提示，说明它旧有的中止行为；这是 Deno 的提示，不是错误。

关于打开的流，还有两点：

- **中间件在流打开时看到响应，而不是在流结束时**。在 `await next()` 之后它可以添加响应头，它测量到的是到达第一个字节的时间。它不能读取响应体，那样会一直等到流结束。`@chojs/vendor-cho` 的 `etag` 和 `compress` 中间件会原样放行事件流。
- **打开的流是一个进行中的请求**。`server.close()` 会等待它，如果流没有尽头，就会永远等下去。请给 `serve` 设置 `closeTimeout`。[在释放资源之前排空 HTTP 请求](/zh/recipes/shutdown)

关于原始字节流，见 [在记录可用时流式传输响应](/zh/recipes/streaming)。

## 测试单个事件 {#test-individual-events}

因为 `progress` 流会结束，测试可以读取它的整个响应体。对于保持打开的流，只读取要测试的事件，然后取消读取器；在这样的流上调用 `response.text()` 会永远等待。把下面的代码保存为 `sse_test.ts`，放在 `sse.ts` 旁边。

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./sse.ts";

test("the import stream sends two events and ends", async () => {
  const app = await createApp();
  try {
    const response = await app.handler(new Request("http://library/imports/progress"));
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^text\/event-stream/);
    const frames = (await response.text()).trimEnd().split("\n\n");
    assert.equal(frames.length, 2);
    assert.ok(frames[0]?.includes("event: progress\n"));
    assert.ok(frames[1]?.includes('data: {"rows":50}'));
  } finally {
    await app.close();
  }
});

test("an open stream is read one event at a time", async () => {
  const app = await createApp();
  const client = new AbortController();
  const response = await app.handler(new Request("http://library/imports/watch", {
    method: "POST",
    body: JSON.stringify({ shelf: "B7" }),
    signal: client.signal,
  }));
  const reader = response.body!.getReader();
  try {
    const { value } = await reader.read();
    assert.equal(new TextDecoder().decode(value), "event: watching\ndata: B7\n\n");
  } finally {
    client.abort(); // the client goes away: the handler's wait ends
    await reader.cancel();
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test sse_test.ts
```

```sh [Node.js]
npx tsx --test sse_test.ts
```

```sh [Bun]
bun test sse_test.ts
```

:::

每个测试运行器都报告两个测试通过，并打印处理函数的 `stopped watching B7` 行。在 Deno 上：

```text
running 2 tests from ./sse_test.ts
the import stream sends two events and ends ... ok (11ms)
an open stream is read one event at a time ...
------- output -------
stopped watching B7
----- output end -----
an open stream is read one event at a time ... ok (1ms)

ok | 2 passed | 0 failed (13ms)
```

在内存中没有任何东西会中止请求的信号，所以第二个测试传入自己的 `AbortSignal` 并中止它，就像客户端断开连接时服务器所做的那样。使用 Fastify 时，请在它的原生监听器上测试打开的流：`app.handler` 走的是 Fastify 的注入机制，它会收集完整的响应。[用 Fastify 提供 chō 路由](/zh/adapters/fastify)
