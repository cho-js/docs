import type { DefaultTheme } from "vitepress";

const setup = [
  {
    text: "Framework concepts",
    items: [
      { text: "How chō fits together", link: "/guide/introduction" },
      { text: "Modules, dependencies and dispatch", link: "/guide/architecture" },
      { text: "One catalog, three entry points", link: "/guide/three-entry-points" },
      { text: "Configure decorators", link: "/guide/decorators" },
      { text: "Validate with Standard Schema", link: "/guide/standard-schema" },
    ],
  },
  {
    text: "Project setup",
    items: [
      { text: "Set up a project", link: "/guide/getting-started" },
      { text: "Create a workspace with the CLI", link: "/guide/create-workspace" },
      { text: "Add and run workspace projects", link: "/guide/workspace-projects" },
      { text: "Generate application code", link: "/guide/generate" },
    ],
  },
  {
    text: "Runtimes and deployment",
    items: [
      { text: "Runtime setup", link: "/guide/runtimes" },
      { text: "Environment and runtime detection", link: "/guide/environment" },
      { text: "Run on Cloudflare Workers", link: "/guide/cloudflare-workers" },
      { text: "Runtime compatibility", link: "/reference/compatibility" },
    ],
  },
];

const migration = {
  text: "Migration",
  items: [
    { text: "Migrate from NestJS", link: "/guide/migration-from-nestjs" },
  ],
};

const tutorials = {
  text: "First application",
  items: [
    { text: "Serve a book as JSON", link: "/web/quick-start" },
    { text: "Build a shelf-label CLI", link: "/command/quick-start" },
    { text: "Receive an inventory message", link: "/message/quick-start" },
  ],
};

const injection = {
  text: "Dependency injection",
  items: [
    { text: "Inject a service", link: "/di/overview" },
    { text: "Tokens and factories", link: "/di/providers" },
    { text: "Share providers across modules", link: "/di/modules" },
    { text: "Configure a library module", link: "/di/configured-modules" },
    { text: "Initialization and disposal", link: "/di/lifecycle" },
  ],
};

const diRecipes = {
  text: "DI recipes",
  items: [
    { text: "Values, classes, aliases and factories", link: "/di/recipes/bindings" },
    { text: "Shared, transient and per-request values", link: "/di/recipes/lifetimes" },
  ],
};

const http = [
  {
    text: "HTTP fundamentals",
    items: [
      { text: "The HTTP request lifecycle", link: "/web/" },
      { text: "Serve a book as JSON", link: "/web/quick-start" },
      { text: "Build a writable catalog", link: "/web/example" },
    ],
  },
  {
    text: "Routing and the request pipeline",
    items: [
      { text: "Route matching", link: "/web/routing" },
      { text: "Declare and inspect a route", link: "/web/mounted-routes" },
      { text: "Request context", link: "/web/context" },
      { text: "Handler arguments", link: "/web/arguments" },
      { text: "Input validation", link: "/web/validation" },
      { text: "Route middleware", link: "/web/middlewares" },
      { text: "Error handling", link: "/web/error-handling" },
    ],
  },
  {
    text: "Responses and persistent connections",
    items: [
      { text: "Responses", link: "/web/responses" },
      { text: "Server-sent events", link: "/web/sse" },
      { text: "WebSocket connections", link: "/web/websockets" },
    ],
  },
  {
    text: "Operation and API documentation",
    items: [
      { text: "Application lifecycle", link: "/web/application" },
      { text: "Test the catalog", link: "/web/testing" },
      { text: "API descriptions", link: "/web/api-docs" },
      { text: "Publish OpenAPI documentation", link: "/web/openapi" },
    ],
  },
];

const adapters = {
  text: "HTTP adapters",
  items: [
    { text: "Choose an adapter", link: "/adapters/" },
    { text: "Built-in router", link: "/adapters/cho" },
    { text: "HTTP middleware", link: "/adapters/middlewares" },
    { text: "Hono", link: "/adapters/hono" },
    { text: "Fastify", link: "/adapters/fastify" },
    { text: "Implement a linker", link: "/adapters/custom" },
  ],
};

const recipes = {
  text: "HTTP recipes",
  items: [
    { text: "Find a recipe", link: "/recipes/" },
    { text: "Stream records", link: "/recipes/streaming" },
    { text: "Send a download", link: "/recipes/downloads" },
    { text: "Accept an upload", link: "/recipes/uploads" },
    { text: "Forward a lookup", link: "/recipes/proxy" },
    { text: "Drain requests on shutdown", link: "/recipes/shutdown" },
  ],
};

const command = [
  {
    text: "Command fundamentals",
    items: [
      { text: "How a command runs", link: "/command/" },
      { text: "Build a shelf-label CLI", link: "/command/quick-start" },
      { text: "Audit a catalog file", link: "/command/file-audit" },
    ],
  },
  {
    text: "Design a command line",
    items: [
      { text: "Command layouts", link: "/command/commands" },
      { text: "Flags and positional arguments", link: "/command/flags" },
      { text: "Generated help", link: "/command/help" },
      { text: "Interactive prompts", link: "/command/prompts" },
    ],
  },
  {
    text: "Execution and lifecycle",
    items: [
      { text: "Command middleware", link: "/command/middlewares" },
      { text: "Errors and exit codes", link: "/command/errors" },
      { text: "Application lifecycle", link: "/command/application" },
      { text: "Test the CLI", link: "/command/testing" },
    ],
  },
];

const messages = [
  {
    text: "Messaging fundamentals",
    items: [
      { text: "How messages move through chō", link: "/message/" },
      { text: "Receive an inventory message", link: "/message/quick-start" },
      { text: "Compare delivery and reply support", link: "/message/transports" },
    ],
  },
  {
    text: "Subscriptions and contracts",
    items: [
      { text: "Topic names", link: "/message/topics" },
      { text: "Delivery context", link: "/message/handlers" },
      { text: "Read and validate arguments", link: "/message/arguments" },
      { text: "Share a message contract", link: "/message/contracts" },
      { text: "Return a reply", link: "/message/replies" },
    ],
  },
  {
    text: "Delivery lifecycle",
    items: [
      { text: "Message middleware", link: "/message/middlewares" },
      { text: "Failed deliveries", link: "/message/error-handling" },
      { text: "Application lifecycle", link: "/message/application" },
      { text: "Test a subscription", link: "/message/testing" },
      { text: "Share a store with HTTP", link: "/message/with-web" },
    ],
  },
  {
    text: "Broker adapters",
    items: [
      { text: "Request and reply over NATS", link: "/message/nats" },
      { text: "Durable events with JetStream", link: "/message/jetstream" },
      { text: "Consume from Kafka", link: "/message/kafka" },
      { text: "Verify Kafka delivery and retries", link: "/message/kafka-check" },
    ],
  },
  {
    text: "Inspection and extensions",
    items: [
      { text: "Inspect subscriptions with chō dev", link: "/message/graph" },
      { text: "Publish AsyncAPI documentation", link: "/message/asyncapi" },
      { text: "Implement a broker adapter", link: "/message/adapters" },
    ],
  },
  {
    text: "Package reference",
    items: [
      { text: "Application package", link: "/api/message" },
      { text: "Linker API", link: "/api/message-linker" },
      { text: "Graph API", link: "/api/message-graph" },
      { text: "@chojs/vendor-kafka", link: "/api/vendor-kafka" },
      { text: "@chojs/vendor-nats", link: "/api/vendor-nats" },
      { text: "@chojs/asyncapi", link: "/api/asyncapi" },
    ],
  },
];

const reference = {
  text: "Reference",
  items: [
    { text: "All public entry points", link: "/api/" },
    { text: "HTTP API", link: "/reference/web" },
    { text: "Command API", link: "/reference/command" },
    { text: "Message API", link: "/reference/message" },
    { text: "Error diagnostics", link: "/reference/errors" },
    { text: "Runtime compatibility", link: "/reference/compatibility" },
    { text: "Debug logging", link: "/reference/debugging" },
  ],
};

const extensions = {
  text: "Framework extensions",
  items: [
    { text: "Use the injector directly", link: "/advanced/core" },
    { text: "Build a job runner", link: "/advanced/cho-module" },
    { text: "Inspect an application", link: "/advanced/inspect-application" },
    { text: "From declaration to dispatch", link: "/advanced/internals" },
  ],
};

const guide = [...setup, tutorials, injection, diRecipes, migration];
const web = [...http, adapters, recipes];
const api = [reference, extensions];

const packages = [
  { text: "Applications", items: [
    { text: "@chojs/web", link: "/api/web" },
    { text: "@chojs/command", link: "/api/command" },
    { text: "@chojs/message", link: "/api/message" },
  ] },
  { text: "Adapters and API documentation", items: [
    { text: "@chojs/vendor-cho", link: "/api/vendor-cho" },
    { text: "@chojs/vendor-hono", link: "/api/vendor-hono" },
    { text: "@chojs/vendor-fastify", link: "/api/vendor-fastify" },
    { text: "@chojs/vendor-nats", link: "/api/vendor-nats" },
    { text: "@chojs/vendor-kafka", link: "/api/vendor-kafka" },
    { text: "@chojs/openapi", link: "/api/openapi" },
    { text: "@chojs/asyncapi", link: "/api/asyncapi" },
  ] },
  { text: "Framework and extension APIs", items: [
    { text: "@chojs/core", link: "/api/core" },
    { text: "@chojs/core/di", link: "/api/core-di" },
    { text: "@chojs/core/utils", link: "/api/core-utils" },
    { text: "@chojs/core/utils/test_utils", link: "/api/core-utils-test_utils" },
    { text: "@chojs/web/linker", link: "/api/web-linker" },
    { text: "@chojs/web/graph", link: "/api/web-graph" },
    { text: "@chojs/web/serve", link: "/api/web-serve" },
    { text: "@chojs/message/linker", link: "/api/message-linker" },
    { text: "@chojs/message/graph", link: "/api/message-graph" },
  ] },
];

export const sidebar: DefaultTheme.Sidebar = {
  "/api/": [reference, ...packages],
  "/guide/": guide,
  "/di/": guide,
  "/web/": web,
  "/adapters/": web,
  "/recipes/": web,
  "/command/": command,
  "/message/": messages,
  "/reference/": api,
  "/advanced/": api,
};
