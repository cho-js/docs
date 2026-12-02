---
description: How a chō message application takes a delivery from a broker to a @Subscribe method, the words the message pages use, and which package does what.
---

# How messages move through chō

A message application dispatches each delivery to the method registered for its topic with `@Subscribe`. An event handler can update inventory and return nothing. A request/reply handler can look up a shelf and return its location. The transport determines whether messages survive an outage and how replies reach the caller.

![The adapter selects an exact topic. Feature module, controller and method middleware wrap the subscriber. Argument readers run before invocation. A settled route gives the adapter an optional reply, while an unresolved failure rejects.](/diagrams/delivery.svg)

## Follow one inventory update

1. A producer publishes to `books.received`. The broker decides which subscriber receives it. Group membership, retained history and ordering depend on the transport.
2. The adapter, the package that connects chō to one broker, finds the compiled route for that exact topic. It maps the broker record into a `Delivery` and passes native details separately. The route creates a fresh context for this attempt.
3. Middleware runs before the method. The handler can read raw bytes, decode text or JSON, or receive declared arguments. Awaiting the inventory write lets a storage failure reach the route's error policy.
4. A successful route resolves with a reply or with `undefined`. The adapter can answer a Core NATS requester, acknowledge a JetStream delivery or commit a Kafka offset. A crash between a successful write and its acknowledgment can cause durable work to run again. An event ID recorded with the write lets a handler recognize a duplicate.

For the same route in one process, `app.handle(topic, delivery)` starts at step 2 with a local lookup and returns the route outcome directly. [Receive an inventory message](/message/quick-start) shows that path, and [Compare delivery and reply support](/message/transports) chooses a broker.

## Terms used in this section

Each word below means one thing on every message page. Module, controller, injector and the other words of every chō application are in the [glossary of the guide](/guide/introduction#glossary).

| Term | Meaning |
| --- | --- |
| Topic | The exact, case-sensitive name a message is published to and a `@Subscribe` method handles, such as `books.received`. NATS calls the same name a subject. These pages say "subject" only for what a NATS server matches, such as the subjects of a stream |
| Delivery | One message given to a handler, once: a value in bytes, an optional key and optional headers. A message that is tried again is a new delivery |
| Handler | The controller method declared with `@Subscribe`. A topic has one handler |
| Route | A handler compiled with its complete topic, its middleware and its error handler. An adapter receives the routes of an application |
| Adapter | A package that connects chō to one broker: `@chojs/vendor-nats` or `@chojs/vendor-kafka` |
| Linker | The object of an adapter that you pass to `ChoMessage.create`, such as `NatsLinker` or `KafkaLinker`. It subscribes the routes when the application starts. Its `sender` publishes messages |
| Settle | To end a delivery as handled or as failed. A handler that returns settles it as handled. A handler that throws settles it as failed, unless an error handler returns `true` or a reply |
| Acknowledge | What an adapter tells its broker for a handled delivery, so that the broker does not deliver it again: an `ack` on JetStream, an offset commit on Kafka. Core NATS has nothing to acknowledge |
| Contract | One object that holds the topic of a message and the validators of its request and its reply. The handler and the client both import it |
| Dead letter | A copy of a message that kept failing, published to a separate topic or subject with headers that say where it came from, so that the consumer can go on |
| Queue group | NATS: the name the instances of one application share, in the `queue` option. Each message goes to one of them |
| Stream | JetStream: storage on the NATS server that keeps the messages of the subjects it lists |
| Durable consumer | JetStream: a named reading position that the server keeps for a stream. The adapter creates one for each route of a stream, and every instance of the application continues from it |
| Consumer group | Kafka: the instances that share a `groupId`. Kafka divides the partitions of a topic between them and keeps the offsets the group committed |
| Record | Kafka: its word for a message. The Kafka pages say "record" for a message read from or written to a Kafka topic |
| Partition | Kafka: an ordered part of a topic. The messages of one partition are handled one at a time, in order |
| Offset | Kafka: the position of a message in its partition. The adapter commits it after the delivery is settled |

## Find the right package or submodule

| Import path | Responsibility | Worked example |
| --- | --- | --- |
| [`@chojs/message`](/api/message) | Define subscriptions, read and validate deliveries, construct replies and use a typed client. `ChoMessage` owns the routes and application lifecycle | [Receive an inventory message](/message/quick-start) · [Share a message contract between services](/message/contracts) |
| [`@chojs/message/linker`](/api/message-linker) | Connect compiled routes to a broker. `Linker` and `Linked` cover intake and shutdown. `Sender` covers outbound publication and optional requests | [Connect a broker to compiled subscriptions](/message/adapters) |
| [`@chojs/message/graph`](/api/message-graph) | Inspect the feature, controller and method declarations compiled for an application. Read route metadata to build tooling | [Inspect message subscriptions](/message/graph) |
| [`@chojs/vendor-nats`](/api/vendor-nats) | Attach a NATS connection. Core subscriptions support live requests and events. The JetStream option adds durable consumption for matching subjects | [Ask a service for a reply over NATS](/message/nats) · [Deliver inventory events with NATS JetStream](/message/jetstream) |
| [`@chojs/vendor-kafka`](/api/vendor-kafka) | Consume as a group, commit offsets, retry within a partition and publish records | [Consume inventory events from Kafka](/message/kafka) |
| [`@chojs/asyncapi`](/api/asyncapi) | Turn the message graph and optional outbound contracts into a publishable API description | [Publish AsyncAPI documentation for message consumers](/message/asyncapi) |

## Build the subscriber

Start with an [exact topic](/message/topics) and choose [context access](/message/handlers), [argument readers](/message/arguments) or a [shared contract](/message/contracts). For a query, specify the [reply shape](/message/replies). For an event, decide which failures a [delivery error handler](/message/error-handling) should settle. Then [start the consumer](/message/application) or [attach it to an existing web injector](/message/with-web).

## What the package leaves out

- A topic is a name: there is no wildcard and no parameter, and a topic has one handler. Two handlers on one complete topic stop `ChoMessage.create` with `CHO_MESSAGE_DUPLICATE_TOPIC`.
- `app.close()` has no timeout. It waits for the deliveries in hand, however long their handlers take.
- A contract carries JSON. A handler declared with a topic string reads and returns bytes or text.
- A handler does not know whether its caller waits for a reply. It returns its value either way, and the adapter sends or drops it.

When something fails, every error chō raises has a code. [Diagnose an application failure](/reference/errors) starts from the symptom, and [Trace routing, injection and delivery](/reference/debugging) turns on the `cho:message`, `cho:nats` and `cho:kafka` logs. The exports of the packages are listed in the [Message API reference](/reference/message).
