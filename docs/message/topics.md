---
description: How chō joins a prefix, a module topic, a controller topic and a @Subscribe argument into one exact topic, and the errors a wrong name raises.
---

# Name a topic

Topics are exact, case-sensitive names. Choose names that producer and consumer can agree on independently. For example, the full topic `prod.library.books.received` can be assembled from four optional pieces:

| Part | Declared in | Example |
| --- | --- | --- |
| Deployment namespace | `ChoMessage.create` or `from` option `prefix` | `prod` |
| Feature namespace | Declaring module's `topic` | `library` |
| Controller namespace | Controller's `topic` | `books` |
| Event | `@Subscribe` argument | `received` |

chō joins nonempty parts with a dot. A module that imports a feature contributes no additional namespace to that feature's subscriptions. `@Subscribe("")` inherits the surrounding parts, provided the final topic has at least one segment.

## See the complete topic

Save this file as `topics.ts` in a project with `@chojs/message`, such as the one of the [quick start](/message/quick-start). It declares the four parts and prints what they add up to.

<<< @/examples/message/topics.ts

::: code-group

```sh [Deno]
deno run --allow-env topics.ts
```

```sh [Node.js]
npx tsx topics.ts
```

```sh [Bun]
bun run topics.ts
```

:::

```text
prod.library.books.received -> Inventory.receive
Received 9780140268867 on prod.library.books.received
```

`app.routes` lists every complete topic with the name of its handler. Use that complete topic for `app.handle` and for your producer: `ctx.topic` shows that the handler sees the same name. The delivery key can identify a book or a shipment. It plays no part in selecting the method. For a table of the topics with their modules and middleware, see [Inspect message subscriptions](/message/graph).

## Check the producer's contract

A [message contract](/message/contracts) names the whole application topic before the deployment prefix. For example, a contract for `library.books.received` can be handled under module `library` and controller `books`. A client and a server configured with `prefix: "prod"` then address `prod.library.books.received`. When the topic of the module or of the controller is not the start of the contract's topic, `ChoMessage.create` rejects with `CHO_MESSAGE_INVALID_TOPIC`.

## Resolve declaration errors

A segment accepts ASCII letters, digits, underscore and hyphen. Use dots between segments. Empty segments, a leading or trailing dot, wildcards and parameters are invalid. A name that breaks a rule raises [`CHO_MESSAGE_INVALID_TOPIC`](/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC): `@Subscribe` throws it when the class is defined, and `ChoMessage.create` rejects with it for a prefix, a module or a controller.

chō accepts one handler per fully assembled topic. Two handlers on the same one make `ChoMessage.create` reject with [`CHO_MESSAGE_DUPLICATE_TOPIC`](/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC). It often means a controller was registered by two modules or two features supplied the same prefix.

When several independent systems need the same events, configure their broker subscriptions or consumer groups. chō's route table within one application still maps each topic to one method.

## Try it: read the two errors

In `topics.ts`, add a second method to `Inventory` and run the file again.

```ts
  @Subscribe("received")
  again() {}
```

Creation stops before any delivery, with the message of `CHO_MESSAGE_DUPLICATE_TOPIC`:

```text
Duplicate topic "prod.library.books.received": declared by Inventory.receive and Inventory.again
```

Remove the method and change the prefix to `"prod.*"`. The message of `CHO_MESSAGE_INVALID_TOPIC` names the part that is wrong:

```text
Invalid topic "prod.*" of the global prefix: "*" has a "*": wildcards are not part of the topic syntax
```

The wording of a message can change between releases. Match the `code` with `isChoError`, as [Diagnose an application failure](/reference/errors) shows.
