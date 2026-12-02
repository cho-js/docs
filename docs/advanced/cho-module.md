---
description: Build a new kind of entry point on chō, a named job, with a method decorator and a runner over the injector.
---

# Build a runner for decorated methods

::: warning For authors of runners and extensions
This page is for someone who adds a new kind of entry point to chō. An application does not need it. It uses `@chojs/core`, which is internal: its API, and above all its `snake_case` functions, can change in any release, without a major version. Pin the version you build against, and check your extension when you upgrade.
:::

A transport adapter consumes routes that chō already understands. A package that introduces a new kind of entry point also needs to describe and discover the methods itself. This example implements a named job that runs on demand.

## Declare a job

Install `@chojs/core` as in [Use the injector directly](/advanced/core#resolve-a-service). Save the decorator as `job.ts`.

<<< @/examples/jobs/job.ts

`@Job("refresh")` calls [`decorated_method`](/api/core-di#symbol-decorated_method) to normalize standard and legacy decorator arguments. It writes a package-specific symbol to the metadata of the method.

## Discover and run the jobs

Save the runner beside it as `main.ts`.

<<< @/examples/jobs/main.ts

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```text
Jobs: refresh, reindex
Catalog refreshed
```

1. `injector.controllers()` yields each controller with its declaring module. The runner reads only methods carrying the job symbol and rejects duplicate public names.
2. The list of names is printed before any controller is created. Listing jobs therefore stays independent of the resources a job needs.
3. Calling the registered function resolves the controller in `node.owner` and invokes the method on the instance, preserving `this`.
4. `finally` releases the injector on both success and failure.

## Try it

Change `@Job("reindex")` to `@Job("refresh")` and run `main.ts` again. Discovery fails before either job runs: the process ends with the uncaught `Error: Duplicate job: refresh`, and prints neither the list nor `Catalog refreshed`.

## Extend the contract

To support middleware, decide what the downstream call returns. Collect the declaring module, controller and method middleware in that order. Use [`resolve_handle`](/api/core-di#symbol-resolve_handle) for injectable middleware classes and [`compose`](/api/core-utils#symbol-compose) from `@chojs/core/utils` for dispatch. Define whether errors propagate, are translated or are considered settled. Publish these semantics along with your decorator and context types.

Test the extension with standard and legacy decorators, inherited methods, duplicate names and a failed asynchronous job.

## Exercise both decorator conventions

The core test helpers can apply `Job` to an ordinary method in both supported call shapes. Use a fresh method or class for each case so metadata from one case cannot satisfy the other. Save this file as `conventions.ts` beside `job.ts` and run it like `main.ts`.

```ts
import { read_method_metadata } from "@chojs/core/di";
import { legacy, tc39, tc39_record } from "@chojs/core/utils/test_utils";
import { Job } from "./job.ts";

class OlderJobs { refresh() {} }
legacy(Job("refresh"), OlderJobs, "refresh");
console.log(read_method_metadata(OlderJobs, "refresh"));

class StandardJobs { refresh() {} }
const method = StandardJobs.prototype.refresh;
tc39(Job("refresh"), method, "refresh");
console.log(tc39_record(method, "refresh"));
```

Both records carry the symbol of the job and the name `refresh`. On Deno the output is:

```text
{ Symbol(library.jobs.name): "refresh" }
{ Symbol(library.jobs.name): "refresh" }
```

Node.js and Bun print the same two records in their own format.

## Capture the output of a run

For a CLI extension, capture the public output and the numeric result together. Save this file as `capture.ts` and run it the same way. It prints the result `0` and the array of the lines that were logged, `Catalog refreshed`.

```ts
import { capture } from "@chojs/core/utils/test_utils";

const { result, output } = await capture(async () => {
  console.log("Catalog refreshed");
  return 0;
});
console.log(result, output.log); // 0, ["Catalog refreshed"]
```

[`@chojs/core/utils/test_utils`](/api/core-utils-test_utils)
