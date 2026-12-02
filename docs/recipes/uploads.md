---
description: Accept a multipart file upload in a chō route with ctx.req.formData(), and limit the request size with bodyLimit from @chojs/vendor-cho.
---

# Accept a multipart file upload

A browser file upload uses `multipart/form-data`. Read it with `ctx.req.formData()`. chō's [`Form`](/api/web#symbol-Form) argument reader is for URL-encoded text fields.

## Limit the request and inspect the file

Nothing in `@chojs/web` limits the size of a request body, so an upload route needs [`bodyLimit`](/adapters/middlewares#bodylimit) from `@chojs/vendor-cho`. Install the package:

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

The sample is a complete file with its own module and listener. It needs only a project with `@chojs/web` and `@chojs/vendor-cho`, such as the one of [Serve a book as JSON](/web/quick-start), and does not use that project's `app.ts`. Save it as `uploads.ts`.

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

## Try it: send a file, then three requests that are refused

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

The second and third answers are `400`. The last request declares a length over the limit of 2 MiB, so `bodyLimit` refuses it before the method runs. The limit counts the whole request body, the multipart framing included.

A request that does not declare its length (`curl -H 'Transfer-Encoding: chunked' -F 'catalog=@big.csv' …`) is counted while `formData()` reads it. The read then fails inside the method, and the middleware still answers `413`, whatever the method returned. So decide on the response, not on having reached a line of the method, before you persist an uploaded file.

## Beyond one small file

For a multi-file field, inspect `form.getAll("catalog")` and validate each entry. Treat the supplied filename as display metadata, and generate a storage key if you persist the bytes. `formData()` holds the whole form in memory. For large raw uploads, choose a streaming format and pass `ctx.req.body` to a storage writer that supports backpressure and cancellation.
