---
description: What a chō application is made of, the terms the site uses, and where each of the three kinds of application starts.
---

# How chō applications fit together

chō connects HTTP requests, command-line arguments and messages to decorated controller methods. A **controller** is a class whose methods are the entry points of an application. A **module** is a class that registers controllers and declares which dependencies are available to them.

A **token** identifies a dependency. A **provider** tells the injector how to obtain the value for that token. The **injector** is the object behind every application that checks these declarations at startup and creates each value once. For example, `providers: [Catalog]` registers the `Catalog` class as both the lookup key and the constructor. A controller that declares `dependencies: [Catalog]` receives the instance in its constructor. The [glossary](#glossary) at the end of this page has each term in one line.

![An HTTP @Get method, a CLI @Action and a message @Subscribe method each call Catalog.shelf through a declared dependency. Each independently created application owns its catalog instance.](/diagrams/catalog.svg)

In the diagram, each controller calls the same service method, `catalog.shelf(id)`. The service looks up the shelf. The HTTP controller returns an HTTP response, the command returns an exit status and the subscriber returns a reply. Each independently created application has its own catalog instance.

See [Modules, dependencies and dispatch](/guide/architecture) for the registration and injection code.

## Follow a book lookup from declaration to response

This is the `app.ts` of the first HTTP tutorial. [Serve a book as JSON](/web/quick-start) saves it, starts it on Deno, Node.js or Bun, and sends the request.

<<< @/examples/web/app.ts

1. `@Controller({ route: "books" })` sets the base path. `@Get(":id")` registers `find` for GET requests at a path with one additional segment.
2. `@Args(Param("id"))` passes the matched segment to `find` as a string. The method returns an object containing that ID and a fixed title.
3. `@Module({ controllers: [Books] })` registers the controller. Calling `createApp()` builds the HTTP application from that module and adds the `api` prefix.
4. A request to `GET /api/books/42` returns the JSON body `{"id":"42","title":"The Odyssey"}`. The application can handle subsequent requests until its owner [closes it](/recipes/shutdown).

To look up the actual title, register a catalog service in the module, declare `Catalog` as a constructor dependency of `Books`, and call the service from `find`. The catalog can be shared across requests. Pass the book ID as a method argument so each lookup uses the current request’s ID. [Inject a service into a controller](/di/overview)

## Choose the application by its input

| Application | What selects the handler | What a caller observes | First guide |
| --- | --- | --- | --- |
| Web | HTTP method and path, declared with decorators such as `@Get` | A Fetch `Response` with a status, headers and body | [Serve a book as JSON](/web/quick-start) |
| Command | An argument list selects `@Main` or a named `@Action` | Output from the action and a numeric exit status from `run` | [Build a shelf-label CLI](/command/quick-start) |
| Message | An exact topic selects a `@Subscribe` method | Completion, a reply or a delivery failure handled according to the transport | [Receive an inventory message](/message/quick-start) |

Follow [one catalog through all three entry points](/guide/three-entry-points) to see how a missing book becomes an HTTP status, a CLI exit code or a service reply.

Try each entry point before connecting a host. Pass a `Request` to `web.handler`, an array such as `["label", "Odyssey"]` to `command.run`, or a topic and delivery to `messages.handle`. These calls go through chō's dispatch pipeline. For HTTP and messages in one process, create the web application and attach the consumer with `ChoMessage.from(web.injector)`. [Share a store between HTTP and messages](/message/with-web) shows a delivery changing the result of an HTTP request.

## Choose where the input comes from

Deno, Node.js, Bun and Cloudflare Workers are the four officially supported runtimes. A server process opens a listener. A Worker receives a Fetch event from its host. CLI arguments come from a process, while a broker consumer needs a transport that can maintain its connection. [Run chō on your platform](/guide/runtimes)

- **HTTP.** The built-in router and Hono serve Fetch requests, including on Cloudflare Workers. Choose Hono to reuse its middleware. Choose Fastify for a Node.js service that needs its plugins, hooks or native listener. Each of the three is an adapter, and the object it gives `ChoWeb.create` is its linker. [Choose an HTTP adapter](/adapters/)
- **Messaging.** Start locally with manual delivery or a typed client backed by [`localSender`](/api/message#symbol-localSender). Use Core NATS for request/reply, JetStream for durable NATS subscriptions, or Kafka for partitioned events and consumer groups. Kafka targets Node.js and also passes broker tests on Deno and Bun through their Node compatibility layers. [Message contracts](/message/contracts) · [NATS](/message/nats) · [JetStream](/message/jetstream) · [Kafka](/message/kafka)
- **Command line.** Pass the arguments after the executable and script to `run`. The launcher owns the process exit status. Embedded callers can invoke the same command and inspect the result. [Embed or launch a command application](/command/application)

Start with [Create a workspace with the chō CLI](/guide/create-workspace) for a new project, or [Set up a chō project](/guide/getting-started) to add chō to a directory by hand. When reading existing code, use the import path to find its [public API and usage examples](/api/).

For an existing NestJS application, [Migrate from NestJS to chō](/guide/migration-from-nestjs) follows one route from its NestJS declaration through verification in chō.

## Glossary

The first group applies to every application.

| Term | Meaning |
| --- | --- |
| Module | A class decorated with `@Module`. It groups providers and controllers, and can inject what it declares and what the modules in its `imports` export. |
| Feature module, feature | A module that declares controllers. In a web application its `route` option prefixes their paths. In a message application its `topic` option prefixes their topics. |
| Controller | A class decorated with `@Controller` and listed in a module's `controllers`. Its decorated methods are entry points: an HTTP route, a command or a subscription. |
| Token | What identifies a dependency: a class, a value made by `token<T>()` or a symbol. A string is not a token. |
| Provider | How the value of a token is created: an `@Injectable` class, or a `provider({ provide, deps, factory })` object. |
| Injector | The object each application creates from its root module. It checks the declarations at startup, creates one value per provider declaration and disposes of them when the application closes. |
| Adapter | A package that connects chō to an HTTP library or a broker, such as `@chojs/vendor-hono` or `@chojs/vendor-kafka`. |
| Linker | The object an adapter gives to the `linker` option of `ChoWeb.create` or `ChoMessage.create`. Without one, a web application uses the built-in router and a message application connects to no broker. |

The message pages add the words of the brokers.

| Term | Meaning |
| --- | --- |
| Topic | The exact name a `@Subscribe` method handles. NATS calls it a subject. |
| Settle | To end a delivery as handled or as failed. A handler that returns settles it as handled, and the broker does not deliver it again. A handler that throws settles it as failed, unless an error handler returns `true`. |
| Queue group | NATS: the name the instances of one application share. Each message goes to one of them. |
| Durable consumer | JetStream: a named reading position that the server keeps for a stream, so every instance of the application continues from the same place. |
| Consumer group | Kafka: the instances that share a `groupId`. Kafka divides the partitions of a topic between them. |
| Partition | Kafka: an ordered part of a topic. The messages of one partition are handled one at a time, in order. |
| Offset | Kafka: the position of a message in its partition. The adapter commits it after the message is settled. |
| Dead letter | A copy of a message that kept failing, published to a separate topic or subject so that the consumer can go on. |
