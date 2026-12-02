---
description: One catalog service called from an HTTP route, a command-line action and a message subscription, each run in memory on Deno, Node.js or Bun.
---

# Expose one catalog through HTTP, a CLI and messages

The HTTP, command and message controllers in this example all call `Catalog.shelf(id)`. Each reads the ID from its own input format and translates the result into an HTTP response, a CLI exit status or a message reply. All three examples run in memory.

## Give the catalog a module

Start in a project directory: [Set up a chō project](/guide/getting-started) creates one for each runtime. This page uses the three application packages.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
deno add jsr:@chojs/command
deno add jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/web
npx jsr add @chojs/command
npx jsr add @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/web
bunx jsr add @chojs/command
bunx jsr add @chojs/message
```

:::

Save this shared code as `catalog.ts`.

```ts
import { Injectable, Module } from "@chojs/web";

@Injectable()
export class Catalog {
  private readonly shelves = new Map([["42", "B2"]]);

  shelf(id: string) {
    return this.shelves.get(id);
  }
}

@Module({ providers: [Catalog], exports: [Catalog] })
export class CatalogModule {}
```

`@Injectable()` declares a catalog with no constructor dependencies. Registering and exporting it under the same class token lets each importing module ask for a catalog in its own controller. The lookup returns either a shelf or `undefined`, so each controller can express a missing book in its caller’s vocabulary.

Each application package exports `Injectable` and `Module`, and a module declared with one of them can be imported by an application of another kind. The file imports them from `@chojs/web` here; `@chojs/command` or `@chojs/message` would do as well. An application does not install `@chojs/core`, the internal package they are built on.

Each root below imports the module and declares its own controller. You can deploy them independently. Each application you create this way owns its instances. To share mutable state across processes, use an external store. For two entry points inside one process, see [Share a store between HTTP and messages](/message/with-web).

## Return a resource to a browser

Save as `http.ts`. A missing ID is an HTTP concern here. The catalog does not need to construct an HTTP error.

```ts
import { Args, ChoWeb, Controller, Get, HttpError, Module, Param } from "@chojs/web";
import { Catalog, CatalogModule } from "./catalog.ts";

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const shelf = this.catalog.shelf(id);
    if (shelf === undefined) throw new HttpError(404, "Unknown book");
    return { id, shelf };
  }
}

@Module({ imports: [CatalogModule], controllers: [Books] })
class HttpRoot {}

const web = await ChoWeb.create(HttpRoot);
try {
  for (const id of ["42", "99"]) {
    const response = await web.handler(new Request("http://library/books/" + id));
    console.log(response.status, await response.text());
  }
} finally {
  await web.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env http.ts
```

```sh [Node.js]
npx tsx http.ts
```

```sh [Bun]
bun run http.ts
```

:::

```text
200 {"id":"42","shelf":"B2"}
404 {"error":"Unknown book"}
```

On Deno, `--allow-env` lets chō read its debug variables, `CHO_DEBUG` and `CHO_DEBUGLOG`. Without the flag, Deno stops and asks for the permission.

`@Args(Param("id"))` extracts the ID from the URL. `catalog.shelf(id)` performs the shared lookup. Throwing `HttpError` gives a missing result an HTTP status, while a successful object becomes a JSON response.

To expose the same handler over a socket or a Fetch event, continue with [Run chō on your platform](/guide/runtimes).

## Report a result to the shell

Save as `cli.ts`. The caller needs a line of text and an exit status. Use a named string flag to preserve identifiers such as `0042` exactly.

```ts
import { Action, ChoCommand, type ChoCommandContext, Controller, Module } from "@chojs/command";
import { Catalog, CatalogModule } from "./catalog.ts";

@Controller({ dependencies: [Catalog] })
class Desk {
  constructor(readonly catalog: Catalog) {}

  @Action("locate", { string: ["id"], describe: { id: "Book identifier" } })
  locate({ args }: ChoCommandContext) {
    const shelf = typeof args.id === "string" ? this.catalog.shelf(args.id) : undefined;
    if (shelf === undefined) {
      console.error("Unknown book");
      return 1;
    }
    console.log(shelf);
    return 0;
  }
}

@Module({ imports: [CatalogModule], controllers: [Desk] })
class CommandRoot {}

const cli = ChoCommand.create(CommandRoot, { name: "library" });
try {
  console.log(await cli.run(["locate", "--id", "42"]));
} finally {
  await cli.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env cli.ts
```

```sh [Node.js]
npx tsx cli.ts
```

```sh [Bun]
bun run cli.ts
```

:::

```text
B2
0
```

`string: ["id"]` tells the parser how to read the flag. The action passes its string value to the same lookup. On success the action prints the shelf and returns `0`, which `run` gives back and the last line prints. A missing shelf writes a diagnostic to stderr and returns status `1`: with `"99"` in place of `"42"`, the output is `Unknown book`, then `1`.

Pass `["locate", "--help"]` to see the interface built from the declaration:

```text
Usage: library locate [options] [args]

Options:
  --id <value>  Book identifier
  --help        Show this help
  --version     Show the version
0
```

For a distributed executable, the launcher passes the process arguments to `run` and forwards the exit status. [Build a shelf-label CLI](/command/quick-start)

## Answer another service

Save as `subscriber.ts`. Put the topic and request/reply types in a contract that can also be imported by the calling service. A missing book is a domain error the requester can identify by code.

```ts
import {
  ChoMessage, ChoMessageClient, contract, Controller, localSender,
  Module, ReplyError, Subscribe,
} from "@chojs/message";
import { Catalog, CatalogModule } from "./catalog.ts";

const Locate = contract<string, string>({ topic: "books.locate" });

@Controller({ dependencies: [Catalog] })
class Lookups {
  constructor(readonly catalog: Catalog) {}

  @Subscribe(Locate)
  locate(id: string) {
    const shelf = this.catalog.shelf(id);
    if (shelf === undefined) throw new ReplyError(404, "Unknown book");
    return shelf;
  }
}

@Module({ imports: [CatalogModule], controllers: [Lookups] })
class MessageRoot {}

const messages = await ChoMessage.create(MessageRoot);
try {
  const client = new ChoMessageClient(localSender(messages));
  console.log(await client.request(Locate, "42"));
} finally {
  await messages.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env subscriber.ts
```

```sh [Node.js]
npx tsx subscriber.ts
```

```sh [Bun]
bun run subscriber.ts
```

:::

It prints `B2`.

`@Subscribe(Locate)` binds the method to the shared topic and supplies the decoded JSON string. The method returns a shelf for a successful request or throws a public `ReplyError`. The local client performs the same JSON conversions that the typed caller uses over NATS. With `"99"` in the request, `client.request` rejects with that `ReplyError`. Nothing catches it here, so the runtime reports `ReplyError: Unknown book` and a stack trace.

When the caller becomes a separate process, use a [NATS sender](/message/nats). For an event with no reply, define an event contract and publish it through [Kafka](/message/kafka) or [JetStream](/message/jetstream). To accept untrusted payloads, add runtime validators to the [shared contract](/message/contracts).
