---
outline: 2
---

# @chojs/message/graph

Walk the feature tree to find controller methods, argument readers and contracts. Use app.routes to look up the final topic for manual delivery. [Inspect compiled subscriptions](/message/application) · [Browse all packages](/api/)

## Also exported here

These declarations share their implementation with another entry point. Each link opens the full declaration.

[`AppRef`](/api/message#symbol-AppRef), [`ChoMessageArg`](/api/message#symbol-ChoMessageArg), [`ChoMessageArgInfo`](/api/message#symbol-ChoMessageArgInfo), [`ChoMessageArgSource`](/api/message#symbol-ChoMessageArgSource), [`ChoMessageContext`](/api/message#symbol-ChoMessageContext), [`ChoMessageErrorHandlerFn`](/api/message#symbol-ChoMessageErrorHandlerFn), [`ChoMessageHandler`](/api/message#symbol-ChoMessageHandler), [`ChoMessageMiddlewareFn`](/api/message#symbol-ChoMessageMiddlewareFn), [`ChoMessageNext`](/api/message#symbol-ChoMessageNext), [`ChoIssue`](/api/core#symbol-ChoIssue), [`ChoValidator`](/api/core#symbol-ChoValidator), [`Contract`](/api/message#symbol-Contract), [`ControllerRef`](/api/message#symbol-ControllerRef), [`ErrorHandlerRef`](/api/message#symbol-ErrorHandlerRef), [`FeatureRef`](/api/message#symbol-FeatureRef), [`MethodRef`](/api/message#symbol-MethodRef), [`NodeRef`](/api/message#symbol-NodeRef)

## Read documentation metadata

Feature, controller and handler nodes expose their local `doc: ChoMessageDoc`, defaulting to an empty object. `ChoMessageDocReply` describes a documented reply. Use the [message decorator](/api/message#symbol-Doc) to supply metadata. For utilities that accept unknown inputs, `is_contract(value)` narrows a value to a CHO contract:

```ts
import { is_contract } from "@chojs/message/graph";

function topicOf(value: unknown) {
  if (is_contract(value)) return value.topic;
}
```
