---
description: Send a generated report or a file from disk as a download from a chō route, with Content-Disposition, on Deno, Node.js and Bun.
---

# Send a file for download

Set `Content-Disposition` to `attachment` and choose a `Content-Type` appropriate for the bytes. The response body can come from memory or from a file stream.

The sample is a complete file with its own module and listener. It needs only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and does not use that project's `app.ts`. Save it as `downloads.ts`. It has two routes: a small report generated in memory, and an existing file streamed from disk with `node:fs`, which Deno, Node.js and Bun all provide.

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

Create a file for the second route, then start the server. On Deno the process needs read access to the folder.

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

## Check the generated report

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

This is Deno's output, without its `date` line. The two headers set by the route are the same on Node.js and Bun; the other header lines differ by runtime. For dynamically generated CSV, quote and escape field values with a CSV writer.

## Check the file from disk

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

- `stat` runs before the response is created, so a missing file becomes a `404`. After the body has started, an error can only cut the download.
- `Readable.toWeb(createReadStream(path))` gives the `ReadableStream` a `Response` takes. The file is read as the client consumes it, not loaded whole.
- The route declares `content-length` from `stat`. Deno and Node.js send it; Bun sends a stream chunked, without the length.
- The download name is chosen independently of the storage path. A name with a space, as here, must be in double quotes. For a user-selected export, look up an application-owned path by an identifier; never build the path from the request.
- If a browser displays the file inline, check `Content-Disposition` before changing the stream.

Use the native listener when testing a download on [Fastify](/adapters/fastify): `app.handler` buffers the body there.
