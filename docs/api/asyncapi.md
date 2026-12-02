---
outline: 2
cover:
  src: /social/asyncapi.png
  alt: chō now supports AsyncAPI 3.0. Publish your message contracts.
description: "API reference of @chojs/asyncapi: every export of the entry point, each with a usage example."
---

# @chojs/asyncapi

Mount the document of a message application and the page that shows it with `asyncApi`. For a static catalog, make the document with `asyncApiDocument` and the page with `docsPage`. [Publish a message catalog](/message/asyncapi) · [Browse all packages](/api/)

## AsyncApiChannel {#symbol-AsyncApiChannel}

A Channel Object: a topic, and the messages that go through it.

```ts
export type AsyncApiChannel = {
    address: string | null;
    title?: string;
    summary?: string;
    description?: string;
    messages: Record<string, AsyncApiMessage>;
};
```

**`address`** The topic. `null` when it is not known before a message is sent: the
reply to a request goes where who asked says.

**`title`** A name for people.

**`summary`** One line about the channel.

**`description`** What the channel is.

**`messages`** The messages of the channel, by a name of their own.

### Usage {#AsyncApiChannel-usage}

```ts
const channel: AsyncApiChannel | undefined = document.channels["orders.created"];
console.log(channel?.address); // "orders.created"
console.log(channel?.messages.message?.payload); // the schema of the value
```

## AsyncApiDocument {#symbol-AsyncApiDocument}

An AsyncAPI 3.0 document.

```ts
export type AsyncApiDocument = {
    asyncapi: "3.0.0";
    id?: string;
    info: AsyncApiInfo;
    servers?: Record<string, AsyncApiServer>;
    channels: Record<string, AsyncApiChannel>;
    operations: Record<string, AsyncApiOperation>;
    components?: {
        schemas?: Record<string, JsonSchema>;
    };
};
```

**`asyncapi`** The version of AsyncAPI the document is written in.

**`id`** An identifier of the application: a URI.

**`info`** What the application is.

**`servers`** The brokers of the application, by a name of their own.

**`channels`** The channels, by their topic.

**`operations`** The operations, by their id.

**`components`** What the document refers to.

### Usage {#AsyncApiDocument-usage}

```ts
const document: AsyncApiDocument = asyncApiDocument(app, {
  info: { title: "Shop", version: "1.0.0" },
});
console.log(Object.keys(document.channels), Object.keys(document.operations));
```

## AsyncApiDocumentOptions {#symbol-AsyncApiDocumentOptions}

The options of `asyncApiDocument`.

`AnyContract` is a contract of `@chojs/message`, whatever its types are: what `contract()` makes.

```ts
export type AsyncApiDocumentOptions = {
    info: AsyncApiInfo;
    id?: string;
    servers?: Readonly<Record<string, AsyncApiServer>>;
    tags?: Readonly<Record<string, string>>;
    externalDocs?: AsyncApiExternalDocs;
    sends?: Readonly<Record<string, AnyContract>>;
    toJsonSchema?: ToJsonSchema;
};
```

**`info`** What the application is: its `title` and its `version` are required.

**`id`** An identifier of the application: a URI. Default: none.

**`servers`** The brokers of the application, by a name of their own: each has a
`host` and a `protocol`. Default: none.

**`tags`** A description for a tag, by its name: `{ orders: "The orders" }`.

**`externalDocs`** More documentation of the application.

**`sends`** What the application sends: its contracts, by the id of the operation.
The graph of an application only knows what it handles. Default: none.

**`toJsonSchema`** Turns a validator into a JSON Schema, for a validator that does not give
its own (see `ToJsonSchema`). Default: none.

### Usage {#AsyncApiDocumentOptions-usage}

```ts
const options: AsyncApiDocumentOptions = {
  info: { title: "Shop", version: "1.0.0" },
  servers: { production: { host: "kafka.example.com:9092", protocol: "kafka" } },
  tags: { orders: "The orders" },
  sends: { orderShipped: OrderShipped },
};
const document = asyncApiDocument(app, options);
```

## AsyncApiExternalDocs {#symbol-AsyncApiExternalDocs}

The External Documentation Object: more to read, somewhere else.

```ts
export type AsyncApiExternalDocs = {
    url: string;
    description?: string;
};
```

**`url`** Where it is.

**`description`** What it is.

### Usage {#AsyncApiExternalDocs-usage}

```ts
const externalDocs: AsyncApiExternalDocs = {
  url: "https://example.com/handbook/events",
  description: "How the teams use the events",
};
asyncApi(web, app, { info: { title: "Shop", version: "1.0.0" }, externalDocs });
```

## AsyncApiInfo {#symbol-AsyncApiInfo}

The Info Object: what the application is.

```ts
export type AsyncApiInfo = {
    title: string;
    version: string;
    description?: string;
    termsOfService?: string;
    contact?: {
        name?: string;
        url?: string;
        email?: string;
    };
    license?: {
        name: string;
        url?: string;
    };
    tags?: AsyncApiTag[];
    externalDocs?: AsyncApiExternalDocs;
};
```

**`title`** The title of the application.

**`version`** The version of the application, not of AsyncAPI: `"1.0.0"`.

**`description`** What the application does.

**`termsOfService`** The URL of the terms of service.

**`contact`** Who to ask.

**`license`** The license of the application.

**`tags`** The tags of the application, with their descriptions.

**`externalDocs`** More documentation of the application.

### Usage {#AsyncApiInfo-usage}

```ts
const info: AsyncApiInfo = {
  title: "Shop",
  version: "1.0.0",
  description: "The events of the shop.",
  contact: { name: "Platform team", email: "platform@example.com" },
  license: { name: "MIT" },
};
const document = asyncApiDocument(app, { info });
```

## AsyncApiMessage {#symbol-AsyncApiMessage}

A Message Object: what a message of a channel holds.

```ts
export type AsyncApiMessage = {
    name?: string;
    title?: string;
    summary?: string;
    description?: string;
    contentType?: string;
    headers?: JsonSchema;
    payload?: JsonSchema;
    "x-key"?: JsonSchema;
};
```

**`name`** A name for programs: the topic of the message.

**`title`** A name for people.

**`summary`** One line about the message.

**`description`** What the message is.

**`contentType`** The media type of its value: `"application/json"`.

**`headers`** The schema of its headers: an object, with a property for each header.

**`payload`** The schema of its value.

**`x-key`** The schema of its key. An extension of the package: AsyncAPI has the key
of a message in the bindings of a broker only.

### Usage {#AsyncApiMessage-usage}

```ts
const message: AsyncApiMessage | undefined =
  document.channels["orders.created"]?.messages.message;
console.log(message?.contentType); // "application/json", for a handler that reads `Value`
console.log(message?.payload, message?.headers, message?.["x-key"]);
```

## AsyncApiOperation {#symbol-AsyncApiOperation}

An Operation Object: the application receives a message, or sends one.

```ts
export type AsyncApiOperation = {
    action: "send" | "receive";
    channel: AsyncApiReference;
    messages: AsyncApiReference[];
    title?: string;
    summary?: string;
    description?: string;
    tags?: AsyncApiTag[];
    reply?: AsyncApiOperationReply;
};
```

**`action`** `"receive"`: a handler of the application. `"send"`: what it sends.

**`channel`** The channel of the operation.

**`messages`** The messages of that channel the operation is about.

**`title`** A name for people.

**`summary`** One line about the operation.

**`description`** What the operation does.

**`tags`** The tags of the operation.

**`reply`** What answers the message, when something does.

### Usage {#AsyncApiOperation-usage}

```ts
const received = Object.entries(document.operations).filter(
  ([, operation]: [string, AsyncApiOperation]) => operation.action === "receive",
);
for (const [id, operation] of received) {
  console.log(id, operation.channel.$ref); // "OrdersController.created", "#/channels/orders.created"
}
```

## AsyncApiOperationReply {#symbol-AsyncApiOperationReply}

An Operation Reply Object: what answers the message of an operation.

```ts
export type AsyncApiOperationReply = {
    channel: AsyncApiReference;
    messages: AsyncApiReference[];
};
```

**`channel`** The channel of the reply.

**`messages`** The messages of that channel that are the reply.

### Usage {#AsyncApiOperationReply-usage}

```ts
const reply: AsyncApiOperationReply | undefined = document.operations.getPrice?.reply;
console.log(reply?.channel.$ref); // "#/channels/prices.get~1reply": the channel "prices.get/reply"
```

## AsyncApiOptions {#symbol-AsyncApiOptions}

The options of `asyncApi`: those of the document, and its own.

```ts
export type AsyncApiOptions = AsyncApiDocumentOptions & {
    route?: string;
    ui?: DocsUi | false;
    middlewares?: readonly ChoWebMiddlewareFn[];
};
```

**`route`** The base route of the two routes, written like the route of a decorator
(`"internal/asyncapi"`). It is not under the global prefix of the web
application. Default: `"asyncapi"`.

**`ui`** A page of the application's own, in place of the one of the package: a
function that returns its HTML. `false`: no page, the document only.
Default: the page of the package.

**`middlewares`** Middleware functions of `@chojs/web`, for the two routes: an
authentication, say. The middlewares of the application do not run for a
mounted route. Default: none.

### Usage {#AsyncApiOptions-usage}

```ts
const options: AsyncApiOptions = {
  info: { title: "Shop", version: "1.0.0" },
  route: "internal/asyncapi",
  ui: false, // the document only
  middlewares: [staffOnly],
};
asyncApi(web, app, options); // GET /internal/asyncapi/asyncapi.json
```

## AsyncApiReference {#symbol-AsyncApiReference}

A Reference Object: a pointer to another part of the document.

```ts
export type AsyncApiReference = {
    $ref: string;
};
```

**`$ref`** The pointer: `"#/channels/orders.created"`.

### Usage {#AsyncApiReference-usage}

```ts
const reference: AsyncApiReference = { $ref: "#/channels/orders.created" };
const name = reference.$ref.slice("#/channels/".length);
console.log(document.channels[name]?.address); // "orders.created"
```

## AsyncApiServer {#symbol-AsyncApiServer}

A Server Object: a broker the application connects to. What the package
does not read (`variables`, `security`, `bindings`, …) is written as it is
given.

```ts
export type AsyncApiServer = {
    host: string;
    protocol: string;
    protocolVersion?: string;
    pathname?: string;
    title?: string;
    summary?: string;
    description?: string;
    [field: string]: unknown;
};
```

**`host`** The host of the broker, with its port: `"kafka.example.com:9092"`.

**`protocol`** The protocol: `"kafka"`, `"nats"`, `"amqp"`, …

**`protocolVersion`** The version of the protocol.

**`pathname`** The path of a resource of the host.

**`title`** A name for people.

**`summary`** One line about the server.

**`description`** What the server is: `"The production broker"`.

**`[field: string]`** Any other field of the Server Object.

### Usage {#AsyncApiServer-usage}

```ts
const production: AsyncApiServer = {
  host: "kafka.example.com:9092",
  protocol: "kafka",
  description: "The production broker",
  "x-region": "eu-west-1", // any other field is written as it is given
};
const document = asyncApiDocument(app, {
  info: { title: "Shop", version: "1.0.0" },
  servers: { production },
});
```

## AsyncApiTag {#symbol-AsyncApiTag}

A Tag Object: a name operations are grouped by.

```ts
export type AsyncApiTag = {
    name: string;
    description?: string;
    externalDocs?: AsyncApiExternalDocs;
};
```

**`name`** The name of the tag.

**`description`** What the tag is.

**`externalDocs`** More documentation of the tag.

### Usage {#AsyncApiTag-usage}

```ts
const names = new Set<string>();
for (const operation of Object.values(document.operations)) {
  operation.tags?.forEach((tag: AsyncApiTag) => names.add(tag.name));
}
```

## ChoAsyncApiErrorCode {#symbol-ChoAsyncApiErrorCode}

The codes of the errors of `@chojs/asyncapi`. Each is described in `specs.md`, section 8.

A mistake the core finds for the package has a code of the core
(`ChoCoreErrorCode` of `@chojs/core`): an unknown option is
`CHO_CORE_UNKNOWN_OPTION`.

```ts
export type ChoAsyncApiErrorCode = "CHO_ASYNCAPI_DUPLICATE_OPERATION_ID" | "CHO_ASYNCAPI_INVALID_OPTION";
```

### Usage {#ChoAsyncApiErrorCode-usage}

```ts
import { isChoError } from "@chojs/web";

const duplicate: ChoAsyncApiErrorCode = "CHO_ASYNCAPI_DUPLICATE_OPERATION_ID";
try {
  asyncApi(web, app, { info: { title: "Shop", version: "1.0.0" } });
} catch (error) {
  if (!isChoError(error, duplicate)) throw error;
  console.error(error.message); // which two operations have one id
}
```

## DocsPage {#symbol-DocsPage}

What a `ui` function receives: what it makes its own page from.

```ts
export type DocsPage = {
    document: AsyncApiDocument;
    url: string;
    title: string;
};
```

**`document`** The document.

**`url`** Where the document is served, as JSON.

**`title`** The title of the page: the `title` of the `info`.

### Usage {#DocsPage-usage}

```ts
function viewer({ document, url, title }: DocsPage): string {
  const count = Object.keys(document.operations).length;
  return `<!doctype html><title>${title}</title><p>${count} operations: <a href="${url}">JSON</a></p>`;
}
asyncApi(web, app, { info: { title: "Shop", version: "1.0.0" }, ui: viewer });
```

## DocsPageOptions {#symbol-DocsPageOptions}

The options of `docsPage`.

```ts
export type DocsPageOptions = {
    title?: string;
    url?: string;
};
```

**`title`** The title of the page. Default: the `title` of the `info`.

**`url`** Where the document is, as JSON: the page links to it. Default: no link.

### Usage {#DocsPageOptions-usage}

```ts
const options: DocsPageOptions = { title: "Shop events", url: "./asyncapi.json" };
const html = docsPage(document, options);
```

## DocsUi {#symbol-DocsUi}

A page of the application's own, in place of the one of the package: a
function that returns its HTML.

```ts
export type DocsUi = (page: DocsPage) => string;
```

### Usage {#DocsUi-usage}

```ts
const ui: DocsUi = ({ url, title }) =>
  `<!doctype html><title>${title}</title><my-viewer src="${url}"></my-viewer>`;
asyncApi(web, app, { info: { title: "Shop", version: "1.0.0" }, ui });
```

## asyncApi {#symbol-asyncApi}

Give a web application the documentation of its consumers: mount the
AsyncAPI document of a message application, and a page that shows it.

| Route                       | Answers                  |
| --------------------------- | ------------------------ |
| `GET <route>`               | the page                 |
| `GET <route>/asyncapi.json` | the document             |

Call it between the creation of the two applications and the start of the
server: the routes are mounted with `web.mount`. The consumers are made on
the injector of the web application, with `ChoMessage.from(web.injector)`.

- The two routes are in `web.routes`, and not in `web.graph`: so they are
  not in the OpenAPI document of the web application.
- They are not under the global prefix of the web application: `route`
  says their whole path.
- The document and the page are made at once, and kept: the graph of an
  application does not change. So a mistake throws here, before the server
  starts, and nothing is mounted.
- The page links to the document: its URL is the path of the request for
  the page, with `/asyncapi.json`.
- No middleware of the application runs for them: they have the
  `middlewares` of the options.
- The message application is only read: it is not started, and need not
  be.

```ts
export function asyncApi(web: ChoWeb<unknown>, app: ChoMessage<unknown>, options: AsyncApiOptions): void;
```

### Usage {#asyncApi-usage}

```ts
const web = await ChoWeb.create(AppModule);
const app = await ChoMessage.from(web.injector, { linker });
asyncApi(web, app, { info: { title: "Shop", version: "1.0.0" } });
Deno.serve(web.handler); // GET /asyncapi, GET /asyncapi/asyncapi.json
await app.start();
```

## asyncApiDocument {#symbol-asyncApiDocument}

Make the AsyncAPI document of an application, from what it declares: the
topics of its handlers, their arguments with their schemas, their
contracts, and what `@Doc` says.

The document is AsyncAPI 3.0.0, as a plain object: an application can
change it before it serves it. Nothing is called: no handler, and no
middleware.

- **A handler** is a channel, whose address is its whole topic, and a
  `receive` operation. A handler that is hidden (`hidden: true` in its
  `@Doc`, or in the one of its controller or of its feature) is left out.
- **Its message** comes from its arguments: `Value` is the payload, and
  `Header` the headers. `Key` is written as the `x-key` extension.
- **Its reply** comes from its contract, or from the `reply` of its `@Doc`.
  It is a channel of its own, `<topic>/reply`, with no address: who asked
  says where the reply goes.
- **What the application sends** is in the `sends` option: each contract
  is a `send` operation.

A validator gives its schema when it implements Standard JSON Schema (a
Zod schema does). Any other one is given to the `toJsonSchema` option; a
validator with no schema is documented without one. The schemas are JSON
Schema draft-07, the dialect of AsyncAPI 3.

```ts
export function asyncApiDocument(app: ChoMessage<unknown>, options: AsyncApiDocumentOptions): AsyncApiDocument;
```

### Usage {#asyncApiDocument-usage}

```ts
const app = await ChoMessage.from(web.injector, { linker });
const document = asyncApiDocument(app, {
  info: { title: "Shop", version: "1.0.0" },
  servers: { production: { host: "kafka:9092", protocol: "kafka" } },
  sends: { orderShipped: OrderShipped },
});
```

## docsPage {#symbol-docsPage}

The HTML of a page that shows an AsyncAPI document.

The page is one file: its markup, and its styles in a `<style>` element.
It loads nothing, and runs no script. It shows what the document has: the
application, its servers, each operation with its message and its reply,
and the schemas the others refer to.

- A schema is a table of its properties, with the schema as JSON under it.
- Everything that comes from the document is escaped.
- A description is shown as it is written: Markdown is not rendered.
- Light and dark follow the browser.

```ts
export function docsPage(document: AsyncApiDocument, options?: DocsPageOptions): string;
```

### Usage {#docsPage-usage}

```ts
const document = asyncApiDocument(app, {
  info: { title: "Shop", version: "1.0.0" },
});
const page = docsPage(document, { url: "/asyncapi/asyncapi.json" });
```

## Also exported here

These declarations share their implementation with another entry point. Each link opens the full declaration. Import the three from `@chojs/asyncapi`: an application does not import `@chojs/core`.

[`JsonSchema`](/api/core-utils#symbol-JsonSchema), [`SchemaIo`](/api/core-utils#symbol-SchemaIo), [`ToJsonSchema`](/api/core-utils#symbol-ToJsonSchema)
