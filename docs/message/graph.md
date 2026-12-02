# Inspect message subscriptions

To find the controller for a topic, pass the root module to `@chojs/dev`. It reads the `@Subscribe` declarations without creating the application, calling provider factories or connecting to a broker.

## Find the subscription and its owner

Save this file beside the inventory example's `app.ts`, with `@chojs/dev` installed. [Inventory application](/message/quick-start) · [Install the development tools](/advanced/inspect-application)

```ts
import { endpoints, printEndpoints } from "@chojs/dev";
import { Library } from "./app.ts";

printEndpoints(Library, { types: ["message"] });
const shipment = endpoints(Library).find(
  (endpoint) => endpoint.type === "message" && endpoint.topic === "books.received",
);
console.log(shipment?.middlewares, shipment?.errorHandler);
```

The table shows `books.received`, `Inventory.receive` and the declaring module `Library`. The structured lookup selects the same subscription and reads the middleware names and nearest error handler. The quick-start handler validates its own payload, so these last two values are `[]` and `null`. For a deployment prefix, pass the created message application to the same functions. [Topic names](/message/topics)

## Read contract and validator metadata

The `@chojs/message/graph` entry point exposes the compiled nodes used by extensions. On a `MethodRef`, `args` holds ordered readers, `validated` records coverage by `validate()`, and `contract` holds the contract passed to `@Subscribe`, when present. The public AsyncAPI generator reads this information to describe payloads and replies. [Graph API](/api/message-graph) · [Generate AsyncAPI from decorators](/message/asyncapi)

## Choose the representation

| Representation | What it contains | Typical use |
| --- | --- | --- |
| `app.graph` | `AppRef.features`, `FeatureRef.controllers`, `ControllerRef.methods`, local middleware, error policies and documentation | Attribute a handler or a policy to the module or controller that declared it |
| `method.args` and `method.contract` | Ordered readers and their optional `info`, plus a shared contract when declared | Describe a payload, key, header or reply. A custom reader may have no metadata |
| `app.routes` | One full topic, qualified handler name and callable pipeline per route | Supply executable routes to a broker linker |
| `@chojs/dev` | Declarations read from a root module without initializing providers | Inspect wiring when creating real clients would be undesirable. [Inspect an application](/advanced/inspect-application) |

`method.handler` represents the bound method and its argument readers. For a delivery that must run the complete middleware and error policy, use `app.handle` or the compiled route. To publish a catalog with inherited tags, declared replies and schemas, use the AsyncAPI integration. [Graph exports](/api/message-graph) · [Linker contract](/message/adapters) · [AsyncAPI guide](/message/asyncapi)
