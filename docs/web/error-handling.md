---
description: Answer a request with HttpError, translate other failures with @Catch and onError, and know which single handler receives an error.
---

# Translate route failures into HTTP responses

Throw an [`HttpError`](/api/web#symbol-HttpError) when the route knows what the client should receive. In the `app.ts` of [Build a writable book catalog](/web/example), add `HttpError` to the import from `@chojs/web` and replace the body of `Books.find` with these three lines.

```ts
const book = this.catalog.find(id);
if (book === undefined) throw new HttpError(404, "Book not found");
return book;
```

Start the server with the `main.ts` and run command of [Serve a book as JSON](/web/quick-start), then:

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

When a catalog is temporarily unavailable, a route or middleware can tell the client when to retry.

```ts
throw new HttpError(503, "Catalog index rebuild in progress", {
  headers: { "Retry-After": "30" },
});
```

| Request outcome | What the client receives |
| --- | --- |
| The copy is missing | Status `404` and `{"error":"Book not found"}` |
| The catalog is rebuilding | Status `503`, `Retry-After: 30` and `{"error":"Service Unavailable"}` |

`new HttpError(status, message?, { headers?, cause? })` accepts integer statuses from 400 through 599. Write 4xx messages for the caller. For a 5xx response chō sends the status text in the body and keeps the supplied message and cause for the logs. Omitting the message uses the status text. There is one class and no class for each status: code that handles an error looks at `error.status`.

## Set a policy for a route or application

![For a matched route, select the first configured handler in order: method @Catch, controller @Catch, feature module @Catch, then application onError. Exactly one receives the error.](/diagrams/http-errors.svg)

For a controller route, chō selects the closest [`@Catch`](/api/web#symbol-Catch): on the method, else on the controller, else on the feature module (the module that declares the controller), else the application's `onError`. **Exactly one handler receives the error**, including an `HttpError`. A nearer `@Catch` that returns nothing does not pass the error to the next level.

An error handler takes two forms:

- **A function** `(error, ctx)`.
- **A class** with a `handle(error, ctx)` method. The injector creates it, so it can have dependencies. Mark it `@Injectable` and list it in the `providers` of the declaring module, or of a module that exports it to that one.

What the handler does decides the answer:

| The handler | The client receives |
| --- | --- |
| Returns a `Response`, or a value converted like a handler's [result](/web/responses) | That response |
| Returns nothing (`undefined`) | The error is not handled: an `HttpError` answers with its own status, any other error is answered `500` by the router |
| Throws an `HttpError` | The status of the one it threw |

An error handler that only logs therefore never hides a failure. To answer with an empty body, return a `Response`.

The sample is a complete file with both forms and an `onError`. It needs only a project with `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start), and does not change its `app.ts`. Save it as `errors.ts`.

```ts
import {
  Args, Catch, ChoWeb, type ChoWebContext, Controller, Get, HttpError, Injectable,
  isHttpError, Module, Param, Post,
} from "@chojs/web";

class OnLoan extends Error {}

@Injectable()
class Incidents {
  readonly paths: string[] = [];
}

@Injectable([Incidents])
class LoanErrors {
  constructor(readonly incidents: Incidents) {}

  handle(error: unknown, ctx: ChoWebContext) {
    this.incidents.paths.push(ctx.url.pathname);
    if (error instanceof OnLoan) {
      throw new HttpError(409, "The book is on loan");
    }
    // Returning nothing leaves the error as it is.
  }
}

@Catch(LoanErrors) // class form, on the controller
@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    if (id === "rebuilding") {
      throw new HttpError(503, "Catalog index rebuild in progress", {
        headers: { "Retry-After": "30" },
      });
    }
    if (id !== "42") throw new HttpError(404, "Book not found");
    return { id, title: "The Odyssey" };
  }

  @Post(":id/loans")
  lend() {
    throw new OnLoan();
  }

  @Catch((error, ctx) => // function form, on the method
    Response.json({ error: String(error), book: ctx.params.id }, { status: 502 })
  )
  @Get(":id/cover")
  cover() {
    throw new Error("cover store offline");
  }
}

@Controller({ route: "shelves" })
class Shelves {
  @Get(":id")
  find() {
    throw new Error("shelf index offline");
  }
}

@Module({ providers: [Incidents, LoanErrors], controllers: [Books, Shelves] })
class Library {}

const app = await ChoWeb.create(Library, {
  onError(error, ctx) {
    if (isHttpError(error)) return error.toResponse();
    return Response.json({ error: "Internal error", path: ctx.url.pathname }, { status: 500 });
  },
});
const show = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  const retry = response.headers.get("retry-after");
  console.log(method, path, "->", response.status, await response.text(), retry ? "retry-after: " + retry : "");
};
await show("GET", "/books/42");
await show("GET", "/books/missing");
await show("GET", "/books/rebuilding");
await show("POST", "/books/42/loans");
await show("GET", "/books/42/cover");
await show("GET", "/shelves/B7");
console.log("LoanErrors saw:", (await app.injector.resolve(Incidents)).paths.join(" "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env errors.ts
```

```sh [Node.js]
npx tsx errors.ts
```

```sh [Bun]
bun run errors.ts
```

:::

```text
GET /books/42 -> 200 {"id":"42","title":"The Odyssey"} 
GET /books/missing -> 404 {"error":"Book not found"} 
GET /books/rebuilding -> 503 {"error":"Service Unavailable"} retry-after: 30
POST /books/42/loans -> 409 {"error":"The book is on loan"} 
GET /books/42/cover -> 502 {"error":"Error: cover store offline","book":"42"} 
GET /shelves/B7 -> 500 {"error":"Internal error","path":"/shelves/B7"} 
LoanErrors saw: /books/missing /books/rebuilding /books/42/loans
```

- `LoanErrors` received the two `HttpError`s of `find` and returned nothing, so each answered for itself.
- It turned the domain error `OnLoan` into a `409` by throwing an `HttpError`.
- The method's own `@Catch` answered for `cover`; `LoanErrors` did not see that error.
- `Shelves` has no `@Catch` at any level, so the application's `onError` answered.

[`isHttpError`](/api/web#symbol-isHttpError) recognizes an `HttpError` thrown by another copy of the web package, which `instanceof` does not. `toResponse()` builds a fresh JSON response with the error's status and headers: call it to answer as chō would after doing something of your own. Without any handler, chō converts an `HttpError` itself and passes other errors to the router, which answers `500`. With the built-in router that error is also written with `console.error`.

A **mounted route** (a route added to a created application with [`app.mount`](/web/application#mount-a-route), such as the OpenAPI page) belongs to no controller: no `@Catch` applies to it, and only the application's `onError` receives its errors.

## What is logged

chō logs route errors to the `cho:web` debug context, which is off until `CHO_DEBUGLOG=cho:web` is set. Running the sample with it adds these lines on stderr (stack traces removed):

```text
cho:web GET /books/missing answered 404: Book not found
cho:web ERROR GET /books/rebuilding failed: HttpError: Catalog index rebuild in progress
cho:web ERROR GET /books/rebuilding answered 503: HttpError: Catalog index rebuild in progress
cho:web ERROR POST /books/42/loans failed: OnLoan [Error]
cho:web POST /books/42/loans answered 409: The book is on loan
cho:web ERROR GET /books/42/cover failed: Error: cover store offline
cho:web ERROR GET /shelves/B7 failed: Error: shelf index offline
```

- An `HttpError` **below 500** that answers for itself is what the application chose to send: one plain line, with its message, and no `ERROR`.
- An `HttpError` **from 500** is logged as an `ERROR`, with the error object and its `cause`. The client only received `Service Unavailable`.
- An error given to an error handler is logged as `failed` before the handler runs, with the request's method and path. An `HttpError` below 500 is the exception: it is not a failure, and is not logged there.

With the debug context off, none of these lines is written: log what you need in `onError`. [Trace routing, injection and delivery](/reference/debugging)

## Handle failures outside the route

| Failure | Where to handle it |
| --- | --- |
| A built-in argument reader rejects input under `validate()` | Customize [validation's `onInvalid`](/web/validation#on-invalid) |
| No route matches the URL and verb | Configure the not-found answer of the router: [Choose an HTTP adapter](/adapters/) |
| An SSE iterator fails after the headers were sent | Handle the failure in the [stream producer](/web/sse) |
| A route declaration or provider prevents startup | Catch the failure from `ChoWeb.create` and inspect its framework error code: [Diagnose an application failure](/reference/errors) |
