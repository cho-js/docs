---
description: Run a chō message worker as a Kafka consumer group, with the topics to create, retries in the partition, a dead-letter topic and a typed producer.
---

# Consume inventory events from Kafka

`@chojs/vendor-kafka` subscribes the topics of a chō message application to Apache Kafka, as one consumer group. It commits an offset after each settled delivery, tries a failed record again in its partition and publishes a record that keeps failing to a dead-letter topic.

The adapter works with Apache Kafka 3.5 to 4.2. Its client library, `@platformatic/kafka`, is written for Node.js 22.22, or 24.6 and later. On Deno 2.9 and Bun 1.4 the adapter is tested against a broker and not promised: [Verify Kafka delivery and retries](/message/kafka-check#check-the-adapter-on-your-runtime) runs those tests on your runtime. [Cloudflare Workers](/guide/cloudflare-workers) runs no Kafka consumer.

This page runs the inventory handler of the [quick start](/message/quick-start) on a local broker. The steps need Docker, or a broker of your own on port 9092.

## Start with the CLI template

With the [`cho` command](/guide/create-workspace) installed, a generated project is the shortest way to a running consumer. Steps 1 to 5 below build the same thing by hand.

```sh
cho new inventory --kind message --yes
cd inventory
```

The default project is `apps/worker`. Start a broker as in step 2 and create the topic `worker.hello`, or set `KAFKA_BROKERS` to a comma-separated list of broker addresses. Then run `cho serve worker`. Once the worker says it is reading, publish `{"name":"Ada"}` to `worker.hello` and it logs `Hello, Ada!`.

Two defaults of the template matter on the first run:

- Its linker has no `from` option, so the group starts at `"latest"`. A message published before the worker first started is skipped. Publish after the worker is reading.
- Its linker has no `deadLetter` topic. A message that keeps failing stops the consumer after its retries, and the process ends. Add `deadLetter` as in `worker.ts` below before the worker meets real data.

For an existing workspace, use `cho add events --kind message --yes` and `cho serve events`. The project name determines both the consumer group (`events`) and the sample topic (`events.hello`). The subscription lives in `app.ts`. The entry point in `main.ts` creates the Kafka linker, starts the consumer and closes it on SIGINT or SIGTERM. This separation lets the generated test deliver messages locally without a broker. To add another subscription, [generate a controller](/guide/generate) in the message project.

## 1. Install the adapter

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-kafka
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-kafka
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-kafka
```

:::

The client library comes with the adapter.

## 2. Start a broker and create the topics

Start a single-node broker, bound to the local interface.

```sh
docker run -d --rm --name cho-docs-kafka -p 127.0.0.1:9092:9092 apache/kafka:4.1.0
```

It is ready when `docker logs cho-docs-kafka` contains the line `Kafka Server started`. The adapter creates no topic. Create the topic of the handler and the topic of its dead letters, from a POSIX shell:

```sh
for topic in books.received books.received.failed; do
  docker exec cho-docs-kafka /opt/kafka/bin/kafka-topics.sh \
    --bootstrap-server localhost:9092 --create --if-not-exists \
    --topic "$topic" --partitions 1 --replication-factor 1
done
```

## 3. Save the worker

Save this file as `worker.ts` beside `app.ts` of the quick start. It is the file the quick start ends with.

<<< @/examples/message/worker.ts

1. `brokers` lists the addresses to connect first. `groupId: "inventory"` is the consumer group: every instance of the worker has the same one, and Kafka divides the partitions between them.
2. `from: "earliest"` starts a group that has no committed offset at the first retained record. A restart resumes after the last committed offset.
3. `retries: 2` and `retryDelay: 500` keep a failed record in its partition for two more attempts, 500 ms apart. `deadLetter` names the topic that receives a record that used them.
4. `await app.start()` connects and joins the group. If no broker answers it rejects, and the `catch` block closes the application.

::: details `app.ts`, from the quick start
<<< @/examples/message/app.ts
:::

## 4. Run the worker {#start-the-consumer}

::: code-group

```sh [Deno]
deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Reading books.received
```

On Deno the client library reads a file when it loads, so the worker needs `--allow-read` with `--allow-net`. `--allow-env` lets chō read its two debug variables without a permission prompt. The connection keeps the process running until Ctrl+C.

## 5. Publish a test message

In a second terminal, send the shipment of the quick start with the producer that comes with the broker.

```sh
printf '%s\n' '{"isbn":"9780140268867"}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

The worker's terminal prints the line that `main.ts` printed without a broker.

```text
Received 9780140268867 on books.received
```

The adapter then commits the offset of the record. [Verify Kafka delivery and retries](/message/kafka-check) continues from here: it publishes a record the handler refuses, reads its dead letter and inspects the offsets of the group. When you are done, stop the worker and run `docker stop cho-docs-kafka`.

## Set the linker options

| Option | Default | Effect |
| --- | --- | --- |
| `brokers` | Required | The brokers to connect first, as `host:port` |
| `groupId` | Required | The consumer group, the name of the application for Kafka |
| `clientId` | The `groupId` | The name of this client in the logs of the brokers |
| `from` | `"latest"` | Where the group starts in a topic it never read: `"earliest"` or `"latest"` |
| `retries` | `3` | How many times a failed record is tried again |
| `retryDelay` | `1000` | Milliseconds before a retry: a number, or a function of the retry number, `1` for the first |
| `deadLetter` | None | The topic of the dead letters: a name, or a function of the source topic |
| `concurrency` | `1` | How many partitions have a record running at once |
| `onFatal` | Throws the error | Called after the consumer stopped by itself |
| `client` | None | Connection options of the client library: `tls`, `sasl`, `connectTimeout` and others |
| `consume` | None | More consumer options of the client library: `sessionTimeout`, `maxBytes`, `maxWaitTime` and others |

A missing or wrong option throws [`CHO_KAFKA_INVALID_OPTION`](/reference/error-codes#CHO_KAFKA_INVALID_OPTION) from the constructor, and an unknown one `CHO_CORE_UNKNOWN_OPTION`. With `from: "latest"`, a group that is new does not read the records sent before it first started.

TLS and SASL are set in `client`. chō's tests use a plain connection, so TLS, SASL and compression are tested on no runtime.

```ts
new KafkaLinker({
  brokers: ["kafka-1:9093", "kafka-2:9093"],
  groupId: "inventory",
  retryDelay: (retry) => 500 * 2 ** retry, // 1 s, 2 s, 4 s
  deadLetter: (topic) => topic + ".failed",
  concurrency: 8,
  client: {
    tls: {},
    sasl: { mechanism: "SCRAM-SHA-512", username: "inventory", password },
  },
  consume: { sessionTimeout: 30_000 },
});
```

## Choose the failure policy

A delivery failed when its handler threw and no error handler settled it. Kafka cannot refuse one record: a consumer commits a position in a partition, and everything before it is done. So the adapter decides, in this order.

1. **It tries the record again, in place**, `retries` times and `retryDelay` apart. The partition waits meanwhile, which keeps its order.
2. **Then the record is dead.** It is published to the `deadLetter` topic and its offset is committed. The partition goes on.
3. **Without `deadLetter`, the consumer stops** with [`CHO_KAFKA_NO_DEAD_LETTER`](/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER). The offset is not committed, so the record is delivered again when the application starts again. The same happens when the dead letter cannot be sent: [`CHO_KAFKA_DEAD_LETTER_FAILED`](/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED).

A record that [`validate()`](/message/arguments) refused, a delivery that rejects with [`CHO_MESSAGE_INVALID_MESSAGE`](/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE), skips step 1 and is dead at once. The inventory handler of this page throws its own `TypeError`, so it goes through the retries.

An error handler settles a record before the adapter sees a failure. A [`@Catch`](/api/message#symbol-Catch) that returns `true` or a fallback reply ends the delivery as handled: the offset is committed, with no retry and no dead letter. [Decide whether a failed delivery is settled](/message/error-handling) has the rules.

A dead letter is the record as it was, key, value and headers, with these headers added: `cho-topic`, `cho-partition`, `cho-offset`, `cho-group`, `cho-attempts` and `cho-error`. Their names are exported as `DEAD_LETTER_HEADERS`. The dead-letter topic cannot be the topic of the record itself: that stops `ChoMessage.create` with `CHO_KAFKA_INVALID_DEAD_LETTER`.

## Publish with the linked producer

Kafka has no replies. What a handler returns is dropped, and `client.request` rejects with [`CHO_MESSAGE_NO_REPLIES`](/reference/error-codes#CHO_MESSAGE_NO_REPLIES). A result that another service needs is a record of its own.

For a [typed event](/message/contracts), keep the `KafkaLinker` in a constant and build a `ChoMessageClient` on `linker.sender`. Save this file as `publish.ts`. It is a process that only sends.

<<< @/examples/message/kafka-publish.ts

Run it as the worker, with `publish.ts` in place of `worker.ts`. It prints the first line below, and the running worker the second.

```text
Published copy-17
```

```text
Received 9780140268867 on books.received
```

- The sender exists as soon as the linker is constructed, and sends once the application is created. Before that it rejects with [`CHO_KAFKA_NOT_LINKED`](/reference/error-codes#CHO_KAFKA_NOT_LINKED).
- The producer connects on its first record. `app.close()` closes it, whether or not the application was started, so a process that only sends must still call `close()` to disconnect.
- `key: "copy-17"` is the Kafka key. Records with one key go to one partition, so the updates of one copy stay in order.

To publish from a handler of the worker, give the client to the application as a provider: [Read and handle a delivery](/message/handlers#publish-a-follow-up-event-from-a-handler) has that file. The producer of the client library is also at hand as `app.linked.instance.producer`. It writes bytes: keys, values and headers are `Buffer`s.

```ts
import { Buffer } from "node:buffer";

await app.linked.instance.producer.send({
  messages: [{
    topic: "books.received",
    key: Buffer.from("copy-17"),
    value: Buffer.from(JSON.stringify({ isbn: "9780140268867" })),
  }],
});
```

A resolved `send` reports publication. It does not say that a consumer handled the record.

## Design for redelivery

Delivery is at least once. A record is handled again when the application stopped before its commit, or when its partition moved to another instance meanwhile. A commit that fails is logged and the consumer goes on, so the record may be delivered again. Use a stable event ID for writes that must tolerate a second delivery.

The records of one partition are handled one at a time, in the order of the partition, whatever `concurrency` is. `concurrency` is how many records of different partitions run at once. With `1`, the default, the application handles one record at a time, and a record that waits for its retry holds the others back. Kafka gives the records of a partition together, so with more than `1` the adapter reads ahead, up to 1024 records, to find the next partition.

## Handle a fatal consumer failure

The consumer stops by itself in three cases: a dead record with no `deadLetter` topic, a dead letter that cannot be sent, and a connection the client library could not restore. It then finishes the records in hand, closes its clients and calls `onFatal` with the error. The error of the first two cases, and of a consumer that cannot read its topics again, is a [`ChoError`](/api/core#symbol-ChoError) with a code: `CHO_KAFKA_NO_DEAD_LETTER`, `CHO_KAFKA_DEAD_LETTER_FAILED` or `CHO_KAFKA_CONSUME_FAILED`. Its `cause` is the error of the handler or of the client.

Without `onFatal` the error is thrown as an uncaught exception, which ends the process, so that whatever runs the worker starts it again. To do something else, give `onFatal` to the linker of `worker.ts`.

```ts
new KafkaLinker({
  brokers: ["localhost:9092"],
  groupId: "inventory",
  onFatal: async (error) => {
    console.error("The Kafka consumer stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

## Inspect the current partition and offset

In a handler, `ctx.key` and `ctx.headers` are strings. A key or a header that is not valid UTF-8 is decoded with replacement characters, and when a header is repeated the last one wins. The bytes, and every header, are in `ctx.native`, a [`KafkaNative`](/api/vendor-kafka#symbol-KafkaNative): the record of the client library and the number of the attempt.

```ts
import type { KafkaNative } from "@chojs/vendor-kafka";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as KafkaNative;
  attempt; //               1 the first time, 2 on the first retry
  message.partition; //     number
  message.offset; //        bigint
  message.timestamp; //     bigint, in milliseconds
  message.key; //           the bytes of the key
  message.headerEntries; // every header, as bytes, repeated ones included
}
```

A handler that reads `ctx.native` runs on this adapter only. With `app.handle` there is no native record.

## Things to know

- **The adapter creates no topic**, the dead-letter topic included. Create them, or let the broker do it with its `auto.create.topics.enable` setting.
- **A topic keeps its name.** The chō topic `books.received` is the Kafka topic `books.received`. A topic longer than 249 characters, the limit of Kafka, stops `ChoMessage.create` with `CHO_KAFKA_INVALID_TOPIC`.
- **A tombstone arrives as an empty value.** For a record with no value, `ctx.value` has no bytes, `ctx.text()` is `""` and `ctx.json()` is `undefined`.
- **One consumer group reads every topic** of the application, and a linker serves one application. Passing the same `KafkaLinker` to a second `ChoMessage.create` throws `CHO_KAFKA_ALREADY_LINKED`.
- **`app.close()`** stops reading, waits for the records in hand, leaves the group and disconnects. A record that did not finish is not committed, and Kafka delivers it again.

To find what a code means, see [Diagnose an application failure](/reference/errors). `CHO_DEBUGLOG=cho:kafka,cho:message` traces the consumer and each delivery, as [Trace routing, injection and delivery](/reference/debugging) describes. The [compatibility report](/reference/compatibility#note-16) separates official Node.js support from broker-tested operation on Deno and Bun.
