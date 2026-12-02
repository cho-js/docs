---
description: List the topics of a chō message application with @chojs/dev, find the controller of a topic, and read contract metadata from the message graph.
---

# Inspect message subscriptions

To find the controller for a topic, pass the root module to `@chojs/dev`. It reads the `@Subscribe` declarations without creating the application, calling provider factories or connecting to a broker.

## Find the subscription and its owner

Add `@chojs/dev` to the project of the [quick start](/message/quick-start).

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

Save this file as `inspect.ts` beside `app.ts`.

<<< @/examples/message/inspect.ts

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
MESSAGE
books.received  Inventory.receive  Library
[] null
```

`printEndpoints` prints the table: the complete topic, the handler and the module that declares it. `endpoints` returns the same rows as objects. The lookup selects the subscription of `books.received` and reads the names of its middleware and its nearest error handler. The quick-start handler validates its own payload and declares neither, so the last line is `[] null`. On Deno, `--allow-env` lets chō read its two debug variables without a permission prompt.

A root module has no deployment prefix. To see the topics as a broker sees them, pass a created application to the same functions: `printEndpoints(app, { types: ["message"] })` for an application created with `prefix: "prod"` prints `prod.books.received`. [Name a topic](/message/topics) explains the prefix, and [Inspect an application](/advanced/inspect-application) covers the HTTP routes, the dependency graph and the browser page of `@chojs/dev`.

## Read contract and validator metadata

The `@chojs/message/graph` entry point exposes the compiled nodes used by extensions. On a `MethodRef`, `args` holds ordered readers, `validated` records coverage by `validate()`, and `contract` holds the contract passed to `@Subscribe`, when present. The AsyncAPI generator reads this information to describe payloads and replies: see [Publish AsyncAPI documentation for message consumers](/message/asyncapi). The exports are listed in the [`@chojs/message/graph` API](/api/message-graph).

## Choose the representation

| Representation | What it contains | Typical use |
| --- | --- | --- |
| `app.graph` | `AppRef.features`, `FeatureRef.controllers`, `ControllerRef.methods`, local middleware, error policies and documentation | Attribute a handler or a policy to the module or controller that declared it |
| `method.args` and `method.contract` | Ordered readers and their optional `info`, plus a shared contract when declared | Describe a payload, key, header or reply. A custom reader may have no metadata |
| `app.routes` | One full topic, qualified handler name and callable pipeline per route | List the topics of a created application, or supply executable routes to a broker linker |
| `@chojs/dev` | Declarations read from a root module without initializing providers | Inspect wiring when creating real clients would be undesirable |

`method.handler` represents the bound method and its argument readers. For a delivery that must run the complete middleware and error policy, use `app.handle` or the compiled route. To publish a catalog with inherited tags, declared replies and schemas, use the AsyncAPI integration. To give the routes to a broker, see [Connect a broker to compiled subscriptions](/message/adapters).
