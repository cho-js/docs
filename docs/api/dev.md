---
outline: 2
description: "API reference of @chojs/dev: every export of the entry point, each with a usage example."
---

# @chojs/dev

Read an application without starting it: print its endpoints, draw its graph on a page, or write the graph as Mermaid or DOT. A root module class is enough, and nothing is created. [List endpoints, inspect dependencies and mount the graph viewer](/advanced/inspect-application) · [Browse all packages](/api/)

## ChoDevApplication {#symbol-ChoDevApplication}

An application, as far as it is read: its injector, and what only an
application knows: its global prefix and its routes.

```ts
export type ChoDevApplication = {
    readonly injector: ChoDevInjector;
    readonly graph?: unknown;
    readonly routes?: unknown;
};
```

**`injector`** The injector of the application.

**`graph`** The graph of the application: its prefix is read from it.

**`routes`** The routes of the application: the mounted ones are read from it.

### Usage {#ChoDevApplication-usage}

```ts
const app = await ChoWeb.create(AppModule, { prefix: "api" });
const target: ChoDevApplication = app;
printEndpoints(target); // the paths start with /api, and the mounted routes are listed
```

## ChoDevController {#symbol-ChoDevController}

A controller a module declares.

`NodeBase` is what every node has: its `id`, its `name` and its `module`.

```ts
export type ChoDevController = NodeBase & {
    kind: "controller";
    middlewares: string[];
    errorHandler: string | null;
};
```

**`id`** What identifies the node in its graph. It is readable, and the same from
one run to the next: `"AppModule"`, `"UsersModule/UsersService"`,
`"UsersModule/UsersController.list"`.

**`name`** The name to show: of the class, of the token, or of the endpoint.

**`module`** The id of the module that declares the node; of a module, its own.

**`kind`** The kind of the node.

**`middlewares`** The names of its middlewares (`@Middlewares`), in order.

**`errorHandler`** The name of its error handler (`@Catch`), or `null`.

### Usage {#ChoDevController-usage}

```ts
const controllers = inspect(AppModule).nodes.filter(
  (node): node is ChoDevController => node.kind === "controller",
);
for (const controller of controllers) {
  console.log(controller.id, controller.middlewares, controller.errorHandler);
}
```

## ChoDevEdge {#symbol-ChoDevEdge}

A relation between two nodes:

- `imports`: a module imports a module;
- `exports`: a module exports a declaration, its own or one it imports;
- `injects`: a declaration receives another one as a dependency.

What declares what is not an edge: it is the `module` of a node, and the
`controller` of an endpoint.

```ts
export type ChoDevEdge = {
    kind: "imports" | "exports" | "injects";
    from: string;
    to: string;
};
```

**`kind`** What the relation is.

**`from`** The id of the node the relation starts from.

**`to`** The id of the node it leads to.

### Usage {#ChoDevEdge-usage}

```ts
const { edges } = inspect(AppModule);
const imports = edges.filter((edge: ChoDevEdge) => edge.kind === "imports");
console.log(imports.map(({ from, to }) => `${from} imports ${to}`));
```

## ChoDevEndpoint {#symbol-ChoDevEndpoint}

An endpoint: a method of a controller that something outside the
application can reach. An HTTP route, a stream of events, a WebSocket, a
topic of messages or a command.

`NodeBase` is what every node has: its `id`, its `name` and its `module`.

```ts
export type ChoDevEndpoint = NodeBase & {
    kind: "endpoint";
    type: ChoDevEndpointType;
    controller: string | null;
    handler: string;
    method?: string;
    path?: string;
    topic?: string;
    command?: string;
    events?: ChoDevSocketEvent[];
    middlewares: string[];
    errorHandler: string | null;
    mounted: boolean;
};
```

**`id`** What identifies the node in its graph. It is readable, and the same from
one run to the next: `"AppModule"`, `"UsersModule/UsersService"`,
`"UsersModule/UsersController.list"`.

**`name`** The name to show: of the class, of the token, or of the endpoint.

**`module`** The id of the module that declares the node; of a module, its own.

**`kind`** The kind of the node.

**`type`** What the endpoint is.

**`controller`** The id of its controller; `null` for a route that was mounted on the
application (`app.mount`), which has none.

**`handler`** The name of the method on the controller; for a mounted route, the name
the route was given.

**`method`** The HTTP method, for `http`, `sse` and `ws`: `"GET"`.

**`path`** The whole path, for `http`, `sse` and `ws`: `"/users/:id"`.

**`topic`** The whole topic, for `message`: `"orders.created"`.

**`command`** The name of the command, for `command`; `"main"` for `@Main`.

**`events`** The events its controller handles, for `ws`.

**`middlewares`** The names of the middlewares that run for it, in order: those of its
module, of its controller and its own.

**`errorHandler`** The name of the error handler that covers it: its own, or that of its
controller, or that of its module; `null` when none does.

**`mounted`** Whether it is a route that was mounted on the application.

### Usage {#ChoDevEndpoint-usage}

```ts
const open: ChoDevEndpoint[] = endpoints(AppModule).filter(
  (endpoint) => endpoint.type === "http" && endpoint.middlewares.length === 0,
);
console.log(open.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
```

## ChoDevEndpointType {#symbol-ChoDevEndpointType}

What an endpoint is.

```ts
export type ChoDevEndpointType = "http" | "sse" | "ws" | "message" | "command";
```

### Usage {#ChoDevEndpointType-usage}

```ts
const types: ChoDevEndpointType[] = ["http", "sse", "ws"];
printEndpoints(AppModule, { types });
```

## ChoDevErrorCode {#symbol-ChoDevErrorCode}

The codes of the errors of `@chojs/dev`. Each is described in `specs.md`,
section 8.

A mistake the core finds for the package has a code of the core
(`ChoCoreErrorCode` of `@chojs/core`): an unknown option is
`CHO_CORE_UNKNOWN_OPTION`, and a target that is a class with no `@Module` is
`CHO_CORE_NOT_A_MODULE`.

```ts
export type ChoDevErrorCode = "CHO_DEV_INVALID_OPTION" | "CHO_DEV_INVALID_TARGET" | "CHO_DEV_UNKNOWN_NODE";
```

### Usage {#ChoDevErrorCode-usage}

```ts
import { isChoError } from "@chojs/web";

const unknown: ChoDevErrorCode = "CHO_DEV_UNKNOWN_NODE";
try {
  filterGraph(AppModule, { around: "UsersModule/NoSuchService" });
} catch (error) {
  if (!isChoError(error, unknown)) throw error;
  console.error(error.message);
}
```

## ChoDevFilter {#symbol-ChoDevFilter}

Which nodes of a model to keep. Every rule that is given must hold.

A node that is kept keeps its module, and an endpoint its controller. An
edge is kept when both its ends are.

```ts
export type ChoDevFilter = {
    kinds?: readonly (ChoDevNodeKind | ChoDevEndpointType)[];
    search?: string;
    around?: string;
    depth?: number;
};
```

**`kinds`** The kinds to keep: kinds of nodes, and types of endpoints (`"endpoint"`
keeps them all). Default: everything.

**`search`** A text to find, with no regard to case, in the name of a node, in its
path, its topic or its command, and in the name of its module. Default:
no search.

**`around`** The id of a node: only it, and what is near it, is kept.

**`depth`** How near, for `around`: the number of steps, along the edges and between
a controller and its endpoints. Default: `1`.

### Usage {#ChoDevFilter-usage}

```ts
const filter: ChoDevFilter = { kinds: ["module", "http"], search: "users" };
const part = filterGraph(AppModule, filter);
console.log(toMermaid(part));
```

## ChoDevGraph {#symbol-ChoDevGraph}

The model of an application.

```ts
export type ChoDevGraph = {
    root: string;
    nodes: ChoDevNode[];
    edges: ChoDevEdge[];
    error: {
        code: string;
        message: string;
    } | null;
};
```

**`root`** The id of the root module.

**`nodes`** The nodes: each module, the root first, followed by what it declares; a
controller is followed by its endpoints.

**`edges`** The relations between the nodes.

**`error`** What is wrong with the application, when its dependencies cannot be
linked: the code and the message of the error an injector would throw.
`null` for an application that is sound.

### Usage {#ChoDevGraph-usage}

```ts
const graph: ChoDevGraph = inspect(AppModule);
if (graph.error) {
  console.error(graph.error.code, graph.error.message);
}
await Deno.writeTextFile("graph.json", JSON.stringify(graph, null, 2));
```

## ChoDevInjector {#symbol-ChoDevInjector}

An injector, as far as it is read: its two graphs.

```ts
export type ChoDevInjector = {
    readonly meta: MetadataGraph;
    readonly graph: DependencyGraph;
};
```

**`meta`** The metadata graph.

**`graph`** The dependency graph.

### Usage {#ChoDevInjector-usage}

```ts
const app = await ChoWeb.create(AppModule);
const injector: ChoDevInjector = app.injector;
console.log(toMermaid(injector, { kinds: ["module"] }));
```

## ChoDevMissing {#symbol-ChoDevMissing}

What a module asks for and nothing gives: a dependency that is not in its
scope, or that two imports export. Only a broken application has some.

`NodeBase` is what every node has: its `id`, its `name` and its `module`.

```ts
export type ChoDevMissing = NodeBase & {
    kind: "missing";
};
```

**`id`** What identifies the node in its graph. It is readable, and the same from
one run to the next: `"AppModule"`, `"UsersModule/UsersService"`,
`"UsersModule/UsersController.list"`.

**`name`** The name to show: of the class, of the token, or of the endpoint.

**`module`** The id of the module that declares the node; of a module, its own.

**`kind`** The kind of the node.

### Usage {#ChoDevMissing-usage}

```ts
const missing = inspect(AppModule).nodes.filter(
  (node): node is ChoDevMissing => node.kind === "missing",
);
for (const node of missing) {
  console.error(`${node.module} asks for ${node.name}, and nothing gives it`);
}
```

## ChoDevModule {#symbol-ChoDevModule}

A module of the application.

`NodeBase` is what every node has: its `id`, its `name` and its `module`.

```ts
export type ChoDevModule = NodeBase & {
    kind: "module";
    root: boolean;
    middlewares: string[];
    errorHandler: string | null;
};
```

**`id`** What identifies the node in its graph. It is readable, and the same from
one run to the next: `"AppModule"`, `"UsersModule/UsersService"`,
`"UsersModule/UsersController.list"`.

**`name`** The name to show: of the class, of the token, or of the endpoint.

**`module`** The id of the module that declares the node; of a module, its own.

**`kind`** The kind of the node.

**`root`** Whether it is the root module.

**`middlewares`** The names of its middlewares (`@Middlewares`), in order.

**`errorHandler`** The name of its error handler (`@Catch`), or `null`.

### Usage {#ChoDevModule-usage}

```ts
const modules = inspect(AppModule).nodes.filter(
  (node): node is ChoDevModule => node.kind === "module",
);
console.log(modules.find((module) => module.root)?.name); // "AppModule"
```

## ChoDevNode {#symbol-ChoDevNode}

A node of the model.

```ts
export type ChoDevNode = ChoDevModule | ChoDevProvider | ChoDevController | ChoDevEndpoint | ChoDevMissing;
```

### Usage {#ChoDevNode-usage}

```ts
function label(node: ChoDevNode): string {
  switch (node.kind) {
    case "endpoint":
      return `${node.type} ${node.name}`;
    case "provider":
      return `${node.name} (${node.token})`;
    default:
      return node.name;
  }
}
console.log(inspect(AppModule).nodes.map(label));
```

## ChoDevNodeKind {#symbol-ChoDevNodeKind}

The kind of a node.

```ts
export type ChoDevNodeKind = ChoDevNode["kind"];
```

### Usage {#ChoDevNodeKind-usage}

```ts
const count: Partial<Record<ChoDevNodeKind, number>> = {};
for (const node of inspect(AppModule).nodes) {
  count[node.kind] = (count[node.kind] ?? 0) + 1;
}
console.log(count); // { module: 3, provider: 5, controller: 2, endpoint: 7 }
```

## ChoDevProvider {#symbol-ChoDevProvider}

A provider a module declares: an `@Injectable` class, or a provider object.

`NodeBase` is what every node has: its `id`, its `name` and its `module`.

```ts
export type ChoDevProvider = NodeBase & {
    kind: "provider";
    token: "class" | "token" | "symbol";
};
```

**`id`** What identifies the node in its graph. It is readable, and the same from
one run to the next: `"AppModule"`, `"UsersModule/UsersService"`,
`"UsersModule/UsersController.list"`.

**`name`** The name to show: of the class, of the token, or of the endpoint.

**`module`** The id of the module that declares the node; of a module, its own.

**`kind`** The kind of the node.

**`token`** What its token is: a class, an injection token or a symbol.

### Usage {#ChoDevProvider-usage}

```ts
const providers = inspect(AppModule).nodes.filter(
  (node): node is ChoDevProvider => node.kind === "provider",
);
// the providers that are not classes: injection tokens and symbols
console.log(providers.filter((provider) => provider.token !== "class").map((provider) => provider.name));
```

## ChoDevSocketEvent {#symbol-ChoDevSocketEvent}

An event of a socket that a controller handles.

```ts
export type ChoDevSocketEvent = "open" | "message" | "close";
```

### Usage {#ChoDevSocketEvent-usage}

```ts
const event: ChoDevSocketEvent = "message";
const sockets = endpoints(AppModule).filter(
  (endpoint) => endpoint.type === "ws" && endpoint.events?.includes(event),
);
console.log(sockets.map((socket) => socket.path));
```

## ChoDevTarget {#symbol-ChoDevTarget}

What the tools read:

- a root module class: the usual one. Nothing is created;
- an injector, or an application that has one (`ChoWeb`, `ChoMessage`), for
  code that already holds one. An application adds its global prefix and
  the routes that were mounted on it;
- a model that `inspect` already made.

```ts
export type ChoDevTarget = Ctr | ChoDevInjector | ChoDevApplication | ChoDevGraph;
```

### Usage {#ChoDevTarget-usage}

```ts
function report(target: ChoDevTarget): string {
  const graph = inspect(target); // read once: a model is a target too
  return [formatEndpoints(graph), toMermaid(graph, { kinds: ["module"] })].join("\n\n");
}
console.log(report(AppModule));
```

## ChoDevWebApplication {#symbol-ChoDevWebApplication}

A web application, as far as `devRoutes` uses it: it can be read, and
it takes a route. A `ChoWeb` of `@chojs/web` is one.

```ts
export type ChoDevWebApplication<Middleware = unknown> = ChoDevApplication & {
    mount(method: "GET", route: string, handler: () => unknown, options?: {
        middlewares?: readonly Middleware[];
        name?: string;
    }): void;
};
```

**`mount`** Add a route to the application: `ChoWeb.mount`.

### Usage {#ChoDevWebApplication-usage}

```ts
const app = await ChoWeb.create(AppModule);
const target: ChoDevWebApplication<ChoWebMiddlewareFn> = app;
devRoutes(target, { middlewares: [staffOnly] });
```

## DevRoutesOptions {#symbol-DevRoutesOptions}

The options of `devRoutes`: those of the page, and its own.

```ts
export type DevRoutesOptions<Middleware = unknown> = GraphPageOptions & {
    route?: string;
    middlewares?: readonly Middleware[];
};
```

**`route`** The base route of the two routes, written like the route of a decorator
(`"internal/graph"`). It is not under the global prefix of the
application. Default: `"__cho"`.

**`middlewares`** Middleware functions of `@chojs/web`, for the two routes: an
authentication, say. The middlewares of the application do not run for a
mounted route. Default: none.

### Usage {#DevRoutesOptions-usage}

```ts
const options: DevRoutesOptions<ChoWebMiddlewareFn> = {
  route: "internal/graph",
  title: "Shop",
  middlewares: [staffOnly],
};
devRoutes(app, options); // GET /internal/graph, GET /internal/graph/graph.json
```

## FormatEndpointsOptions {#symbol-FormatEndpointsOptions}

The options of `formatEndpoints` and `printEndpoints`.

```ts
export type FormatEndpointsOptions = {
    types?: readonly ChoDevEndpointType[];
};
```

**`types`** The types of endpoints to show. Default: all of them.

### Usage {#FormatEndpointsOptions-usage}

```ts
const options: FormatEndpointsOptions = { types: ["message"] };
console.log(formatEndpoints(AppModule, options));
```

## GraphPageOptions {#symbol-GraphPageOptions}

The options of `graphPage`.

```ts
export type GraphPageOptions = {
    title?: string;
    assets?: string;
};
```

**`title`** The title of the page. Default: the name of the root module.

**`assets`** Where the three files of the libraries are, for who hosts them: the page
loads `cytoscape.min.js`, `elk.bundled.js` and `cytoscape-elk.js` from
there. Default: the CDN, each at its exact version.

### Usage {#GraphPageOptions-usage}

```ts
const options: GraphPageOptions = { title: "Shop", assets: "/vendor/graph" };
await Deno.writeTextFile("graph.html", graphPage(AppModule, options));
```

## PAGE_VERSIONS {#symbol-PAGE_VERSIONS}

The version of each library `graphPage` loads. They are exact: a page
does not change until the package does.

```ts
export const PAGE_VERSIONS: {
    readonly cytoscape: "3.34.0";
    readonly elkjs: "0.9.3";
    readonly "cytoscape-elk": "2.4.0";
};
```

**`cytoscape`** Cytoscape.js draws the graph: the package `cytoscape`.

**`elkjs`** ELK lays it out: the package `elkjs`.

**`cytoscape-elk`** What gives a graph of Cytoscape.js to ELK: the package `cytoscape-elk`.

### Usage {#PAGE_VERSIONS-usage}

```ts
// what to download, to host the files for the `assets` option of `graphPage`
for (const [name, version] of Object.entries(PAGE_VERSIONS)) {
  console.log(`${name}@${version}`); // "cytoscape@3.34.0", ...
}
```

## devRoutes {#symbol-devRoutes}

Give a web application the page of its own graph.

| Route                    | Answers                 |
| ------------------------ | ----------------------- |
| `GET <route>`            | the page of `graphPage` |
| `GET <route>/graph.json` | the model of `inspect`  |

Call it between `ChoWeb.create` and the start of the server: the routes are
mounted with `app.mount`.

- The model is read once, here, before the two routes are added: they are
  not in it. The routes that were mounted before are.
- The two routes are not under the global prefix of the application, and no
  middleware of the application runs for them: they have the `middlewares`
  of the options.
- It is for development. The page shows the structure of the application to
  whoever can reach the route: do not mount it in production, or give it an
  authentication. Mounted with no middleware where `NODE_ENV` is
  `production`, it says so on `console.error`, once for each call.

```ts
export function devRoutes<Middleware>(app: ChoDevWebApplication<Middleware>, options?: DevRoutesOptions<Middleware>): void;
```

### Usage {#devRoutes-usage}

```ts
const app = await ChoWeb.create(AppModule);
if (Deno.env.get("ENV") !== "production") {
  devRoutes(app); // GET /__cho, GET /__cho/graph.json
}
Deno.serve(app.handler);
```

## endpoints {#symbol-endpoints}

The endpoints of an application: every HTTP route, stream of events,
WebSocket, message topic and command its controllers declare, in the order
they are declared.

They are read from the metadata: nothing is created. An application as the
target adds its global prefix to the paths and to the topics, and its
mounted routes after the others.

```ts
export function endpoints(target: ChoDevTarget): ChoDevEndpoint[];
```

### Usage {#endpoints-usage}

```ts
for (const endpoint of endpoints(AppModule)) {
  console.log(endpoint.type, endpoint.name); // "http", "GET /users"
}
```

## filterGraph {#symbol-filterGraph}

Keep a part of a model.

- `kinds`: the kinds of nodes, and the types of endpoints, to keep.
- `search`: a text, found with no regard to case in the name of a node, in
  its path, its topic or its command, or in the name of its module. So the
  name of a module finds everything the module declares.
- `around` and `depth`: one node, and what is within some steps of it. A
  step follows an edge, in either direction, or goes between a controller
  and one of its endpoints.

A node must pass every rule that is given. A node that is kept keeps its
module, and an endpoint its controller, whatever the rules say of them. An
edge is kept when both its ends are.

```ts
export function filterGraph(target: ChoDevTarget, filter?: ChoDevFilter): ChoDevGraph;
```

### Usage {#filterGraph-usage}

```ts
// the modules alone, and what imports what
filterGraph(AppModule, { kinds: ["module"] });
// UsersService, what it injects and what injects it
filterGraph(AppModule, { around: "UsersModule/UsersService" });
```

## formatEndpoints {#symbol-formatEndpoints}

Write the endpoints of an application as a table of text.

One part for each kind of application that has endpoints: `HTTP`, `MESSAGE`
and `COMMAND`. A line has what is reached (the method and the path, the
topic or the command), the method that handles it, its module, and the
middlewares that run for it, in order.

```text
HTTP
GET   /users       UsersController.list    UsersModule  auth
POST  /users       UsersController.create  UsersModule  auth, validation
WS    /chat/:room  ChatController.join     ChatModule

MESSAGE
orders.created  OrdersController.created  OrdersModule
```

```ts
export function formatEndpoints(target: ChoDevTarget, options?: FormatEndpointsOptions): string;
```

### Usage {#formatEndpoints-usage}

```ts
const table = formatEndpoints(AppModule, { types: ["http", "sse", "ws"] });
await Deno.writeTextFile("endpoints.txt", table + "\n");
```

## graphPage {#symbol-graphPage}

Make the page of an application: its graph, drawn, with a filter by kind,
a search, and the details of the node that is selected.

It is one HTML file, with the model inside it: write it to a file and open
it, or serve it. It reads the metadata of the application: nothing is
created.

On the page:

- a module is a box that holds what it declares; a thick arrow is an
  import, a thin one goes from what injects to what is injected, and a
  dotted line joins a controller to its endpoints;
- the switches hide the providers, the controllers, the endpoints or the
  dependencies;
- the search lights what it finds, by name, path, topic or module, or
  hides the rest;
- a node that is selected shows what it injects, what injects it and what
  exports it, and can be shown alone with what is near it;
- the address of the page keeps all of it, so a view can be sent.

The drawing is made by Cytoscape.js and ELK, loaded from a CDN at the
versions of `PAGE_VERSIONS`: the page needs the network, unless
`assets` says where the files are. No name of the application is written
as HTML.

```ts
export function graphPage(target: ChoDevTarget, options?: GraphPageOptions): string;
```

### Usage {#graphPage-usage}

```ts
await Deno.writeTextFile("graph.html", graphPage(AppModule));
```

## inspect {#symbol-inspect}

Read an application into a model: its modules, their providers and
controllers, its endpoints, and what imports, exports and injects what.

It reads the metadata the decorators wrote, and nothing else: no instance
is created and no factory runs. A dependency is resolved by the core, so an
edge leads to the provider an injector would use.

An application whose dependencies cannot be linked (a dependency nothing
provides, a token two imports export, a cycle) is read too. Its model has
the `error` an injector would throw, and each dependency is found where it
most likely is: in the module, then among what its imports export. What is
found nowhere is a node of kind `"missing"`.

```ts
export function inspect(target: ChoDevTarget): ChoDevGraph;
```

### Usage {#inspect-usage}

```ts
const graph = inspect(AppModule);
graph.nodes.filter((node) => node.kind === "module").map((node) => node.name);
```

## printEndpoints {#symbol-printEndpoints}

Print the endpoints of an application: the table of
`formatEndpoints`, written with `console.log`.

```ts
export function printEndpoints(target: ChoDevTarget, options?: FormatEndpointsOptions): void;
```

### Usage {#printEndpoints-usage}

```ts
printEndpoints(AppModule);
```

## toDot {#symbol-toDot}

Write a model in DOT, the language of Graphviz.

- A module is a `cluster`, with what it declares inside.
- The shape of a node says its kind: a box for a provider, a rounded one
  for a controller, an arrow shape for an endpoint, a dashed hexagon for
  what is missing.
- A bold arrow is an import, a plain one a dependency (from what injects to
  what is injected), and a dotted line joins a controller to an endpoint.
- What a module exports has a double border.

```ts
export function toDot(target: ChoDevTarget, filter?: ChoDevFilter): string;
```

### Usage {#toDot-usage}

```ts
await Deno.writeTextFile("app.dot", toDot(AppModule));
// dot -Tsvg app.dot -o app.svg
```

## toMermaid {#symbol-toMermaid}

Write a model as a Mermaid flowchart.

- A module is a `subgraph`, with what it declares inside. A module that
  holds nothing is a node.
- The shape of a node says its kind: a box for a provider, a rounded one
  for a controller, a slanted one for an endpoint, a hexagon with a dashed
  border for what is missing.
- A thick arrow is an import, a thin one a dependency (from what injects to
  what is injected), and a line with no arrow joins a controller to an
  endpoint.
- What a module exports has a thick border.

GitHub draws it in a Markdown file, inside a `mermaid` code block.

```ts
export function toMermaid(target: ChoDevTarget, filter?: ChoDevFilter): string;
```

### Usage {#toMermaid-usage}

```ts
// the modules, and what imports what
console.log(toMermaid(AppModule, { kinds: ["module"] }));
```
