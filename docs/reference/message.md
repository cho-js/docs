---
description: A one-screen summary of the @chojs/message API, with a link to the guide page and the API entry of each part.
---

# Message API reference

A one-screen summary of `@chojs/message`. Each row names what exists and links to the page that explains it. Signatures, options and types are on the API pages.

| Entry point and its API page | Holds |
| --- | --- |
| [`@chojs/message`](/api/message) | The application, the decorators, the argument readers, contracts, the client, the errors |
| [`@chojs/message/linker`](/api/message-linker) | `Linker`, `Linked`, `Route`, `Delivery`, `Reply`, `Sender`: the contract of a broker adapter |
| [`@chojs/message/graph`](/api/message-graph) | The nodes of `app.graph` |

## Application

| API | What it does | Read more |
| --- | --- | --- |
| [`await ChoMessage.create(Root, options?)`](/api/message#symbol-ChoMessage) | Creates the dependencies and prepares the topic routes. [Options](/api/message#symbol-ChoMessageOptions): `prefix`, `linker`, `onError`, `overrides` | [Start, deliver to and close a consumer](/message/application) |
| [`await ChoMessage.from(injector, options?)`](/api/message#symbol-ChoMessageFromOptions) | Prepares the routes on the injector of another application, which keeps its owner. Options: `prefix`, `linker`, `onError` | [Share a store between HTTP and messages](/message/with-web) |
| `await app.start()` | Connects and subscribes through the linker. Repeated calls share the first start | [Start, deliver to and close a consumer](/message/application) |
| `await app.handle(topic, delivery?)` | Delivers one message to a local route, with no broker. Resolves to the encoded `Reply` or `undefined`, and rejects when the delivery fails | [Test a subscription without a broker](/message/testing) |
| `await app.close()` | Stops intake, waits for the deliveries in hand and disposes an owned injector | [Start, deliver to and close a consumer](/message/application) |
| `app.routes`, `app.graph` | The complete topics with their handlers, and the tree of modules, controllers and methods | [Inspect message subscriptions](/message/graph) |
| `app.linked.instance`, `app.injector` | The client of the adapter (`undefined` without a linker), and the injector | [Compare delivery and reply support](/message/transports) |

## Declarations

| API | Declares | Read more |
| --- | --- | --- |
| [`@Subscribe(topic)`](/api/message#symbol-Subscribe), `topic` on [`@Controller`](/api/message#symbol-Controller) and [`@Module`](/api/message#symbol-Module) | The handler of a topic, and the topic segments its controller and module add | [Name a topic](/message/topics) |
| [`@Args(...readers)`](/api/message#symbol-Args) with `Value`, `Key`, `Header` | The ordered arguments of a handler, followed by the optional context | [Read and validate message arguments](/message/arguments) |
| [`validate({ onInvalid? })`](/api/message#symbol-validate) | The middleware that runs the validators of the readers | [Read and validate message arguments](/message/arguments) |
| [`contract({ topic, request?, reply? })`](/api/message#symbol-contract), `@Subscribe(contract)` | A shared JSON contract, and the handler bound to its request and reply types | [Share a message contract between services](/message/contracts) |
| [`@Middlewares(...items)`](/api/message#symbol-Middlewares) | Middleware of a module, a controller or a method | [Wrap message processing](/message/middlewares) |
| [`@Catch(handler)`](/api/message#symbol-Catch) | The error handler of a scope. It returns `true` to settle the delivery, nothing or `false` to leave it failed, or a value for a fallback reply | [Decide whether a failed delivery is settled](/message/error-handling) |
| [`@Doc(options)`](/api/message#symbol-Doc) | The description of an operation for AsyncAPI | [Publish AsyncAPI documentation for message consumers](/message/asyncapi) |
| [`@Injectable`](/api/core#symbol-Injectable), [`token`](/api/core#symbol-token), [`provider`](/api/core#symbol-provider), [`configure`](/api/core#symbol-configure) | Providers and configured modules | [Inject a service into a controller](/di/overview) |

## Context, replies and clients

| API | What it is | Read more |
| --- | --- | --- |
| [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) | `topic`, `key`, `headers`, `value` as bytes, `text()`, `json<T>()`, `state` for one delivery, `native` | [Read and handle a delivery](/message/handlers) |
| [`ChoMessageReply`](/api/message#symbol-ChoMessageReply) | `new ChoMessageReply(value?, { headers }?)`: a reply with string headers. A handler that returns nothing sends no reply | [Return a reply from a subscription](/message/replies) |
| [`ReplyError`](/api/message#symbol-ReplyError), [`isReplyError(error, code?)`](/api/message#symbol-isReplyError) | The failure a service reports to the caller of a request, and its guard | [Share a message contract between services](/message/contracts) |
| [`new ChoMessageClient(sender, { prefix?, timeout? })`](/api/message#symbol-ChoMessageClient) | `client.publish(contract, value, options?)` sends an event. `client.request(contract, value, options?)` waits for a typed reply | [Share a message contract between services](/message/contracts) |
| [`localSender(app)`](/api/message#symbol-localSender) | A sender that delivers to the routes of a local application, for a client test | [Test a subscription without a broker](/message/testing) |
| `ChoMessageMiddlewareFn`, `ChoMessageMiddleware`, `ChoMessageNext`, `ChoMessageErrorHandlerFn`, `ChoMessageErrorHandler` | The types of middleware and error handlers | [Wrap message processing](/message/middlewares) |
| `ChoError`, `isChoError`, `ChoMessageErrorCode`, `ChoCoreErrorCode` | The error of the framework and its codes | [Error codes](/reference/error-codes#chojs-message) |
| `env`, `envNum`, `envBool`, `setEnv`, `engine` | Environment variables and the name of the runtime | [Read configuration across runtimes](/guide/environment) |

## Brokers

| API | What it is | Read more |
| --- | --- | --- |
| [`Linker<T>`](/api/message#symbol-Linker), [`Linked<T>`](/api/message#symbol-Linked), [`Route`](/api/message#symbol-Route) | `link(routes)` returns a `Linked` with `instance`, `start()` and `stop()`. A `Route` has `topic`, `name` and `handle(delivery, native?)` | [Connect a broker to compiled subscriptions](/message/adapters) |
| [`Sender`](/api/message#symbol-Sender) | `publish(topic, delivery)` and an optional `request(topic, delivery, options?)`. NATS has both, Kafka has `publish` | [Compare delivery and reply support](/message/transports) |
| [`NatsLinker`](/api/vendor-nats#symbol-NatsLinker) from `@chojs/vendor-nats` | Core NATS with request and reply. With its `jetstream` option, durable consumers | [Ask a service for a reply over NATS](/message/nats) · [Deliver inventory events with NATS JetStream](/message/jetstream) |
| [`KafkaLinker`](/api/vendor-kafka#symbol-KafkaLinker) from `@chojs/vendor-kafka` | A consumer group with retries and a dead-letter topic | [Consume inventory events from Kafka](/message/kafka) |
