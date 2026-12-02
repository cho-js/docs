---
description: Choose between local delivery, Core NATS, NATS JetStream and Kafka by replies, storage, retries, ordering and where a new consumer starts reading.
---

# Compare delivery and reply support

Choose a transport based on two requirements: whether a caller needs a reply and whether a consumer must receive events published while it was offline. A shelf lookup needs request/reply. A shipment log may require durable storage and redelivery. The words of the tables are defined in [Terms used in this section](/message/#terms-used-in-this-section).

## Choose a delivery mode

| Mode | Who receives the input? | What can the caller await? | After a consumer outage |
| --- | --- | --- | --- |
| [Local delivery](/message/quick-start) | The matching handler on this application | `handle` returns reply bytes or `undefined`. A local typed request returns the decoded reply | No storage or replay |
| [Core NATS](/message/nats) | One live subscriber in each matching queue group | A request receives a reply or a service error. A publish sends a one-way event | At most once. A group that was offline misses the event |
| [NATS JetStream](/message/jetstream) | Replicas share a durable consumer for each matching route | A JetStream publisher can await storage acknowledgment. The consumer processes an event | At least once. A durable consumer resumes from its saved position |
| [Kafka](/message/kafka) | One member of the group currently owns the record's partition | Publication to Kafka. The chō Kafka sender supports one-way events | At least once. The group resumes from committed offsets within the retained log |

Both NATS modes use `NatsLinker`. It matches each route against the subjects of the configured streams at startup. A topic outside those streams uses a Core NATS subscription.

::: warning Do not send a request to a subject that a stream captures
Keep lookup topics outside the subjects of a stream. A request sent to a captured subject is answered by JetStream with its **storage acknowledgment**, such as `{"stream":"INVENTORY","seq":7}`, and not by the handler. The sender does not refuse the request. Use `publish` for those topics.
:::

## Where a new consumer starts

The two durable transports differ on the first start, and the difference decides whether messages published before that start are handled.

| Transport | A group or consumer that never read the topic | A restart |
| --- | --- | --- |
| Kafka | With `from: "latest"`, the default, it skips every record published before it first joined. With `from: "earliest"` it reads the retained log from its start | Resumes after the last committed offset. `from` no longer applies |
| JetStream | Reads the whole stream from its first message, including what was published before the route existed. It is the default of JetStream | Resumes from the position the server keeps for the durable consumer |
| Core NATS | Receives what is published while it is subscribed | The same. Nothing is kept |

On Kafka a new `groupId` is a new group. On JetStream the durable consumer is named after the `queue` option and the topic, so changing `queue`, or adding a route to a stream that has a history, handles that history first.

## Compare handler features

| Capability | Local | Core NATS | JetStream | Kafka |
| --- | --- | --- | --- | --- |
| Arguments, middleware, validation, contracts | Yes | Yes | Yes | Yes |
| Handler replies and reply headers | `handle` exposes both | Yes | Discarded | Discarded |
| Key and headers in context | As supplied | No key, first header value | No key, first header value | UTF-8 key and last header value |
| Work in parallel | Caller controls simultaneous calls | Per topic | Per durable route, including messages pending retry | Across partitions, sequential within each |
| Ordinary unhandled failure | Promise rejects | Service error for a request. Failed event is lost | Redelivery after a delay | Retry in the same partition |
| Exhausted retries | One attempt | One attempt | Publish dead letter if configured, then terminate the delivery. Failed dead-letter publication leaves it eligible for another attempt | Publish dead letter then commit. Missing destination or failed dead-letter publication stops the consumer |
| Native delivery details | None with `app.handle` | NATS message, including reply address | Stream message and attempt | Partition, offset, original record and attempt |

The default concurrency is one per topic for Core NATS, one per route for JetStream and one partition at a time for Kafka. Kafka and JetStream skip ordinary retries for an unhandled [`CHO_MESSAGE_INVALID_MESSAGE`](/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE). A plain exception from application code follows the ordinary failure policy. [Read and validate message arguments](/message/arguments) has the validation, and [Decide whether a failed delivery is settled](/message/error-handling) the failure rules.

## Compare the producer calls

A typed client sends the message of a [contract](/message/contracts). The contract and the calls are the same on every transport, and the sender the client is built on changes. The smallest one runs in the same process, with `LocateCopy` from the `contracts.ts` of the contract page and `app` a created application that subscribes it.

```ts
import { ChoMessageClient, localSender } from "@chojs/message";
import { LocateCopy } from "./contracts.ts";

const client = new ChoMessageClient(localSender(app));
const shelf = await client.request(LocateCopy, "copy-17");
```

`localSender(app)` implements the sending interface by calling the application's `handle` method. `request` encodes the copy ID as JSON and decodes the reply using the contract. Local delivery awaits the handler directly and has no transport deadline. [Share a message contract between services](/message/contracts#try-both-outcomes-in-memory) has the complete file.

| Transport | Sender becomes usable | What to call | Complete file |
| --- | --- | --- | --- |
| Core NATS | After `await app.start()`. Before, it rejects with `CHO_NATS_NOT_STARTED` | Use `new ChoMessageClient(linker.sender)` and call `request(LocateCopy, "copy-17", { timeout: 2000 })`. The timeout is in milliseconds. Use `publish` for a one-way event | [`client.ts`](/message/contracts#send-through-a-broker) |
| JetStream | After `await app.start()`, as it is the same NATS sender | The NATS sender publishes on the connection and reports no storage. For proof of storage, use `await jetstream(nc).publish(topic, bytes)` and read the stream and sequence of the acknowledgment | [`publish.ts`](/message/jetstream#publish-with-a-storage-acknowledgment) |
| Kafka | After `await ChoMessage.create(Root, { linker })`. Before, it rejects with `CHO_KAFKA_NOT_LINKED` | Use `client.publish(contract, value, { key })`. The producer connects on first send. A request rejects with `CHO_MESSAGE_NO_REPLIES` | [`publish.ts`](/message/kafka#publish-with-the-linked-producer) |

Choose local delivery to exercise routing and handlers on any supported runtime. For a connected NATS consumer, supply the transport package of Deno, or the one Node.js and Bun share. The Kafka client targets Node.js, and chō has tested the adapter against a broker on Deno and Bun. [Runtime compatibility](/reference/compatibility) has the versions.
