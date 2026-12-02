# How messages move through chō

An inventory update tells a worker that a book arrived. A shelf lookup asks a service to answer while the caller waits. Both can reach a method decorated with `@Subscribe`, but they ask different things of the transport. For an update, decide who must receive it after an outage. For a lookup, decide who replies and how long the caller waits.

![The adapter selects an exact topic. Feature module, controller and method middleware wrap the subscriber. Argument readers run before invocation. A settled route gives the adapter an optional reply, while an unresolved failure rejects.](/diagrams/delivery.svg)

## Follow one inventory update

1. A producer publishes to `books.received`. The broker decides which subscriber receives it. Group membership, retained history and ordering depend on the transport.
2. The adapter finds the compiled route for that exact topic. It maps the broker record into a `Delivery` and passes native details separately. The route creates a fresh context for this attempt.
3. Middleware runs before the method. The handler can read raw bytes, decode text or JSON, or receive declared arguments. Awaiting the inventory write lets a storage failure reach the route's error policy.
4. A successful route resolves with a reply or with `undefined`. The adapter can answer a Core NATS requester, acknowledge a JetStream delivery or commit a Kafka offset. A crash between a successful write and its acknowledgment can cause durable work to run again. An event ID recorded with the write lets a handler recognize a duplicate.

For the same route in one process, `app.handle(topic, delivery)` starts at step 2 with a local lookup and returns the route outcome directly. [Local walkthrough](/message/quick-start) · [Compare transports and failure policies](/message/transports)

## Find the right package or submodule

| Import path | Responsibility | Worked example |
| --- | --- | --- |
| [`@chojs/message`](/api/message) | Define subscriptions, read and validate deliveries, construct replies and use a typed client. `ChoMessage` owns the routes and application lifecycle | [Receive an inventory event](/message/quick-start) · [Share a contract](/message/contracts) |
| [`@chojs/message/linker`](/api/message-linker) | Connect compiled routes to a broker. `Linker` and `Linked` cover intake and shutdown. `Sender` covers outbound publication and optional requests | [Implement a broker adapter](/message/adapters) |
| [`@chojs/message/graph`](/api/message-graph) | Inspect the feature, controller and method declarations compiled for an application. Read route metadata to build tooling | [Inspect subscriptions and their metadata](/message/graph) |
| [`@chojs/vendor-nats`](/api/vendor-nats) | Attach a NATS connection. Core subscriptions support live requests and events. The JetStream option adds durable consumption for matching subjects | [Request a shelf](/message/nats) · [Retain an inventory event](/message/jetstream) |
| [`@chojs/vendor-kafka`](/api/vendor-kafka) | Consume as a group, commit offsets, retry within a partition and publish records | [Consume inventory events](/message/kafka) |
| [`@chojs/asyncapi`](/api/asyncapi) | Turn the message graph and optional outbound contracts into a publishable API description | [Publish a topic catalog](/message/asyncapi) |

## Build the subscriber

Start with an [exact topic](/message/topics) and choose [context access](/message/handlers), [argument readers](/message/arguments) or a [shared contract](/message/contracts). For a query, specify the [reply shape](/message/replies). For an event, decide which failures a [delivery error handler](/message/error-handling) should settle. Then [start the consumer](/message/application) or [attach it to an existing web injector](/message/with-web).
