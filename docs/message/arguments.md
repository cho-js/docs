---
description: Declare what a message handler receives with @Args, validate it with a schema, and decide what an invalid message does.
---

# Read and validate message arguments

Use [`@Args`](/api/message#symbol-Args) when a handler needs specific delivery fields. For a shipment notice, the body can hold the ISBN, the key can identify the copy and a header can name the branch. The following subscriber trims the ISBN and rejects an invalid shipment before the inventory method runs.

Save the file as `arguments.ts` in a project with `@chojs/message`, such as the one of the [quick start](/message/quick-start). It is complete: it declares the subscriber and delivers two shipments to it.

<<< @/examples/message/arguments.ts

1. `Value("isbn", isbn)` selects a JSON property. The first `isbn` is the field name, and the second is the parser that trims a valid string.
2. `Key()` and `Header("branch")` fill the second and third parameters. Either can yield `undefined` if the producer omitted it.
3. `@Middlewares(validate())` activates the parser on this controller. The numeric ISBN in the second call fails before `receive` runs.
4. `isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` checks the reason for that rejection. Other failures propagate to the caller.

::: code-group

```sh [Deno]
deno run --allow-env arguments.ts
```

```sh [Node.js]
npx tsx arguments.ts
```

```sh [Bun]
bun run arguments.ts
```

:::

The valid delivery prints the first line, and the second delivery prints the code of its rejection. On Deno, `--allow-env` lets chō read its two debug variables without a permission prompt.

```text
9780140268867 copy-17 central
CHO_MESSAGE_INVALID_MESSAGE
```

| Reader from `@chojs/message` | Value passed to the method |
| --- | --- |
| `Value()` or `Value("isbn")` | The decoded JSON body or one property. An empty body yields `undefined` |
| `Key()` | The string key, or `undefined` |
| `Header()` or `Header("branch")` | All headers or the exact named header. A missing named header yields `undefined` |
| A custom reader such as `ctx => ctx.text()` | The returned value, awaited if asynchronous. Use `ctx.value` for binary data |

List readers in parameter order. The method can also take [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) as the last parameter. A string-topic subscription without `@Args` receives just the context. Readers run after middleware, immediately before the method. The compiler checks each parameter against its reader: a method that expects another type or another order does not compile.

## Write a reader of your own

A reader is any function of the context. In `arguments.ts`, import the type `ChoMessageContext` from `@chojs/message`, declare `Branch` above the controller and use it in place of `Header("branch")`. The third parameter becomes a plain `string`.

```ts
const Branch = (ctx: ChoMessageContext) => ctx.headers.branch ?? "central";

// in Inventory:
@Args(Value("isbn", isbn), Key(), Branch)
receive(isbn: string, copy: string | undefined, branch: string) {
  console.log(isbn, copy, branch);
}
```

The output of the run stays the same, and a delivery without a `branch` header now prints `central` where it printed `undefined`. A reader of your own takes no validator and is not described in an [AsyncAPI document](/message/asyncapi). It is the way to pass what a middleware stored in `ctx.state`.

## Decide what invalid input does

Use a [Standard Schema or parse-based validator](/guide/standard-schema). The invalid-input hook receives normalized issues. An exception thrown by a Standard Schema validation function follows the normal delivery error policy.

Pass a validator as the last argument to a built-in reader. It can parse, transform or asynchronously check the value. [`validate()`](/api/message#symbol-validate) enables validators on the method, controller or declaring feature module. When several apply, the nearest one supplies the policy.

With `validate()` on the route, an invalid field or malformed JSON read by [`Value`](/api/message#symbol-Value) fails the delivery with [`CHO_MESSAGE_INVALID_MESSAGE`](/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE). The selected [`@Catch`](/api/message#symbol-Catch) can handle the error. If it remains failed, Kafka and JetStream skip ordinary retries and apply their dead-letter policy. A Core NATS request receives a default `400 Bad Request` service reply.

Without `validate()` on the route, nothing of this applies. The validators are not run and the handler receives the raw reader results. Malformed JSON is then the plain `SyntaxError` of `JSON.parse`, which a broker retries like any other failure. The `cho:message` debug log names each handler that has a validator and no `validate()` when the application is created.

To deliberately skip a malformed event, supply an `onInvalid` function to the validation middleware. In `arguments.ts` it replaces `validate()` in `@Middlewares(...)`.

```ts
validate({
  onInvalid: ({ source, key, issues }, ctx) => {
    console.warn(ctx.topic, source, key, issues);
    return true;
  },
});
```

Returning `true` settles without a reply. Returning `false` or `undefined` keeps the failure. Any other encodable value supplies a fallback reply. [Decide whether a failed delivery is settled](/message/error-handling) has the same three outcomes for `@Catch`.

## Try it: remove the validation

Delete the line `@Middlewares(validate())` from `arguments.ts` and run it again. Both deliveries now reach `receive` with what the producer sent: the ISBN keeps its spaces, the number `17` arrives where the method declares a `string`, and no delivery is rejected.

```text
 9780140268867  copy-17 central
17 undefined undefined
```

The types of the parameters still come from the validators, so they are true only for a handler that `validate()` covers.
