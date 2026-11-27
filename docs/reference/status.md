---
lastUpdated: false
---

# Documentation status

The documentation covers chō through **[b360b42 · docs: assets (#50)](https://github.com/cho-js/cho/commit/b360b42623e7831cb6ee7eb62276bb9d60c342d8)** on `main`.

## November 27, 2026 · AsyncAPI sharing cards

The [press kit](/press-kit#asyncapi-announcement) includes social and GitHub versions of the AsyncAPI announcement. The documentation and branded media use the project name **chō**.

## November 27, 2026 · AsyncAPI and refreshed butterfly artwork

chō 3.9.0 adds an [AsyncAPI guide](/message/asyncapi) and [package reference](/api/asyncapi) for documenting received messages, outbound contracts and replies. The [press kit](/press-kit), social cards and site icons use the updated butterfly artwork. [Compare chō revisions](https://github.com/cho-js/cho/compare/07590614be7df86d83cac92169f5c56eb97071b1...b360b42623e7831cb6ee7eb62276bb9d60c342d8)

## November 25, 2026 · CLI generation and Kafka starter

chō 3.8.0 can [generate controllers, services and modules](/guide/generate) and [scaffold a Kafka consumer](/message/kafka#start-with-the-cli-template). The documentation also covers CORS cache headers, compression of structured media types and the [macOS and Windows CI matrix](/reference/compatibility#operating-system-coverage). [Compare chō revisions](https://github.com/cho-js/cho/compare/71ae544b12ab848ab462878702cf89f897188e64...07590614be7df86d83cac92169f5c56eb97071b1)

## November 25, 2026 · Multi-project workspaces, environment and routing

The [workspace guide](/guide/create-workspace) covers the common layout for Deno, Node.js and Bun. Learn to [add libraries and run applications](/guide/workspace-projects), [read environment settings](/guide/environment) and [handle encoded path parameters](/web/routing#percent-encoded-path-parameters). The published workspace schema follows the CLI source. [Compare chō revisions](https://github.com/cho-js/cho/compare/45bb7873ab669f452a80e94f11a4c5fc7b561043...71ae544b12ab848ab462878702cf89f897188e64)

## November 22, 2026 · Press kit

The [press kit](/press-kit) includes butterfly logos for light and dark backgrounds and matching cross-runtime banners.

## November 22, 2026 · New chō butterfly

The site theme, sharing cards, article artwork and app icons use the blue butterfly from [chō commit 24b2430](https://github.com/cho-js/cho/commit/24b24309bd3c89ef35fc095024e91dfe762beee1).

## November 21, 2026 · Portability and decorators

The [new blog article](/blog/portable-applications-explicit-dependencies) explains how deployment-specific providers and explicit, type-checked tokens keep application code portable.

## November 21, 2026 · Workspace CLI, terminal prompts and application inspection

New guides cover [generating a workspace](/guide/create-workspace), [asking terminal questions](/command/prompts) and [inspecting endpoints and dependencies](/advanced/inspect-application). The [DI reference](/api/core-di#symbol-build_meta_graph) documents both graph builders. The [compatibility table](/reference/compatibility) includes the three developer tools. This update follows the framework source and comments. [Compare chō revisions](https://github.com/cho-js/cho/compare/221b77c264413c02f6db1370cadd46659e53984c...45bb7873ab669f452a80e94f11a4c5fc7b561043)


## November 19, 2026 · Contact and professional support

The site now uses IBM Plex Sans for articles, guides and navigation.

The [contact](/contact) and [support](/support) pages now include a direct email address for general inquiries and professional support.

## November 19, 2026 · WebSockets and runtime compatibility

The [WebSocket guide](/web/websockets) covers controller events, connection state and hosting on all four runtimes. The [compatibility table](/reference/compatibility) reproduces the framework report, including its support marks and runtime-specific notes. The site footer also links to the new [about](/about), [contact](/contact) and [support](/support) pages. This update follows a static review of the framework changes. [Compare chō revisions](https://github.com/cho-js/cho/compare/913e9647671af610473c7cd6f69e37a685749158...221b77c264413c02f6db1370cadd46659e53984c)

## November 19, 2026 · chō blog

The [blog](/blog/) opens with [Building chō, a TypeScript framework for every JavaScript runtime](/blog/building-cho-for-every-js-runtime), an article about moving an HTTP endpoint between a server process and Cloudflare Workers.

## November 19, 2026 · Standard Schema and migration from NestJS

Web and Message now accept Standard Schema V1 validators alongside parse-based validators. The documentation covers normalized issues, transforming message contracts and OpenAPI schema conversion. The NestJS migration guide ports a complete catalog lookup and maps DI, request handling and transport choices. This update was reviewed against the framework source without executing code, tests or a site build. [Standard Schema](/guide/standard-schema) · [Migrate from NestJS](/guide/migration-from-nestjs) · [Framework changes since 30ad35b](https://github.com/cho-js/cho/compare/30ad35bc87200c47e829d909c582887fc2c055aa...913e9647671af610473c7cd6f69e37a685749158)

## November 19, 2026 · Social previews

Shared links use the page title and a butterfly banner for the relevant documentation section. The homepage has its own framework banner. Open Graph and X card metadata are included in the statically generated HTML.

## November 19, 2026 · Application guides and public API

Start with the [application model](/guide/introduction) to follow a declaration through dependency resolution and dispatch. The [public API](/api/) covers all 18 package entry points, including adapter options, extension interfaces and utility subpaths. Re-exported symbols link to their shared documentation.

Release 3.5.0 includes the Kafka and Worker support described below. The subsequent module configuration change lets an application supply its own providers and imports to a library module. [Configure a library module](/di/configured-modules) · [Framework changes since b93db0a](https://github.com/cho-js/cho/compare/b93db0abc304a1e4d938b9de545ec723efadaa51...30ad35bc87200c47e829d909c582887fc2c055aa)

Documentation checks included building the VitePress site and checking the API inventory and internal links.

## November 18, 2026 · Cloudflare Workers and Kafka runtime support

- **Cloudflare Workers** is the fourth officially supported runtime. The new guide covers Fetch entry points, bindings, background work and the dedicated `workerd` CI job. [Cloudflare Workers](/guide/cloudflare-workers) · [Runtime support matrix](/guide/runtimes#background-consumers)
- **Kafka** runs on Node.js, Deno and Bun. The consumer guide now includes setup for all three, including Deno's file-read permission. To save CI time, the project runs the real-broker Kafka job on Node.js only. The same integration suite can be run on each runtime. [Kafka setup](/message/kafka) · [Broker test commands](/message/kafka-check#check-the-adapter-on-your-runtime)

The coverage notes follow the framework's runtime guides and CI workflow. [Changes since 0ffadb4](https://github.com/cho-js/cho/compare/0ffadb48e87366545b104c7b226a828d34e0f18c...b93db0abc304a1e4d938b9de545ec723efadaa51) · [CI configuration at this revision](https://github.com/cho-js/cho/blob/b93db0abc304a1e4d938b9de545ec723efadaa51/.github/workflows/ci.yml)

## November 18, 2026 · Framework overview

The [homepage](/) and site description now introduce chō as a TypeScript framework for enterprise applications. The overview highlights module boundaries, startup dependency checks and durable event processing.

## November 18, 2026 · Message contracts and JetStream

The previous update covered Core NATS through [4329a0e](https://github.com/cho-js/cho/commit/4329a0ead1afb156572c30e2f41c84327ddfa928). This update covers the next three framework commits. [Compare the two chō revisions](https://github.com/cho-js/cho/compare/4329a0ead1afb156572c30e2f41c84327ddfa928...0ffadb48e87366545b104c7b226a828d34e0f18c).

| chō commit | What you can do | Guide |
| --- | --- | --- |
| [7a4d970](https://github.com/cho-js/cho/commit/7a4d9707953f30b767e02901f67c93af1550218c) | Read the payload, key and headers as handler arguments and validate them before processing | [Message arguments](/message/arguments) |
| [f1d7c0d](https://github.com/cho-js/cho/commit/f1d7c0d4e43ab6b6bcdfae6975a8375b56837c97) | Share a typed request and reply between services and exercise both sides in memory | [Message contracts](/message/contracts) |
| [0ffadb4](https://github.com/cho-js/cho/commit/0ffadb48e87366545b104c7b226a828d34e0f18c) | Consume stored NATS events, retry failed deliveries and inspect dead letters | [NATS JetStream](/message/jetstream) |

The argument and contract examples ran against this revision. The NATS checks verified a successful lookup, a service error and a dead letter stored after three failed attempts.
