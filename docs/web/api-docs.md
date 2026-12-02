---
description: What @Doc records about a route, and how routes, argument readers and validators become the entries of an OpenAPI document.
---

# Describe an HTTP API for tooling

[`@Doc`](/api/web#symbol-Doc) records what clients need to know beyond the route and its argument readers: a summary, an operation ID, the responses, the credentials. It changes nothing in how a request is handled. `@chojs/openapi` combines these declarations into a document: [Publish an OpenAPI document](/web/openapi) installs the package and serves it. This page is the reference for what goes into that document.

## Document a controller

The sample is a complete file. It needs a project with `@chojs/web` and `@chojs/openapi`, such as the one of [Publish an OpenAPI document](/web/openapi), and does not change its `app.ts`. Save it as `describe.ts`.

```ts
import { openApiDocument } from "@chojs/openapi";
import {
  Args, ChoWeb, Controller, Delete, Doc, Get, Middlewares, Module, Param, Query, validate,
} from "@chojs/web";

const pageNumber = {
  parse(value: unknown): number {
    const page = Number(value ?? 1);
    if (!Number.isInteger(page) || page < 1) throw new Error("page is a positive integer");
    return page;
  },
};

@Doc({ tags: ["catalog"], security: [{ bearer: [] }] })
@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Doc({ summary: "List the books", security: [] })
  @Get("")
  @Args(Query("page", pageNumber))
  list(page: number) { return { page, books: [] }; }

  @Doc({
    operationId: "findBook",
    summary: "Find a book by catalog ID",
    responses: { 200: { description: "Book record" }, 404: { description: "Unknown ID" } },
  })
  @Get(":id")
  @Args(Param("id"))
  find(id: string) { return { id }; }

  @Doc({
    deprecated: true,
    responses: { 200: { description: "The cover", contentType: "image/png" } },
  })
  @Get(":id/cover")
  cover() { return new Response(null, { status: 404 }); }

  @Doc({ hidden: true })
  @Delete(":id")
  remove() { return null; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api" });
const document = openApiDocument(app, {
  info: { title: "Library catalog", version: "1.0.0" },
  securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
  toJsonSchema: (validator) =>
    validator === pageNumber ? { type: "integer", minimum: 1 } : undefined,
});
for (const [path, item] of Object.entries(document.paths)) {
  for (const [method, operation] of Object.entries(item)) {
    console.log(method.toUpperCase(), path, JSON.stringify(operation));
  }
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env describe.ts
```

```sh [Node.js]
npx tsx describe.ts
```

```sh [Bun]
bun run describe.ts
```

:::

```text
GET /api/books {"operationId":"Books.list","tags":["catalog"],"summary":"List the books","security":[],"parameters":[{"name":"page","in":"query","schema":{"type":"integer","minimum":1}}],"responses":{"200":{"description":"OK"},"400":{"description":"The request is not valid"}}}
GET /api/books/{id} {"operationId":"findBook","tags":["catalog"],"summary":"Find a book by catalog ID","security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"Book record"},"404":{"description":"Unknown ID"}}}
GET /api/books/{id}/cover {"operationId":"Books.cover","tags":["catalog"],"deprecated":true,"security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"The cover","content":{"image/png":{}}}}}
```

Four routes are declared and three operations are printed: `remove` is hidden. `list` has the default operation ID, the controller class and method name, and `security: []` makes it public against the controller's `bearer` requirement. `cover` inherits the tag and the requirement, and is marked deprecated. Every route still serves requests, the hidden one included.

## What each `@Doc` field does

| `@Doc` field | On | In the document |
| --- | --- | --- |
| `summary` | A method | The operation's `summary` |
| `operationId` | A method | The operation's `operationId`. Default: class and method name, such as `Books.find`. Set it when a client should keep the same name through a refactor. Each visible operation needs a unique ID |
| `responses` | A method | By status. An entry accepts `description` (default: the reason phrase of the status), a validator as `schema`, and `contentType` for a media type such as `"text/csv"` (default: `application/json`) |
| `description` | A method | The operation's `description`. The description of a controller or a feature module is not in the document |
| `tags` | A method, a controller, a feature module | Tags from the three levels accumulate, each one once. An operation with no tag gets its controller's class name, without a `Controller` suffix |
| `hidden` | A method, a controller, a feature module | `true` at any level leaves the operation out |
| `deprecated` | A method, a controller, a feature module | `true` at any level marks the operation deprecated |
| `security` | A method, a controller, a feature module | The nearest declaration wins over the document default. `security: []` describes a public operation |

Register every scheme a `security` names in the `securitySchemes` option, as the sample does for `bearer`. A missing scheme or a duplicate operation ID stops generation with `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME` or `CHO_OPENAPI_DUPLICATE_OPERATION_ID`. Document-wide `security`, server URLs (`servers`), tag descriptions (`tags`) and a further documentation URL (`externalDocs`) are options of the generator, not of `@Doc`.

## How inputs and responses become OpenAPI entries

| Handler declaration | Generated contract |
| --- | --- |
| Path segment `:id` | Required `in: path` parameter named `id`, even when no reader consumes it. A string unless `Param("id", v)` gives a schema |
| `Query("page", v)` or `Header("x-branch", v)` | Named parameter with the validator's input schema when available, a string otherwise. A parameter read by its key is not marked required |
| `Query(v)`, `Header(v)` or `Param(v)` | One parameter per property in the validator's object schema, required when the schema requires it |
| `Body(v)` or `Form(v)` | Required request body, as `application/json` or `application/x-www-form-urlencoded` |
| `Body("title", v)` or `Form("title", v)` | A property of that media type's object. Neither the property nor the body is marked required |
| A reader function of your own | Nothing: it carries no source to describe |
| No declared `2xx` response | `200` with the description `OK`. Document a returned `201` or `204` explicitly |
| `@Sse` with no declared `2xx` response | `200` with `text/event-stream` |
| `validate()` covering a reader with a validator | A `400` response, unless one is declared |
| `@Ws` | The route is left out |

Handlers whose paths differ only by parameter names, such as `@Get(":id")` and `@Delete(":isbn")`, share one path item under the names of the first: OpenAPI treats them as one path.

A validator's JSON Schema comes from the validator itself when it implements Standard JSON Schema, and otherwise from the generator's `toJsonSchema` option, as for `pageNumber` above. Reusable definitions (`$defs`) are moved into `components.schemas` and their references rewritten. [Where a schema comes from](/web/openapi#where-a-schema-comes-from) has the order and what happens when there is none.

To find the controller, module and middleware behind a documented URL during development, use `printEndpoints(app)`. [Inspect routes with `@chojs/dev`](/web/mounted-routes)
