---
description: Run a chō HTTP application as a Cloudflare Worker, with a Wrangler project, a binding read by a provider and a lazy entry point.
---

# Serve an HTTP application on Cloudflare Workers

Cloudflare Workers is chō's fourth officially supported runtime alongside Node.js, Deno and Bun. A Worker receives a Fetch `Request` from the platform. Export `app.handler` as `fetch` and Cloudflare takes care of the listener. There is no `serve()` on a Worker. The built-in router and Hono both support this model.

## Create a Worker project

A Worker project is an npm project with Wrangler, Cloudflare's command-line tool, as a development dependency. Wrangler bundles the TypeScript entry point and runs it locally in `workerd`, the Workers runtime.

```sh
mkdir library-api
cd library-api
npm init -y
npm pkg set type=module
npm install --save-dev wrangler
npx jsr add @chojs/web
```

No `tsconfig.json` is needed to run the Worker.

## Connect a binding to a provider

Save this entry point as `src/index.ts`.

<<< @/examples/web/worker.ts

Save this as `wrangler.toml` at the root of the project. It names the entry point and supplies the binding.

```toml
name = "library-api"
main = "src/index.ts"
compatibility_date = "2025-09-01"
keep_names = true

[vars]
BRANCH = "central"
```

Start the Worker locally:

```sh
npx wrangler dev
```

In a second terminal, request the route:

```console
$ curl http://localhost:8787/branch
{"branch":"central"}
```

During `ChoWeb.create(Library)`, the injector constructs `BranchConfig`. Its `name` field reads the `BRANCH` binding, and the controller uses that value for each response. For work that should continue after returning a response, import `waitUntil` from `cloudflare:workers` and pass it the promise while handling the request. With Hono, the [native context](/adapters/hono#forward-worker-bindings) can also expose the bindings and execution context.

`keep_names` keeps class and function names during bundling, which preserves controller names in logs, diagnostics and generated OpenAPI tags. For chō debug configuration, pass the relevant environment values to [`setEnv`](/guide/environment#supply-worker-bindings-before-startup) from `@chojs/web` before creating the application. [Trace routing, injection and delivery](/reference/debugging)

## Create the application on the first request

A Worker does no I/O outside a request. The entry point above creates the application at module scope, which is right when every constructor and factory only computes values or reads bindings. If one of them opens a connection or performs other I/O, create the application inside the fetch handler and keep its promise.

This entry point does that for the `app.ts` of [Serve a book as JSON](/web/quick-start), saved as `src/app.ts`. Save it as `src/index.ts`.

```ts
import { createApp } from "./app.ts";

let ready: ReturnType<typeof createApp> | undefined;
export default {
  async fetch(request: Request) {
    ready ??= createApp().catch((error) => {
      ready = undefined;
      throw error;
    });
    return (await ready).handler(request);
  },
};
```

The first request creates the application. Concurrent requests share the initialization promise, and later requests in the same isolate reuse the application. If creation fails, the promise is cleared so that the next request tries again. With `npx wrangler dev` running, `curl http://localhost:8787/api/books/42` returns `{"id":"42","title":"The Odyssey"}`.

An isolate can be discarded at any time. Durable state that must outlive it belongs in an external binding or service.

## Run the example of the repository

The framework repository includes a larger Worker, its Wrangler configuration and TypeScript paths pointing to the local chō packages. From a clone of the [chō repository](https://github.com/cho-js/cho), run:

```sh
cd examples/worker
npx wrangler dev
```

In a second terminal, request the greeting. The controller reads the `name` query parameter and uses the greeting from its injected `Config` instance.

```console
$ curl 'http://localhost:8787/hello?name=Ada'
{"message":"Hello, Ada"}
```

Try `/hello?name=` for a `400` response. The example also schedules a visit counter update with `waitUntil`. After the work finishes, `GET /visits` shows the count in the current isolate. Use a persistent binding for a counter shared across isolates. [Example source and Wrangler configuration](https://github.com/cho-js/cho/tree/main/examples/worker)

## What runs in workerd

chō's dedicated CI job runs the core, web, message, built-in HTTP middleware, Hono and OpenAPI tests inside Cloudflare's `workerd` runtime. The suite uses compatibility date `2025-09-01`. The test harness enables `nodejs_compat` for Node assertions. Separate application and binding tests run without the flag, as does the Worker above.

On Workers, deliver messages locally with `app.handle`. Run Kafka and NATS broker connections in a Node.js, Deno or Bun process. The CLI, Fastify and process listeners such as [`serve()`](/api/web-serve#symbol-serve) are outside the Workers test suite. To reproduce the runtime checks from the chō checkout, run `tools/workerd/run.sh`. [Framework test harness](https://github.com/cho-js/cho/tree/main/tools/workerd)
