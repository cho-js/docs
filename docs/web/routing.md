---
description: How chō builds the path of a route from four levels, which route wins when two match, the route rules and their error codes.
---

# Map methods to URLs

A route identifies a public instance method by HTTP verb and path. Use [`@Get`](/api/web#symbol-Get), [`@Post`](/api/web#symbol-Post), [`@Put`](/api/web#symbol-Put), [`@Patch`](/api/web#symbol-Patch), [`@Delete`](/api/web#symbol-Delete), [`@Head`](/api/web#symbol-Head) or [`@Options`](/api/web#symbol-Options). Pass `""` for the current path. With all levels empty, `@Get("")` serves `/`.

The samples on this page are complete files. They need only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and do not change its `app.ts`. Save each under the name given and run it:

::: code-group

```sh [Deno]
deno run --allow-env routing.ts
```

```sh [Node.js]
npx tsx routing.ts
```

```sh [Bun]
bun run routing.ts
```

:::

## Assemble the full path

| Level | Example | Result so far |
| --- | --- | --- |
| Application `prefix` | `"api"` | `/api` |
| Declaring module's `route` | `"v1"` | `/api/v1` |
| Controller's `route` | `"books"` | `/api/v1/books` |
| Method route | `":id"` | `/api/v1/books/:id` |

The declaring module is the one that lists the controller in its `controllers`. chō calls such a module a **feature module**. Only that module contributes a path: importing `BooksModule` from another module does not nest its routes under the importer's `route`. Use the application prefix for a path segment shared by all features.

## Matching order

Save this as `routing.ts`. It declares a fixed path and a parameterized sibling, under a feature route and an application prefix, and sends ten requests in memory.

```ts
import { Args, ChoWeb, Controller, Get, Module, Param } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }

  @Get(":id")
  @Args(Param("id"))
  byId(id: string) { return { id }; }
}

@Module({ route: "v1", controllers: [Books] })
class BooksModule {}

@Module({ route: "admin", imports: [BooksModule] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api" });
const send = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  console.log(method, path, "->", response.status, await response.text());
};
await send("GET", "/api/v1/books/featured");
await send("GET", "/api/v1/books/42");
await send("GET", "/api/v1/Books/42");
await send("GET", "/api/v1/books/42/");
await send("POST", "/api/v1/books/42");
await send("HEAD", "/api/v1/books/42");
await send("GET", "/api/v1/books/First%20Edition");
await send("GET", "/api/v1/books/a%2Fb");
await send("GET", "/api/v1/books/%");
await send("GET", "/api/admin/v1/books/42");
await app.close();
```

```text
GET /api/v1/books/featured -> 200 ["42"]
GET /api/v1/books/42 -> 200 {"id":"42"}
GET /api/v1/Books/42 -> 404 Not Found
GET /api/v1/books/42/ -> 404 Not Found
POST /api/v1/books/42 -> 404 Not Found
HEAD /api/v1/books/42 -> 200 
GET /api/v1/books/First%20Edition -> 200 {"id":"First Edition"}
GET /api/v1/books/a%2Fb -> 200 {"id":"a/b"}
GET /api/v1/books/% -> 400 {"error":"The path parameter \"id\" cannot be decoded"}
GET /api/admin/v1/books/42 -> 404 Not Found
```

Declare fixed paths before parameterized siblings. The built-in router and Hono select the first declared route that matches. Fastify gives the static route priority wherever it is declared. With the order above, `GET /books/featured` reaches `featured` on all three.

What the other lines show, on the built-in router:

- **Case and a trailing slash count.** `/Books/42` and `/books/42/` match nothing.
- **A known path under another verb is `404`, not `405`.** The router matches the verb and the path together.
- **`HEAD` falls back to `GET`.** Without an explicit `@Head` route, the `GET` method answers and the body is not sent. The three supplied linkers do this.
- **The route of the importing module is not added.** `Library` has `route: "admin"` and declares no controller, so `/api/admin/v1/…` does not exist.

## Route rules and their error codes

A route that breaks a rule stops the application before it serves: a method route is checked when its class is defined, the other levels when `ChoWeb.create` runs. Each failure is a `ChoError` with a stable `code`.

| Rule | Code when broken |
| --- | --- |
| Write relative segments such as `"books/:id"`: no leading or trailing slash, no empty segment, no `.` or `..` | `CHO_WEB_INVALID_ROUTE` |
| A parameter is a whole segment, `:name`, with letters, digits or underscores. There are no wildcards, optional segments or patterns | `CHO_WEB_INVALID_ROUTE` |
| A parameter name appears once in the full path, across all four levels: `:id` on the controller and `:id` on the method is refused | `CHO_WEB_INVALID_ROUTE` |
| One method and path belong to one handler. Parameter names do not count: `books/:id` and `books/:isbn` are the same path | `CHO_WEB_DUPLICATE_ROUTE` |
| `Param("name")` names a parameter of the method's full path | `CHO_WEB_UNKNOWN_PARAM` |

Save this as `route-errors.ts` and run it the same way to see three of them:

```ts
import { Args, ChoWeb, Controller, Get, isChoError, Module, Param } from "@chojs/web";

@Controller({ route: "shelves/:id" })
class Twice {
  @Get("books/:id")
  find() { return "never"; }
}
@Module({ controllers: [Twice] })
class TwiceModule {}

@Controller({ route: "books" })
class Same {
  @Get(":id")
  byId() { return "a"; }
  @Get(":isbn")
  byIsbn() { return "b"; }
}
@Module({ controllers: [Same] })
class SameModule {}

@Controller({ route: "books" })
class Unknown {
  @Get(":id")
  @Args(Param("isbn"))
  find(isbn: string) { return isbn; }
}
@Module({ controllers: [Unknown] })
class UnknownModule {}

for (const root of [TwiceModule, SameModule, UnknownModule]) {
  try {
    await ChoWeb.create(root);
  } catch (error) {
    if (!isChoError(error)) throw error;
    console.log(error.code + ": " + error.message);
  }
}
```

```text
CHO_WEB_INVALID_ROUTE: Invalid route "/shelves/:id/books/:id" of Twice.find: the parameter ":id" is there twice, at two levels of the route. Give one of them another name
CHO_WEB_DUPLICATE_ROUTE: Duplicate route "GET /books/:id": declared by Same.byId and Same.byIsbn
CHO_WEB_UNKNOWN_PARAM: @Args() of Unknown.find: Param("isbn") is not a parameter of the route "/books/:id"
```

Match on the code with [`isChoError`](/api/core#symbol-isChoError), not on the message: the wording can change. [Diagnose an application failure](/reference/errors)

## Inherit routes from a base class

A controller has the routes of its base class as well as its own. The base class needs no decorator of its own; each `@Controller` subclass gets the inherited methods under its own `route`.

- An override **keeps** the inherited route and the inherited `@Args`, unless it declares its own.
- `@Middlewares` on an override **adds** to the inherited middlewares, which run first.
- An HTTP method decorator on an override **replaces** the inherited route.

Save this as `inherit.ts` and run it the same way.

```ts
import {
  Args, ChoWeb, type ChoWebMiddlewareFn, Controller, Get, Middlewares, Module, Param,
} from "@chojs/web";

const label = (name: string): ChoWebMiddlewareFn => async (_ctx, next) => {
  const response = await next();
  response.headers.append("x-ran", name);
  return response;
};

class Records {
  @Get("")
  list() { return [this.kind()]; }

  @Middlewares(label("base"))
  @Get(":id")
  @Args(Param("id"))
  find(id: string) { return { kind: this.kind(), id }; }

  kind() { return "record"; }
}

@Controller({ route: "books" })
class Books extends Records {
  override kind() { return "book"; }

  @Middlewares(label("books"))
  override find(id: string) { return { kind: "book", id: id.toUpperCase() }; }
}

@Controller({ route: "maps" })
class Maps extends Records {
  override kind() { return "map"; }

  @Get("all")
  override list() { return ["every map"]; }
}

@Module({ controllers: [Books, Maps] })
class Library {}

const app = await ChoWeb.create(Library);
for (const path of ["/books", "/books/a1", "/maps", "/maps/all", "/maps/m7"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text(), response.headers.get("x-ran") ?? "");
}
await app.close();
```

```text
/books -> 200 ["book"] 
/books/a1 -> 200 {"kind":"book","id":"A1"} books, base
/maps -> 404 Not Found 
/maps/all -> 200 ["every map"] 
/maps/m7 -> 200 {"kind":"map","id":"m7"} base
```

`Books.find` kept the route `:id` and `Param("id")`, and ran inside both middlewares: `base` wraps `books`, so `books` adds its header first on the way out. `Maps.list` moved to `/maps/all`, and `/maps` no longer exists.

## Find a route that never runs

On a `404`, look at what was registered before debugging the handler. Two tools show it.

**The debug log.** Set `CHO_DEBUGLOG=cho:web` and chō writes each route with its method, full path and handler to stderr when the application is created. For the `routing.ts` above:

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web deno run --allow-env routing.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web npx tsx routing.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web bun run routing.ts
```

:::

```text
15:53:00.719 cho:web GET /api/v1/books/featured -> Books.featured
15:53:00.720 cho:web GET /api/v1/books/:id -> Books.byId
15:53:00.720 cho:web application Library created +3ms
```

Compare the verb, the prefix, the case and the order of fixed and parameterized routes with the request you sent. The same log reports each error an error handler receives. [Trace routing, injection and delivery](/reference/debugging)

**The endpoint table.** `printEndpoints(app)` from `@chojs/dev` prints the same routes with their module and middlewares. Call it without a `types` filter, so that `@Sse` and `@Ws` routes are listed too. [Inspect routes with `@chojs/dev`](/web/mounted-routes) has the install command and a full example.

```ts
import { printEndpoints } from "@chojs/dev";

printEndpoints(app);
```

If the expected method and path are present, send the same request through `app.handler` and inspect the response. With an overlapping fixed and parameterized route, check which is declared first: the router, not chō, decides which one wins.

## Percent-encoded path parameters

For the `byId` handler above, `GET /books/First%20Edition` supplies `"First Edition"` to `Param("id")`. The built-in router decodes the captured segment once, so `/books/a%2Fb` supplies one ID, `"a/b"`. Pass that value directly to the lookup.

Malformed encoding depends on the router. With the built-in router, `GET /books/%` produces HTTP 400 before the route handler runs. Router-level middleware can still wrap the response. Calling `ChoRouter.match` directly throws an `HttpError` with status 400. Fastify also responds with 400. Hono passes the malformed parameter through as received.
