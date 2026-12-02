---
description: "Move a NestJS feature to chō one route at a time: controllers, providers, modules, the request pipeline and the transport."
---

# Migrate from NestJS to chō

Start with one public operation. Keep its URL, input, successful response and failure behavior fixed while moving the implementation. A domain service that already accepts ordinary values and returns ordinary values is a good first candidate. The controller, dependency declarations and process entry point are where most of the translation happens.

## Inventory the feature before the first port

Work in slices that can be routed independently. For a library, the first slice can be one read endpoint. Moving the entire `BooksModule` at once would also move writes, permissions and every consumer that depends on its providers.

- <label><input type="checkbox"> Pick the first operation, its owner and a routing switch that can send it back to the Nest application.</label>
- <label><input type="checkbox"> Capture a real success and each public failure. For HTTP record method, path, prefix, version, status, headers and body. For a message record the subject, exact bytes, headers, key, reply envelope and timeout.</label>
- <label><input type="checkbox"> Follow the handler's constructor dependencies to their declaring modules. Mark resources that must be shared, per-request data, dynamic configuration and initialization hooks.</label>
- <label><input type="checkbox"> List behavior attached outside the feature. Include global pipes, filters, guards, interceptors, serialization, middleware and host plugins.</label>
- <label><input type="checkbox"> Choose the runtime and adapter for this slice. Keep the existing store and upstream contracts accessible to both deployments during cutover.</label> [Set up a chō project](/guide/getting-started) · [Choose an HTTP adapter](/adapters/)

## Port a lookup without changing the caller

The existing NestJS endpoint returns `{"id":"42","shelf":"B2"}` for `GET /books/42`. For an unknown ID it returns HTTP 404 with `{"error":"Unknown book"}`. Both responses are part of the client contract.

```ts
import { Controller, Get, Injectable, Module, NotFoundException, Param } from "@nestjs/common";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller("books")
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  find(@Param("id") id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) throw new NotFoundException({ error: "Unknown book" });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}
```

In chō, the route declares its argument readers on the method. The controller declares its dependencies in constructor order. This works with standard TypeScript decorators and gives the injector the actual lookup keys at startup. The catalog method itself stays the same. [NestJS controllers](https://docs.nestjs.com/controllers) · [Configure decorators](/guide/decorators)

```ts
import {
  Args, ChoWeb, Controller, Get, Injectable, Module, Param,
} from "@chojs/web";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) return Response.json({ error: "Unknown book" }, { status: 404 });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

Read the changed declarations in the order a lookup uses them.

1. `providers: [Catalog]` registers the catalog class. The controller declares `dependencies: [Catalog]` so the injector passes the catalog instance to its constructor. TypeScript erases the parameter type at runtime.
2. `route: "books"` and `@Get(":id")` preserve the public path. `@Args(Param("id"))` moves the parameter reader onto the method. With several readers, list them in parameter order.
3. `shelf(id)` stays in the domain service. Returning an object from `find` yields the successful JSON response. The explicit `Response.json` supplies both the legacy failure body and status.
4. `createApp` exports a factory so the launcher and a local contract check can each create and close their own instance.

`ChoWeb.create` prepares an application with a Fetch handler. Pass a `Request` to `app.handler` directly, pass the application to `serve` in a server process, or export the handler as a Worker fetch entry point. If the old bootstrap sets a global prefix, supply `{ prefix: "api" }` at creation. For write endpoints, set a required `201` explicitly with `Response.json(value, { status: 201 })`. Nest's default POST status and chō's ordinary JSON result differ. [Set response status, body and headers](/web/responses) · [Run chō on your platform](/guide/runtimes)

## Move dependency bindings and lifetimes

Both frameworks organize features into modules with imports, providers and exports. Carry over the module that **owns** a service and export its token to the modules that consume it. chō uses a class or an explicitly shared token as the lookup key. Import the same token object on both sides. [NestJS modules](https://docs.nestjs.com/modules) · [Share providers across modules](/di/modules)

| Existing NestJS binding | chō declaration |
| --- | --- |
| Class provider | List the class in `providers`. Declare its constructor inputs with `@Injectable([A, B])` |
| `{ provide: T, useValue: value }` | `provider({ provide: T, factory: () => value })` |
| `useFactory` with `inject: [Config]` | `provider({ provide: T, deps: [Config], factory: config => makeClient(config) })` |
| `useExisting: Client` | Register `Client`, then alias it with `provider({ provide: T, deps: [Client], factory: client => client })` |
| `useClass: Client` | Construct the implementation in the token's factory, declaring its inputs in `deps`. Use an alias when both tokens should resolve to the same instance |
| Dynamic module such as `forRoot(options)` | Bind the settings token through `configure(Module, { providers: [...] })` and import the returned module constant |
| `exports: [SharedModule]`, re-exporting a whole imported module | Not supported: startup fails with `CHO_CORE_INVALID_EXPORT`. List the tokens instead, as in `exports: [Catalog]`. A module can re-export any token it imports |
| A string token, `@Inject("CONFIG")` | A string is not a token. Create one with `token<Config>("config")`, export it and import that object on both sides |
| `@Optional()` | Every dependency is required. Provide a default value for the token instead |
| `@Global()` module | No global scope. Import the module wherever its exports are injected |

Each chō injector caches one result per provider declaration. Move Nest request-scoped data, such as the current user, into the invocation's `ctx.state` and pass it to the service method. For a fresh object per operation, inject a factory function and call it at that boundary. Keep pools and shared clients injector-owned. [NestJS custom providers](https://docs.nestjs.com/fundamentals/custom-providers) · [Supply a value, class, alias or factory](/di/recipes/bindings) · [Share an instance or create one per operation](/di/recipes/lifetimes) · [Configure a library module for an application](/di/configured-modules)

### Port configuration and startup hooks

For a Nest `ConfigService` resolved in a database factory, introduce a settings token in the module that owns the connection. Read and validate the environment in the settings factory. List that token in the connection provider's `deps`. Its asynchronous factory can await the connection before returning it. Consumers now receive a ready connection. For a library configured by several callers, create the configured module once and import that same module constant wherever the instance must be shared. [Read configuration across runtimes](/guide/environment) · [Configure a library module for an application](/di/configured-modules)

Move the work of `onModuleInit` or `onApplicationBootstrap` to the boundary it depends on. Resource acquisition belongs in the owning provider's factory. A task that needs the whole initialized application belongs in the launcher after creation. A message consumer becomes ready after its `start()` resolves. For an injector-owned resource, implement disposal on the value returned by the factory. If the launcher owns the resource, close it there. [Nest lifecycle events](https://docs.nestjs.com/fundamentals/lifecycle-events) · [Dependency initialization and disposal](/di/lifecycle)

- <label><input type="checkbox"> Give interface and configuration values stable, shared token objects. Verify the order of `deps` and constructor dependencies.</label>
- <label><input type="checkbox"> Replace implicit or global provider visibility with explicit imports and exports. If two modules depend on each other, extract the shared dependency into a third module with one owner.</label>
- <label><input type="checkbox"> Move request-scoped fields into context or explicit arguments. Preserve any intentional transient behavior with a factory that creates a fresh value at the call site.</label> [Nest injection scopes](https://docs.nestjs.com/fundamentals/injection-scopes) · [Share an instance or create one per operation](/di/recipes/lifetimes)
- <label><input type="checkbox"> Identify who drains intake and who releases each pool, client or background job on startup failure and on shutdown.</label>

## Translate the request pipeline by behavior

| NestJS feature in the existing route | Where that behavior goes in chō |
| --- | --- |
| `@Body()`, `@Query()`, `@Param()` | Put readers in `@Args(...)` in method parameter order. For raw Fetch input, read `ctx.req` |
| DTO plus validation or transformation pipe | Put a schema on a reader and apply `@Middlewares(validate())`. The handler receives the schema output. Encode whitelist, coercion and unknown-field rules in the schema |
| Guard | Middleware can inspect the request and return a `401` or `403` response before calling `next()`. Put an authenticated principal in request state |
| Interceptor | Await `next()` in middleware to observe timing, headers or the downstream response. Map a specific public representation in the handler when returning JSON |
| Exception filter | Apply `@Catch` in the owning scope or set application `onError`. Return the status, headers and body your clients expect |
| Express/Fastify request or reply extensions | Use Fetch APIs for portable handlers. Choose a specific adapter and read `ctx.native` where the feature depends on a native plugin |

For example, replace a numeric query pipe with a schema on `Query("page", schema)`. Decide what an absent field means, whether `"02"` is valid, and what error body callers receive. chō's default validation response includes the argument source and normalized issues. Use `onInvalid` to preserve an existing response envelope. [Validate and transform input](/web/validation) · [Run middleware around a route](/web/middlewares) · [Translate route failures into HTTP responses](/web/error-handling)

### Carry a validation failure through the new pipeline

The NestJS pipe in this example accepts positive integer copy counts and rejects invalid input with HTTP 422 and a fixed JSON body. This chō endpoint preserves that behavior and the 201 creation status. Add the controller to the `controllers` list of the module that owns the feature.

```ts
import { Args, Body, Controller, Middlewares, Post, validate } from "@chojs/web";

const copies = {
  parse(value: unknown): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
      throw new Error("Expected a positive copy count");
    }
    return value;
  },
};

@Controller({ route: "shipments" })
class Shipments {
  @Post("")
  @Middlewares(validate({
    onInvalid: () => Response.json({ error: "Invalid copies" }, { status: 422 }),
  }))
  @Args(Body("copies", copies))
  receive(count: number) {
    return Response.json({ accepted: count }, { status: 201 });
  }
}
```

`@Args` selects the `copies` property of the JSON body. `validate()` applies the parser before calling `receive`. A string such as `"2"` fails the numeric check. The `onInvalid` response keeps the legacy error envelope. For `{"copies":2}`, the method receives the number and sets the success status explicitly. A `POST /shipments` with the body `{"copies":2}` answers `201 {"accepted":2}`, and with `{"copies":"2"}` it answers `422 {"error":"Invalid copies"}`. If the old DTO also rejected unknown properties, attach the validator to `Body(schema)` so it sees the whole object. [Validate and transform input](/web/validation)

- <label><input type="checkbox"> Reproduce the ordering of authentication, authorization and input parsing. Check which response wins when a request is both unauthorized and malformed.</label>
- <label><input type="checkbox"> Review automatic serialization, redirects, cookies, status codes and headers for each route. Set them explicitly wherever the old clients depend on them.</label>
- <label><input type="checkbox"> Place middleware needed for unmatched requests and preflight at the router level. A root module that only imports features does not wrap their routes.</label> [Built-in middleware (`@chojs/vendor-cho`)](/adapters/middlewares)

## Move the host and transport last

A Nest HTTP application typically boots through `NestFactory` on Node.js. chō offers Web, Command and Message entry points with a common module and DI model. Its four official runtimes are Node.js, Deno, Bun and Cloudflare Workers. Choose a compatible host per entry point. Fastify uses Node.js, while the Fetch-based built-in and Hono routers also serve Workers. At shutdown, drain the listener, then close the chō application so its injector can dispose of the resources it initialized. [Choose an HTTP adapter](/adapters/) · [Drain HTTP requests before releasing resources](/recipes/shutdown)

For a Nest event handler, port the domain work first and declare the new subscription with `@Subscribe`. For request/reply, define a shared contract and choose a transport that supports replies, such as Core NATS. Preserve the producer's actual subject, encoding, headers, acknowledgment policy and retry expectations. A chō typed contract uses JSON and does not imply compatibility with an existing Nest transport envelope. Kafka targets Node.js, with broker-tested compatibility on Deno and Bun. [Message contracts](/message/contracts) · [NATS](/message/nats) · [Kafka](/message/kafka)

### Translate Nest microservice patterns

| Existing boundary | chō equivalent | Compatibility decision |
| --- | --- | --- |
| `@EventPattern` and `ClientProxy.emit` | `@Subscribe` plus a publisher | Choose a literal topic. If the Nest pattern was an object, define how existing producers address it. Retain the event ID, key and payload format |
| `@MessagePattern` and `ClientProxy.send` | A shared `contract`, `@Subscribe(contract)` and `client.request` on Core NATS | Agree on a single JSON reply and public error codes. If the old handler streamed multiple Observable values, keep the old endpoint until the callers adopt another protocol |
| Native context or custom serializer | Read `ctx.native` in an adapter-specific boundary, or translate with a custom adapter | Capture a real old request and reply. Map headers, payload, correlation and status explicitly |
| Kafka request/reply or a transport without a bundled chō adapter | Keep a bridge, [write an adapter](/message/adapters) or move the caller and service together | chō's Kafka sender publishes events. A service needing a direct answer can use Core NATS |

Nest pairs event publication and request/response with different client APIs. A chō event handler may return a value even on a transport that discards it. Make the caller's expectation explicit before porting either side. [Nest microservices](https://docs.nestjs.com/microservices/basics) · [Compare delivery and reply support](/message/transports)

- <label><input type="checkbox"> Set the topic and deployment prefix on both ends. For a contract subscription enable `validate()` where the request schema must run.</label>
- <label><input type="checkbox"> Pick the group or durable name, replay position, concurrency and retry destination. Reusing a group can split work between old and new consumers. A new group can repeat side effects from retained history.</label>
- <label><input type="checkbox"> Exercise an old producer against the new consumer and, for requests, the old caller against both a successful and failed reply. Include no responder, timeout, duplicate and redelivery cases where the transport supports them.</label>
- <label><input type="checkbox"> Assign one owner to each side effect during cutover. For a hybrid HTTP and message application, share the injector with `ChoMessage.from(web.injector)` and drain the consumer before closing the web owner.</label> [Share a store between HTTP and messages](/message/with-web)

### Move scheduled work, CLI jobs and generated documentation

For an application that used a Nest standalone context for batch work, put argument parsing and exit status in a chō command controller. Keep its domain service callable from HTTP or messages. Register timers, cron or queue consumers with their actual scheduler and assign shutdown to that resource's owner. For existing Swagger clients, compare OpenAPI paths, operation IDs, request schemas and response schemas before publishing the replacement document. Use AsyncAPI for contracts on the message side. [How a command runs](/command/) · [Publish an OpenAPI document](/web/openapi) · [Publish AsyncAPI documentation for message consumers](/message/asyncapi)

## Hand off one route at a time

For the catalog example, compare the status, content type and JSON body for both `/books/42` and a missing ID. Include an unauthorized request and invalid input if the original route handles them. For writes, also compare side effects and headers such as `Location`. Route traffic to the migrated feature once its observable behavior matches, then move the next feature that imports the catalog. [Test an HTTP application in memory](/web/testing)

Save the chō lookup above as `library.ts`, in a project with `@chojs/web` installed, and this script beside it as `check.ts`. It checks the public result without opening a port. The same two expectations can be applied to responses from the running Nest endpoint.

```ts
import assert from "node:assert/strict";
import { createApp } from "./library.ts";

const app = await createApp();
try {
  for (const [id, status, body] of [
    ["42", 200, { id: "42", shelf: "B2" }],
    ["99", 404, { error: "Unknown book" }],
  ] as const) {
    const res = await app.handler(new Request("http://library/books/" + id));
    assert.equal(res.status, status);
    assert.match(res.headers.get("content-type") ?? "", /^application\/json\b/);
    assert.deepEqual(await res.json(), body);
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

The script prints nothing and exits with status 0 when both rows match. A mismatch ends it with an `AssertionError` that shows the expected and the actual value. On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without the flag, Deno stops and asks for the permission.

Each row checks one part of the existing HTTP contract. Passing a Fetch request exercises routing and serialization. Checking the status before parsing the body distinguishes a missing book from a successful JSON error payload. Closing in `finally` also releases initialized resources when a check fails.

### Cutover checklist

- <label><input type="checkbox"> Replace Nest testing-module overrides with `overrides` on the owning chō application's `create`. Compare public outputs and writes for the same fixtures.</label>
- <label><input type="checkbox"> Run the slice through its actual listener or broker. Confirm readiness, graceful shutdown and the behavior of an in-flight request or delivery.</label>
- <label><input type="checkbox"> Shift the selected route or consumer deliberately. Compare response codes, latency, retry counts and stored results with the baseline captured before the port.</label>
- <label><input type="checkbox"> Keep the Nest route or worker available for rollback. For a consumer, drain the active worker before restoring the old one and use a compatible checkpoint and payload format.</label>
- <label><input type="checkbox"> Remove the old registration, global hooks and unused Nest packages only after all callers have moved and the rollback window has closed. Retain decorator metadata settings while any remaining Nest code depends on them.</label>
