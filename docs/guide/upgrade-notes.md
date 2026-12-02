---
description: What changed between chō 3.4 and 3.9 that a project pinned to an earlier 3.x version needs to know before following this site.
---

# Upgrade notes

This site describes chō 3.9. The framework packages share one version number, and `cho --version` prints the version of the CLI. A project pinned to an earlier 3.x release differs from the pages in the places below. Each row names the release that introduced what the pages use.

| Since | What the pages use | In an earlier project |
| --- | --- | --- |
| 3.9.0 | [AsyncAPI documents](/message/asyncapi) from `@chojs/asyncapi` | Not available. |
| 3.8.0 | `env`, `envBool`, `envNum`, `setEnv` and `engine` exported by `@chojs/web`, `@chojs/command` and `@chojs/message` ([Read configuration across runtimes](/guide/environment)) | In 3.7.1, import `engine`, `env`, `env_bool`, `env_num` and `set_env` from `@chojs/core/utils`. |
| 3.8.0 | `cho add`, `cho serve` and `cho generate` | The 3.7 CLI has `cho new` only. |
| 3.6.0 | [Standard Schema validators](/guide/standard-schema), [module configuration](/di/configured-modules) and [WebSockets](/web/websockets) | Not available. |
| 3.5.0 | [`HttpError`](/web/error-handling) and the error codes of [`ChoError`](/reference/errors) | Not available in 3.4.0. |

## Validator types from before 3.6.0

Replace imports of `ChoWebValidator<T>` and `ChoMessageValidator<T>` with `ChoValidator<T>` from `@chojs/web` or `@chojs/message`. Use `ChoParseValidator<T>` when your own code specifically needs to invoke `parse`. Existing parse-based objects need no wrapper: an object with a `parse(value)` method is still a validator.

## Workspaces created by the 3.7 CLI

- **A Deno workspace** created by `cho new` 3.7 has a root `deno.json` and no `package.json`. `cho serve` still runs its applications. `cho add` refuses it with a message that says so: today's workspace is described by a named root `package.json` with `workspaces`, which Deno, Node.js and Bun all read. Add that file before using `cho add`.
- **A Node.js or Bun workspace** created by 3.7 works as it is. Its `workspaces` list has `apps/*` alone, and `cho add` adds `libs/*` the first time a library is added.
- **A project entry without `type`** in `cho.json` is an application. Nothing needs to change.
