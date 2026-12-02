---
description: Find the cause of a chō failure from its error code or its symptom, and what to do about it.
---

# Diagnose an application failure

Start from what you see. A failure that chō reports is a [`ChoError`](/api/core#symbol-ChoError) with a `code`: find the code in the first column of the tables below. If nothing was thrown, find the symptom instead. The tables hold the failures met most often. [Error codes](/reference/error-codes) lists every code of every package.

## Find the code

An uncaught `ChoError` ends the process, and the runtime prints it. Node.js and Bun print the `code` under the message. Deno prints the message only. To read the code on every runtime, catch the error and print `error.code`, as in [Match a code](/reference/error-codes#match-a-code).

Match the code in tests and in recovery logic, with [`isChoError(error, code)`](/api/core#symbol-isChoError). Log the message for the person who fixes the problem: its wording can change in any release.

An exception from your own code has no code. It reaches you as it is, or as the `cause` of a framework error. A thrown [`HttpError`](/web/error-handling) describes a response to a client. A [command exit code](/command/errors) is the numeric status returned to the process.

## Find the step that failed

A rejected `create` call, an unmatched HTTP request and a failed message delivery each have a different owner. Identify the step before choosing where to handle the failure.

| The failure occurs while… | Inspect first | Recovery |
| --- | --- | --- |
| Importing a source file | Decorator target and options | Correct the declaration or the compiler configuration |
| Creating the application | Module scope, duplicate names, linker, eager factories | Correct the graph or the configuration and create a fresh application |
| Executing a route, command or subscription | Input, middleware and the selected error policy | Handle the failure at the relevant entry point |
| Closing a resource | Disposer and nested errors | Inspect each cause in the cleanup error |

Catch an expected failure at the boundary that can act on it, and let unexpected errors propagate. Preserve the original `cause` in server logs when a response exposes only a public message.

## Dependency injection

| Code or symptom | Cause | What to do |
| --- | --- | --- |
| [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/reference/error-codes#CHO_CORE_UNRESOLVED_DEPENDENCY) | A dependency is not provided in the module of its consumer, and no imported module exports it | Start at the module the message names. Check its providers and the exports of its direct imports. Compare token identity: two `token()` calls with the same description are two tokens |
| [`CHO_CORE_AMBIGUOUS_TOKEN`](/reference/error-codes#CHO_CORE_AMBIGUOUS_TOKEN) | Two imports export different declarations of the same token | Share the original declaration, use separate tokens, or provide the token in the consuming module to choose one |
| [`CHO_CORE_NOT_INJECTABLE`](/reference/error-codes#CHO_CORE_NOT_INJECTABLE), [`CHO_CORE_NOT_A_CONTROLLER`](/reference/error-codes#CHO_CORE_NOT_A_CONTROLLER), [`CHO_CORE_NOT_A_MODULE`](/reference/error-codes#CHO_CORE_NOT_A_MODULE) | A class is listed in a module without its decorator | Put `@Injectable()` on a class in `providers`, `@Controller()` on a class in `controllers` and `@Module()` on a class in `imports` |
| [`CHO_CORE_MISPLACED_PROVIDER`](/reference/error-codes#CHO_CORE_MISPLACED_PROVIDER) | A controller or a module is listed in `providers` | Move a controller to `controllers` and a module to `imports` |
| [`CHO_CORE_CIRCULAR_DEPENDENCY`](/reference/error-codes#CHO_CORE_CIRCULAR_DEPENDENCY) | Modules import each other in a circle, or providers depend on each other in a circle | Follow the chain in the message. Move shared values into a module that both consumers can import without depending on each other |
| [`CHO_CORE_UNKNOWN_OPTION`](/reference/error-codes#CHO_CORE_UNKNOWN_OPTION) | A decorator or a function is given an option that does not exist, often a misspelled one | Use one of the known options the message lists |
| [`CHO_CORE_CREATE_FAILED`](/reference/error-codes#CHO_CORE_CREATE_FAILED) | A factory or a constructor threw | Read `error.cause` for the original exception. The failed declaration is cached within that injector, so create a fresh application after the fix |
| [`CHO_CORE_UNKNOWN_OVERRIDE`](/reference/error-codes#CHO_CORE_UNKNOWN_OVERRIDE) | An override replaces a token that no module provides | Replace an existing provider, and import the exact token used in its declaration |
| [`CHO_CORE_DISPOSED`](/reference/error-codes#CHO_CORE_DISPOSED) | Something asks the injector for a value after it was disposed | Check that the owner outlives every consumer. Create a fresh application for the next test |
| `AggregateError` when closing, with [`CHO_CORE_DISPOSE_FAILED`](/reference/error-codes#CHO_CORE_DISPOSE_FAILED) entries | One or more values threw while they were disposed | Match the code on each entry of `error.errors` and read its `cause`. The other resources are still disposed |

[Share providers across modules](/di/modules) · [Dependency initialization and disposal](/di/lifecycle)

## HTTP

| Code or symptom | Cause | What to do |
| --- | --- | --- |
| [`CHO_WEB_INVALID_ROUTE`](/reference/error-codes#CHO_WEB_INVALID_ROUTE) | A route breaks the route syntax | Use `""` for the root, or relative segments like `"books/:id"`. Remove leading and trailing slashes and wildcards |
| [`CHO_WEB_DUPLICATE_ROUTE`](/reference/error-codes#CHO_WEB_DUPLICATE_ROUTE) | Two handlers, or a handler and a mounted route, have the same verb and complete path | Inspect complete paths and verbs. Parameter names are ignored: `books/:id` and `books/:isbn` are one route |
| [`CHO_WEB_UNKNOWN_PARAM`](/reference/error-codes#CHO_WEB_UNKNOWN_PARAM) | `Param("x")` names a parameter that is not in the path of its route | Use the name written after `:` in the route of the handler, its controller or its module |
| [`CHO_WEB_NO_URL_PATTERN`](/reference/error-codes#CHO_WEB_NO_URL_PATTERN) | The built-in router needs `URLPattern`, and the runtime does not have it | Check `typeof URLPattern` in the serving runtime, or give `ChoWeb.create` the linker of the [Hono](/adapters/hono) adapter |
| [`CHO_CORE_MISSING_MIDDLEWARE_RESULT`](/reference/error-codes#CHO_CORE_MISSING_MIDDLEWARE_RESULT), [`CHO_CORE_NEXT_CALLED_TWICE`](/reference/error-codes#CHO_CORE_NEXT_CALLED_TWICE) | A middleware returned nothing without calling `next()`, or it called `next()` twice | Return a `Response`, or return `next()` exactly once |
| [`CHO_FASTIFY_MOUNT_TOO_LATE`](/reference/error-codes#CHO_FASTIFY_MOUNT_TOO_LATE) | `app.mount` is called after the Fastify application is ready | Mount before `listen()`, `ready()` and the first request. With Hono, mount before the first request: Hono throws its own error there, without a code |
| [`CHO_OPENAPI_DUPLICATE_OPERATION_ID`](/reference/error-codes#CHO_OPENAPI_DUPLICATE_OPERATION_ID), [`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`](/reference/error-codes#CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME) | Two operations share an `operationId`, or a `security` names a scheme that is not declared | Give each visible operation a unique ID, and declare every referenced scheme in `securitySchemes`. [Describe an HTTP API for tooling](/web/api-docs) |
| A validated argument arrives as raw text | The validation middleware does not cover the route | Put `validate()` on the route, its controller or its module. Inspect `method.validated` in `app.graph`, or enable `cho:web` |
| A `@Catch` logs an error but the client receives `500` | The error handler returned nothing, so the error is still unhandled | Return an explicit `Response` to handle the error |
| A `404` has the default body of the adapter | No route was selected | Compare the requested verb and complete path with the table from `printEndpoints(app, { types: ["http"] })` in [`@chojs/dev`](/advanced/inspect-application) |
| An event stream ends with status `200` after a producer error | The headers were sent before the producer failed | Handle expected failures before returning the iterator, and trace producer failures separately |

### WebSocket

| Code or symptom | Cause | What to do |
| --- | --- | --- |
| [`CHO_WEB_INVALID_SOCKET`](/reference/error-codes#CHO_WEB_INVALID_SOCKET) | The socket of a controller is declared wrongly | Give each controller with socket events one `@Ws` route and at most one method for each event. Put `@Middlewares`, `@Catch` and `@Args` on the `@Ws` method |
| [`CHO_WEB_INVALID_SOCKET_RESULT`](/reference/error-codes#CHO_WEB_INVALID_SOCKET_RESULT) | A socket method returned, or `socket.send` was given, a value that cannot be sent | Send a string, bytes or a value JSON can hold |
| [`CHO_FASTIFY_NO_SOCKET`](/reference/error-codes#CHO_FASTIFY_NO_SOCKET) | The Fastify adapter does not upgrade connections | Select the built-in or the Hono linker for an application with `@Ws` routes |
| A WebSocket client is refused with `426` on Node.js or Bun | The server was given `app.handler`, which cannot upgrade a connection on these runtimes | Call `serve(app)` with the application. [Add a WebSocket endpoint](/web/websockets) |

[Map methods to URLs](/web/routing) · [Validate and transform input](/web/validation) · [Translate route failures into HTTP responses](/web/error-handling)

## Message consumers and brokers

| Code or symptom | Cause | What to do |
| --- | --- | --- |
| [`CHO_MESSAGE_INVALID_TOPIC`](/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC), [`CHO_MESSAGE_DUPLICATE_TOPIC`](/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC) | A topic is empty or breaks the topic syntax, or two handlers have the same complete topic | Inspect the assembled topic and the declaring module. Register each subscription once |
| [`CHO_MESSAGE_NO_LINKER`](/reference/error-codes#CHO_MESSAGE_NO_LINKER) | `app.start()` is called on an application without a linker | For manual delivery call `app.handle` directly. For a broker, give a linker to `ChoMessage.create` |
| [`CHO_MESSAGE_UNKNOWN_TOPIC`](/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) | `app.handle` is called for a topic that has no handler | Use `printEndpoints(app, { types: ["message"] })` from `@chojs/dev` to compare the complete topic, including its deployment prefix |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) | An argument of a validated handler is not valid | Inspect `error.cause` and the argument reader or the request validator of the contract. An unhandled validation failure goes straight to the invalid-message policy of the broker |
| [`CHO_MESSAGE_INVALID_REPLY`](/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) | What a handler returned cannot be a reply | Check the encoding of the payload. If you returned a `ChoMessageReply`, check for nested replies, empty header names and header values that are not strings. [Return a reply from a subscription](/message/replies) |
| [`CHO_MESSAGE_UNEXPECTED_REPLY`](/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) | The reply to a request is not JSON, or the reply validator refused it | Check the JSON encoding of the responding service and the reply validator in the shared contract |
| [`CHO_MESSAGE_NO_RESPONDERS`](/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS), [`CHO_MESSAGE_REQUEST_TIMEOUT`](/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) | Nobody listens to the topic of a request, or no answer came in time | Check that the responding service is started, and that the client and the service use the same prefix. Raise `timeout` for a slow handler |
| [`CHO_MESSAGE_NO_REPLIES`](/reference/error-codes#CHO_MESSAGE_NO_REPLIES) | `client.request()` is called on a sender whose broker has no replies, such as Kafka | Publish the message, or use an adapter whose broker has replies, such as NATS |
| [`CHO_KAFKA_NO_DEAD_LETTER`](/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER), [`CHO_KAFKA_DEAD_LETTER_FAILED`](/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED) in `onFatal` | A message failed every attempt and could not be moved aside. The consumer stopped, and the offset is not committed | Set the `deadLetter` option, check that its topic can be written, and decide in `onFatal` whether the process ends. [Consume inventory events from Kafka](/message/kafka) |
| [`CHO_KAFKA_NOT_LINKED`](/reference/error-codes#CHO_KAFKA_NOT_LINKED) | `linker.sender` is used before the application was created | Publish after `ChoMessage.create` resolved |
| [`CHO_NATS_NOT_STARTED`](/reference/error-codes#CHO_NATS_NOT_STARTED) | The connection is used before the application started | Await `app.start()` before reading the NATS connection from `app.linked.instance` or sending with `linker.sender` |
| [`CHO_NATS_STREAM_NOT_FOUND`](/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) | A named stream cannot be read, or JetStream cannot be reached | Enable JetStream on the server and create every named stream before starting the application. The adapter does not create streams |
| [`CHO_NATS_DUPLICATE_CONSUMER`](/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) | Two topics give the same durable consumer name | Inspect the names derived from the queue and the topic. Dots become underscores, so different topics can produce the same name. Rename one topic |
| [`CHO_NATS_REPLY_FAILED`](/reference/error-codes#CHO_NATS_REPLY_FAILED) | A reply could not be sent to the requester | Check the payload limit of the server and the reply headers. Use printable ASCII header names without spaces or colons, and single-line values |
| The consumer acknowledges a record you expected to retry | Nothing told the adapter that the delivery failed | Look for a handler that returns normally, a middleware that skips `next()`, or a `@Catch` that returns `true` or a fallback reply |
| An existing Kafka consumer group ignores `from: "earliest"` | The adapter resumes from committed offsets | `from` applies only to a topic the group never read. Use a new `groupId` to read from the start |

[Decide whether a failed delivery is settled](/message/error-handling) · [Ask a service for a reply over NATS](/message/nats) · [Consume inventory events from Kafka](/message/kafka)

## Command line

| Code or symptom | Cause | What to do |
| --- | --- | --- |
| [`CHO_COMMAND_NO_COMMANDS`](/reference/error-codes#CHO_COMMAND_NO_COMMANDS) | No reachable controller has a `@Main` or `@Action` method | List the controller of a decorated method in the `controllers` of a module the root imports |
| [`CHO_COMMAND_MIXED_COMMANDS`](/reference/error-codes#CHO_COMMAND_MIXED_COMMANDS), [`CHO_COMMAND_DUPLICATE_MAIN`](/reference/error-codes#CHO_COMMAND_DUPLICATE_MAIN), [`CHO_COMMAND_DUPLICATE_ACTION`](/reference/error-codes#CHO_COMMAND_DUPLICATE_ACTION) | The application mixes `@Main` with `@Action`, has two `@Main` methods, or has two actions of one name | Choose one mode across the whole module graph. Give each action a unique name |
| [`CHO_COMMAND_RESERVED_FLAG`](/reference/error-codes#CHO_COMMAND_RESERVED_FLAG) | A command declares the flag `help` or `version` | Rename the flag. The application answers `--help` and `--version` itself |
| [`CHO_COMMAND_NOT_VISIBLE`](/reference/error-codes#CHO_COMMAND_NOT_VISIBLE) | A middleware class or an error handler class is not provided where it is used | Provide the class in the module that uses it, or import a module that exports it |
| Help works, but running the action prints `Error: Failed to create …` and exits with `1` | A provider is created when its command runs, and its factory or constructor threw: [`CHO_CORE_CREATE_FAILED`](/reference/error-codes#CHO_CORE_CREATE_FAILED) | Read the `Caused by:` line, and inspect the provider or the middleware class of that action |
| An unknown action exits with `1` | The first word is not the name of an action. Nothing is thrown, and there is no code | Pass only the argument words to `run`. Compare with the global `--help` |
| A flag consumes the action name or loses leading zeros | The parser does not know that the flag takes a value, or it reads the value as a number | Declare global flags that take a value in `parseOptions`, and identifier values as `string` |
| A command failure exits with `2` unexpectedly | The error handler itself threw, or a handler returned `2` | Inspect the selected error handler for a thrown exception, and for explicit returns of `2` |

[Choose a command layout](/command/commands) · [Parse flags and positional arguments](/command/flags) · [Trace routing, injection and delivery](/reference/debugging)

## Workspace CLI

`cho` prints `Error:` followed by the message, and exits with `1`. It does not print the code, so find the row by its cause.

| Code | Cause | What to do |
| --- | --- | --- |
| [`CHO_CLI_NO_WORKSPACE`](/reference/error-codes#CHO_CLI_NO_WORKSPACE) | There is no `cho.json` in the current folder or above it | Run `cho add`, `cho serve` and `cho generate` under the directory that contains `cho.json` |
| [`CHO_CLI_INVALID_CONFIG`](/reference/error-codes#CHO_CLI_INVALID_CONFIG), [`CHO_CLI_INVALID_MANIFEST`](/reference/error-codes#CHO_CLI_INVALID_MANIFEST) | `cho.json` or the root `package.json` cannot be used | Read the field named in the message. Use strict JSON. `cho add` needs a root `package.json` with a `name` and a `workspaces` array |
| [`CHO_CLI_INVALID_NAME`](/reference/error-codes#CHO_CLI_INVALID_NAME), [`CHO_CLI_INVALID_OPTION`](/reference/error-codes#CHO_CLI_INVALID_OPTION) | A name breaks its rule, or a flag or a value is not one the command has | Check the naming rules and the help of the command. Pass application flags after `--` when serving |
| [`CHO_CLI_TARGET_EXISTS`](/reference/error-codes#CHO_CLI_TARGET_EXISTS), [`CHO_CLI_PROJECT_EXISTS`](/reference/error-codes#CHO_CLI_PROJECT_EXISTS) | The folder, the file or the project name is taken | Choose an unused workspace folder, or an unused project name and directory |
| [`CHO_CLI_UNKNOWN_PROJECT`](/reference/error-codes#CHO_CLI_UNKNOWN_PROJECT), [`CHO_CLI_NOT_AN_APPLICATION`](/reference/error-codes#CHO_CLI_NOT_AN_APPLICATION) | The project is not in `cho.json`, or it is a library | Name a runnable application from `cho.json`. A library exposes modules for other projects to import |
| [`CHO_CLI_NOT_INSTALLED`](/reference/error-codes#CHO_CLI_NOT_INSTALLED), [`CHO_CLI_NOT_STARTED`](/reference/error-codes#CHO_CLI_NOT_STARTED) | The packages are not installed, or the runtime program could not be started | Install dependencies at the workspace root, and check that the executable of the selected runtime is available |
| [`CHO_CLI_WRITE_FAILED`](/reference/error-codes#CHO_CLI_WRITE_FAILED) | A file could not be written | Inspect the reported file operation, and correct the directory or its permissions before retrying |

If the installer fails after the files were written, the generated project remains in place. Retry the printed installation command at the workspace root. [Add and run workspace projects](/guide/workspace-projects)
