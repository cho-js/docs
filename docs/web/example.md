---
description: Extend the quick start with an injected store, a validated POST route and a Location header, then check each response with curl.
---

# Build a writable book catalog

Extend the application of [Serve a book as JSON](/web/quick-start) so a client can create a book, follow its `Location` and retrieve the stored record. You add `catalog.ts`, replace `app.ts` and keep `main.ts`. This example keeps its state in memory for the lifetime of one application.

## 1. Give the store an owner

Create `catalog.ts` beside `main.ts`. The store assigns identifiers and owns the records. It can be tested independently of HTTP.

<<< @/examples/catalog/catalog.ts

## 2. Register the store and routes

Replace `app.ts` with the following; `main.ts` stays as it is. Both methods use the same injected `Catalog` instance. The POST handler receives the trimmed title only after the validator succeeds. Its [`@Doc`](/api/web#symbol-Doc) declaration records the `201` response for tools that read the API description.

<<< @/examples/catalog/app.ts

1. `dependencies: [Catalog]` tells the injector to pass the store registered in `Library` to the controller constructor. A POST and a later GET can therefore find the same generated identifier.
2. `Body("title", bookTitle)` picks the field. `validate()` calls `bookTitle.parse` and passes the trimmed string to `create`. Invalid input stops before the map changes.
3. `this.catalog.add(title)` creates the record. `Response.json` sets the actual status and `Location` header. `@Doc` describes that response for OpenAPI.
4. `Param("id")` reads the identifier on GET. The `??` fallback supplies a 404 only when the lookup finds no record.

## 3. Create and retrieve a record

Start the server with the `main.ts` of the quick start, unchanged:

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

In another terminal, create a book:

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" The Odyssey "}'
HTTP/1.1 201 Created
location: /api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
Content-Type: application/json

{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

The output is Deno's, without its `date` and `content-length` lines; other runtimes write the same status, `Location` and body. Your identifier differs: the store generates one for each book. The title arrives trimmed. Copy the path from the `Location` header and request it from the same server:

```console
$ curl http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

## 4. Check two distinct failures

A title of spaces is refused by the validation middleware, before `create` runs:

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" "}'
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":"Invalid request","source":"body","key":"title","issues":[{"message":"Supply a non-empty title"}]}
```

An unknown identifier matches the route, and the controller answers:

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

| Send | Expected response | Which component answered |
| --- | --- | --- |
| `POST /api/books` with `{"title":" "}` | `400` with `key: "title"` | Validation middleware |
| `GET /api/books/missing` | `404` with `{"error":"Book not found"}` | The controller after a successful route match |

## Try it: restart the process

Stop the server with Ctrl+C, start it again, and request the path you copied in step 3:

```console
$ curl -i http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

The new process has a new `Catalog` with an empty map. To add durable storage, register a database-backed store under the `Catalog` token and implement [disposal](/di/lifecycle) on the object that owns the connection.

## Next

- [Test an HTTP application in memory](/web/testing) checks this write and read without a port.
- [Publish an OpenAPI document](/web/openapi) serves a page where clients explore these two operations.
