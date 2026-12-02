# Share a store between HTTP and messages

An HTTP controller and a message subscriber can use the same inventory instance. Create the web application first and pass its injector to `ChoMessage.from`. An update made by the subscriber is then visible to the HTTP handler.

## Run both entry points in one process

Install `@chojs/web` and `@chojs/message`. Save the following as `main.ts` in your [configured project](/guide/getting-started).

<<< @/examples/shared/app.ts

1. `providers: [Inventory]` registers one inventory in `Library`. Both controllers name it in their constructor dependencies.
2. `ChoWeb.create(Library)` initializes that inventory. `ChoMessage.from(web.injector)` resolves the message controller against the same declaration.
3. `messages.handle` awaits the insertion of `copy-17`. The subsequent `web.handler` call reads that key from the shared set.
4. The inner `finally` closes message intake. The outer `finally` closes the web application that owns the shared instances.

::: code-group

```sh [Deno]
deno run main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

Expect `{"received":true}`. Repeating the same shipment key leaves the set unchanged. Using `ChoMessage.create(Library)` here would allocate another store. The web endpoint would then report `false`.

## Scope middleware to its transport

Keep HTTP and message controllers separate. In a module that declares both kinds, place transport-specific [`@Middlewares`](/api/message#symbol-Middlewares) and [`@Catch`](/api/message#symbol-Catch) on the controllers or methods. A module-level declaration is visible to both pipelines, whose contexts and results differ.

## Who owns the injector

Configure provider overrides on `ChoWeb.create`. `ChoMessage.from` borrows the injector and accepts its own prefix, linker and fallback error handler. Closing the consumer drains its deliveries and leaves the shared dependencies available to the owner.

With a real listener and a broker, stop accepting HTTP traffic and close the consumer before disposing the web application. Await both drains before closing shared storage. The example uses nested `finally` blocks so the owner also closes if consumer creation or processing fails.

## Check instance ownership

Deliver a shipment, request its status over HTTP and then close the message application. The HTTP owner should still have access to the same inventory. Close the web application last so the store remains available until both entry points finish using it.
