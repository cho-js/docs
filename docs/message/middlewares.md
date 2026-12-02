---
description: Wrap message handlers with function and class middleware, skip a delivery on purpose, and see why a middleware cannot settle a failed delivery.
---

# Wrap message processing

Use middleware to measure handling time, attach delivery metadata or filter messages before calling the consumer. For the incoming message, chō invokes middleware from the feature module, controller and method, in that order, and each in declaration order.

## Run a function and a class

A middleware is a function `(ctx, next)`, or a class with a `handle(ctx, next)` method. Save this file as `middlewares.ts` in a project with `@chojs/message`, such as the one of the [quick start](/message/quick-start). It delivers one shipment twice, then a malformed one.

<<< @/examples/message/middlewares.ts

1. `audit` wraps the rest of the chain. `await next()` resolves when the handler is done and rejects with its error.
2. `Once` is a class. chō creates it through the injector, so it is listed in `providers` and names its own dependency with `@Injectable([Seen])`. One instance serves every delivery, including concurrent ones. Keep per-delivery data in `ctx.state`, which is a fresh map for each delivery.
3. `@Middlewares(audit, Once)` applies both to every subscription of the controller. On a method, the decorator applies to that subscription alone.

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts
```

```sh [Node.js]
npx tsx middlewares.ts
```

```sh [Bun]
bun run middlewares.ts
```

:::

```text
received 9780140268867
handled books.received copy-17
handled books.received copy-17
failed books.received copy-18
rejected: Expected a string isbn
```

The second delivery prints `handled` and no `received`: `Once` returned before `next()`, so the handler did not run and the delivery was still settled as handled. On Deno, `--allow-env` lets chō read its two debug variables without a permission prompt.

## A middleware cannot settle a failure

The last two lines of the output are the rule. `audit` caught the handler's error and returned normally, and `app.handle` rejected all the same. When `next()` rejects, the delivery has failed, even if a middleware catches the error. A middleware can look at the error, log it or throw another in its place. It cannot turn the delivery into a handled one.

Only an error handler settles a failed delivery: [`@Catch`](/api/message#symbol-Catch) on the method, the controller or the feature module, or the application's `onError`, by returning `true` or a reply. [Decide whether a failed delivery is settled](/message/error-handling) has the rules. A `finally` block around `next()` still runs for a failed delivery, which makes it the place for timing and cleanup.

## Filter deliberately

A filter returns before `next()`. Declare it beside `audit` and list it in `@Middlewares(audit, currentEdition, Once)`.

```ts
const currentEdition: ChoMessageMiddlewareFn = async (ctx, next) => {
  if (ctx.headers.edition === "retired") return;
  await next();
};
```

Returning before `next()` skips the remaining chain and **settles the delivery successfully**. Use this for records you intend to discard: a broker adapter acknowledges them. Throw to leave a delivery failed. What a middleware returns is ignored, so returning `false` does not request a retry.

Call `next()` at most once. A second call fails the delivery with [`CHO_CORE_NEXT_CALLED_TWICE`](/reference/error-codes#CHO_CORE_NEXT_CALLED_TWICE). Its promise resolves to `void`: a middleware does not see the subscription's reply and cannot replace it. Middleware that calls `next()` leaves the reply intact. Skipping it completes the delivery without a reply.

## Share dependencies and state

A middleware class is created in the scope of the feature module that uses it, so it must be a provider visible there. A class without a `handle` method stops `ChoMessage.create` with `CHO_CORE_INVALID_MIDDLEWARE`, and one whose dependency cannot be resolved with `CHO_MESSAGE_CREATE_FAILED`.

Argument readers and validation run after every middleware, immediately before the handler. A middleware that skips the handler therefore never parses the value, and `ctx.state` set in a middleware can be read by a [reader of your own](/message/arguments#write-a-reader-of-your-own).
