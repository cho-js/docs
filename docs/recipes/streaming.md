---
description: Return newline-delimited JSON from a chō route as a ReadableStream, so that a client reads each record while the next is produced.
---

# Stream a response as records become available

Use newline-delimited JSON when a client can process each record independently. Return a `Response` whose body is a `ReadableStream<Uint8Array>`. Each pull below reads one record, so the producer does not have to build a large JSON array.

## Encode an async data source

The sample is a complete file with its own module and listener. It needs only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and does not use that project's `app.ts`. Save it as `streaming.ts`.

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

`asNdjson` turns any `AsyncIterable` into the response. `pull` asks the source for one record at a time, so a slow client slows the source. `cancel` runs when the client leaves, and gives the source the chance to release what it holds.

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

## Try it: watch the records arrive

In a second terminal, `-N` makes `curl` print bytes as they arrive:

```console
$ curl -N http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
{"id":"42","title":"The Odyssey"}
```

The first line appears at once and the second two seconds later, while the request is still open. The server terminal prints `source released` when the stream ends.

Now leave early: `--max-time 1` closes the connection after one second.

```console
$ curl -N --max-time 1 http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
curl: (28) Operation timed out after 1006 milliseconds with 32 bytes received
```

The server prints `source released` again about a second later: the stream was cancelled, and the generator's `finally` ran when its pending step ended.

## What a client and a real source need

Each line is parseable on its own, but network chunks can split a line or contain several. A client buffers incomplete lines between reads.

For a database cursor, pass `ctx.req.signal` into operations that can block, and release the cursor in the producer's `finally`, as the generator above does. Check permissions and acquire resources that may fail **before** returning the streaming response if the client needs a meaningful HTTP status. Once the body starts, the status is sent: a producer error can only end the stream.

On [Fastify](/adapters/fastify), `app.handler` buffers the body. Use the native listener to see the records arrive one by one.
