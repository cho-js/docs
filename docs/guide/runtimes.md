---
description: "What Deno, Node.js, Bun and Cloudflare Workers each need to run a chō application: versions, commands, TypeScript settings and entry points."
---

# Run chō on your platform

chō has four officially supported runtimes: **Deno, Node.js, Bun and Cloudflare Workers**. HTTP controllers use the same Fetch handler on all four. A server process opens a listener. Cloudflare calls the Worker's exported `fetch` handler. Choose the runtime for each entry point according to the adapters it uses.

| Platform | Version | Execute decorated TypeScript | Receive an HTTP request | Read CLI arguments |
| --- | --- | --- | --- | --- |
| Deno | 2 or later | `deno run` | `serve(app)` | `process.argv.slice(2)` |
| Node.js | 24 or later | `tsx` or compiled ESM | `serve(app)` or Fastify | `process.argv.slice(2)` |
| Bun | 1.3.4 or later | `bun run` | `serve(app)` | `process.argv.slice(2)` |
| Cloudflare Workers | Compatibility date `2025-09-01` in CI | Bundle with Wrangler | Export `{ fetch: app.handler }` | — |

## One entry point for three runtimes

[`serve`](/api/web-serve#symbol-serve) from `@chojs/web/serve` picks the server of the runtime: `Deno.serve` on Deno, `Bun.serve` on Bun and the `node:http` server on Node.js. The same `main.ts` therefore runs on the three.

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const server = await serve(app, { port: 3000 });
console.log("Library listening on http://localhost:" + server.port);
```

Here `app.ts` exports the root module `Library`, as the `app.ts` of [Serve a book as JSON](/web/quick-start) does. Pass the application to `serve`. It also accepts the handler alone, `serve(app.handler)`, but on Node.js and Bun a server started that way upgrades no connection to a [WebSocket](/web/websockets).

A command-line launcher is portable in the same way. Import `process` from `node:process`, which Deno, Node.js and Bun all provide, pass `process.argv.slice(2)` to `run` and give its result to `process.exit`. [Build a shelf-label CLI](/command/quick-start)

## Deno

Install the application package with `deno add jsr:@chojs/web`. Run a listener with:

```sh
deno run --allow-net --allow-env main.ts
```

`--allow-net` opens the port. `--allow-env` is for chō itself: it reads the debug variables `CHO_DEBUG` and `CHO_DEBUGLOG` when an application is created, and without the flag Deno stops in the terminal and asks for the permission. An application that opens no port, such as the in-memory quick starts or a command-line tool, runs with `deno run --allow-env`. Deno runs TypeScript decorators directly and needs no `tsconfig.json`. Type-check with `deno check main.ts`.

## Node.js

Use Node.js 24 or later and an ESM project (`"type": "module"` in `package.json`). Install with `npx jsr add @chojs/web` and run the TypeScript files with `tsx`:

```sh
npm install --save-dev tsx typescript @types/node
npx tsx main.ts
```

Node.js does not run TypeScript decorators, so `tsx` transforms them. It also supports the top-level `await` of the entry points on this site. To type-check, save the `tsconfig.json` that `cho new` writes for every project and run `npx tsc --noEmit`.

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Preserve",
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true,
    "types": ["node"]
  }
}
```

The files import each other with their `.ts` extension and nothing is compiled to a folder, which is what `allowImportingTsExtensions` and `noEmit` say. `types` names the Node.js types from `@types/node`. A new project leaves `experimentalDecorators` unset: chō is written for standard decorators, and accepts the legacy ones too. [Configure decorators](/guide/decorators)

On Node.js, `serve` bridges the native HTTP server to Fetch. With [Fastify](/adapters/fastify), the Fastify instance can listen directly. On a Node.js version without `URLPattern`, select the [Hono adapter](/adapters/hono) in place of the built-in router.

## Bun

Use Bun 1.3.4 or later, which provides `URLPattern` for the built-in router. Install with `bunx jsr add @chojs/web` and run `bun run main.ts`. Bun runs TypeScript decorators directly. When debugging differences between adapters, exercise `app.handler` in the same runtime you deploy.

## Cloudflare Workers

A Worker has no listener to open: export the application's handler as `fetch`, and Wrangler bundles the TypeScript. [Serve an HTTP application on Cloudflare Workers](/guide/cloudflare-workers) has a complete entry point, the Wrangler setup, bindings and the entry point that creates the application on the first request.

For support marks by package, WebSocket hosting details and version-specific exceptions, see [Runtime compatibility](/reference/compatibility).

## Developer tools

The [application inspector](/advanced/inspect-application) reads metadata on all four runtimes, including inside a Worker. The [workspace CLI](/guide/create-workspace) and [interactive questions](/command/prompts) run in a terminal on Deno, Node.js or Bun. When targeting Workers, create the project locally and use a [Worker fetch entry point](/guide/cloudflare-workers).

## Capabilities by runtime

| Capability | Node.js | Deno | Bun | Cloudflare Workers |
| --- | --- | --- | --- | --- |
| Built-in HTTP router, Hono, OpenAPI and dependency injection | Yes | Yes | Yes | Tested in `workerd` |
| `@chojs/message` local delivery through `app.handle` | Yes | Yes | Yes | Tested in `workerd` |
| Kafka producer and consumer | Native client runtime | Tested on 2.9 | Tested on 1.4 | — |
| NATS broker adapter | Yes | Yes | Yes | — |
| Fastify HTTP adapter | Yes | — | — | — |

Kafka uses the Node compatibility layers on Deno and Bun. For installation, Deno permissions and broker verification, follow [Consume inventory events from Kafka](/message/kafka). For NATS, supply the [transport for your runtime](/message/nats).

## Choose entry points per deployment

A service can expose HTTP from Cloudflare Workers and consume the same catalog's Kafka events from a Node.js, Bun or Deno process. Share the service code and contracts between deployments. Supply each deployment's connections and bindings in its own module configuration.
