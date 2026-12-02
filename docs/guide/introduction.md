# How chō applications fit together

chō connects HTTP requests, command-line arguments and messages to decorated controller methods. Modules register the controllers and declare which dependencies are available to them.

A **token** identifies a dependency. A **provider** tells the injector how to obtain the value for that token. For example, `providers: [Catalog]` registers the `Catalog` class as both the lookup key and the constructor. A controller that declares `dependencies: [Catalog]` receives the instance in its constructor.

![An HTTP @Get method, a CLI @Action and a message @Subscribe method each call Catalog.shelf through a declared dependency. Each independently created application owns its catalog instance.](/diagrams/catalog.svg)

In the diagram, each controller calls the same service method, `catalog.shelf(id)`. The service looks up the shelf. The HTTP controller returns an HTTP response, the command returns an exit status and the subscriber returns a reply. Each independently created application has its own catalog instance.

See [modules, dependencies and dispatch](/guide/architecture) for the registration and injection code.

## Follow a book lookup from declaration to response

<<< @/examples/web/app.ts

1. `@Controller({ route: "books" })` sets the base path. `@Get(":id")` registers `find` for GET requests at a path with one additional segment.
2. `@Args(Param("id"))` passes the matched segment to `find` as a string. The method returns an object containing that ID and a fixed title.
3. `@Module({ controllers: [Books] })` registers the controller. Calling `createApp()` builds the HTTP application from that module and adds the `api` prefix.
4. A request to `GET /api/books/42` returns the JSON body `{"id":"42","title":"The Odyssey"}`. The application can handle subsequent requests until its owner [closes it](/recipes/shutdown).

To look up the actual title, register a catalog service in the module, declare `Catalog` as a constructor dependency of `Books`, and call the service from `find`. The catalog can be shared across requests. Pass the book ID as a method argument so each lookup uses the current request’s ID. [Inject a service](/di/overview)

## Choose the application by its input

| Application | What selects the handler | What a caller observes | First guide |
| --- | --- | --- | --- |
| Web | HTTP method and path, declared with decorators such as `@Get` | A Fetch `Response` with a status, headers and body | [Serve a book as JSON](/web/quick-start) |
| Command | An argument list selects `@Main` or a named `@Action` | Output from the action and a numeric exit status from `run` | [Print a shelf label](/command/quick-start) |
| Message | An exact topic selects a `@Subscribe` method | Completion, a reply or a delivery failure handled according to the transport | [Receive an inventory update](/message/quick-start) |

Follow [one catalog through all three entry points](/guide/three-entry-points) to see how a missing book becomes an HTTP status, a CLI exit code or a service reply.

Try each entry point before connecting a host. Pass a `Request` to `web.handler`, an array such as `["label", "Odyssey"]` to `command.run`, or a topic and delivery to `messages.handle`. These calls go through chō's dispatch pipeline. For HTTP and messages in one process, create the web application and attach the consumer with `ChoMessage.from(web.injector)`. The [shared inventory guide](/message/with-web) shows a delivery changing the result of an HTTP request.

## Choose where the input comes from

Deno, Node.js, Bun and Cloudflare Workers are the four officially supported runtimes. A server process opens a listener. A Worker receives a Fetch event from its host. CLI arguments come from a process, while a broker consumer needs a transport that can maintain its connection. [Runtime support and entry points](/guide/runtimes)

- **HTTP.** The built-in router and Hono serve Fetch requests, including on Cloudflare Workers. Choose Hono to reuse its middleware. Choose Fastify for a Node.js service that needs its plugins, hooks or native listener. [Compare HTTP adapters](/adapters/)
- **Messaging.** Start locally with manual delivery or a typed client backed by [`localSender`](/api/message#symbol-localSender). Use Core NATS for request/reply, JetStream for durable NATS subscriptions, or Kafka for partitioned events and consumer groups. Kafka targets Node.js and also passes broker tests on Deno and Bun through their Node compatibility layers. [Message contracts](/message/contracts) · [NATS](/message/nats) · [JetStream](/message/jetstream) · [Kafka](/message/kafka)
- **Command line.** Pass the arguments after the executable and script to `run`. The launcher owns the process exit status. Embedded callers can invoke the same command and inspect the result. [Launch or embed a CLI](/command/application)

Start with [project setup](/guide/getting-started) if you are creating a new directory. When reading existing code, use the import path to find its [public API and usage examples](/api/).

For an existing NestJS application, the [migration guide](/guide/migration-from-nestjs) follows one route from its NestJS declaration through verification in chō.
