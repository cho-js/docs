# Publish an OpenAPI document

Give the [writable book catalog](/web/example) a page where a client can explore its endpoints and download an OpenAPI 3.1.1 document. The catalog already declares its paths, arguments, validators and response statuses. `@chojs/openapi` reads them from the initialized web application.

OpenAPI generation is tested in Cloudflare's `workerd` alongside the server runtimes. For a minified Worker bundle, set `keep_names = true` in `wrangler.toml` to preserve tags derived from controller class names. [Cloudflare Workers setup](/guide/cloudflare-workers)

## 1. Add the package

Start with `app.ts` and `catalog.ts` from the catalog tutorial. Install the OpenAPI extra alongside the web package.

::: code-group

```sh [Deno]
deno add jsr:@chojs/openapi jsr:@chojs/web
```

```sh [Node.js]
npx jsr add @chojs/openapi @chojs/web
```

```sh [Bun]
bunx jsr add @chojs/openapi @chojs/web
```

:::

If you are working from the chō repository, you can also run `deno run --allow-net examples/openapi-http.ts` at its root. That example serves a users API on port `8082` with Swagger UI, Scalar and Redoc.

## 2. Serve the catalog and its documentation

Save this entry point as `openapi.ts` beside `app.ts`. Call [`openApi`](/api/openapi#symbol-openApi) after creating the application and before starting the listener. The `info.version` value identifies your catalog API.

<<< @/examples/catalog/openapi.ts

Start the catalog in your configured project.

::: code-group

```sh [Deno]
deno run --allow-net openapi.ts
```

```sh [Node.js]
npx tsx openapi.ts
```

```sh [Bun]
bun run openapi.ts
```

:::

Open `http://127.0.0.1:3000/docs` for Swagger UI. The catalog prefix places its operations under `/api/books`. The extension serves the documentation at `/docs` and its document at `/docs/openapi.json`.

## 3. Check what clients receive

```sh
curl -fsS http://127.0.0.1:3000/docs/openapi.json
```

| In the document | Expected for this catalog | Source |
| --- | --- | --- |
| `paths["/api/books/{id}"].get` | Operation `findBook` with a required `id` path parameter | `@Get(":id")` and `@Doc` |
| `paths["/api/books"].post.requestBody` | An `application/json` object with a string `title` property | `Body("title", bookTitle)` and the schema converter |
| `paths["/api/books"].post.responses` | `201` for creation and `400` for invalid input | Explicit `@Doc` response and `validate()` covering the validator |

The extension builds the document once when `openApi` is called. Its own endpoints appear in `app.routes`. The generator reads the declaration graph, so its output lists the catalog operations and omits mounted endpoints.

## Choose the page and who can open it

The `route` option takes the full base path in chō route syntax. For example, `route: "internal/api-docs"` puts the document at `/internal/api-docs/openapi.json`. `ui` accepts `"swagger"` (default), `"scalar"`, `"redoc"`, or a function receiving `{ url, title }` and returning HTML. Set `ui: false` to serve only the JSON. Built-in pages load version-pinned client assets from jsDelivr. Set `assets` to the base URL of a self-hosted copy when serving those files locally.

To restrict the page and JSON, pass a middleware function that uses your application's access check in `openApi`'s `middlewares` array. Both routes run that middleware. Controller and feature guards apply only to their declared handlers. OpenAPI `securitySchemes` and `security` describe credentials for API clients. Enforcement belongs in request middleware.

## Export a document without opening a port

Save this as `export.ts` beside `app.ts`. Running `deno run export.ts > openapi.json` writes a document suitable for a client generator or a contract check in CI.

```ts
import { openApiDocument } from "@chojs/openapi";
import { bookTitle, createApp } from "./app.ts";

const app = await createApp();
try {
  const document = openApiDocument(app, {
    info: { title: "Library catalog", version: "1.0.0" },
    toJsonSchema: (validator) =>
      validator === bookTitle ? { type: "string", pattern: "\\S" } : undefined,
  });
  console.log(JSON.stringify(document, null, 2));
} finally {
  await app.close();
}
```

If generation fails with `CHO_OPENAPI_DUPLICATE_OPERATION_ID`, check the IDs on visible operations. For `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`, compare the security requirements with the keys in `securitySchemes`. Tests can match either [framework code](/reference/errors) with [`isChoError`](/api/core#symbol-isChoError) from `@chojs/web`.

[`openApiDocument`](/api/openapi#symbol-openApiDocument) returns a fresh object on each call. To generate HTML for an already hosted document, use `docsPage({ url: "/openapi.json", title: "Library catalog", ui: "redoc" })`. For operation IDs, response media types, inherited security and schema conversion, see [describe an HTTP API](/web/api-docs).

## Use the document from a client

Open the JSON URL from the example directly and locate the operation for the catalog route under `paths`. Then load that same URL in Swagger UI or Scalar. When deploying behind a public path prefix, check the URL requested by the browser as well as the URL of the viewer page.

## Document the accepted input and returned output

For a transforming schema, the wire shape a client submits can differ from the value your handler uses internally. The generator asks the schema's `~standard.jsonSchema.input` or `.output` converter for the relevant direction with target `draft-2020-12`. If that converter is unavailable or cannot supply an object, the generator tries your `toJsonSchema(validator, io)` option. When neither supplies a schema, the document leaves the value unconstrained. Runtime validation still uses the validator you attached. [Standard Schema guide](/guide/standard-schema)

The generator omits routes declared with `@Ws`. Document their connection URL, event payloads and close behavior separately from the HTTP operations served to OpenAPI clients. [WebSocket example](/web/websockets)

A service with both HTTP routes and message subscriptions can publish two documents on the same web application. Use `openApi` for HTTP routes and [`asyncApi` for message channels](/message/asyncapi). Both packages use the [shared schema converter](/api/core-utils#shared-json-schema-conversion).
