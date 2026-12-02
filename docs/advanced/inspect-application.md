---
description: List the endpoints of a chō application and draw its modules and dependencies with @chojs/dev, without starting it.
---

# Inspect an application

`@chojs/dev` lists the handlers an application exposes and shows how its modules and dependencies are connected. Give it the root module: it reads the decorator metadata without starting the application or calling a provider factory.

The samples on this page import `Library` and `createApp` from the `app.ts` of [Build a writable book catalog](/web/example). The `app.ts` of [Serve a book as JSON](/web/quick-start) exports the same two names and works too, with one route and no provider. Save each sample beside `app.ts`.

## Install the development tools

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

## List the endpoints

Save this file as `inspect.ts`.

```ts
import { endpoints, printEndpoints } from "@chojs/dev";
import { createApp, Library } from "./app.ts";

printEndpoints(Library);

const app = await createApp();
try {
  printEndpoints(app, { types: ["http"] });
  for (const endpoint of endpoints(app)) {
    console.log(endpoint.type, endpoint.method, endpoint.path, endpoint.handler);
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
HTTP
POST  /books      Books.create  Library  middleware
GET   /books/:id  Books.find    Library  middleware
HTTP
POST  /api/books      Books.create  Library  middleware
GET   /api/books/:id  Books.find    Library  middleware
http POST /api/books create
http GET /api/books/:id find
```

Each line has what is reached, the method that handles it, its module, and the names of the middleware that run for it. Here `middleware` is the name of the function `validate()` returns.

The first table is read from the root module alone, so nothing is created. The second is read from the application, which adds what only it knows: the `api` prefix, and for a web application the routes already added with `app.mount`. A web or a message application can be given. For a command-line application, give the root module.

| Function | Gives |
| --- | --- |
| `printEndpoints(target, options?)` | The table, written with `console.log` |
| `formatEndpoints(target, options?)` | The table, as a string |
| `endpoints(target)` | The endpoints as records of type `ChoDevEndpoint` |

The one option is `types`: the endpoint types to show, among `"http"`, `"sse"`, `"ws"`, `"message"` and `"command"`.

## Trace a dependency

Save this file as `graph.ts` and run it like `inspect.ts`.

```ts
import { filterGraph, inspect, toMermaid } from "@chojs/dev";
import { Library } from "./app.ts";

const graph = inspect(Library);
if (graph.error) console.error(graph.error.code, graph.error.message);

for (const edge of graph.edges) {
  console.log(edge.kind + ": " + edge.from + " -> " + edge.to);
}

const controller = graph.nodes.find((node) => node.kind === "controller");
if (controller) {
  const nearby = filterGraph(graph, { around: controller.id, depth: 1 });
  console.log(toMermaid(nearby));
}
```

```text
injects: Library/Books -> Library/Catalog
flowchart LR
  subgraph n0["Library"]
    n1["Catalog"]
    n2(["Books"])
    n3[/"POST /books"/]
    n4[/"GET /books/:id"/]
  end
  n2 --> n1
  n2 --- n3
  n2 --- n4
```

The first line is the one dependency of the catalog: the controller `Books` injects the provider `Catalog`, both declared in `Library`. The rest is Mermaid source for the controller and what is one step from it. Paste it into a Markdown file on GitHub, or into any Mermaid viewer, to see the drawing.

`inspect` takes a `ChoDevTarget` (a root module, an injector, a web or message application, or an existing graph) and returns a serializable `ChoDevGraph`. The graph holds the root ID, the nodes, the edges and an optional diagnostic in `error`. A missing or ambiguous dependency leaves a partial graph with a diagnostic: look for a node of kind `missing`, and follow its incoming edges to see who requested it. Invalid module metadata, including circular imports, throws before a graph is available.

`filterGraph` takes a `ChoDevFilter`. Combine `kinds` with a case-insensitive `search` for a name, a route, a topic or a command. For a neighborhood, give the ID of a node in `around`. The default `depth` is one step. A matching endpoint keeps its controller and its module for context. `toMermaid` and `toDot` accept the same filter and return diagram source for Mermaid or Graphviz.

| Model type | What to read |
| --- | --- |
| `ChoDevNode`, `ChoDevNodeKind` | Narrow by `kind`. Every node has an ID, a display name and an owning module |
| `ChoDevModule`, `ChoDevController` | Middleware names and the assigned error handler. A module also says whether it is the root |
| `ChoDevProvider`, `ChoDevMissing` | A declared token, or a dependency the graph could not resolve |
| `ChoDevEndpoint`, `ChoDevSocketEvent` | The handler and its path, topic or command. A socket endpoint also lists its handled events |
| `ChoDevEdge` | `from` and `to` of an `imports`, `exports` or `injects` relation |
| `ChoDevInjector`, `ChoDevApplication` | Structural interfaces for inspecting an existing injector or application |
| `ChoDevErrorCode` | The [codes of the package](/reference/error-codes#chojs-dev): an invalid target, an invalid option, an unknown node ID |

## Open the graph in a browser

`devRoutes` mounts an interactive page on a web application. Save this file as `dev.ts`. It is a second launcher, beside `main.ts`, for use on your machine.

```ts
import { devRoutes } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
devRoutes(app, { title: "Library application" });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-env --allow-net dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

It prints `Graph on http://127.0.0.1:3000/__cho`. Open that address for the diagram, or `/__cho/graph.json` for the graph as JSON. The page loads its drawing libraries from a CDN, so the browser needs the network. Stop the server with Ctrl+C.

::: warning Do not mount it in production
The page shows the modules, the providers and the routes of the application to whoever can reach the route. Keep `devRoutes` in a development launcher, or protect its two routes with authentication middleware in the `middlewares` option. When it is mounted with no `middlewares` and `NODE_ENV` is `production`, `devRoutes` writes a warning to `console.error` and mounts the routes all the same.
:::

Both routes sit outside the global prefix of the application: here `/__cho`, not `/api/__cho`. Set `route` to change their common base. No middleware of a module or a controller runs for them. They have only the `middlewares` of the options. The graph is read once, when `devRoutes` is called: it lists the routes mounted before the call, so call `openApi` first if its routes should appear.

For a standalone report, save the HTML string returned by `graphPage(Library, { title: "Library" })`. The page embeds the graph and loads the viewer libraries from a CDN. To host them yourself, set `assets` in `GraphPageOptions` or `DevRoutesOptions` to a directory that contains `cytoscape.min.js`, `elk.bundled.js` and `cytoscape-elk.js`. The exported `PAGE_VERSIONS` lists the versions the viewer uses.
