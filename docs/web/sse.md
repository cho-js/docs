---
description: Declare a stream of server-sent events with @Sse, refuse before it starts, keep it alive, and test it in memory and with curl.
---

# Send server-sent events

Use [`@Sse`](/api/web#symbol-Sse) when a client should receive several events over one HTTP response. An async generator is a convenient producer. Each `yield` writes one event, and completing the iterator ends the response.

This page uses three files of its own, `sse.ts`, `sse-main.ts` and `sse_test.ts`. They need only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and do not change its `app.ts` or `main.ts`.

## Declare three streams

Save this as `sse.ts`.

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

Save this entry point beside it as `sse-main.ts`, and start it.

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

## Observe the event stream

In a second terminal, request the finite stream. The `-N` flag disables curl's output buffering.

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

The runtime adds its own lines, such as `date` and `transfer-encoding`. chō sets three headers on every event stream:

| Header | Value | Why |
| --- | --- | --- |
| `content-type` | `text/event-stream` | What `EventSource` expects |
| `cache-control` | `no-cache, no-transform` | Nothing on the way keeps or rewrites the events |
| `x-accel-buffering` | `no` | nginx, as a reverse proxy, passes each event on at once instead of collecting the response. Everything else ignores this header |

A browser subscribes to the named events:

```js
const source = new EventSource("/imports/progress");
source.addEventListener("progress", (event) => console.log(JSON.parse(event.data)));
source.addEventListener("complete", () => source.close());
```

**`EventSource` reconnects after a normal end.** When the iterator completes, the response ends, and the browser opens the stream again. To stop it, the client calls `source.close()`, as above, or the server answers the next request with status `204`, as `events` in the sample does once the client reports the last event:

```console
$ curl -i -H 'Last-Event-ID: 2' http://127.0.0.1:3000/imports/7/events
HTTP/1.1 204 No Content
```

## Choose the event fields

| Field | Meaning on the wire |
| --- | --- |
| `data` | Required. Strings are written directly and other values are JSON encoded |
| `event` | Names the browser event. Without it the browser fires `message` |
| `id` | Last event identifier. A reconnecting client sends it back as `Last-Event-ID` |
| `retry` | Client reconnection delay in milliseconds |

Yielding a plain string is shorthand for an event with only `data`. To support resumption, read `Header("last-event-id")` and resume from the corresponding position in your own data source. Anything else that is yielded cuts the stream with `CHO_WEB_INVALID_EVENT`.

## Refuse before the stream starts

Everything that runs before the handler works as for any route: middleware, `@Args` and [`validate()`](/web/validation) answer a request they refuse with `401` or `400`.

The body of an `async *` method is different. It starts on iteration, after chō has sent the `200`, so it cannot answer with another status. A handler that must be able to refuse is a regular method decorated with `@Sse` that returns either a `Response` or an async iterable, as `events` does:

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

A failure during iteration terminates the stream. No `@Catch` and no `onError` is called, because the response has already started: catch the error inside the generator to log it, or to `yield` an event that tells the client. chō reports the cut stream to the `cho:web` debug context. [Translate route failures into HTTP responses](/web/error-handling)

## Handle long-lived connections

`@Sse(route, options)` takes two options:

| Option | Default | Use |
| --- | --- | --- |
| `method` | `"GET"` | The HTTP method: `GET`, `POST`, `PUT`, `PATCH` or `DELETE`. `EventSource` only sends `GET`; a stream that answers a request with a body is read with `fetch` |
| `keepAlive` | none | Send a comment line when that many milliseconds pass with nothing sent, so a proxy does not close an idle connection. Clients ignore it |

`watch` in the sample uses both. It reads a JSON body, sends one event and then waits until the client goes away. Stop curl with Ctrl+C after a few seconds:

```console
$ curl -N -d '{"shelf":"B7"}' http://127.0.0.1:3000/imports/watch
event: watching
data: B7

:

:

^C
```

Each `:` line is a keep-alive comment, one a second here; `15000` is a usual value in production. When curl stops, the server's terminal prints:

```text
stopped watching B7
```

When the client disconnects, chō ends the iteration, so the generator's `finally` runs, and the server aborts `ctx.req.signal`. An `async *` method that is waiting only ends once what it awaits settles, so connect long waits to the signal, as `watch` does, and release subscriptions in `finally`. On Deno, the first read of `request.signal` makes the runtime print a one-time notice about its legacy abort behavior; it is Deno's, not an error.

Two more facts about an open stream:

- **A middleware sees the response when the stream opens, not when it ends.** After `await next()` it can add headers, and what it measures is the time to the first byte. It must not read the body, which would wait for the end of the stream. The `etag` and `compress` middlewares of `@chojs/vendor-cho` pass an event stream on as it is.
- **An open stream is a request in flight.** `server.close()` waits for it, for ever when the stream has no end. Give `serve` a `closeTimeout`. [Drain HTTP requests before releasing resources](/recipes/shutdown)

For raw byte streams, see [Stream a response as records become available](/recipes/streaming).

## Test individual events

Because the `progress` stream ends, a test can read its entire body. For a stream that stays open, read only the events under test and then cancel the reader; `response.text()` on such a stream would wait for ever. Save this as `sse_test.ts` beside `sse.ts`.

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

Each runner reports two passing tests, and prints the `stopped watching B7` line of the handler. On Deno:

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

In memory nothing aborts the request's signal, so the second test passes its own `AbortSignal` and aborts it, as a server does when a client disconnects. When using Fastify, test an open stream on its native listener: `app.handler` goes through Fastify's injection, which collects the whole response. [Serve chō routes with Fastify](/adapters/fastify)
