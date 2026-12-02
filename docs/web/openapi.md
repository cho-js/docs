---
description: Serve an OpenAPI 3.1.1 document and a documentation page for a chō HTTP application with openApi from @chojs/openapi.
---

# Publish an OpenAPI document

Give the catalog a page where a client can explore its endpoints and download an OpenAPI 3.1.1 document. The catalog already declares its paths, arguments, validators and response statuses. `@chojs/openapi` reads them from the created application.

This page builds on the `app.ts` and `catalog.ts` of [Build a writable book catalog](/web/example). It adds one file, `openapi.ts`, which replaces `main.ts` as the entry point.

## 1. Add the package

::: code-group

```sh [Deno]
deno add jsr:@chojs/openapi
```

```sh [Node.js]
npx jsr add @chojs/openapi
```

```sh [Bun]
bunx jsr add @chojs/openapi
```

:::

## 2. Serve the catalog and its documentation

Save this entry point as `openapi.ts` beside `app.ts`. Call [`openApi`](/api/openapi#symbol-openApi) after creating the application and before starting the listener. The `info.version` value identifies your catalog API.

<<< @/examples/catalog/openapi.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env openapi.ts
```

```sh [Node.js]
npx tsx openapi.ts
```

```sh [Bun]
bun run openapi.ts
```

:::

```text
Documentation on http://127.0.0.1:3000/docs
```

Open `http://127.0.0.1:3000/docs` for Swagger UI. The catalog prefix places its operations under `/api/books`. `openApi` serves the page at `/docs` and the document at `/docs/openapi.json`.

## 3. Check what clients receive

In a second terminal:

```console
$ curl -s http://127.0.0.1:3000/docs/openapi.json
{"openapi":"3.1.1","info":{"title":"Library catalog","version":"1.0.0"},"paths":{"/api/books":{"post":{"operationId":"createBook","tags":["Books"],"summary":"Add a book to the catalog","requestBody":{"content":{"application/json":{"schema":{"type":"object","properties":{"title":{"type":"string","pattern":"\\S"}}}}}},"responses":{"201":{"description":"Book created","content":{"application/json":{}}},"400":{"description":"The request is not valid"}}}},"/api/books/{id}":{"get":{"operationId":"findBook","tags":["Books"],"summary":"Find a book by ID","parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"OK"},"404":{"description":"Book not found"}}}}}}
```

| In the document | For this catalog | Source |
| --- | --- | --- |
| `paths["/api/books/{id}"].get` | Operation `findBook` with a required `id` path parameter | `@Get(":id")` and `@Doc` |
| `paths["/api/books"].post.requestBody` | An `application/json` object with a string `title` property | `Body("title", bookTitle)` and the `toJsonSchema` option |
| `paths["/api/books"].post.responses` | `201` for creation and `400` for invalid input | The `@Doc` response, and `validate()` covering an argument with a validator |
| `tags` | `Books` | The controller's class name, because no `@Doc` sets `tags` |

`openApi` builds the document once, when it is called. [Describe an HTTP API for tooling](/web/api-docs) lists what each decorator contributes and what `@Doc` adds.

## Choose the page and who can open it

`openApi` adds its two routes with `app.mount`. They are **mounted routes**: routes added to a created application, not declared by a controller. [Mount a route](/web/application#mount-a-route)

| Option | Default | What it is |
| --- | --- | --- |
| `route` | `"docs"` | The base route of the two routes, written like the route of a decorator. `route: "internal/api-docs"` puts the document at `/internal/api-docs/openapi.json` |
| `ui` | `"swagger"` | The client the page loads: `"swagger"`, `"scalar"`, `"redoc"`, or a function that receives `{ url, title }` and returns the HTML. `false` serves the document only |
| `assets` | the jsDelivr CDN | The base URL of a copy of the client's files that you host yourself |
| `middlewares` | none | Middleware functions `(ctx, next)` that run for the two routes |

What follows from mounting:

- **The routes are not under the application prefix.** With `prefix: "api"` the page is still `/docs`. `route` is the whole path.
- **No middleware of a module or a controller runs for them, and no `@Catch` handler.** To restrict the page and the document, pass your access check in `middlewares`; both routes run it. `securitySchemes` and `security` only describe credentials to API clients. Enforcement belongs in request middleware.
- **They are not in the document,** and neither is any other mounted route: the document is made from the declarations.
- **They are registered last.** On the built-in router and on Hono the first declared route that matches answers, so a controller with `@Get(":slug")` at the root answers `GET /docs` itself and the page is never reached. The document at `/docs/openapi.json` still answers, because it has two segments. Choose a `route` that no declared route matches.
- **The page finds the document by its own address:** the path of the request for the page, with `/openapi.json` added. Behind a proxy that rewrites paths, set `servers` so that clients know the public address of the API.
- **To have no documentation in an environment,** do not call `openApi` there.

**With a content security policy.** The page loads one script from `cdn.jsdelivr.net`, or from `assets`. The Swagger UI page also loads a stylesheet from the same place and has a short inline script; the Scalar page has an inline script too. A policy on these two routes has to allow them. Swagger UI, Scalar and Redoc have needs of their own beyond that (inline styles, fonts, workers), described in their documentation.

## Publish a second document, with options from a provider

Each `openApi` call with a different `route` gives the application one more documentation, with its own options. The application exists when `openApi` runs, so an option can come from a provider: ask the injector for it.

The sample is a complete file. It needs only a project with `@chojs/web` and `@chojs/openapi`, and does not use the catalog's `app.ts`. Save it as `two-docs.ts`.

```ts
import { openApi } from "@chojs/openapi";
import {
  ChoWeb, type ChoWebMiddlewareFn, Controller, env, Get, HttpError, Injectable, isChoError, Module,
} from "@chojs/web";

@Injectable()
class Release {
  readonly version = env("RELEASE") ?? "1.0.0";
  readonly publicUrl = env("PUBLIC_URL") ?? "https://library.example";
}

@Controller({ route: "books" })
class Books {
  @Get("")
  list() { return []; }
}

@Module({ providers: [Release], controllers: [Books] })
class Library {}

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });
const release = await app.injector.resolve(Release); // the application exists: ask a provider

const info = { title: "Library catalog", version: release.version };
openApi(app, { info, servers: [{ url: release.publicUrl }] }); // /docs
openApi(app, { info, route: "internal/docs", ui: "redoc", middlewares: [staffOnly] });

const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers }));

const document = await (await get("/docs/openapi.json")).json();
console.log(document.info.version, JSON.stringify(document.servers), Object.keys(document.paths).join(" "));
console.log((await get("/internal/docs")).status);
console.log((await get("/internal/docs", { "x-staff": "yes" })).headers.get("content-type"));
console.log(app.routes.map((route) => route.path).join(" "));

try {
  openApi(app, { info, ui: "rapidoc" as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info: { title: "Library catalog" } as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info }); // /docs again
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env two-docs.ts
```

```sh [Node.js]
npx tsx two-docs.ts
```

```sh [Bun]
bun run two-docs.ts
```

:::

```text
1.0.0 [{"url":"https://library.example"}] /api/books
403
text/html; charset=utf-8
/api/books /docs /docs/openapi.json /internal/docs /internal/docs/openapi.json
CHO_OPENAPI_UNKNOWN_UI
CHO_OPENAPI_INVALID_OPTION
CHO_WEB_DUPLICATE_ROUTE
```

Line by line: the public document carries the version and the server URL the `Release` provider read from the environment (run it with `RELEASE=2.3.0` to see the first value change). The staff page answers `403` without the header and HTML with it. `app.routes` lists the four mounted routes after the declared one. The last three lines are the errors below.

## Errors of the options

`openApi` checks its options and makes the document when it is called, so a mistake stops the process before it listens. Each failure is a `ChoError` with a stable `code`; match it with [`isChoError`](/api/core#symbol-isChoError).

| Code | Thrown when |
| --- | --- |
| `CHO_OPENAPI_INVALID_OPTION` | There are no options, or `info`, its `title` or its `version` is missing or empty |
| `CHO_OPENAPI_UNKNOWN_UI` | `ui` is not `"swagger"`, `"scalar"`, `"redoc"`, `false` or a function |
| `CHO_OPENAPI_DUPLICATE_OPERATION_ID` | Two visible operations have one `operationId`. Compare the `@Doc` of both handlers |
| `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME` | A `security` requirement, of a `@Doc` or of the options, names a scheme that `securitySchemes` does not have |
| `CHO_CORE_UNKNOWN_OPTION` | An option is not a known one. The message names the known options |
| `CHO_WEB_DUPLICATE_ROUTE` | `openApi` is called twice with one `route`: the two routes already exist |

[Diagnose an application failure](/reference/errors) has every framework code.

## Export a document without opening a port

[`openApiDocument`](/api/openapi#symbol-openApiDocument) returns the document as a plain object, a fresh one on each call. It takes the same options as `openApi` except `route`, `ui`, `assets` and `middlewares`. Save this as `export.ts` beside `app.ts`.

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

Redirect the output to a file for a client generator or a contract check in CI:

::: code-group

```sh [Deno]
deno run --allow-env export.ts > openapi.json
```

```sh [Node.js]
npx tsx export.ts > openapi.json
```

```sh [Bun]
bun run export.ts > openapi.json
```

:::

The file starts with:

```json
{
  "openapi": "3.1.1",
  "info": {
    "title": "Library catalog",
    "version": "1.0.0"
  },
  "paths": {
    "/api/books": {
```

To generate the HTML page for a document that is already hosted elsewhere, use `docsPage({ url: "/openapi.json", title: "Library catalog", ui: "redoc" })`.

## Where a schema comes from {#where-a-schema-comes-from}

The catalog's `bookTitle` is an object with a `parse` method. Such a validator cannot describe itself, which is why `openapi.ts` and `export.ts` pass `toJsonSchema`. For each validator the generator looks in this order:

1. **The validator.** One that implements Standard JSON Schema (`~standard.jsonSchema`) is asked, with the target `draft-2020-12`. Zod 4.2 and later and ArkType 2.1.28 and later do, so they need no option.
2. **The `toJsonSchema(validator, io)` option.** Return a JSON Schema for the validators you recognize and `undefined` for the rest. `io` is `"input"` for an argument and `"output"` for a response.
3. **Neither.** The argument or the response is in the document without a schema, and the operation is still documented. Run with `CHO_DEBUGLOG=cho:openapi` to have each missing schema logged.

For a transforming schema, what a client sends can differ from the value the handler receives. The generator asks for the input schema on arguments and the output schema on responses. Runtime validation uses the validator you attached either way. [Use one schema at the application boundary](/guide/standard-schema)

## Other kinds of endpoint, and Workers

- **`@Ws` routes are left out.** OpenAPI describes requests and responses, not the messages of a socket. Document the connection URL, the events and the close codes separately. [Add a WebSocket endpoint](/web/websockets)
- **Message subscriptions have their own document.** A service with HTTP routes and message handlers can publish both on one web application: `openApi` for the routes and [`asyncApi`](/message/asyncapi) for the channels. Both use the [shared schema converter](/api/core-utils#shared-json-schema-conversion).
- **Cloudflare Workers.** The generator runs in `workerd` as on the server runtimes. For a minified Worker bundle, set `keep_names = true` in `wrangler.toml`, or the tags and the default operation IDs, which come from class names, change with the minifier's renaming. [Serve an HTTP application on Cloudflare Workers](/guide/cloudflare-workers)
