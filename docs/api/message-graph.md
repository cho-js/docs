---
outline: 2
description: "API reference of @chojs/message/graph: every export of the entry point, each with a usage example."
---

# @chojs/message/graph

Walk the feature tree to find controller methods, argument readers and contracts. Use `printEndpoints(app, { types: ["message"] })` from [`@chojs/dev`](/api/dev) to look up a final topic. [Inspect message subscriptions](/message/graph) · [Browse all packages](/api/)

## Graph nodes

| Export | How to read it |
| --- | --- |
| `AppRef` | Global prefix in `topic`, fallback `errorHandler` and the list of `features` |
| `NodeRef` | Relative topic, local middleware, local error handler and local `doc` metadata shared by the three node types below |
| `FeatureRef` | The declaring module’s subscribed controllers |
| `ControllerRef` | Its resolved `instance` and subscribed `methods` |
| `MethodRef` | Method name, bound handler, argument readers, validation coverage and optional contract |

## is_contract {#symbol-is_contract}

Whether a value is a contract made by `contract`, of any copy of the
package.

The name is in `snake_case`: in chō that marks an internal function, which carries no compatibility promise.

```ts
export function is_contract(value: unknown): value is Contract;
```

### Usage {#is_contract-usage}

```ts
import { is_contract } from "@chojs/message/graph";

function topicOf(value: unknown): string | undefined {
  return is_contract(value) ? value.topic : undefined;
}
```

## Also exported here

These declarations share their implementation with another entry point. Each link opens the full declaration.

[`AppRef`](/api/message#symbol-AppRef), [`ChoMessageArg`](/api/message#symbol-ChoMessageArg), [`ChoMessageArgInfo`](/api/message#symbol-ChoMessageArgInfo), [`ChoMessageArgSource`](/api/message#symbol-ChoMessageArgSource), [`ChoMessageContext`](/api/message#symbol-ChoMessageContext), [`ChoMessageDoc`](/api/message#symbol-ChoMessageDoc), [`ChoMessageDocReply`](/api/message#symbol-ChoMessageDocReply), [`ChoMessageErrorHandlerFn`](/api/message#symbol-ChoMessageErrorHandlerFn), [`ChoMessageHandler`](/api/message#symbol-ChoMessageHandler), [`ChoMessageMiddlewareFn`](/api/message#symbol-ChoMessageMiddlewareFn), [`ChoMessageNext`](/api/message#symbol-ChoMessageNext), [`ChoIssue`](/api/core#symbol-ChoIssue), [`ChoValidator`](/api/core#symbol-ChoValidator), [`Contract`](/api/message#symbol-Contract), [`ControllerRef`](/api/message#symbol-ControllerRef), [`ErrorHandlerRef`](/api/message#symbol-ErrorHandlerRef), [`FeatureRef`](/api/message#symbol-FeatureRef), [`MethodRef`](/api/message#symbol-MethodRef), [`NodeRef`](/api/message#symbol-NodeRef)

## Read documentation metadata

Feature, controller and handler nodes expose their local `doc: ChoMessageDoc`, defaulting to an empty object. `ChoMessageDocReply` describes a documented reply. The `@Doc` decorator of [`@chojs/message`](/api/message) supplies the metadata: see [Publish a message catalog with AsyncAPI](/message/asyncapi).
