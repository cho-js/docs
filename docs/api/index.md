---
description: "Every public entry point of the chō packages, with the number of its exports and the guide to start from."
---

# Public API and examples

Choose a guide to build a feature, or open the import path from your source file to look up an individual declaration. Each symbol has a usage example. Controller methods and option objects are shown in context-sized fragments. Source excerpts link to the surrounding implementation or fixture. Start with the linked guides for complete applications. Shared exports lead to the same declaration from every package that exposes it.

## Application APIs

| Import path | Start with a guide | Exports |
| --- | --- | ---: |
| [`@chojs/web`](/api/web) | [Build and dispatch HTTP routes](/web/quick-start) | 109 |
| [`@chojs/command`](/api/command) | [Launch a CLI or embed a command](/command/application) | 41 |
| [`@chojs/message`](/api/message) | [Publish, subscribe and request a reply](/message/contracts) | 93 |

## Adapters and API documentation

| Import path | Start with a guide | Exports |
| --- | --- | ---: |
| [`@chojs/vendor-cho`](/api/vendor-cho) | [Apply an HTTP request policy](/adapters/middlewares) | 26 |
| [`@chojs/vendor-hono`](/api/vendor-hono) | [Use Hono middleware in chō](/adapters/hono) | 10 |
| [`@chojs/vendor-fastify`](/api/vendor-fastify) | [Use native Fastify plugins and hooks](/adapters/fastify) | 12 |
| [`@chojs/vendor-nats`](/api/vendor-nats) | [Request a reply or consume durable events](/message/nats) | 33 |
| [`@chojs/vendor-kafka`](/api/vendor-kafka) | [Consume partitioned events](/message/kafka) | 17 |
| [`@chojs/openapi`](/api/openapi) | [Give clients an API description](/web/openapi) | 26 |
| [`@chojs/asyncapi`](/api/asyncapi) | [Publish a message catalog](/message/asyncapi) | 22 |

## Developer tools

| Import path | Start with a guide | Exports |
| --- | --- | ---: |
| [`@chojs/dev`](/api/dev) | [List endpoints, inspect dependencies and mount the graph viewer](/advanced/inspect-application) | 30 |
| [`@chojs/prompt`](/api/prompt) | [Ask and validate terminal questions](/command/prompts) | 14 |
| [`@chojs/prompt/testing`](/api/prompt-testing) | [Script key presses and inspect the screen](/command/prompts#script-a-terminal) | 5 |

The `@chojs/cli` executable has nothing to import: [create a workspace](/guide/create-workspace), [add or run projects](/guide/workspace-projects), or [generate application code](/guide/generate).

## Listeners, graphs and extension utilities

The four `@chojs/core` entry points are internal. They are for authors of extensions and adapters, and they can change in any release. An application imports from `@chojs/web`, `@chojs/command` or `@chojs/message`, which re-export what it needs from the core.

| Import path | Start with a guide | Exports |
| --- | --- | ---: |
| [`@chojs/core`](/api/core) | [Construct and share services](/di/overview) | 51 |
| [`@chojs/core/di`](/api/core-di) | [Implement decorators and resolve handlers](/advanced/cho-module) | 69 |
| [`@chojs/core/utils`](/api/core-utils) | [Compose middleware and inspect the runtime](/advanced/core) | 30 |
| [`@chojs/core/utils/test_utils`](/api/core-utils-test_utils) | [Exercise a framework extension](/advanced/cho-module) | 14 |
| [`@chojs/web/serve`](/api/web-serve) | [Start and drain a network listener](/recipes/shutdown) | 13 |
| [`@chojs/web/linker`](/api/web-linker) | [Connect an HTTP router](/adapters/custom) | 3 |
| [`@chojs/web/graph`](/api/web-graph) | [Inspect compiled HTTP operations](/web/api-docs) | 21 |
| [`@chojs/message/linker`](/api/message-linker) | [Connect a broker](/message/adapters) | 12 |
| [`@chojs/message/graph`](/api/message-graph) | [Inspect compiled subscriptions](/message/graph) | 20 |

