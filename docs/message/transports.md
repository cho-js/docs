# Compare delivery and reply support

Start with what the caller needs to know. A point-of-sale service asking for a shelf needs an answer now. An inventory worker recording a shipment may be offline when the event is published. Both operations can use a shared chō contract. They need different guarantees from the broker.

## Choose a delivery mode

| Mode | Who receives the input? | What can the caller await? | After a consumer outage |
| --- | --- | --- | --- |
| [Local delivery](/message/quick-start) | The matching handler on this application | `handle` returns reply bytes or `undefined`. A local typed request returns the decoded reply | No storage or replay |
| [Core NATS](/message/nats) | One live subscriber in each matching queue group | A request receives a reply or a service error. A publish sends a one-way event | At most once. A group that was offline misses the event |
| [NATS JetStream](/message/jetstream) | Replicas share a durable consumer for each matching route | A JetStream publisher can await storage acknowledgment. The consumer processes an event | At least once. A durable consumer resumes from its saved position |
| [Kafka](/message/kafka) | One member of the group currently owns the record's partition | Publication to Kafka. The chō Kafka sender supports one-way events | At least once. The group resumes from committed offsets within the retained log |

Both NATS modes use `NatsLinker`. It matches each route against the subjects of the configured streams at startup. A subject outside those streams uses a Core NATS subscription. Keep lookup subjects outside stream capture patterns. A request sent to a captured subject can receive a **storage acknowledgment** from JetStream where the caller expected a **handler reply**.

## Compare handler features

| Capability | Local | Core NATS | JetStream | Kafka |
| --- | --- | --- | --- | --- |
| Arguments, middleware, validation, contracts | Yes | Yes | Yes | Yes |
| Handler replies and reply headers | `handle` exposes both | Yes | Discarded | Discarded |
| Key and headers in context | As supplied | No key, first header value | No key, first header value | UTF-8 key and last header value |
| Work in parallel | Caller controls simultaneous calls | Per subject | Per durable route, including messages pending retry | Across partitions, sequential within each |
| Ordinary unhandled failure | Promise rejects | Service error for a request. Failed event is lost | Redelivery after a delay | Retry in the same partition |
| Exhausted retries | One attempt | One attempt | Publish dead letter if configured, then terminate the delivery. Failed dead-letter publication leaves it eligible for another attempt | Publish dead letter then commit. Missing destination or failed dead-letter publication stops the consumer |
| Native delivery details | None with `app.handle` | NATS message, including reply address | Stream message and attempt | Partition, offset, original record and attempt |

The default concurrency is one per subject for Core NATS, one per route for JetStream and one partition at a time for Kafka. Kafka and JetStream skip ordinary retries for an unhandled `CHO_MESSAGE_INVALID_MESSAGE`. A plain exception from application code follows the ordinary failure policy. [Validation](/message/arguments) · [Settlement and error handling](/message/error-handling)

## Compare the producer calls

The following fragment belongs inside the lifetime of a created catalog application named `app`. Put the exported `LocateCopy` definition in a shared `contracts.ts` and use the subscriber from the contract guide. The smallest typed request runs in the same process.

```ts
import { ChoMessageClient, localSender } from "@chojs/message";
import { LocateCopy } from "./contracts.ts";

const client = new ChoMessageClient(localSender(app));
const shelf = await client.request(LocateCopy, "copy-17");
```

Keep `LocateCopy` in a module shared with the subscriber. `localSender(app)` implements the sending interface by calling the application's `handle` method. `request` encodes the copy ID as JSON and decodes the reply using the contract. Local delivery awaits the handler directly and has no transport deadline. [Complete lookup example](/message/contracts)

| Transport | Sender becomes usable | What to call |
| --- | --- | --- |
| Core NATS | After `await app.start()` | Use `new ChoMessageClient(linker.sender)` and call `request(LocateCopy, "copy-17", { timeout: 2000 })`. The timeout is in milliseconds. Use `publish` for a one-way event |
| JetStream | After the NATS connection is ready | The NATS sender publishes on the connection. To obtain proof of storage, use `await jetstream(app.linked.instance).publish(subject, bytes)` and inspect the stream and sequence in the acknowledgment |
| Kafka | After `await ChoMessage.create(Root, { linker })` | Use `client.publish(contract, value, { key })`. The producer connects on first send. A request rejects with `CHO_MESSAGE_NO_REPLIES` |

Choose local delivery to exercise routing and handlers on any supported runtime. For a connected NATS consumer, supply the transport for Deno, Node.js or Bun. The Kafka client targets Node.js, with broker-tested compatibility on Deno and Bun. [Runtime compatibility](/reference/compatibility)
