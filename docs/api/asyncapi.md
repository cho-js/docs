---
cover:
  src: /social/asyncapi.png
  alt: chō now supports AsyncAPI 3.0. Publish your message contracts.
---


# @chojs/asyncapi

Use this package to publish the topics of a message application. For a complete example with a handler, shared injector and browser page, see [Publish AsyncAPI documentation](/message/asyncapi).

| Export | Usage |
| --- | --- |
| `asyncApi(web, messages, options)` | Mount the JSON document and optional HTML page. Requires two created applications and an `AsyncApiOptions` object. |
| `asyncApiDocument(messages, options)` | Return a plain `AsyncApiDocument` without mounting routes. |
| `docsPage(document, options?)` | Return a standalone HTML string. `DocsPageOptions` accepts a title override and a URL for the JSON download. |

## Document and route options

`AsyncApiDocumentOptions` requires `info.title` and `info.version`. Optional fields are `id`, `externalDocs`, `servers`, `tags` (descriptions by tag name), `sends` (contracts by operation ID) and `toJsonSchema`. `AsyncApiOptions` adds `route`, `middlewares` and `ui`. A custom `DocsUi` receives a `DocsPage` with the document, title and JSON URL:

```ts
import { asyncApi, docsPage, type DocsUi } from "@chojs/asyncapi";

const render: DocsUi = ({ document, url, title }) =>
  docsPage(document, { url, title: title + " · Engineering" });

asyncApi(web, messages, {
  info: { title: "Orders", version: "2.0" },
  route: "contracts",
  ui: render,
});
```

## Read the generated model

| Exported types | Example |
| --- | --- |
| `AsyncApiDocument`, `AsyncApiInfo`, `AsyncApiServer` | Read the application version with `doc.info.version` or a configured broker with `doc.servers?.production.host`. |
| `AsyncApiChannel`, `AsyncApiMessage` | Inspect `doc.channels["books.returned"].messages` for payload, headers and key schemas. |
| `AsyncApiOperation`, `AsyncApiOperationReply`, `AsyncApiReference` | Read `operation.action` and follow `operation.reply?.channel.$ref` to find the response channel. |
| `AsyncApiTag`, `AsyncApiExternalDocs` | Group operations with `operation.tags` and link additional documentation with `doc.info.externalDocs`. |
| `JsonSchema`, `SchemaIo`, `ToJsonSchema` | Use the [shared schema utilities](/api/core-utils#shared-json-schema-conversion) to describe validators and their conversion direction. |
| `ChoAsyncApiErrorCode` | Duplicate operation IDs raise `CHO_ASYNCAPI_DUPLICATE_OPERATION_ID`; invalid values raise `CHO_ASYNCAPI_INVALID_OPTION`. Unknown option names use `CHO_CORE_UNKNOWN_OPTION`. |

For example, `@Doc({ operationId: "recordReturn" })` lets a consumer find `doc.operations.recordReturn` even after you rename the handler method. Choose distinct IDs for both received and sent operations.
