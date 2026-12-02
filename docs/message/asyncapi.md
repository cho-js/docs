---
description: Serve an AsyncAPI 3.0 document and a page for the topics of a chō message application, generated from @Subscribe, @Args, @Doc and contracts.
cover:
  src: /social/asyncapi.png
  alt: chō now supports AsyncAPI 3.0. Publish your message contracts.
---


# Publish AsyncAPI documentation for message consumers

`@chojs/asyncapi` turns the subscriptions of a message application into an AsyncAPI 3.0.0 document. A consumer team can look up a topic, its payload, headers and reply in a browser. The document comes from the message graph, so you can publish it before connecting to Kafka or NATS.

## Serve a topic catalog

In a [project set up for your runtime](/guide/getting-started), add the three packages. The documentation is served by a web application, so `@chojs/web` is one of them.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message jsr:@chojs/asyncapi
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

:::

In this example a library records the return of a book. The handler declares the field and header it reads, and gives its operation a stable name for clients. Save the file as `catalog.ts`.

<<< @/examples/message/asyncapi.ts

1. `@Subscribe("returned")` establishes a channel under `books`. `@Args` declares the payload field and header the generator can describe.
2. `@Doc` on the controller groups operations by tag. The method-level `operationId` gives this operation a stable identifier independent of the TypeScript method name.
3. `ChoMessage.from(web.injector)` builds the message graph. `asyncApi(web, messages, …)` reads that graph and mounts the catalog on the HTTP application.
4. `serve` exposes the mounted pages. Generating this catalog needs the declarations and a web endpoint, so this example runs with no broker.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env catalog.ts
```

```sh [Node.js]
npx tsx catalog.ts
```

```sh [Bun]
bun run catalog.ts
```

:::

```text
Catalog on http://localhost:3000/asyncapi
```

Open `http://localhost:3000/asyncapi` and find **Record a returned copy**. The operation receives on `books.returned`. Its message describes an object with a `copyId` property and a `branch` header. The JSON document is at `/asyncapi/asyncapi.json`. Stop the server with Ctrl+C. On Deno, `--allow-net` permits the listener, and `--allow-env` lets chō read its two debug variables without a permission prompt.

Call `asyncApi` once both applications are created and **before** `serve`. It makes the document at that moment, once, and a mistake throws there, before the server starts. Called later, the Hono and Fastify adapters refuse the routes.

For an application that also consumes live messages, give `ChoMessage.from` its broker linker and start the consumer after `serve`. [Share a store between HTTP and messages](/message/with-web#run-a-listener-and-a-consumer-together) has that entry point with its shutdown order. An application that only handles messages creates a `ChoWeb` for its documentation alone.

## Describe the wire format

| What the handler declares | What readers see |
| --- | --- |
| `@Subscribe("returned")` | A receive operation on the fully qualified topic, including the message application's prefix. |
| `Value(schema)` or `Value("copyId", schema)` | A JSON payload or a named property of an object payload. Named readers alone do not establish which fields are required. |
| `Header("branch")`, `Header(schema)`, `Key(schema)` | A named header, a headers object, or a message key under the `x-key` extension. |
| `@Subscribe(contract)` | Request and reply schemas from the [shared contract](/message/contracts). A reply has its own channel with a null address because the requester supplies the destination. |

Handlers that read the context directly, or use an argument reader of their own, supply no inferred payload from those reads.

## Add what the code cannot tell

[`@Doc`](/api/message#symbol-Doc), from `@chojs/message`, goes on a handler, a controller or a feature module.

| Option | On | In the document |
| --- | --- | --- |
| `summary` | A handler | The summary of the operation |
| `description` | A handler | Its description. Markdown is shown as written |
| `reply` | A handler | Its reply: `{ description, schema }`. A handler of a contract already has the schema of the contract |
| `operationId` | A handler | Its key. The default is the controller and the method, `Returns.record`. Keys are unique |
| `tags` | A handler, a controller, a feature module | The tags of the operations under it. They add up. The default is the controller's name, without a `Controller` suffix |
| `hidden` | A handler, a controller, a feature module | `true` leaves the operations under it out of the document. It changes the documentation only |

The graph describes what the application receives. Document outbound messages with `sends`: the contracts the application sends, keyed by the operation ID you want. The other options describe the application as a whole.

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  id: "urn:example:library:events",
  externalDocs: { url: "https://library.example/handbook" },
  tags: { circulation: "Loans, returns and reminders" },
  sends: { remindBorrower: ReminderDue },
  servers: {
    production: { host: "broker.example.com:9092", protocol: "kafka" },
  },
});
```

| Option | Default | What it is |
| --- | --- | --- |
| `info` | Required | The Info Object. `title` and `version` are required |
| `route` | `"asyncapi"` | The base route of the page and the document |
| `ui` | The page of the package | A function for a page of your own, or `false` for no page |
| `middlewares` | None | Middleware functions of `@chojs/web` for the two routes |
| `servers` | None | The brokers, by name. Each has a `host` and a `protocol` |
| `tags` | None | A description for a tag, by name |
| `sends` | None | The contracts the application sends, by operation ID |
| `id` | None | An identifier of the application, a URI |
| `externalDocs` | None | A link to more documentation: `{ url, description? }` |
| `toJsonSchema` | None | A conversion for a validator that has no JSON Schema of its own |

Both request and reply schemas describe the validator's **input**, in JSON Schema draft-07. Standard JSON Schema validators supply their own conversion. For another validator, provide `toJsonSchema(validator, io)`. A missing conversion leaves that part undocumented and logs a line in `cho:asyncapi`. Shared definitions move into `components.schemas`.

Two codes belong to this package, and `asyncApi` throws both when it is called. `CHO_ASYNCAPI_INVALID_OPTION` is an option that is missing or wrong, such as an `info` without a `version`. `CHO_ASYNCAPI_DUPLICATE_OPERATION_ID` is two operations with one key, such as a `sends` entry named like a handler's `operationId`. An option that does not exist is `CHO_CORE_UNKNOWN_OPTION`.

## Choose how to publish

**A private catalog.** The two routes are mounted, not declared. They sit outside the web application's prefix, and its middleware does not run for them. Give them their own in `middlewares`, and another address in `route`.

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

const staffOnly: ChoWebMiddlewareFn = async (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") {
    return new Response(null, { status: 403 });
  }
  return await next();
};

asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  route: "internal/events",
  middlewares: [staffOnly],
});
```

The page is then at `/internal/events` and the document at `/internal/events/asyncapi.json`, and both answer `403` without the header. To have no documentation in some deployment, do not call `asyncApi` there.

**JSON only, or a page of your own.** Set `ui: false` to serve just `<route>/asyncapi.json`. The default HTML page includes its styles and uses no client JavaScript or external assets. A function in `ui` returns the HTML of another page. It receives the document, the URL of the JSON and the title.

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  ui: ({ url, title }) =>
    `<!doctype html><title>${title}</title><a href="${url}">${title}</a>`,
});
```

**Static files.** Use `asyncApiDocument` and `docsPage` by themselves. Each document call returns a new plain object.

```ts
import { asyncApiDocument, docsPage } from "@chojs/asyncapi";

const spec = asyncApiDocument(messages, { info: { title: "Library events", version: "1.0" } });
const json = JSON.stringify(spec, null, 2);
const html = docsPage(spec, { url: "./asyncapi.json" });
// Write json and html to adjacent files when publishing a static catalog.
```

The exports are in the [`@chojs/asyncapi` API](/api/asyncapi). For the HTTP routes of the same application, see [Publish an OpenAPI document](/web/openapi): the two catalogs stand side by side.
