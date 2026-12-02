# Build a writable book catalog

Extend the [read-only endpoint](/web/quick-start) so a client can create a book, follow its `Location` and retrieve the stored record. This example keeps its state in memory for the lifetime of one application.

## 1. Give the store an owner

Create `catalog.ts` beside `main.ts`. The store assigns identifiers and owns the records. It can be tested independently of HTTP.

<<< @/examples/catalog/catalog.ts

## 2. Register the store and routes

Replace `app.ts` with the following. Both methods use the same injected `Catalog` instance. The POST handler receives the trimmed title only after the validator succeeds. Its [`@Doc`](/api/web#symbol-Doc) declaration records the `201` response for tools that read the API description.

<<< @/examples/catalog/app.ts

1. `dependencies: [Catalog]` tells the injector to pass the store registered in `Library` to the controller constructor. A POST and a later GET can therefore find the same generated identifier.
2. `Body("title", bookTitle)` picks the field. `validate()` calls `bookTitle.parse` and passes the trimmed string to `create`. Invalid input stops before the map changes.
3. `this.catalog.add(title)` creates the record. `Response.json` sets the actual status and `Location` header. `@Doc` describes that response for OpenAPI.
4. `Param("id")` reads the identifier on GET. The `??` fallback supplies a 404 only when the lookup finds no record.

## 3. Create and retrieve a record

Use the `main.ts` and launch command from the [HTTP quick start](/web/quick-start). In another terminal, create a book:

```sh
curl -i http://127.0.0.1:3000/api/books \
  -H 'Content-Type: application/json' \
  -d '{"title":" The Odyssey "}'
```

Expect `201 Created`. Copy the path from the `Location` header and request it from the same server. For example, if the header reads `/api/books/abc`, request `http://127.0.0.1:3000/api/books/abc`. The body contains the generated ID and the trimmed title.

## 4. Check two distinct failures

| Send | Expected response | Which component answered |
| --- | --- | --- |
| `POST /api/books` with `{"title":" "}` | `400` with `key: "title"` | Validation middleware |
| `GET /api/books/missing` | `404` with `{"error":"Book not found"}` | The controller after a successful route match |

Restarting the process clears the map. To add durable storage, register a database-backed store under the `Catalog` token and implement [disposal](/di/lifecycle) on the object that owns the connection. To verify the HTTP contract before changing the implementation, [run the catalog test](/web/testing).

To let clients explore these operations, [serve the catalog's OpenAPI document and Swagger UI](/web/openapi).

## Distinguish parsing from persistence

Send a valid title twice and record the returned identifiers. Fetch each identifier from the same running application. Then restart the process and fetch one again. Both records are available before the restart. Afterward the new catalog instance starts with an empty map, so the lookup returns 404.
