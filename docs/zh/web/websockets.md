---
description: "用 @Ws 把请求升级为 WebSocket，用 @WsOpen、@WsMessage 和 @WsClose 处理它的事件，提供服务，并在没有连接的情况下测试它。"
---

# 添加 WebSocket 端点

当客户端需要通过一个长连接发送消息并接收事件时，使用 WebSocket。对于浏览器用 `EventSource` 消费的单向数据流，使用[服务器发送事件](/zh/web/sse)。

本页使用自己的四个文件：`rooms.ts`、`rooms-main.ts`、`rooms-client.ts` 和 `rooms_test.ts`。它们只需要一个装有 `@chojs/web` 的项目，例如 [以 JSON 返回一本书](/zh/web/quick-start) 中的项目，并且不会修改其中的 `app.ts` 或 `main.ts`。

## 声明房间及其连接事件 {#declare-a-room-and-its-connection-events}

把下面的代码保存为 `rooms.ts`。握手时选择一个房间。连接建立后，客户端收到房间名，并可以向回显处理函数发送文本或二进制消息。

```ts
import {
  Args, ChoWeb, type ChoWebSocket, Controller, HttpError, Module, Param,
  Ws, WsClose, WsMessage, WsOpen,
} from "@chojs/web";

const rooms = new Set(["catalog", "archive"]);

@Controller({ route: "rooms" })
class Rooms {
  @Ws(":room")
  @Args(Param("room"))
  join(room: string) {
    if (!rooms.has(room)) throw new HttpError(404, "No such room"); // refused: no socket
    return { joined: room }; // the first message on the socket
  }

  @WsOpen()
  opened(socket: ChoWebSocket) { console.log("Joined", socket.ctx.params.room); }

  @WsMessage()
  echo(data: string | Uint8Array) { return data; }

  @WsClose()
  left(code: number, reason: string, socket: ChoWebSocket) {
    console.log("Left", socket.ctx.params.room, code, reason);
  }
}

@Module({ controllers: [Rooms] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

| 装饰器 | 方法的作用 | 它接收 |
| --- | --- | --- |
| `@Ws(route?)` | 处理被升级的请求，每个连接一次 | 与任何处理函数一样：上下文，或它的 `@Args` |
| `@WsOpen()` | 在套接字打开时运行 | `socket` |
| `@WsMessage()` | 处理每条消息 | `data`、`socket` |
| `@WsClose()` | 在套接字被任意一方关闭时运行一次 | `code`、`reason`、`socket` |

每个控制器可以声明一个升级方法，每种事件最多一个处理函数；第二个套接字要放在它自己的控制器里。控制器实例在各个连接之间共享。把连接专属的值保存在 `socket.ctx.state` 中，或保存在以套接字为键的存储中。上下文保留了原始的 URL、参数和请求头。

## 提供服务并连接 {#serve-it-and-connect}

把应用本身传给 `serve`，而不是 `app.handler`：在 Node.js 和 Bun 上，监听器需要 `app.upgrade` 来完成升级。把下面的代码保存为 `rooms-main.ts`，放在 `rooms.ts` 旁边。

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./rooms.ts";

const app = await createApp();
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env rooms-main.ts
```

```sh [Node.js]
npx tsx rooms-main.ts
```

```sh [Bun]
bun run rooms-main.ts
```

:::

Deno、Node.js 和 Bun 都内置了 `WebSocket` 客户端，所以可以用一个脚本代替浏览器。把下面的代码保存为 `rooms-client.ts`；同样的几行代码在浏览器页面中也能工作。

```ts
const ws = new WebSocket("ws://127.0.0.1:3000/rooms/catalog");
ws.onmessage = ({ data }) => {
  console.log("received", data);
  if (data === "hello") ws.close(1000, "Finished");
};
ws.onopen = () => ws.send("hello");
ws.onclose = ({ code, reason }) => console.log("closed", code, reason);
```

::: code-group

```sh [Deno]
deno run --allow-net rooms-client.ts
```

```sh [Node.js]
npx tsx rooms-client.ts
```

```sh [Bun]
bun run rooms-client.ts
```

:::

客户端打印：

```text
received {"joined":"catalog"}
received hello
closed 1000 Finished
```

服务器的终端打印：

```text
Joined catalog
Left catalog 1000 Finished
```

升级会经过普通的 GET 路由管线：功能模块、控制器和 `@Ws` 方法的中间件在它之前运行，它也有 `@Args`、`validate()` 和 `@Catch`。用它们来决定谁可以加入。返回 Fetch 响应或抛出 `HttpError` 来拒绝握手，就像 `join` 对未知房间所做的那样。没有 `Upgrade: websocket` 请求头的普通 GET 请求会收到状态 426：

```console
$ curl -i http://127.0.0.1:3000/rooms/catalog
HTTP/1.1 426 Upgrade Required
```

浏览器不对 WebSocket 应用 CORS：任何页面都可以带着用户的 cookie 向你的应用打开一个 WebSocket。对于用 cookie 认证的端点，请在 `@Ws` 方法的中间件中检查请求的 `Origin` 请求头。

**事件方法没有请求**。`@WsOpen`、`@WsMessage` 或 `@WsClose` 方法上的 `@Middlewares`、`@Catch`、`@Args` 或 `@Doc` 会让 `ChoWeb.create` 以 `CHO_WEB_INVALID_SOCKET` 停止。请把它们放在 `@Ws` 方法上。同一个错误码还会报告一个事件有两个方法的情况，以及控制器中有事件方法却没有 `@Ws` 方法的情况。

## 发送、关闭和清理 {#send-close-and-clean-up}

方法可以返回文本、字节或可序列化为 JSON 的值，它返回的内容会通过套接字发送。什么也不返回就什么也不发送。`@Ws` 返回的内容是第一条消息，在 `@WsOpen` 运行之前发送。调用 `socket.send(data)` 可以不依赖传入的消息而主动发送。`socket.open` 报告连接状态，`socket.close(1000, "Finished")` 发起有序关闭；超过 123 字节 UTF-8 的原因会被截断到这个长度，这是关闭帧所能容纳的大小。一个连接按顺序处理它的事件，包括异步处理函数。

对于每个打开过的套接字，无论由谁关闭，`@WsClose` 都会运行一次。用它来移除订阅或房间成员关系。

| 谁关闭的 | `code`、`reason` |
| --- | --- |
| 客户端 | 它给出的值；没有给出关闭码时为 `1005` |
| 应用，通过 `socket.close()` | 它给出的值；默认为 `1000`，没有原因 |
| 抛出错误的事件方法 | `1011`、`Internal Error` |
| `app.close()`，或 `serve` 的 `close()` | `1001`、`Going Away` |
| 连接被切断 | `1006` |
| 在 Node.js 和 Bun 上，消息超过 `maxPayload` | `1009` |

事件方法的错误从不会被静默忽略：启用 `cho:web` 调试上下文时，它被记录到该上下文，否则用 `console.error` 输出。应用关闭时，会先关闭连接，再释放提供者。

## 在没有连接的情况下测试套接字 {#test-a-socket-without-a-connection}

`app.upgrade(request)` 为请求升级的请求运行路由。它的结果要么是路由接受的升级，要么是拒绝升级的 `Response`。`upgrade.accept` 接受一个连接（这里是一个记录发送内容的连接），并返回用来传入消息和关闭事件的对象。把下面的代码保存为 `rooms_test.ts`，放在 `rooms.ts` 旁边。

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./rooms.ts";

const upgradeRequest = (room: string) =>
  new Request("http://library/rooms/" + room, { headers: { upgrade: "websocket" } });

test("a room greets, echoes and closes", async () => {
  const app = await createApp();
  try {
    const upgrade = await app.upgrade(upgradeRequest("catalog"));
    assert.ok(!(upgrade instanceof Response)); // the route accepted

    const sent: unknown[] = [];
    const events = upgrade.accept({
      send: (data) => void sent.push(data),
      close() {},
      native: undefined,
    });
    events.message("hello");
    events.closed(1000, "Finished");
    assert.deepEqual(sent, ['{"joined":"catalog"}', "hello"]);
  } finally {
    await app.close();
  }
});

test("an unknown room refuses the upgrade", async () => {
  const app = await createApp();
  try {
    const refused = await app.upgrade(upgradeRequest("cellar"));
    assert.ok(refused instanceof Response);
    assert.equal(refused.status, 404);
    assert.deepEqual(await refused.json(), { error: "No such room" });
  } finally {
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test rooms_test.ts
```

```sh [Node.js]
npx tsx --test rooms_test.ts
```

```sh [Bun]
bun test rooms_test.ts
```

:::

每个测试运行器都报告两个测试通过，并打印控制器的 `Joined catalog` 和 `Left catalog 1000 Finished` 行。

## 选择宿主 {#choose-the-host}

| 宿主 | 入口 |
| --- | --- |
| Deno | `serve(app)` 或 `Deno.serve(app.handler)` |
| Node.js | `serve(app)`，或把 `nodeUpgrade(app)` 挂到现有 HTTP 服务器的 `upgrade` 事件上 |
| Bun | `serve(app)` 或 `Bun.serve({ ...bunOptions(app) })` |
| Cloudflare Workers | 导出 `{ fetch: app.handler }`。运行时提供套接字对 |

只传入处理函数的 `serve(app.handler)` 在 Node.js 和 Bun 上不会升级任何连接：此时 WebSocket 客户端会收到 `426`。

内置路由器和 Hono 支持这些路由。Fastify 链接器在启动时以 `CHO_FASTIFY_NO_SOCKET` 拒绝套接字路由。在 Node.js 和 Bun 上，`maxPayload` 默认为 1 MiB。Node.js 服务器实现了该协议，但不支持消息压缩和子协议协商。Worker 的覆盖范围适用于普通的 Worker fetch 处理函数；Durable Object 休眠不在兼容矩阵之内。OpenAPI 生成会略去 WebSocket 握手。[运行时兼容性](/zh/reference/compatibility) · [`@chojs/web/serve`](/api/web-serve) · [完整的聊天示例](https://github.com/cho-js/cho/blob/main/examples/ws-chat.ts)
