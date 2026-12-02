---
description: Upgrade a request to a WebSocket with @Ws, handle its events with @WsOpen, @WsMessage and @WsClose, serve it and test it without a connection.
---

# Add a WebSocket endpoint

Use a WebSocket when a client needs to send messages and receive events over one long-lived connection. For a one-way feed that a browser consumes with `EventSource`, use [server-sent events](/web/sse).

This page uses four files of its own: `rooms.ts`, `rooms-main.ts`, `rooms-client.ts` and `rooms_test.ts`. They need only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and do not change its `app.ts` or `main.ts`.

## Declare a room and its connection events

Save this as `rooms.ts`. The handshake selects a room. Once connected, the client receives the room name and can send text or binary messages to the echo handler.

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

| Decorator | The method | It receives |
| --- | --- | --- |
| `@Ws(route?)` | Handles the request that is upgraded, once for a connection | As any handler: the context, or its `@Args` |
| `@WsOpen()` | Runs when the socket opens | `socket` |
| `@WsMessage()` | Handles each message | `data`, `socket` |
| `@WsClose()` | Runs once when the socket is closed, by either side | `code`, `reason`, `socket` |

Each controller can declare one upgrade method and at most one handler per event; a second socket goes in a controller of its own. The controller instance is shared across connections. Keep connection-specific values in `socket.ctx.state` or in a store keyed by the socket. The context retains the original URL, parameters and headers.

## Serve it and connect

Pass the application itself to `serve`, not `app.handler`: on Node.js and Bun the listener needs `app.upgrade` to complete the upgrade. Save this as `rooms-main.ts` beside `rooms.ts`.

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

Deno, Node.js and Bun have a `WebSocket` client built in, so a script can stand in for the browser. Save this as `rooms-client.ts`; the same lines work in a browser page.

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

The client prints:

```text
received {"joined":"catalog"}
received hello
closed 1000 Finished
```

and the server's terminal:

```text
Joined catalog
Left catalog 1000 Finished
```

The upgrade goes through the ordinary GET route pipeline: the middleware of the feature module, of the controller and of the `@Ws` method run before it, and it has `@Args`, `validate()` and `@Catch`. Use them to decide who may join. Return a Fetch response or throw an `HttpError` to refuse the handshake, as `join` does for an unknown room. A plain GET, with no `Upgrade: websocket` header, receives status 426:

```console
$ curl -i http://127.0.0.1:3000/rooms/catalog
HTTP/1.1 426 Upgrade Required
```

A browser does not apply CORS to a WebSocket: any page can open one to your application, with the user's cookies. For a cookie-authenticated endpoint, check the request's `Origin` header in a middleware of the `@Ws` method.

**Event methods have no request.** `@Middlewares`, `@Catch`, `@Args` or `@Doc` on a `@WsOpen`, `@WsMessage` or `@WsClose` method stops `ChoWeb.create` with `CHO_WEB_INVALID_SOCKET`. Put them on the `@Ws` method. The same code reports two methods for one event, and event methods in a controller with no `@Ws` method.

## Send, close and clean up

A method can return text, bytes or a JSON-serializable value, and what it returns is sent on the socket. Returning nothing sends nothing. What `@Ws` returns is the first message, sent before `@WsOpen` runs. Call `socket.send(data)` to send independently of an incoming message. `socket.open` reports connection state and `socket.close(1000, "Finished")` initiates an orderly close; a reason longer than 123 bytes of UTF-8 is cut to that length, which is what a close frame holds. A connection processes its events in order, including asynchronous handlers.

`@WsClose` runs once for every socket that was opened, whoever closed it. Use it to remove subscriptions or room membership.

| Who closed | `code`, `reason` |
| --- | --- |
| The client | What it gave; `1005` when it gave no code |
| The application, with `socket.close()` | What it gave; `1000` and no reason by default |
| An event method that threw | `1011`, `Internal Error` |
| `app.close()`, or the `close()` of `serve` | `1001`, `Going Away` |
| The connection was cut | `1006` |
| A message above `maxPayload`, on Node.js and Bun | `1009` |

An error of an event method is never silent: it is logged to the `cho:web` debug context when that is enabled, and with `console.error` otherwise. Application shutdown closes connections before disposing providers.

## Test a socket without a connection

`app.upgrade(request)` runs the route for a request that asks for an upgrade. It resolves with the upgrade the route accepted, or with the `Response` that refuses it. `upgrade.accept` takes a connection, here one that records what is sent, and returns where to give messages and the close. Save this as `rooms_test.ts` beside `rooms.ts`.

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

Each runner reports two passing tests, and prints the `Joined catalog` and `Left catalog 1000 Finished` lines of the controller.

## Choose the host

| Host | Entry point |
| --- | --- |
| Deno | `serve(app)` or `Deno.serve(app.handler)` |
| Node.js | `serve(app)` or attach `nodeUpgrade(app)` to an existing HTTP server's `upgrade` event |
| Bun | `serve(app)` or `Bun.serve({ ...bunOptions(app) })` |
| Cloudflare Workers | Export `{ fetch: app.handler }`. The runtime supplies the socket pair |

`serve(app.handler)`, with the handler alone, upgrades nothing on Node.js and Bun: a WebSocket client then receives `426`.

The built-in router and Hono support these routes. The Fastify linker rejects a socket route at startup with `CHO_FASTIFY_NO_SOCKET`. On Node.js and Bun, `maxPayload` defaults to 1 MiB. The Node.js server implements the protocol without message compression or subprotocol negotiation. Worker coverage applies to ordinary Worker fetch handlers; Durable Object hibernation is outside the matrix. OpenAPI generation omits WebSocket handshakes. [Runtime compatibility](/reference/compatibility) · [`@chojs/web/serve`](/api/web-serve) · [Complete chat example](https://github.com/cho-js/cho/blob/main/examples/ws-chat.ts)
