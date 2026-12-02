import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { DefaultTheme } from "vitepress";
import { type LocaleKey, locales } from "./i18n";

// The text of an entry is the title of its page, or a shorter form of it.
// A page has one name: a link in a page uses the title too.

// --- Guide ---------------------------------------------------------------

const guide = [
  {
    text: "Start here",
    items: [
      { text: "How chō applications fit together", link: "/guide/introduction" },
      { text: "Create a workspace with the chō CLI", link: "/guide/create-workspace" },
      { text: "Set up a chō project", link: "/guide/getting-started" },
      { text: "Add and run workspace projects", link: "/guide/workspace-projects" },
      { text: "Generate a controller, service or module", link: "/guide/generate" },
    ],
  },
  {
    // The three quick starts open the sidebar of their own section: each is
    // the first step of that section. Their first paragraph links back here.
    text: "Your first application",
    items: [
      { text: "Serve a book as JSON", link: "/web/quick-start" },
      { text: "Build a shelf-label CLI", link: "/command/quick-start" },
      { text: "Receive an inventory message", link: "/message/quick-start" },
      { text: "Inspect an application", link: "/advanced/inspect-application" },
    ],
  },
  {
    text: "Concepts",
    items: [
      { text: "Modules, dependencies and dispatch", link: "/guide/architecture" },
      { text: "One catalog through HTTP, a CLI and messages", link: "/guide/three-entry-points" },
      { text: "Configure decorators", link: "/guide/decorators" },
      { text: "Use one schema at the application boundary", link: "/guide/standard-schema" },
    ],
  },
  {
    text: "Dependency injection",
    items: [
      { text: "Inject a service into a controller", link: "/di/overview" },
      { text: "Supply values with tokens and factories", link: "/di/providers" },
      { text: "Share providers across modules", link: "/di/modules" },
      { text: "Configure a library module", link: "/di/configured-modules" },
      { text: "Initialization and disposal", link: "/di/lifecycle" },
    ],
  },
  {
    text: "DI recipes",
    items: [
      { text: "Supply a value, class, alias or factory", link: "/di/recipes/bindings" },
      { text: "Share an instance or create one per operation", link: "/di/recipes/lifetimes" },
    ],
  },
  {
    text: "Runtimes and deployment",
    items: [
      { text: "Run chō on your platform", link: "/guide/runtimes" },
      { text: "Read configuration across runtimes", link: "/guide/environment" },
      { text: "Serve on Cloudflare Workers", link: "/guide/cloudflare-workers" },
    ],
  },
  {
    text: "Migration",
    items: [
      { text: "Migrate from NestJS to chō", link: "/guide/migration-from-nestjs" },
      { text: "Upgrade notes", link: "/guide/upgrade-notes" },
    ],
  },
];

// --- Web -----------------------------------------------------------------

const web = [
  {
    text: "Start",
    items: [
      { text: "Serve a book as JSON", link: "/web/quick-start" },
      { text: "Build a writable book catalog", link: "/web/example" },
      { text: "Test an HTTP application in memory", link: "/web/testing" },
    ],
  },
  {
    text: "Requests",
    items: [
      { text: "The HTTP request lifecycle", link: "/web/" },
      { text: "Map methods to URLs", link: "/web/routing" },
      { text: "Read the request context", link: "/web/context" },
      { text: "Bind request data to method arguments", link: "/web/arguments" },
      { text: "Validate and transform input", link: "/web/validation" },
      { text: "Run middleware around a route", link: "/web/middlewares" },
      { text: "Built-in middleware (@chojs/vendor-cho)", link: "/adapters/middlewares" },
      { text: "Translate route failures into responses", link: "/web/error-handling" },
    ],
  },
  {
    text: "Responses and connections",
    items: [
      { text: "Set response status, body and headers", link: "/web/responses" },
      { text: "Send server-sent events", link: "/web/sse" },
      { text: "Add a WebSocket endpoint", link: "/web/websockets" },
    ],
  },
  {
    text: "Run and describe",
    items: [
      { text: "Create and serve an HTTP application", link: "/web/application" },
      { text: "Inspect routes with @chojs/dev", link: "/web/mounted-routes" },
      { text: "Publish an OpenAPI document", link: "/web/openapi" },
      { text: "Describe an HTTP API for tooling", link: "/web/api-docs" },
    ],
  },
  {
    text: "HTTP adapters",
    items: [
      { text: "Choose an HTTP adapter", link: "/adapters/" },
      { text: "Configure the built-in router", link: "/adapters/cho" },
      { text: "Serve chō routes with Hono", link: "/adapters/hono" },
      { text: "Serve chō routes with Fastify", link: "/adapters/fastify" },
      { text: "Implement an HTTP linker", link: "/adapters/custom" },
    ],
  },
  {
    text: "HTTP recipes",
    items: [
      { text: "HTTP recipes", link: "/recipes/" },
      { text: "Stream a response", link: "/recipes/streaming" },
      { text: "Send a file for download", link: "/recipes/downloads" },
      { text: "Accept a multipart file upload", link: "/recipes/uploads" },
      { text: "Forward a catalog lookup", link: "/recipes/proxy" },
      { text: "Drain HTTP requests", link: "/recipes/shutdown" },
    ],
  },
  {
    text: "Reference",
    items: [
      { text: "HTTP API reference", link: "/reference/web" },
      { text: "Error codes", link: "/reference/error-codes" },
      { text: "@chojs/web", link: "/api/web" },
      { text: "@chojs/web/serve", link: "/api/web-serve" },
      { text: "@chojs/vendor-cho", link: "/api/vendor-cho" },
      { text: "@chojs/vendor-hono", link: "/api/vendor-hono" },
      { text: "@chojs/vendor-fastify", link: "/api/vendor-fastify" },
      { text: "@chojs/openapi", link: "/api/openapi" },
    ],
  },
];

// --- Command -------------------------------------------------------------

const command = [
  {
    text: "Start",
    items: [
      { text: "How a command runs", link: "/command/" },
      { text: "Build a shelf-label CLI", link: "/command/quick-start" },
    ],
  },
  {
    text: "Design a command line",
    items: [
      { text: "Choose a command layout", link: "/command/commands" },
      { text: "Parse flags and positional arguments", link: "/command/flags" },
      { text: "Write help that matches the CLI", link: "/command/help" },
    ],
  },
  {
    text: "Run a command",
    items: [
      { text: "Report failures and exit codes", link: "/command/errors" },
      { text: "Wrap a command invocation", link: "/command/middlewares" },
      { text: "Embed or launch a command application", link: "/command/application" },
      { text: "Test the CLI contract", link: "/command/testing" },
    ],
  },
  {
    text: "Build and ship",
    items: [
      { text: "Build a catalog audit command", link: "/command/file-audit" },
      { text: "Ask questions in a terminal", link: "/command/prompts" },
      { text: "Ship a CLI", link: "/command/shipping" },
    ],
  },
  {
    text: "Reference",
    items: [
      { text: "Command API reference", link: "/reference/command" },
      { text: "Error codes", link: "/reference/error-codes" },
      { text: "@chojs/command", link: "/api/command" },
      { text: "@chojs/prompt", link: "/api/prompt" },
      { text: "@chojs/prompt/testing", link: "/api/prompt-testing" },
    ],
  },
];

// --- Message -------------------------------------------------------------

const message = [
  {
    text: "Start",
    items: [
      { text: "How messages move through chō", link: "/message/" },
      { text: "Receive an inventory message", link: "/message/quick-start" },
    ],
  },
  {
    text: "Subscriptions and contracts",
    items: [
      { text: "Name a topic", link: "/message/topics" },
      { text: "Read and handle a delivery", link: "/message/handlers" },
      { text: "Read and validate message arguments", link: "/message/arguments" },
      { text: "Return a reply from a subscription", link: "/message/replies" },
      { text: "Share a message contract", link: "/message/contracts" },
    ],
  },
  {
    text: "Delivery lifecycle",
    items: [
      { text: "Wrap message processing", link: "/message/middlewares" },
      { text: "Decide whether a failed delivery is settled", link: "/message/error-handling" },
      { text: "Start, deliver to and close a consumer", link: "/message/application" },
      { text: "Test a subscription without a broker", link: "/message/testing" },
      { text: "Share a store between HTTP and messages", link: "/message/with-web" },
    ],
  },
  {
    text: "Brokers",
    items: [
      { text: "Compare delivery and reply support", link: "/message/transports" },
      { text: "Ask a service for a reply over NATS", link: "/message/nats" },
      { text: "Deliver events with NATS JetStream", link: "/message/jetstream" },
      { text: "Consume inventory events from Kafka", link: "/message/kafka" },
      { text: "Verify Kafka delivery and retries", link: "/message/kafka-check" },
    ],
  },
  {
    text: "Inspect and extend",
    items: [
      { text: "Inspect message subscriptions", link: "/message/graph" },
      { text: "Publish AsyncAPI documentation", link: "/message/asyncapi" },
      { text: "Connect a broker to compiled subscriptions", link: "/message/adapters" },
    ],
  },
  {
    text: "Reference",
    items: [
      { text: "Message API reference", link: "/reference/message" },
      { text: "Error codes", link: "/reference/error-codes" },
      { text: "@chojs/message", link: "/api/message" },
      { text: "@chojs/vendor-nats", link: "/api/vendor-nats" },
      { text: "@chojs/vendor-kafka", link: "/api/vendor-kafka" },
      { text: "@chojs/asyncapi", link: "/api/asyncapi" },
    ],
  },
];

// --- API, reference and extensions: one sidebar for the three folders -----

const reference = [
  {
    text: "Reference",
    items: [
      { text: "Public API and examples", link: "/api/" },
      { text: "HTTP API reference", link: "/reference/web" },
      { text: "Command API reference", link: "/reference/command" },
      { text: "Message API reference", link: "/reference/message" },
      { text: "Error codes", link: "/reference/error-codes" },
      { text: "Diagnose an application failure", link: "/reference/errors" },
      { text: "Trace routing, injection and delivery", link: "/reference/debugging" },
      { text: "Runtime compatibility", link: "/reference/compatibility" },
    ],
  },
  {
    text: "Applications",
    items: [
      { text: "@chojs/web", link: "/api/web" },
      { text: "@chojs/web/serve", link: "/api/web-serve" },
      { text: "@chojs/command", link: "/api/command" },
      { text: "@chojs/message", link: "/api/message" },
    ],
  },
  {
    text: "Adapters and API documentation",
    items: [
      { text: "@chojs/vendor-cho", link: "/api/vendor-cho" },
      { text: "@chojs/vendor-hono", link: "/api/vendor-hono" },
      { text: "@chojs/vendor-fastify", link: "/api/vendor-fastify" },
      { text: "@chojs/vendor-nats", link: "/api/vendor-nats" },
      { text: "@chojs/vendor-kafka", link: "/api/vendor-kafka" },
      { text: "@chojs/openapi", link: "/api/openapi" },
      { text: "@chojs/asyncapi", link: "/api/asyncapi" },
    ],
  },
  {
    text: "Developer tools",
    items: [
      { text: "@chojs/dev", link: "/api/dev" },
      { text: "@chojs/prompt", link: "/api/prompt" },
      { text: "@chojs/prompt/testing", link: "/api/prompt-testing" },
    ],
  },
  {
    text: "Linkers and graphs",
    items: [
      { text: "@chojs/web/linker", link: "/api/web-linker" },
      { text: "@chojs/web/graph", link: "/api/web-graph" },
      { text: "@chojs/message/linker", link: "/api/message-linker" },
      { text: "@chojs/message/graph", link: "/api/message-graph" },
    ],
  },
  {
    // @chojs/core is internal: an application does not import it.
    text: "Extend the framework",
    items: [
      { text: "Use the injector directly", link: "/advanced/core" },
      { text: "Build a runner for decorated methods", link: "/advanced/cho-module" },
      { text: "From declaration to dispatch", link: "/advanced/internals" },
      { text: "@chojs/core", link: "/api/core" },
      { text: "@chojs/core/di", link: "/api/core-di" },
      { text: "@chojs/core/utils", link: "/api/core-utils" },
      { text: "@chojs/core/utils/test_utils", link: "/api/core-utils-test_utils" },
    ],
  },
];

// The folder of a page chooses its sidebar. Of two keys with as many parts,
// the first one wins: the key of a single page comes before its folder.
export const sidebar: DefaultTheme.Sidebar = {
  "/advanced/inspect-application": guide,
  "/guide/": guide,
  "/di/": guide,
  "/web/": web,
  "/adapters/": web,
  "/recipes/": web,
  "/command/": command,
  "/message/": message,
  "/api/": reference,
  "/reference/": reference,
  "/advanced/": reference,
};

// --- The sidebars of a translated language ---------------------------------

/** The file of a page of a language, when the page is translated. */
function page_file(locale: LocaleKey, link: string): string | undefined {
  const path = link.endsWith("/") ? `${link}index` : link;
  const file = fileURLToPath(new URL(`../${locale}${path}.md`, import.meta.url));
  return existsSync(file) ? file : undefined;
}

/** The title of a page: its first heading, without its id and its backticks. */
function page_title(file: string): string | undefined {
  const heading = /^# (.+)$/m.exec(readFileSync(file, "utf8"))?.[1];
  return heading?.replace(/\s*\{#[^}]*\}\s*$/, "").replaceAll("`", "").trim();
}

/**
 * A sidebar in a language. An entry of a translated page takes the title of
 * that page and leads to it. Any other entry (the API pages) stays as it is,
 * and leads to the English page.
 */
function translate(
  items: DefaultTheme.SidebarItem[],
  locale: LocaleKey,
): DefaultTheme.SidebarItem[] {
  return items.map((item) => {
    if (item.items) {
      return {
        ...item,
        text: locales[locale].groups[item.text ?? ""] ?? item.text,
        items: translate(item.items, locale),
      };
    }
    const file = item.link ? page_file(locale, item.link) : undefined;
    return file
      ? { ...item, text: page_title(file) ?? item.text, link: `/${locale}${item.link}` }
      // A page in English only: its entry is translated, its link is kept.
      : { ...item, text: locales[locale].groups[item.text ?? ""] ?? item.text };
  });
}

/** The sidebars of a language, by the folders of its pages. */
export function localized_sidebar(locale: LocaleKey): DefaultTheme.Sidebar {
  const translated = new Map<unknown, DefaultTheme.SidebarItem[]>();
  const result: DefaultTheme.Sidebar = {};
  for (const [key, items] of Object.entries(sidebar)) {
    if (key === "/api/") continue; // the API pages are in English only
    const list = items as DefaultTheme.SidebarItem[];
    if (!translated.has(list)) translated.set(list, translate(list, locale));
    result[`/${locale}${key}`] = translated.get(list)!;
  }
  return result;
}
