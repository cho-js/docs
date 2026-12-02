---
description: Apply @Middlewares to a command, a controller or a module, follow the order they run in, and stop or change a run with an exit code.
---

# Wrap a command invocation

Use command middleware for behavior shared by several actions, such as timing, checking a profile or opening an operation-specific context. Each invocation gets a new `state` map, even when the application reuses the same controller instance.

A middleware is a function `(ctx, next)`. It wraps the rest of the chain: the next middlewares, then the command.

```ts
import type { ChoCommandMiddlewareFn } from "@chojs/command";

const report: ChoCommandMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const code = await next();
  console.error(ctx.command, code, Math.round(performance.now() - start) + "ms");
  return code;
};
```

## Apply it

Save as `middlewares.ts`, in a project with `@chojs/command` installed ([Build a shelf-label CLI](/command/quick-start) has the install command). The file applies `report` and four more middlewares with [`@Middlewares`](/api/command#symbol-Middlewares), on a module, a controller and two methods.

<<< @/examples/command/middlewares.ts

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts label "The Odyssey"
```

```sh [Node.js]
npx tsx middlewares.ts label "The Odyssey"
```

```sh [Bun]
bun run middlewares.ts label "The Odyssey"
```

:::

```text
> module
> controller
> method
[classics] The Odyssey
< method 0
< controller 0
< module 0
```

The lines with `>` and `<` are on stderr, and the label on stdout. On Deno, `--allow-env` lets chō read its two debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`, without Deno stopping to ask.

## Choose where it runs

Attach `@Middlewares(...)` to a command for a single operation, to a controller for its actions, or to the declaring module for its controllers. The incoming order is module, controller, method, command, and several middlewares in one decorator run in the order they are written. After `await next()`, the middleware resumes in reverse order, as the trace above shows.

Middlewares belong to their commands. `list` is in the same controller and has its own method middleware, `report`:

```console
$ deno run --allow-env middlewares.ts list
> module
> controller
The Odyssey
list 0 0ms
< controller 0
< module 0
```

The time varies from run to run. The middlewares of `label` did not run. Neither does any middleware for `--help`, `--version` or an unknown action: the application answers those itself, before the pipeline.

## End a run, or change its exit code

What a middleware returns decides the run:

| The middleware | Effect |
| --- | --- |
| Returns a non-negative integer without calling `next()` | The command does not run. The integer is the exit code |
| Calls `next()` and returns nothing | The exit code of the rest of the chain is passed on. `await next();` alone is enough |
| Calls `next()` and returns a non-negative integer | The integer replaces the exit code |

`requireTitle` is the first case. It prints a diagnostic and returns `2` before the command runs. The outer middlewares still resume, with that code:

```console
$ deno run --allow-env middlewares.ts label
> module
> controller
> method
label: supply a title
< method 2
< controller 2
< module 2
$ echo $?
2
```

`strict` is the third case. `label` succeeds and leaves a warning in `ctx.state` for a title longer than 20 characters, and `strict` turns that success into `4`:

```console
$ deno run --allow-env middlewares.ts label "The Left Hand of Darkness"
> module
> controller
> method
[classics] The Left Hand of Darkness
< method 4
< controller 4
< module 4
```

Any other use of `next()` or of the return value makes the run fail. The error goes to the command's error handler, or is printed as `Error: <message>` with status `1`:

| The middleware | Code | Message |
| --- | --- | --- |
| Calls `next()` twice | `CHO_CORE_NEXT_CALLED_TWICE` | `middleware <name>: next() called more than once` |
| Returns nothing without calling `next()` | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` | `middleware <name> returned no exit code: return an exit code or call next()` |
| Returns something that is not an exit code | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` | `middleware <name> must return an exit code or nothing, got <typeof>` |

## Inject a dependency

Use an injectable class with a `handle(ctx, next)` method when the check needs configuration or a service. `FindShelf` above depends on `Shelves`. Register the class as a provider visible in the module that declares the controller, and pass the class to `@Middlewares`. The pipeline creates it the first time a command it applies to runs, and keeps it. Help and version output bypass the pipeline entirely, so they create nothing.

A class the module cannot inject is a wiring mistake, reported by `ChoCommand.create` and not by the first run: `CHO_COMMAND_NOT_VISIBLE` when no provider or import supplies it, `CHO_COMMAND_AMBIGUOUS_CLASS` when two imports export it, and `CHO_CORE_INVALID_MIDDLEWARE` for a class with no `handle` method.

For exceptions in a middleware, see [Report failures and exit codes](/command/errors). An error thrown by a middleware goes to the same `@Catch` or `onError` as an error of its command.

## Try it: keep one run's state local

`ctx.state` belongs to one run, and a controller to the application. The test below runs one command twice in one application. The middleware counts its visits in the state, and the controller counts its runs in a field. Save as `state_test.ts`:

<<< @/examples/command/state_test.ts

::: code-group

```sh [Deno]
deno test state_test.ts
```

```sh [Node.js]
npx tsx --test state_test.ts
```

```sh [Bun]
bun test state_test.ts
```

:::

The test passes: the second run returns `21`, not `22`. The controller remembered the first run, and the state did not. Put what belongs to a run in `ctx.state`, and what belongs to the application in a provider.
