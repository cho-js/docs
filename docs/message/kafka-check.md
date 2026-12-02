---
description: Check on a local Kafka broker what the chō adapter does with a failing record, read its dead letter and inspect the committed offsets of the group.
---

# Verify Kafka delivery and retries

Use a local broker to check the parts an in-memory subscription test cannot cover: retries, the dead letter and the committed offsets. This walkthrough continues [Consume inventory events from Kafka](/message/kafka). It sends a record the handler accepts and one it refuses, and inspects what the adapter committed.

## 1. Start from the Kafka page

Do steps 1 to 4 of the Kafka page. They leave three things running or in place:

- the broker `cho-docs-kafka` on `127.0.0.1:9092`, whose log has the line `Kafka Server started`;
- the topics `books.received` and `books.received.failed`, each with one partition, so the offsets below are easy to follow;
- `worker.ts`, running with the group `inventory`, `retries: 2` and `deadLetter: (topic) => topic + ".failed"`, after it printed `Reading books.received`.

The numbers on this page are those of a fresh topic. If you published in step 5 of the Kafka page, each offset below is higher by the records already sent.

## 2. Publish a valid and an invalid shipment

```sh
printf '%s\n' '{"isbn":"9780140268867"}' '{"isbn":17}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

The worker prints one line, for the first record.

```text
Received 9780140268867 on books.received
```

The second record fails the handler's check. With `retries: 2` it gets a first attempt and two retries, 500 ms apart, and prints nothing. The adapter then publishes it to `books.received.failed`. Read that dead letter:

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server localhost:9092 --topic books.received.failed \
  --from-beginning --max-messages 1 --property print.headers=true
```

Expect the original `{"isbn":17}` payload and the diagnostic headers, among them `cho-topic:books.received`, `cho-group:inventory`, `cho-attempts:3` and `cho-error:Expected a string isbn`. The adapter commits the source record after the dead letter is published.

## 3. Inspect the group's progress

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-consumer-groups.sh \
  --bootstrap-server localhost:9092 --describe --group inventory
```

For a fresh topic that holds these two records, wait for `CURRENT-OFFSET` to reach `2` and `LAG` to reach `0`. Stop the worker with Ctrl+C, then start it again with the same group. It prints `Reading books.received` and no `Received` line: the two records have committed offsets, and `from: "earliest"` applies only to a group with none. A new valid record is handled once it arrives.

A moving offset tells you that a record was settled, as handled or as a dead letter. It cannot tell you whether the write of the handler succeeded. Check the side effect, or the dead-letter topic, as well as the committed position.

## 4. When the dead letter does not arrive

If the dead-letter consumer waits without printing, check these in order:

- The worker's `brokers` address and its `groupId`.
- An error handler. A [`@Catch`](/api/message#symbol-Catch) or `onError` that settles the error with `true` or a fallback reply bypasses the retries and the dead letter: the record is committed as handled.
- The worker's terminal. Without a `deadLetter` option, or when the dead letter cannot be sent, the consumer stops with [`CHO_KAFKA_NO_DEAD_LETTER`](/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER) or [`CHO_KAFKA_DEAD_LETTER_FAILED`](/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED), and the process ends with that error.

To see each attempt, start the worker with the debug log on. [Trace routing, injection and delivery](/reference/debugging) has the variable.

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:message,cho:kafka deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:message,cho:kafka npx tsx worker.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:message,cho:kafka bun run worker.ts
```

:::

Stop the worker and run `docker stop cho-docs-kafka` to discard the local broker and its data.

## Check the adapter on your runtime

This section is optional and needs the chō repository, because the tests of the adapter are not part of the published package. They cover committed offsets, retries, the order of a partition and the rebalancing of a group, against a real broker. chō's CI runs them on Node.js. Run them yourself before you rely on the adapter on Deno or Bun, or after you upgrade the client library.

```sh
git clone https://github.com/cho-js/cho.git
cd cho
deno install
tools/brokers.sh start kafka
```

`tools/brokers.sh` needs Docker and port 9092 free. It starts a broker named `cho-kafka` and waits until it is ready. Setting `KAFKA_BROKERS` turns the broker tests on. The Node.js command needs `tsx` on the path.

::: code-group

```sh [Deno]
KAFKA_BROKERS=localhost:9092 deno test --allow-all vendor/kafka/kafka_test.ts
```

```sh [Node.js]
KAFKA_BROKERS=localhost:9092 npx tsx --test vendor/kafka/kafka_test.ts
```

```sh [Bun]
KAFKA_BROKERS=localhost:9092 bun test --timeout 120000 vendor/kafka/kafka_test.ts
```

:::

Run `tools/brokers.sh stop` to remove the test broker. The tests that need no broker, and the NATS and JetStream tests against a real server, run in CI on Node.js, Deno and Bun. Cloudflare Workers has its own [workerd test job](/guide/cloudflare-workers#what-runs-in-workerd).
