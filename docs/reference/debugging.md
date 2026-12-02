---
description: Turn on chō debug contexts with CHO_DEBUGLOG to trace routing, dependency injection, commands and message delivery.
---

# Trace routing, injection and delivery

Select a debug context before creating the application. chō writes its diagnostics to stderr, which leaves the stdout of a command free for its own output.

| Context | Use it to inspect |
| --- | --- |
| `cho:di` | Module scopes, resolutions, provider creation and failures |
| `cho:web` | Registered method/path pairs, startup errors and route exceptions |
| `cho:openapi` | Validators that the OpenAPI document describes with no schema, and the error of a converter that failed |
| `cho:asyncapi` | Validators that the AsyncAPI document describes with no schema, and the error of a converter that failed |
| `cho:command` | Discovered actions, the arguments of each run, the selected command, its duration and its exit status |
| `cho:message` | Complete topics, graph creation, validators on routes missing `validate()` and delivery failures |
| `cho:kafka` | Subscription, retry, dead-letter handling, commit failures and shutdown |
| `cho:nats` | Core subscriptions, durable stream consumers, retries, dead-letter delivery and shutdown |

`CHO_DEBUGLOG` takes one name or several, separated by commas. A name that ends with `*` selects every context that starts with it, so `CHO_DEBUGLOG='cho:*'` selects them all. `CHO_DEBUG=1` also turns on every context.

## Trace an HTTP application

In the folder of the HTTP quick start, [Serve a book as JSON](/web/quick-start), run its `main.ts` with two contexts. The commands are for a POSIX shell.

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web,cho:di deno run --allow-env --allow-net main.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web,cho:di npx tsx main.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web,cho:di bun run main.ts
```

:::

The trace shows the module graph, the instances that were created, and the route with its handler. The last line is the stdout of `main.ts`. The times differ on each run.

```text
15:58:56.238 cho:di module Library: 2 declarations
15:58:56.239 cho:di graph of Library built: 1 modules +1ms
15:58:56.239 cho:di created Books in module Library +0ms
15:58:56.239 cho:di created Library in module Library +0ms
15:58:56.240 cho:di module Library initialized +0ms
15:58:56.240 cho:di resolve Books in module Library
15:58:56.240 cho:web GET /api/books/:id -> Books.find
15:58:56.241 cho:web application Library created +3ms
Library listening on http://127.0.0.1:3000
```

On Deno, chō needs permission to read `CHO_DEBUG` and `CHO_DEBUGLOG`. It reads both when an application is created, whether or not you set them. `--allow-env` grants every variable. The narrowest flag that does not stop on a permission prompt is `--allow-env=CHO_DEBUG,CHO_DEBUGLOG`: with `CHO_DEBUGLOG` alone, Deno still asks for `CHO_DEBUG`.

On a host that supplies environment bindings directly, call [`setEnv(bindings)`](/guide/environment) from your application package before creating the application. The environment source is process-wide, and a logger reads the setting when it is constructed.

## Trace a command

In the folder of the command quick start, [Build a shelf-label CLI](/command/quick-start), run its `cli.ts` with `cho:command`.

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:command deno run --allow-env cli.ts label "The Odyssey" -s classics
```

```sh [Node.js]
CHO_DEBUGLOG=cho:command npx tsx cli.ts label "The Odyssey" -s classics
```

```sh [Bun]
CHO_DEBUGLOG=cho:command bun run cli.ts label "The Odyssey" -s classics
```

:::

```text
15:59:08.461 cho:command actions mode: label (Catalog.label)
15:59:08.462 cho:command run [ "label", "The Odyssey", "-s", "classics" ]
[classics] The Odyssey
15:59:08.462 cho:command label (Catalog.label) exited 0 +0ms
```

The first line lists the actions the application found. The second shows the words `run` received, and the last names the selected method and its exit status. Only `[classics] The Odyssey` is on stdout: add `2>/dev/null` to the command to see the output alone. Run `label` without a title and the last line ends with `exited 2`.

## Use the trace to isolate a failure

1. **An HTTP method never runs.** Find its full method and path in `cho:web`. Compare the verb, application prefix and ordering of literal and parameter routes. With an unmatched path the adapter answers before route middleware.
2. **A dependency cannot be created.** Find the first failure in `cho:di`. The named module is where the dependency must be visible. Inspect the original error's `cause` if a factory failed.
3. **A Kafka message appears twice.** Inspect `cho:message` for handler failures and `cho:kafka` for retries or commit errors. A successful handler can still precede a failed offset commit.
4. **A CLI returns a surprising status.** Check which action `cho:command` selected. Then compare the command, middleware and error-handler return values with the exit-code table in [Report failures and exit codes](/command/errors).

For failures grouped by code and by symptom, see [Diagnose an application failure](/reference/errors).
