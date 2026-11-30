---
description: Articles from the chō project about building TypeScript applications across JavaScript runtimes.
outline: false
---

# Blog

## [The Architectural Problems with NestJS (and Why I Built CHO)](/blog/nest-and-cho)

November 30, 2026

NestJS brought structure and modularity to the JavaScript backend ecosystem, but some of its architectural decisions deserve reconsideration. From Angular-inspired abstractions and unnecessary dependencies like RxJS to fragmented middleware mechanisms, implicit module dependencies, outdated configuration patterns, and Node.js runtime coupling, this article examines where NestJS introduces unnecessary complexity and architectural limitations. It also explores the motivation behind chō — a framework designed from first principles to preserve the familiar developer experience of NestJS while embracing simplicity, composability, explicit dependencies, modern JavaScript standards, and runtime independence.

## [What makes a chō application portable?](/blog/portable-applications-explicit-dependencies)

November 21, 2026

Follow a library label printer from a Node.js environment variable to a Worker binding, and see why chō declares constructor dependencies explicitly across decorator implementations.

## [Building chō, a TypeScript framework for every JavaScript runtime](/blog/building-cho-for-every-js-runtime)

November 19, 2026

Follow one HTTP endpoint from a server process to a Cloudflare Worker. See what changes at deployment, what stays in the controller, and where chō's runtime support stands today.
