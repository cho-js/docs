---
description: Write a linker that registers the compiled routes of a chō web application on a router of your own, by calling route.handle for each match.
---

# Implement an HTTP linker

A **linker** registers the compiled routes of a chō application on a router; it is what the `linker` option of `ChoWeb.create` takes. To serve chō routes from a router that has no adapter, write one. The linker does no plumbing: each route it receives is ready to call. `route.handle` creates the request context, runs the middleware, resolves the arguments, calls the controller and converts the result. Your code only matches a request to a route and passes on the path parameters.

## The contract

The types come from `@chojs/web/linker`.

| `Route` member | Holds |
| --- | --- |
| `method` | The HTTP method, upper case: `"GET"` |
| `path` | The full path, application prefix included, with `:name` parameters: `"/api/books/:id"` |
| `name` | Where the route is declared, for logs: `"Books.find"` |
| `handle(req, params?, native?, state?)` | Answers a matching request with a `Promise<Response>` |
| `socket` | `true` for a `@Ws` route; absent otherwise |

`Linker<T>` has one method, `link(routes)`, which receives the routes in declaration order and returns a `Linked<T>`:

| `Linked<T>` member | What it is |
| --- | --- |
| `instance` | Your router's own object. The application exposes it as `app.linked.instance` |
| `handler` | A function `(req: Request) => Promise<Response>`. It becomes `app.handler` |
| `mount(route)` | Registers one more route after `link`. It is what `app.mount` calls, and with it `openApi` and `devRoutes` |

## Connect a router

The router below is written by hand, so that every call of the contract is visible: a list of routes, compared segment by segment. With an existing HTTP library, `add` becomes its registration call and `fetch` its request handler. Save this as `table-linker.ts`.

```ts
import type { Linked, Linker, Route } from "@chojs/web/linker";

/** What handlers of an application on this router see as `ctx.native`. */
export type TableNative = { readonly matched: string };

/** A router written by hand: a list of routes, compared segment by segment. */
export class TableRouter {
  readonly #routes: Route[] = [];

  add(route: Route): void {
    this.#routes.push(route);
  }

  #find(method: string, pathname: string) {
    const actual = pathname.split("/");
    for (const route of this.#routes) {
      const expected = route.path.split("/");
      if (route.method !== method || expected.length !== actual.length) continue;
      const params: Record<string, string> = {};
      const matches = expected.every((segment, index) => {
        if (!segment.startsWith(":")) return segment === actual[index];
        if (actual[index] === "") return false;
        params[segment.slice(1)] = decodeURIComponent(actual[index]!);
        return true;
      });
      if (matches) return { route, params };
    }
    return undefined;
  }

  readonly fetch = async (req: Request): Promise<Response> => {
    const { pathname } = new URL(req.url);
    let found;
    try {
      // This router's choice: HEAD is answered by the GET route.
      found = this.#find(req.method, pathname) ??
        (req.method === "HEAD" ? this.#find("GET", pathname) : undefined);
    } catch {
      return new Response("Bad Request", { status: 400 }); // decodeURIComponent threw
    }
    if (!found) return new Response("Not Found", { status: 404 });

    const native: TableNative = { matched: found.route.name };
    const state = new Map<PropertyKey, unknown>([["router", "table"]]);
    try {
      // The contract: the same Request, the decoded parameters, and optionally
      // this router's own context and the state of the request.
      const response = await found.route.handle(req, found.params, native, state);
      return req.method === "HEAD" ? new Response(null, response) : response;
    } catch (error) {
      // The route rejected: it failed and no error handler answered.
      console.error(found.route.name, "failed:", (error as Error).message);
      return new Response("Internal Server Error", { status: 500 });
    }
  };
}

export class TableLinker implements Linker<TableRouter> {
  link(routes: readonly Route[]): Linked<TableRouter> {
    const instance = new TableRouter();
    const mount = (route: Route) => instance.add(route);
    routes.forEach(mount); // the declared routes, in declaration order
    return { instance, handler: instance.fetch, mount }; // mount: for app.mount, later
  }
}
```

The four arguments of `route.handle`:

1. **`req`**: the `Request` the router was given, the same object and not a copy.
2. **`params`**: the path parameters of the match, already decoded. `Param("id")` reads them.
3. **`native`**, optional: the router's own request context. Handlers see it as `ctx.native`.
4. **`state`**, optional: a `Map` for the request, when something ran before the route and has values to pass on. Handlers see it as `ctx.state`. Without it the route starts with an empty one.

`handle` resolves with the response, also for an `HttpError`: the route answers that itself. It **rejects** only when the route failed and no error handler answered. The router decides what to send then; `500` is what the supplied linkers send.

## Run it

Save this as `table-check.ts` beside `table-linker.ts`. Both files need only `@chojs/web`.

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param,
} from "@chojs/web";
import { TableLinker, type TableNative } from "./table-linker.ts";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }

  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    const native = ctx.native as TableNative;
    return { id, matched: native.matched, router: ctx.state.get("router") };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api", linker: new TableLinker() });
app.mount("GET", "health", () => ({ status: "ok" })); // goes through Linked.mount

const send = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  console.log(method, path, "->", response.status, await response.text());
};
await send("GET", "/api/books/featured");
await send("GET", "/api/books/First%20Edition");
await send("GET", "/api/books/%");
await send("HEAD", "/api/books/42");
await send("GET", "/api/shelves");
await send("GET", "/api/books/broken");
await send("GET", "/health");
console.log(app.routes.map((route) => route.method + " " + route.path).join(", "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env table-check.ts
```

```sh [Node.js]
npx tsx table-check.ts
```

```sh [Bun]
bun run table-check.ts
```

:::

```text
GET /api/books/featured -> 200 ["42"]
GET /api/books/First%20Edition -> 200 {"id":"First Edition","matched":"Books.find","router":"table"}
GET /api/books/% -> 400 Bad Request
HEAD /api/books/42 -> 200 
GET /api/shelves -> 404 Not Found
Books.broken failed: shelf index is corrupt
GET /api/books/broken -> 500 Internal Server Error
GET /health -> 200 {"status":"ok"}
GET /api/books/featured, GET /api/books/broken, GET /api/books/:id, GET /health
```

These seven requests are the checks any new linker should pass: a literal route declared before a parameterized sibling, a percent-encoded parameter, a malformed one, `HEAD`, an unknown path, a method that throws with no error handler, and a route registered late through `mount`. The handler read `ctx.native` and `ctx.state` as the router supplied them. Add a streaming route when the router promises streaming.

## What the router decides

chō leaves these to the router, and the three supplied linkers differ on some of them. State your choices where users of the linker will read them. [Choose an HTTP adapter](/adapters/) has the answers of the supplied ones.

- **Which route wins** when a literal and a parameterized path both match. `TableRouter` takes the first declared.
- **`HEAD` without a `@Head` route.** The supplied linkers let the `@Get` route answer, without the body.
- **The answer to a miss**, and to a path parameter that cannot be decoded.
- **What a rejected `handle` becomes**, and where it is logged.
- **Parameter syntax.** When the router writes parameters differently, translate chō's `:name` segments during registration.
- **When `mount` stops working.** `mount` must register a route exactly as `link` does: same `HEAD` answer, same `ctx.native`, matched after the routes already there. It is synchronous. If the router can no longer take a route, because its server is ready or it answered a request, throw from `mount`, so that `app.routes` stays accurate.

## Routes that upgrade to a WebSocket

A `@Ws` route arrives with `socket: true`. Register it as any `GET` route. chō performs the upgrade, in `app.handler`, `app.upgrade` or `serve(app)`, and the linker has nothing more to do as long as two rules hold:

- **The route receives the `Request` the router was given.** chō recognizes an accepted upgrade by that object. A router that hands the route a copy of the request refuses every upgrade.
- **The answer of the route goes out with its status.** A route that accepted answers `426`, and whoever upgrades replaces that response. The response may be copied to add a header, as long as the status stays.

`TableRouter` keeps both, and a `@Ws` controller works through it unchanged. A router that holds the server itself cannot leave the upgrade to `serve`: it upgrades the connection with `app.upgrade`, or refuses such a route in `link`, as `FastifyLinker` does. [Add a WebSocket endpoint](/web/websockets)
