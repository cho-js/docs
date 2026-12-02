---
cover:
  src: /social/asyncapi.png
  alt: chō now supports AsyncAPI 3.0. Publish your message contracts.
---


# Publish AsyncAPI documentation for message consumers

chō 3.9 can turn a message application's subscriptions into an AsyncAPI 3.0.0 document. A consumer team can look up a topic, its payload, headers and reply in a browser. The document comes from the message graph, so you can publish it before connecting to Kafka or NATS.

## Serve a topic catalog

Add `@chojs/web`, `@chojs/message` and `@chojs/asyncapi` using the [installer for your runtime](/guide/getting-started). In this example a library records the return of a book. The handler declares the field and header it reads, and gives its operation a stable name for clients.

```ts
import { Args, ChoMessage, Controller, Doc, Header, Module, Subscribe, Value } from "@chojs/message";
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { asyncApi } from "@chojs/asyncapi";

@Doc({ tags: ["circulation"] })
@Controller({ topic: "books" })
class Returns {
  @Doc({ operationId: "recordReturn", summary: "Record a returned copy" })
  @Subscribe("returned")
  @Args(Value("copyId"), Header("branch"))
  record(copyId: unknown, branch: string | undefined) {
    console.log(copyId, branch);
  }
}

@Module({ controllers: [Returns] })
class Library {}

const web = await ChoWeb.create(Library);
const messages = await ChoMessage.from(web.injector);
asyncApi(web, messages, { info: { title: "Library events", version: "1.0" } });
await serve(web.handler, { port: 3000 });
```

1. `@Subscribe("returned")` establishes a channel under `books`. `@Args` declares the payload field and header the generator can describe.
2. `@Doc` on the controller groups operations by tag. The method-level `operationId` gives this operation a stable identifier independent of the TypeScript method name.
3. `ChoMessage.from(web.injector)` builds the message graph. `asyncApi(web, messages, …)` reads that graph and mounts the catalog on the HTTP application.
4. `serve` exposes the mounted pages. Generating this catalog needs the declarations and a web endpoint, so this example can run with the broker offline.

Open `http://localhost:3000/asyncapi` and find **Record a returned copy**. The operation receives on `books.returned`. Its message describes an object with a `copyId` property and a `branch` header. The JSON document is at `/asyncapi/asyncapi.json`. For an application that also consumes live messages, give `ChoMessage.from` its broker linker and start the consumer as in [sharing an injector](/message/with-web).

## Describe the wire format

| What the handler declares | What readers see |
| --- | --- |
| `@Subscribe("returned")` | A receive operation on the fully qualified topic, including the message application's prefix. |
| `Value(schema)` or `Value("copyId", schema)` | A JSON payload or a named property of an object payload. Named readers alone do not establish which fields are required. |
| `Header("branch")`, `Header(schema)`, `Key(schema)` | A named header, a headers object, or a message key under the `x-key` extension. |
| `@Subscribe(contract)` | Request and reply schemas from the [shared contract](/message/contracts). A reply has its own channel with a null address because the requester supplies the destination. |

For an untyped subscription, describe a reply on the handler with `@Doc({ reply: { description, schema } })`. Handlers that read the context directly or use custom argument readers supply no inferred payload from those reads. Tags accumulate across the feature module, controller and handler. Set `hidden: true` on any of these to omit its operations from the catalog. This changes documentation visibility only.

The graph describes what the application receives. Document outbound messages by passing the contracts used by the sender, keyed by the operation ID you want:

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  sends: { notifyBorrower: reminderContract },
  servers: { production: { host: "broker.example.com:9092", protocol: "kafka" } },
});
```

Both request and reply schemas describe the validator's **input**, in JSON Schema draft-07. Standard JSON Schema validators supply their own conversion. For another validator, provide `toJsonSchema(validator, io)`. A missing conversion leaves that part undocumented and emits a diagnostic in `cho:asyncapi`. Shared definitions move into `components.schemas`.

## Choose how to publish

- **Private catalog.** Call `asyncApi` before serving. Set `route: "internal/events"` and pass your authentication middleware in `middlewares` to cover both mounted routes. They sit outside the web application's prefix and route middleware.
- **JSON only.** Set `ui: false` to serve just `<route>/asyncapi.json`. The default HTML page includes its styles and uses no client JavaScript or external assets.
- **Static files.** Use `asyncApiDocument` and `docsPage` independently. Each document call returns a new mutable object. The mounted helper builds its snapshot once at registration.

```ts
import { asyncApiDocument, docsPage } from "@chojs/asyncapi";

const spec = asyncApiDocument(messages, { info: { title: "Library events", version: "1.0" } });
const json = JSON.stringify(spec, null, 2);
const html = docsPage(spec, { url: "./asyncapi.json" });
// Write json and html to adjacent files when publishing a static catalog.
```

[AsyncAPI package reference](/api/asyncapi) · [Publish HTTP routes with OpenAPI](/web/openapi)
