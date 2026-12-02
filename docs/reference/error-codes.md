---
description: Every error code of the chō packages, one table per package, with what went wrong and when it is thrown.
---

# Error codes

Every mistake chō finds is a [`ChoError`](/api/core#symbol-ChoError): an `Error` with a string `code`. The code is part of the API. It is not renamed, and it is not used again for another mistake. The message is for a person and can be reworded in any release, so match the code and never the text.

This page lists the 137 codes of chō 3.9.1, one table per package. To start from a symptom instead of a code, see [Diagnose an application failure](/reference/errors).

## Match a code

[`isChoError(error, code)`](/api/core#symbol-isChoError) is `true` for a `ChoError` with that code, and narrows the type of `error.code`. `isChoError(error)` accepts any code. Use it in place of `instanceof`: it also recognizes an error made by another copy of the package in the same process. `@chojs/web`, `@chojs/command` and `@chojs/message` export `ChoError` and `isChoError`, so an application imports them from the package it already uses.

Save this file as `codes.ts`. The two methods have the same verb and the same path, so `ChoWeb.create` rejects.

```ts
import { ChoWeb, Controller, Get, isChoError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  find() {
    return { title: "The Odyssey" };
  }

  @Get(":isbn")
  byIsbn() {
    return { title: "The Iliad" };
  }
}

@Module({ controllers: [Books] })
class Library {}

try {
  await ChoWeb.create(Library);
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.error(error.code);
  console.error(error.message);
}
```

::: code-group

```sh [Deno]
deno run --allow-env codes.ts
```

```sh [Node.js]
npx tsx codes.ts
```

```sh [Bun]
bun run codes.ts
```

:::

```text
CHO_WEB_DUPLICATE_ROUTE
Duplicate route "GET /books/:id": declared by Books.find and Books.byIsbn
```

On Deno, `--allow-env` lets chō read `CHO_DEBUG` and `CHO_DEBUGLOG` without a permission prompt. [Trace routing, injection and delivery](/reference/debugging)

Three things are not a `ChoError` and have no code:

- What your own code throws. An error from a factory, a handler, a middleware or a validator is passed on as it is, or kept as the `cause` of a `ChoError`.
- An [`HttpError`](/web/error-handling). It is what a handler throws to answer a request, and it has a status. A [`ReplyError`](/message/contracts) is the same for a message reply.
- The rejection of `dispose()` and `app.close()`. It is a native `AggregateError` whose `errors` are `ChoError`s with the code [`CHO_CORE_DISPOSE_FAILED`](#CHO_CORE_DISPOSE_FAILED).

## The type of each list

Each package exports the union of its codes as a type. Use it to type a `switch` over `error.code`, or a table of messages.

| Package | Type | Codes |
| --- | --- | ---: |
| `@chojs/core` | [`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode), also exported by `@chojs/web`, `@chojs/command` and `@chojs/message` | [30](#chojs-core) |
| `@chojs/web` | [`ChoWebErrorCode`](/api/web#symbol-ChoWebErrorCode) | [19](#chojs-web) |
| `@chojs/command` | [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode) | [12](#chojs-command) |
| `@chojs/message` | [`ChoMessageErrorCode`](/api/message#symbol-ChoMessageErrorCode) | [21](#chojs-message) |
| `@chojs/openapi` | [`ChoOpenApiErrorCode`](/api/openapi#symbol-ChoOpenApiErrorCode) | [4](#chojs-openapi) |
| `@chojs/asyncapi` | [`ChoAsyncApiErrorCode`](/api/asyncapi#symbol-ChoAsyncApiErrorCode) | [2](#chojs-asyncapi) |
| `@chojs/dev` | [`ChoDevErrorCode`](/api/dev#symbol-ChoDevErrorCode) | [3](#chojs-dev) |
| `@chojs/prompt` | [`ChoPromptErrorCode`](/api/prompt#symbol-ChoPromptErrorCode) | [4](#chojs-prompt) |
| `@chojs/vendor-cho` | [`ChoVendorErrorCode`](/api/vendor-cho#symbol-ChoVendorErrorCode) | [2](#chojs-vendor-cho) |
| `@chojs/vendor-hono` | [`ChoHonoErrorCode`](/api/vendor-hono#symbol-ChoHonoErrorCode) | [2](#chojs-vendor-hono) |
| `@chojs/vendor-fastify` | [`ChoFastifyErrorCode`](/api/vendor-fastify#symbol-ChoFastifyErrorCode) | [5](#chojs-vendor-fastify) |
| `@chojs/vendor-kafka` | [`ChoKafkaErrorCode`](/api/vendor-kafka#symbol-ChoKafkaErrorCode) | [8](#chojs-vendor-kafka) |
| `@chojs/vendor-nats` | [`ChoNatsErrorCode`](/api/vendor-nats#symbol-ChoNatsErrorCode) | [13](#chojs-vendor-nats) |
| `@chojs/cli` | `ChoCliErrorCode`, internal to the tool and not exported | [12](#chojs-cli) |

A code starts with the package that throws it. A mistake the core finds for another package keeps the code of the core: an unknown option of `@Controller()` is `CHO_CORE_UNKNOWN_OPTION` in a web, command or message application too.

## When an error is thrown

The third column of each table names the step at which the mistake is found.

| Step | Meaning |
| --- | --- |
| Decoration | When the class is defined, which is when its file is imported. A decorator, or a function called in a declaration such as `configure()`, `contract()` or `cors()`, throws |
| Create | `ChoWeb.create`, `ChoMessage.create` and `ChoMessage.from` reject. `ChoCommand.create` and `new Injector()` throw |
| Start | `serve()` and `app.start()` reject |
| Call | The named function throws when it is called, after the application was created |
| Run time | While a request, a command or a message is handled. Unless the row says otherwise, the error goes to the error handler of the route, command or subscription |
| Close | `app.close()` and `injector.dispose()` reject |

## @chojs/core {#chojs-core}

The dependency injection engine. Every application package builds on it, so these codes appear in web, command and message applications. [Inject a service into a controller](/di/overview)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_CORE_ALREADY_DECORATED">`CHO_CORE_ALREADY_DECORATED`</span> | A class has a second decorator among `@Injectable`, `@Module` and `@Controller` | Decoration |
| <span id="CHO_CORE_AMBIGUOUS_TOKEN">`CHO_CORE_AMBIGUOUS_TOKEN`</span> | A module uses a token that two of its imports export as different instances | Create. Also rejects `injector.resolve()` for such a token |
| <span id="CHO_CORE_CIRCULAR_DEPENDENCY">`CHO_CORE_CIRCULAR_DEPENDENCY`</span> | Modules import each other in a circle, or providers of one module depend on each other in a circle. The message shows the chain | Create |
| <span id="CHO_CORE_CREATE_FAILED">`CHO_CORE_CREATE_FAILED`</span> | A factory or a constructor threw. The original error is the `cause` | When the value is created. Create for a web or message application, which creates everything. Run time for a command, which creates what the selected command needs. Rejects `injector.init()` and `injector.resolve()` |
| <span id="CHO_CORE_DISPOSED">`CHO_CORE_DISPOSED`</span> | The injector was disposed, and it is asked for a value | Rejects `injector.init()` and `injector.resolve()` after `dispose()`. Rejects `ChoMessage.from` on a disposed injector that has a controller to resolve |
| <span id="CHO_CORE_DISPOSE_FAILED">`CHO_CORE_DISPOSE_FAILED`</span> | A value could not be disposed. The original error is the `cause` | Close. The rejection is an `AggregateError`, and each entry of its `errors` has this code. The other values are still disposed |
| <span id="CHO_CORE_DUPLICATE_CATCH">`CHO_CORE_DUPLICATE_CATCH`</span> | A class or a method has a second `@Catch` | Decoration |
| <span id="CHO_CORE_DUPLICATE_OVERRIDE">`CHO_CORE_DUPLICATE_OVERRIDE`</span> | Two entries of `overrides` replace the same token | Create |
| <span id="CHO_CORE_DUPLICATE_TOKEN">`CHO_CORE_DUPLICATE_TOKEN`</span> | A token is declared more than once in one module | Create |
| <span id="CHO_CORE_INVALID_ERROR_HANDLER">`CHO_CORE_INVALID_ERROR_HANDLER`</span> | An error handler is not a function or a class with a `handle` method | Decoration for the argument of `@Catch`. Create for the `onError` option, and for a class without `handle` |
| <span id="CHO_CORE_INVALID_EXPORT">`CHO_CORE_INVALID_EXPORT`</span> | A module exports a token it neither provides nor imports, or it exports an imported module | Create |
| <span id="CHO_CORE_INVALID_MIDDLEWARE">`CHO_CORE_INVALID_MIDDLEWARE`</span> | A middleware is not a function or a class with a `handle` method | Decoration for the arguments of `@Middlewares`. Create for a class without `handle` |
| <span id="CHO_CORE_INVALID_MIDDLEWARE_RESULT">`CHO_CORE_INVALID_MIDDLEWARE_RESULT`</span> | A middleware returned a value that is not a result of its application: a `Response` for HTTP, an exit code for a command | Run time |
| <span id="CHO_CORE_INVALID_OPTION">`CHO_CORE_INVALID_OPTION`</span> | An option of a decorator or of `configure()` has the wrong type: a list option that is not an array, a dependency or an export that is not a class, a symbol or a token, an import or a controller that is not a class, a `name` of `configure()` that is not a non-empty string | Decoration |
| <span id="CHO_CORE_INVALID_OVERRIDE">`CHO_CORE_INVALID_OVERRIDE`</span> | An entry of `overrides` is not a provider object made with `provider()` | Create |
| <span id="CHO_CORE_INVALID_PROVIDER">`CHO_CORE_INVALID_PROVIDER`</span> | A provider object is malformed: it is not an object, it has no `provide` or no `factory`, or its `deps` is not a list of tokens | Decoration, by `@Module` and `configure()` |
| <span id="CHO_CORE_INVALID_TARGET">`CHO_CORE_INVALID_TARGET`</span> | A decorator is on something it cannot decorate: `@Middlewares` or `@Catch` on a static, private or symbol-named method, or a decorator on what is not a class or a method | Decoration |
| <span id="CHO_CORE_METADATA_FORMAT">`CHO_CORE_METADATA_FORMAT`</span> | The metadata of a class was written by a copy of `@chojs/core` with another metadata format: two versions of the core are loaded in one process | Decoration or create, wherever a record is read or written |
| <span id="CHO_CORE_MISPLACED_PROVIDER">`CHO_CORE_MISPLACED_PROVIDER`</span> | A controller or a module is listed in `providers` | Create |
| <span id="CHO_CORE_MISSING_MIDDLEWARE_RESULT">`CHO_CORE_MISSING_MIDDLEWARE_RESULT`</span> | A middleware of an HTTP route or of a command returned nothing and did not call `next()` | Run time |
| <span id="CHO_CORE_NEXT_CALLED_TWICE">`CHO_CORE_NEXT_CALLED_TWICE`</span> | A middleware called `next()` more than once | Run time |
| <span id="CHO_CORE_NOT_A_CLASS">`CHO_CORE_NOT_A_CLASS`</span> | The root module given to `create` or to `new Injector()` is not a class. The same code is used for an entry of `controllers` that is not a class when the graph is read | Create |
| <span id="CHO_CORE_NOT_A_CONTROLLER">`CHO_CORE_NOT_A_CONTROLLER`</span> | A class in `controllers` has no `@Controller` | Create |
| <span id="CHO_CORE_NOT_A_MODULE">`CHO_CORE_NOT_A_MODULE`</span> | The root or an imported class has no `@Module`, or `configure()` is given a class that is not a module | Create. Decoration for `configure()` |
| <span id="CHO_CORE_NOT_INJECTABLE">`CHO_CORE_NOT_INJECTABLE`</span> | A class in `providers` has no `@Injectable` | Create |
| <span id="CHO_CORE_NOT_VISIBLE">`CHO_CORE_NOT_VISIBLE`</span> | `injector.resolve(token, module)` asks for a token that is not in the scope of that module | Rejects `injector.resolve()` |
| <span id="CHO_CORE_UNKNOWN_MODULE">`CHO_CORE_UNKNOWN_MODULE`</span> | `injector.resolve(token, module)` names a module that is not part of the application | Rejects `injector.resolve()` |
| <span id="CHO_CORE_UNKNOWN_OPTION">`CHO_CORE_UNKNOWN_OPTION`</span> | A decorator or a function that checks its options is given an option that does not exist, for example `deps` in place of `dependencies`. The message lists the known options | Decoration for a decorator. Otherwise when the function is called: `configure()`, `validate()`, `ChoMessage.create`, `app.mount`, `new HttpError()`, `openApi()`, a linker constructor and others |
| <span id="CHO_CORE_UNKNOWN_OVERRIDE">`CHO_CORE_UNKNOWN_OVERRIDE`</span> | An entry of `overrides` replaces a token that no module of the application provides | Create |
| <span id="CHO_CORE_UNRESOLVED_DEPENDENCY">`CHO_CORE_UNRESOLVED_DEPENDENCY`</span> | A dependency of a provider or of a controller is not provided in its module, and no imported module exports it. The message names the argument, the consumer and the module | Create |

## @chojs/web {#chojs-web}

HTTP applications, the built-in router and `serve`. [Translate route failures into HTTP responses](/web/error-handling)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_WEB_CLOSED">`CHO_WEB_CLOSED`</span> | `app.mount` is called on an application that was closed | Call: `app.mount`. A request to a closed application is answered `503`, with no error |
| <span id="CHO_WEB_CREATE_FAILED">`CHO_WEB_CREATE_FAILED`</span> | A middleware class or an error handler class could not be created. The error of the injector is the `cause` | Create |
| <span id="CHO_WEB_DUPLICATE_DECORATOR">`CHO_WEB_DUPLICATE_DECORATOR`</span> | A method has a second HTTP method decorator, a second `@Args` or a second `@Doc`, or it has both a request decorator and a socket event decorator. A class has a second `@Doc` | Decoration |
| <span id="CHO_WEB_DUPLICATE_ROUTE">`CHO_WEB_DUPLICATE_ROUTE`</span> | Two handlers have the same method and path, one controller is declared by two modules, or `app.mount` adds a route that exists. Two paths that differ only in a parameter name are the same path | Create. Call: `app.mount` |
| <span id="CHO_WEB_INVALID_ARGUMENT">`CHO_WEB_INVALID_ARGUMENT`</span> | An argument of `@Args` is not a function. Or `Param`, `Query`, `Header`, `Body` or `Form` is given a key that is not a string, a validator that is not one, or something after the validator | Decoration |
| <span id="CHO_WEB_INVALID_EVENT">`CHO_WEB_INVALID_EVENT`</span> | An `@Sse` handler yielded what is not an event: not a string or an object with `data`, an `event` or an `id` with a line break, a `retry` that is not a whole number of milliseconds, or `data` that cannot be serialized as JSON | Run time. The stream is cut. No error handler is called, because the response has started |
| <span id="CHO_WEB_INVALID_HANDLER">`CHO_WEB_INVALID_HANDLER`</span> | `app.mount` is given a handler that is not a function. Or `serve`, `bunOptions` or `nodeUpgrade` is given what is neither an application nor a request handler | Call: `app.mount`, `bunOptions`, `nodeUpgrade`. Start: `serve` |
| <span id="CHO_WEB_INVALID_METHOD">`CHO_WEB_INVALID_METHOD`</span> | `app.mount` is given a method that is not `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD` or `OPTIONS` | Call: `app.mount` |
| <span id="CHO_WEB_INVALID_MIDDLEWARE">`CHO_WEB_INVALID_MIDDLEWARE`</span> | A middleware in the options of `app.mount` or of `ChoLinker` is not a function | Call: `app.mount`. Create for `ChoLinker` |
| <span id="CHO_WEB_INVALID_OPTION">`CHO_WEB_INVALID_OPTION`</span> | An option has a value it cannot have. `@Doc`: a handler option on a class, `operationId`, `security`, a `contentType`. `@Sse`: `method`, `keepAlive`. `new HttpError()`: the message, the options, the headers. `serve`: `closeTimeout`, `maxPayload` | Decoration for `@Doc` and `@Sse`. Run time for `new HttpError()`, thrown by the constructor. Start for `serve` |
| <span id="CHO_WEB_INVALID_ROUTE">`CHO_WEB_INVALID_ROUTE`</span> | A route is not a string, or it breaks a rule of the route syntax: a leading or trailing `/`, an empty, `.` or `..` segment, a character a URL path segment cannot hold, a wildcard, a malformed parameter, a parameter name used twice | Decoration for the route of a handler. Create for the prefix, for the route of a module or a controller, and for the complete path. Call: `app.mount` |
| <span id="CHO_WEB_INVALID_SOCKET">`CHO_WEB_INVALID_SOCKET`</span> | The socket of a controller is declared wrongly: two methods for one socket decorator, event methods with no `@Ws` method, or `@Middlewares`, `@Catch`, `@Args` or `@Doc` on an event method. Also `accept()` of an upgrade called twice | Create. Call for `accept()`, which only a custom server integration calls |
| <span id="CHO_WEB_INVALID_SOCKET_RESULT">`CHO_WEB_INVALID_SOCKET_RESULT`</span> | A `@Ws` handler or an event method returned a value that cannot be sent on a socket, or `socket.send` was given one. A string, bytes and a value JSON can hold are accepted | Run time. From the `@Ws` handler it fails the request and goes to the error handler. From an event method or `socket.send` the socket is closed with `1011` |
| <span id="CHO_WEB_INVALID_SSE_RESULT">`CHO_WEB_INVALID_SSE_RESULT`</span> | An `@Sse` handler returned what is neither an async iterable nor a `Response` | Run time |
| <span id="CHO_WEB_INVALID_STATUS">`CHO_WEB_INVALID_STATUS`</span> | `new HttpError(status)` is given a status that is not a whole number from 400 to 599 | Run time, thrown by the constructor |
| <span id="CHO_WEB_INVALID_TARGET">`CHO_WEB_INVALID_TARGET`</span> | An HTTP method decorator or a socket decorator is on a static, private or symbol-named method | Decoration |
| <span id="CHO_WEB_NO_SERVER">`CHO_WEB_NO_SERVER`</span> | `serve` is called on a runtime it has no server for. It serves on Deno, Node.js and Bun | Start. On another runtime, give `app.handler` to the entry point of the runtime |
| <span id="CHO_WEB_NO_URL_PATTERN">`CHO_WEB_NO_URL_PATTERN`</span> | The built-in router needs the URL Pattern API (`URLPattern`), and the runtime does not have it | Create, with the default linker. Another linker, such as `HonoLinker`, does not need it |
| <span id="CHO_WEB_UNKNOWN_PARAM">`CHO_WEB_UNKNOWN_PARAM`</span> | `Param("x")` in `@Args` names a parameter that is not in the path of its route | Create |

## @chojs/command {#chojs-command}

Command-line applications. `ChoCommand.create` is synchronous, so it throws. [Report failures and exit codes](/command/errors)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_COMMAND_AMBIGUOUS_CLASS">`CHO_COMMAND_AMBIGUOUS_CLASS`</span> | A middleware class or an error handler class is exported by several imports of the module that uses it | Create |
| <span id="CHO_COMMAND_DUPLICATE_ACTION">`CHO_COMMAND_DUPLICATE_ACTION`</span> | Two `@Action` methods have the same name, or one controller with an action is declared by two modules | Create |
| <span id="CHO_COMMAND_DUPLICATE_DECORATOR">`CHO_COMMAND_DUPLICATE_DECORATOR`</span> | A method has a second `@Main` or `@Action` | Decoration |
| <span id="CHO_COMMAND_DUPLICATE_MAIN">`CHO_COMMAND_DUPLICATE_MAIN`</span> | The application has more than one `@Main` method | Create |
| <span id="CHO_COMMAND_INVALID_ARGUMENT">`CHO_COMMAND_INVALID_ARGUMENT`</span> | The name of an `@Action` is empty, is not a string, contains whitespace or starts with `-`. Or the text of `@Help` is empty or is not a string | Decoration |
| <span id="CHO_COMMAND_INVALID_FLAGS">`CHO_COMMAND_INVALID_FLAGS`</span> | The flags of `@Main` or `@Action` are not an object, `boolean`, `string`, `collect` or `negatable` is not an array of flag names, or `alias`, `default` or `describe` is not an object | Decoration |
| <span id="CHO_COMMAND_INVALID_METHOD">`CHO_COMMAND_INVALID_METHOD`</span> | The controller instance has no function under the name of the command method: something replaced it | Run time. Without an error handler, `run()` prints `Error:` with the message and resolves to `1` |
| <span id="CHO_COMMAND_INVALID_TARGET">`CHO_COMMAND_INVALID_TARGET`</span> | `@Main` or `@Action` is on a static, private or symbol-named method | Decoration |
| <span id="CHO_COMMAND_MIXED_COMMANDS">`CHO_COMMAND_MIXED_COMMANDS`</span> | The application has both a `@Main` method and `@Action` methods | Create |
| <span id="CHO_COMMAND_NOT_VISIBLE">`CHO_COMMAND_NOT_VISIBLE`</span> | A middleware class or an error handler class is not provided in the module that uses it, and no import of that module exports it. For the `onError` option, the module is the root | Create |
| <span id="CHO_COMMAND_NO_COMMANDS">`CHO_COMMAND_NO_COMMANDS`</span> | No controller of the application has a `@Main` or `@Action` method | Create |
| <span id="CHO_COMMAND_RESERVED_FLAG">`CHO_COMMAND_RESERVED_FLAG`</span> | A command declares the flag `help` or `version`, which the application keeps for itself | Decoration |

An unknown action is not an error. `run()` prints a message and resolves to `1`. Nothing is thrown, and it has no code.

## @chojs/message {#chojs-message}

Message consumers, contracts and the typed client. [Decide whether a failed delivery is settled](/message/error-handling)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_MESSAGE_CLOSED">`CHO_MESSAGE_CLOSED`</span> | `app.start()` or `app.handle()` is called after `app.close()` | Rejects `app.start()` and `app.handle()` |
| <span id="CHO_MESSAGE_CREATE_FAILED">`CHO_MESSAGE_CREATE_FAILED`</span> | A middleware class or an error handler class could not be created. The error of the injector is the `cause` | Create |
| <span id="CHO_MESSAGE_DUPLICATE_DECORATOR">`CHO_MESSAGE_DUPLICATE_DECORATOR`</span> | A method has a second `@Subscribe`, a second `@Args` or a second `@Doc`, or `@Args` is on the handler of a contract. A class has a second `@Doc` | Decoration |
| <span id="CHO_MESSAGE_DUPLICATE_TOPIC">`CHO_MESSAGE_DUPLICATE_TOPIC`</span> | Two handlers have the same complete topic | Create |
| <span id="CHO_MESSAGE_INVALID_ARGUMENT">`CHO_MESSAGE_INVALID_ARGUMENT`</span> | An argument of `@Args` is not a function. Or `Value`, `Key` or `Header` is given a key or a validator it does not take. Or `validate()` is given options that are not an object, or an `onInvalid` that is not a function | Decoration |
| <span id="CHO_MESSAGE_INVALID_CLIENT">`CHO_MESSAGE_INVALID_CLIENT`</span> | `new ChoMessageClient()` is given what is not a sender, or options that are not valid. Or a `timeout` is not a number of milliseconds above 0. Or `localSender()` is given what is not an application | Call: the constructor and `localSender()` throw. A wrong `timeout` of one request rejects `client.request()` |
| <span id="CHO_MESSAGE_INVALID_CONTRACT">`CHO_MESSAGE_INVALID_CONTRACT`</span> | `contract()` is given options that are not an object, or a `request` or `reply` that is not a validator. Or the client is given what is not a contract | Decoration for `contract()`. Run time for the client: rejects `client.publish()` and `client.request()` |
| <span id="CHO_MESSAGE_INVALID_INJECTOR">`CHO_MESSAGE_INVALID_INJECTOR`</span> | `ChoMessage.from` is given what is not an injector | Create |
| <span id="CHO_MESSAGE_INVALID_MESSAGE">`CHO_MESSAGE_INVALID_MESSAGE`</span> | An argument of a validated handler is not valid, or its value is not JSON, and `onInvalid` did not settle the message. What a `parse` method threw is the `cause` | Run time. The Kafka and JetStream adapters do not deliver such a message again |
| <span id="CHO_MESSAGE_INVALID_OPTION">`CHO_MESSAGE_INVALID_OPTION`</span> | An option of the message `@Doc` has a value it cannot have: a handler option on a class, an `operationId` that is not a string, a `reply` that is not an object, a `schema` that is not a validator. Or `@Doc` gives a reply schema to the handler of a contract that has one | Decoration. Create for the reply schema of a contract handler |
| <span id="CHO_MESSAGE_INVALID_REPLY">`CHO_MESSAGE_INVALID_REPLY`</span> | What a handler returned cannot be a reply: it is not bytes, a string or a value JSON can hold. Or `new ChoMessageReply()` is given headers that are not strings, a header with no name, or another reply as its value | Run time |
| <span id="CHO_MESSAGE_INVALID_REPLY_ERROR">`CHO_MESSAGE_INVALID_REPLY_ERROR`</span> | `new ReplyError()` is given a code that is not a whole number of 1 or more, or a description or options of the wrong type | Run time, thrown by the constructor |
| <span id="CHO_MESSAGE_INVALID_TARGET">`CHO_MESSAGE_INVALID_TARGET`</span> | `@Subscribe` is on a static, private or symbol-named method | Decoration |
| <span id="CHO_MESSAGE_INVALID_TOPIC">`CHO_MESSAGE_INVALID_TOPIC`</span> | A topic is not a string, or it breaks a rule of the topic syntax: a wildcard, a character other than letters, digits, `_` and `-` in a segment, a leading or trailing `.`, an empty segment. Or a handler has no topic at any level, or the topic of a contract is missing | Decoration for `@Subscribe` and `contract()`. Create for the prefix, for the topic of a module or a controller, and for the complete topic |
| <span id="CHO_MESSAGE_INVALID_VALUE">`CHO_MESSAGE_INVALID_VALUE`</span> | The value of a delivery is neither bytes nor a string. Or the client is given a value JSON cannot hold | Run time. Rejects `app.handle()`, `client.publish()` and `client.request()` |
| <span id="CHO_MESSAGE_NO_LINKER">`CHO_MESSAGE_NO_LINKER`</span> | `app.start()` is called on an application that was created without a linker | Start |
| <span id="CHO_MESSAGE_NO_REPLIES">`CHO_MESSAGE_NO_REPLIES`</span> | `client.request()` is called on a sender whose broker has no replies, such as the Kafka sender | Run time. Rejects `client.request()` |
| <span id="CHO_MESSAGE_NO_RESPONDERS">`CHO_MESSAGE_NO_RESPONDERS`</span> | Nobody listens to the topic of a request. The error of the client library is the `cause` | Run time. Rejects `client.request()`. The sender of the adapter makes it |
| <span id="CHO_MESSAGE_REQUEST_TIMEOUT">`CHO_MESSAGE_REQUEST_TIMEOUT`</span> | No answer to a request came in time | Run time. Rejects `client.request()`. The sender of the adapter makes it |
| <span id="CHO_MESSAGE_UNEXPECTED_REPLY">`CHO_MESSAGE_UNEXPECTED_REPLY`</span> | The reply to a request is not JSON, or the reply validator of the contract refused it | Run time. Rejects `client.request()` |
| <span id="CHO_MESSAGE_UNKNOWN_TOPIC">`CHO_MESSAGE_UNKNOWN_TOPIC`</span> | `app.handle()` is called for a topic that has no handler | Rejects `app.handle()` |

## @chojs/openapi {#chojs-openapi}

`openApi` makes the document when it is called, so it throws what `openApiDocument` throws. A route that is not valid or is taken has the code of `app.mount`: [`CHO_WEB_INVALID_ROUTE`](#CHO_WEB_INVALID_ROUTE) or [`CHO_WEB_DUPLICATE_ROUTE`](#CHO_WEB_DUPLICATE_ROUTE). [Publish an OpenAPI document](/web/openapi)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_OPENAPI_DUPLICATE_OPERATION_ID">`CHO_OPENAPI_DUPLICATE_OPERATION_ID`</span> | Two operations have the same `operationId` | Call: `openApiDocument`, `openApi` |
| <span id="CHO_OPENAPI_INVALID_OPTION">`CHO_OPENAPI_INVALID_OPTION`</span> | There are no options, or `info` has no title or no version. For `docsPage`, there is no `url` | Call: `openApiDocument`, `openApi`, `docsPage` |
| <span id="CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME">`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`</span> | The `security` of a `@Doc`, or the `security` option, names a scheme that is not in `securitySchemes` | Call: `openApiDocument`, `openApi` |
| <span id="CHO_OPENAPI_UNKNOWN_UI">`CHO_OPENAPI_UNKNOWN_UI`</span> | `ui` is not `"redoc"`, `"scalar"`, `"swagger"` or a function that returns the HTML. `openApi` also accepts `false` | Call: `openApi`, `docsPage` |

## @chojs/asyncapi {#chojs-asyncapi}

`asyncApi` makes the document when it is called, so it throws what `asyncApiDocument` throws. A mistake in a message `@Doc` is [`CHO_MESSAGE_INVALID_OPTION`](#CHO_MESSAGE_INVALID_OPTION). [Publish AsyncAPI documentation for message consumers](/message/asyncapi)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_ASYNCAPI_DUPLICATE_OPERATION_ID">`CHO_ASYNCAPI_DUPLICATE_OPERATION_ID`</span> | Two operations have the same id | Call: `asyncApiDocument`, `asyncApi` |
| <span id="CHO_ASYNCAPI_INVALID_OPTION">`CHO_ASYNCAPI_INVALID_OPTION`</span> | An argument or an option is not what it must be. `asyncApiDocument`: the first argument is not a message application, there are no options, `info` has no title or no version, `servers` is not an object of servers with a `host` and a `protocol`, `sends` is not an object of contracts. `asyncApi`: the first argument is not a web application, or `ui` is neither a function nor `false`. `docsPage`: the first argument is not an AsyncAPI document, or `title` or `url` is not a string | Call: `asyncApiDocument`, `asyncApi`, `docsPage` |

## @chojs/dev {#chojs-dev}

The development tools throw when they are called. An application whose dependencies cannot be linked throws nothing: its error is in `graph.error`. Invalid metadata has the code of the core, and a route of `devRoutes` that is not valid or is taken has the code of `app.mount`. [Inspect an application](/advanced/inspect-application)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_DEV_INVALID_OPTION">`CHO_DEV_INVALID_OPTION`</span> | The options or a rule of a filter are not what they must be: `title` or `assets` is not a string, `types` or `kinds` is not an array or names a value that does not exist, `search` is not a string, `around` is not the id of a node, `depth` is not a whole number of 0 or more | Call: every function that takes options or a filter |
| <span id="CHO_DEV_INVALID_TARGET">`CHO_DEV_INVALID_TARGET`</span> | The target is not a root module class, an injector, an application or a graph made by `inspect` | Call: every function of the package |
| <span id="CHO_DEV_UNKNOWN_NODE">`CHO_DEV_UNKNOWN_NODE`</span> | `around` names a node that the graph does not have | Call: `filterGraph`, and `toMermaid`, `toDot` with a filter |

## @chojs/prompt {#chojs-prompt}

Questions on a terminal. [Ask questions in a terminal](/command/prompts)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_PROMPT_BUSY">`CHO_PROMPT_BUSY`</span> | A question is asked while another one is open | Run time. Rejects the question |
| <span id="CHO_PROMPT_CANCELLED">`CHO_PROMPT_CANCELLED`</span> | The question was cancelled with Ctrl+C, or with Ctrl+D on an empty text | Run time. Rejects the question |
| <span id="CHO_PROMPT_INVALID_OPTION">`CHO_PROMPT_INVALID_OPTION`</span> | An option of a question is not what it must be: the options are not an object, `message` is empty or is not a text, `choices` is empty or is not a list, a choice is not an object with a `value`, two choices have one value, or the `default` of `select` is not the value of a choice | Run time. Thrown, not rejected, when the question is asked and before anything is drawn |
| <span id="CHO_PROMPT_NO_TERMINAL">`CHO_PROMPT_NO_TERMINAL`</span> | The terminal is not interactive, so nobody can answer | Run time. Rejects the question |

## @chojs/vendor-cho {#chojs-vendor-cho}

The built-in HTTP middlewares. A request a middleware refuses is a `Response`, not an error. [Built-in middleware (`@chojs/vendor-cho`)](/adapters/middlewares)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_VENDOR_BODY_TOO_LARGE">`CHO_VENDOR_BODY_TOO_LARGE`</span> | A body that `bodyLimit` counts while it is read passed `maxSize` | Run time. The read of the body in the handler fails with it. It is never the outcome of the request: `bodyLimit` answers with its refusal, `413` by default |
| <span id="CHO_VENDOR_INVALID_OPTION">`CHO_VENDOR_INVALID_OPTION`</span> | An option of `cors`, `bodyLimit`, `secureHeaders`, `timeout`, `basicAuth`, `bearerAuth` or `compress` fails its check | Decoration: when the middleware is made, where the application is declared |

## @chojs/vendor-hono {#chojs-vendor-hono}

The Hono adapter. The error of Hono for a route mounted too late, and what a Hono middleware throws, stay what they are. [Serve chō routes with Hono](/adapters/hono)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_HONO_ALREADY_LINKED">`CHO_HONO_ALREADY_LINKED`</span> | One `HonoLinker` is given to a second application | Create |
| <span id="CHO_HONO_WRONG_ADAPTER">`CHO_HONO_WRONG_ADAPTER`</span> | A middleware made by `fromHono()` runs in an application that was not created with a `HonoLinker` | Run time |

## @chojs/vendor-fastify {#chojs-vendor-fastify}

The Fastify adapter. [Serve chō routes with Fastify](/adapters/fastify)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_FASTIFY_ALREADY_LINKED">`CHO_FASTIFY_ALREADY_LINKED`</span> | One `FastifyLinker` is given to a second application | Create |
| <span id="CHO_FASTIFY_HOOK_FAILED">`CHO_FASTIFY_HOOK_FAILED`</span> | A hook wrapped by `fromFastify()` threw or rejected with no error value | Run time |
| <span id="CHO_FASTIFY_MOUNT_TOO_LATE">`CHO_FASTIFY_MOUNT_TOO_LATE`</span> | `app.mount` is called after the Fastify application is ready: after `listen()`, `ready()` or the first request | Call: `app.mount` |
| <span id="CHO_FASTIFY_NO_SOCKET">`CHO_FASTIFY_NO_SOCKET`</span> | A route upgrades its request to a WebSocket (`@Ws`), and this adapter does not upgrade connections | Create. Call: `app.mount` |
| <span id="CHO_FASTIFY_WRONG_ADAPTER">`CHO_FASTIFY_WRONG_ADAPTER`</span> | A middleware made by `fromFastify()` runs in an application that was not created with a `FastifyLinker` | Run time |

## @chojs/vendor-kafka {#chojs-vendor-kafka}

The Kafka adapter. An error of the client library that is not one of these reaches `onFatal` as it is, without a code. [Consume inventory events from Kafka](/message/kafka)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_KAFKA_ALREADY_LINKED">`CHO_KAFKA_ALREADY_LINKED`</span> | One `KafkaLinker` is given to a second application | Create |
| <span id="CHO_KAFKA_CONSUME_FAILED">`CHO_KAFKA_CONSUME_FAILED`</span> | The stream of messages ended, and the consumer could not subscribe to the topics again. The original error is the `cause` | Run time. The consumer stops and the error reaches `onFatal` |
| <span id="CHO_KAFKA_DEAD_LETTER_FAILED">`CHO_KAFKA_DEAD_LETTER_FAILED`</span> | A dead message could not be sent to the dead-letter topic. The offset is not committed | Run time. The consumer stops and the error reaches `onFatal` |
| <span id="CHO_KAFKA_INVALID_DEAD_LETTER">`CHO_KAFKA_INVALID_DEAD_LETTER`</span> | The dead-letter topic of a topic is the topic itself | Create |
| <span id="CHO_KAFKA_INVALID_OPTION">`CHO_KAFKA_INVALID_OPTION`</span> | An option of `KafkaLinker` is missing or wrong, for example no `brokers` | Call: `new KafkaLinker()` |
| <span id="CHO_KAFKA_INVALID_TOPIC">`CHO_KAFKA_INVALID_TOPIC`</span> | A topic is longer than the 249 characters Kafka accepts | Create |
| <span id="CHO_KAFKA_NO_DEAD_LETTER">`CHO_KAFKA_NO_DEAD_LETTER`</span> | A message failed every attempt, and there is no `deadLetter` option. The offset is not committed. The error of the handler is the `cause` | Run time. The consumer stops and the error reaches `onFatal` |
| <span id="CHO_KAFKA_NOT_LINKED">`CHO_KAFKA_NOT_LINKED`</span> | `linker.sender` is used before the application was created: there is no producer yet | Run time. Rejects the publish |

## @chojs/vendor-nats {#chojs-vendor-nats}

The NATS adapter, for Core NATS and JetStream. An error of the `connect` option rejects `app.start()` as it is, without a code. [Ask a service for a reply over NATS](/message/nats) · [Deliver inventory events with NATS JetStream](/message/jetstream)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_NATS_ALREADY_LINKED">`CHO_NATS_ALREADY_LINKED`</span> | One `NatsLinker` is given to a second application | Create |
| <span id="CHO_NATS_CONNECTION_CLOSED">`CHO_NATS_CONNECTION_CLOSED`</span> | The connection to NATS closed, and the client does not connect again. The application receives no more messages | Run time. The error reaches `onFatal` |
| <span id="CHO_NATS_CONSUMER_FAILED">`CHO_NATS_CONSUMER_FAILED`</span> | A JetStream consumer could not be made. The error of the client is the `cause` | Start |
| <span id="CHO_NATS_DEAD_LETTER_FAILED">`CHO_NATS_DEAD_LETTER_FAILED`</span> | A dead message could not be published to its dead-letter subject. The message is delivered again | Run time. It is logged to `cho:nats`, and it stops nothing |
| <span id="CHO_NATS_DUPLICATE_CONSUMER">`CHO_NATS_DUPLICATE_CONSUMER`</span> | Two topics give the same durable consumer name. A `.` of a topic becomes a `_` of the name, so `a.b_c` and `a_b.c` collide | Start |
| <span id="CHO_NATS_INVALID_CONNECTION">`CHO_NATS_INVALID_CONNECTION`</span> | The `connect` option did not resolve to a NATS connection | Start |
| <span id="CHO_NATS_INVALID_DEAD_LETTER">`CHO_NATS_INVALID_DEAD_LETTER`</span> | The dead-letter subject of a topic is the topic itself | Create |
| <span id="CHO_NATS_INVALID_JETSTREAM">`CHO_NATS_INVALID_JETSTREAM`</span> | The `client` option of `jetstream` did not return a JetStream client | Start |
| <span id="CHO_NATS_INVALID_OPTION">`CHO_NATS_INVALID_OPTION`</span> | An option of `NatsLinker` is missing or wrong, for example no `queue` | Call: `new NatsLinker()` |
| <span id="CHO_NATS_NOT_STARTED">`CHO_NATS_NOT_STARTED`</span> | `app.linked.instance` is read before `app.start()` resolved, or `linker.sender` is used before `app.start()` was called | Run time. Reading `instance` throws. The sender rejects |
| <span id="CHO_NATS_REPLY_FAILED">`CHO_NATS_REPLY_FAILED`</span> | A reply could not be sent to the requester, for example because it is larger than the server accepts. The error of the client is the `cause` | Run time. It is logged and given to `errorReply`, so the requester gets an error reply |
| <span id="CHO_NATS_STREAM_NOT_FOUND">`CHO_NATS_STREAM_NOT_FOUND`</span> | A stream named in `jetstream.streams` cannot be read, or JetStream cannot be reached. The adapter does not create streams | Start |
| <span id="CHO_NATS_SUBSCRIPTION_FAILED">`CHO_NATS_SUBSCRIPTION_FAILED`</span> | A subscription or a JetStream consumer failed, or ended by itself | Run time. The application stops receiving and the error reaches `onFatal` |

## @chojs/cli {#chojs-cli}

The `cho` tool prints an error as `Error:` followed by the message, and exits with `1`. It does not print the code: the code is what the tool matches inside, and what its specification names. A question that was cancelled ([`CHO_PROMPT_CANCELLED`](#CHO_PROMPT_CANCELLED)) prints `Cancelled.` and exits with `130`. [Create a workspace with the chō CLI](/guide/create-workspace) · [Add and run workspace projects](/guide/workspace-projects)

| Code | What went wrong | When it is thrown |
| --- | --- | --- |
| <span id="CHO_CLI_INVALID_CONFIG">`CHO_CLI_INVALID_CONFIG`</span> | `cho.json` is not JSON, has a field that is unknown or wrong, or names an entry that is not a file. The message names the field | `cho add`, `cho serve`, `cho generate` |
| <span id="CHO_CLI_INVALID_MANIFEST">`CHO_CLI_INVALID_MANIFEST`</span> | The `package.json` of the workspace root is missing, is not JSON, or has no `name` or `workspaces` the tool can use | `cho add` |
| <span id="CHO_CLI_INVALID_NAME">`CHO_CLI_INVALID_NAME`</span> | The name of a workspace, a project or a generated part does not follow its rule | `cho new`, `cho add`, `cho generate` |
| <span id="CHO_CLI_INVALID_OPTION">`CHO_CLI_INVALID_OPTION`</span> | A flag the command does not have, a value that is not one of the choices of its flag, one word too many, or a `--path` that is not a folder of the project | Every command, when it reads its arguments |
| <span id="CHO_CLI_NO_WORKSPACE">`CHO_CLI_NO_WORKSPACE`</span> | There is no `cho.json` in the current folder or in a folder above it | `cho add`, `cho serve`, `cho generate` |
| <span id="CHO_CLI_NOT_AN_APPLICATION">`CHO_CLI_NOT_AN_APPLICATION`</span> | The project is a library: it does not run, and no part is generated in it | `cho serve`, `cho generate` |
| <span id="CHO_CLI_NOT_INSTALLED">`CHO_CLI_NOT_INSTALLED`</span> | The workspace has a `package.json` and no `node_modules`: the packages are not installed | `cho serve` |
| <span id="CHO_CLI_NOT_STARTED">`CHO_CLI_NOT_STARTED`</span> | The program of the runtime could not be started, usually because it is not installed | `cho serve` |
| <span id="CHO_CLI_PROJECT_EXISTS">`CHO_CLI_PROJECT_EXISTS`</span> | The workspace already has a project of that name | `cho add` |
| <span id="CHO_CLI_TARGET_EXISTS">`CHO_CLI_TARGET_EXISTS`</span> | A folder or a file to create exists already: the folder of a workspace or of a project, the file of a part. Nothing is written | `cho new`, `cho add`, `cho generate` |
| <span id="CHO_CLI_UNKNOWN_PROJECT">`CHO_CLI_UNKNOWN_PROJECT`</span> | The workspace has no project of that name, or no name was given and nothing says which project is meant | `cho serve`, `cho generate` |
| <span id="CHO_CLI_WRITE_FAILED">`CHO_CLI_WRITE_FAILED`</span> | A file could not be written. The `cause` says why. What was written before it is undone | `cho new`, `cho add`, `cho generate` |
