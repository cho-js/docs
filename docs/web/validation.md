---
description: Give an argument reader a Standard Schema or a parse object and put validate() on the route, so invalid input is answered 400 before the handler.
---

# Validate and transform input

A request body or query parameter starts as external data. Give its reader a validator, then put [`validate()`](/api/web#symbol-validate) on the route. The value the validator returns becomes the method argument, so a validator can also convert.

A validator is one of two things:

- **A Standard Schema**, the primary form: the schemas of Zod, Valibot, ArkType and other libraries that implement [Standard Schema](https://standardschema.dev/) are passed as they are. `@chojs/web` depends on none of them.
- **An object with a `parse(value)` method** that returns the value or throws, for a check you write yourself.

[Use one schema at the application boundary](/guide/standard-schema) explains the two forms and their types for web and message applications alike.

## Validate a body with a schema, and a query with `parse`

This sample uses [Zod](https://zod.dev) 4 for the body and a hand-written `parse` object for the query. Install Zod in a project that has `@chojs/web`, such as the one of [Serve a book as JSON](/web/quick-start):

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

Save this complete file as `validation.ts`. It does not change the project's `app.ts`.

```ts
import { z } from "zod";
import {
  Args, Body, ChoWeb, Controller, Get, Middlewares, Module, Post, Query, validate,
} from "@chojs/web";

const NewBook = z.object({
  title: z.string().trim().min(1),
  year: z.number().int().optional(),
});

const pageNumber = {
  parse(value: unknown): number {
    if (value === undefined) return 1;
    if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value) ||
        !Number.isSafeInteger(Number(value))) {
      throw new Error("page must be a positive integer");
    }
    return Number(value);
  },
};

@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Post("")
  @Args(Body(NewBook))
  create(book: z.infer<typeof NewBook>) { return book; }

  @Get("")
  @Args(Query("page", pageNumber))
  list(page: number) { return { page }; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (path: string, body?: unknown) => {
  const response = await app.handler(new Request("http://library" + path, {
    method: body === undefined ? "GET" : "POST",
    body: body === undefined ? null : JSON.stringify(body),
  }));
  console.log(response.status, await response.text());
};
await show("/books", { title: "  The Odyssey ", year: -700 });
await show("/books", { title: " ", year: "old" });
await show("/books");
await show("/books?page=2");
await show("/books?page=zero");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env validation.ts
```

```sh [Node.js]
npx tsx validation.ts
```

```sh [Bun]
bun run validation.ts
```

:::

```text
200 {"title":"The Odyssey","year":-700}
400 {"error":"Invalid request","source":"body","issues":[{"message":"Too small: expected string to have >=1 characters","path":["title"]},{"message":"Invalid input: expected number, received string","path":["year"]}]}
200 {"page":1}
200 {"page":2}
400 {"error":"Invalid request","source":"query","key":"page","issues":[{"message":"page must be a positive integer"}]}
```

| Request | Status | Result |
| --- | --- | --- |
| `POST /books` with a padded title | 200 | The handler receives the trimmed title: the schema converted it |
| `POST /books` with a blank title and a text year | 400 | One issue for each field, with its `path` |
| `GET /books` | 200 | `parse` supplied the default, `{"page":1}` |
| `GET /books?page=2` | 200 | The handler receives the number `2`, not the string |
| `GET /books?page=zero` | 400 | `source` is `"query"` and `key` is `"page"` |

The default answer to invalid input is `400` with `error: "Invalid request"`, `source` (`param`, `query`, `header`, `body` or `form`), `key` when the reader has one, and an `issues` array. Each issue has a `message`, and a `path` of string or numeric keys when it is about a part of the value. The body has this shape for every library: other fields a library writes in an issue are not sent. The issue messages are the library's, and their wording can change with its version.

## Place the middleware

Attach `validate()` with [`@Middlewares`](/api/web#symbol-Middlewares) to a method, a controller or a feature module (the module that declares the controller). It covers the handlers under it. There is no application-wide switch.

- **Validation runs at one moment, wherever `validate()` is declared:** after every middleware of the route, just before the handler. An authentication middleware can therefore reject a request before chō reads its body.
- **Without `validate()` on the route, validators do not run.** The handler receives each value as its reader extracts it, not converted, although the TypeScript type of the parameter still comes from the validator. A TypeScript annotation or `Body<T>()` alone performs no runtime check either.
- **A body that cannot be parsed** (invalid JSON) is answered by `validate()` as invalid input. Without the middleware it is an error like any other and goes through [route error handling](/web/error-handling).
- **Async validators are supported.** A validator that returns a promise is awaited.

## Set the error format, and tell invalid input from a failure {#on-invalid}

`validate({ onInvalid })` replaces the default answer. The function receives what failed and the request context, and what it returns is the response. Returning `undefined` selects the default answer.

| Property of the first argument | Holds |
| --- | --- |
| `source` | Where the reader reads from: `"param"`, `"query"`, `"header"`, `"body"` or `"form"` |
| `key` | The reader's key, when it has one |
| `issues` | What is not valid, as in the default body |
| `error` | What was thrown, when something was: by a `parse` method, or by a body that cannot be parsed. A Standard Schema reports invalid input in its result and throws nothing, so `error` is absent for one |

**A schema that throws is not a `400`.** A Standard Schema says what is invalid in its result. What its `validate` function throws (a lookup that failed, say) is an error like any other: it goes to the route's error handler, answers `500` by default, and `onInvalid` is not called. A `parse` object has only one way to refuse, so whatever it throws is invalid input.

Save this complete file as `invalid.ts`. Its schema is written by hand, to show both outcomes without a library.

```ts
import {
  Args, ChoWeb, Controller, Get, Middlewares, Module, Query, type StandardSchemaV1, validate,
} from "@chojs/web";

const shelf: StandardSchemaV1<unknown, string> = {
  "~standard": {
    version: 1,
    vendor: "library",
    validate(value) {
      if (value === "offline") throw new Error("the shelf index is offline");
      return typeof value === "string" && /^[A-Z][0-9]+$/.test(value)
        ? { value }
        : { issues: [{ message: "a shelf is a letter and a number" }] };
    },
  },
};

@Controller({ route: "shelves" })
class Shelves {
  @Middlewares(validate({
    onInvalid: ({ source, key, issues, error }, ctx) =>
      Response.json({
        field: key ?? source,
        problems: issues.map((issue) => issue.message),
        path: ctx.url.pathname,
        threw: error !== undefined,
      }, { status: 422 }),
  }))
  @Get("")
  @Args(Query("shelf", shelf))
  find(shelf: string) { return { shelf }; }

  @Get("unchecked")
  @Args(Query("shelf", shelf))
  unchecked(shelf: string) { return { shelf }; }
}

@Module({ controllers: [Shelves] })
class Library {}

const app = await ChoWeb.create(Library);
for (const path of ["/shelves?shelf=B7", "/shelves?shelf=7", "/shelves/unchecked?shelf=7", "/shelves?shelf=offline"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(response.status, await response.text());
}
await app.close();
```

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web deno run --allow-env invalid.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web npx tsx invalid.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web bun run invalid.ts
```

:::

```text
15:55:27.230 cho:web Shelves.unchecked has an argument with a validator and no validate() middleware: it is not validated
15:55:27.230 cho:web GET /shelves -> Shelves.find
15:55:27.230 cho:web GET /shelves/unchecked -> Shelves.unchecked
15:55:27.231 cho:web application Library created +2ms
200 {"shelf":"B7"}
422 {"field":"shelf","problems":["a shelf is a letter and a number"],"path":"/shelves","threw":false}
200 {"shelf":"7"}
Error: the shelf index is offline
    at Object.validate (…)
500 Internal Server Error
```

The stack trace is shortened here. What the output shows:

1. The first line is the debug log naming a handler that has a validator and no `validate()`. Run with `CHO_DEBUGLOG=cho:web` when a validator seems to be ignored. [Trace routing, injection and delivery](/reference/debugging)
2. `shelf=7` is invalid input: `onInvalid` answers `422`.
3. The same value on `unchecked` reaches the handler as it was sent, because nothing covers that route.
4. `shelf=offline` makes the schema throw. No error handler is declared, so the built-in router logs the error and answers `500`.

## Validate an entire document

A field reader such as `Body("title", validator)` works for an independent field. Use a validator on [`Body`](/api/web#symbol-Body) itself when several fields must agree. This example normalizes whitespace and validates the relationship between two quantities.

```ts
import type { ChoParseValidator } from "@chojs/web";

type Stock = { isbn: string; copies: number; reserved: number };

const stock: ChoParseValidator<Stock> = {
  parse(input) {
    if (typeof input !== "object" || input === null) throw new Error("Expected stock data");
    const { isbn, copies, reserved } = input as Record<string, unknown>;
    if (typeof isbn !== "string" || !isbn.trim()) throw new Error("Supply an ISBN");
    if (typeof copies !== "number" || !Number.isSafeInteger(copies) || copies < 0) {
      throw new Error("copies must be a non-negative integer");
    }
    if (typeof reserved !== "number" || !Number.isSafeInteger(reserved) ||
        reserved < 0 || reserved > copies) {
      throw new Error("reserved must be between zero and copies");
    }
    return { isbn: isbn.trim(), copies, reserved };
  },
};
```

Attach `@Args(Body(stock))` to a POST handler under `@Middlewares(validate())`. A request with two copies and three reservations now fails before the write. A schema library can provide the same `parse` contract. If its asynchronous API is named `parseAsync`, adapt it as `{ parse: (value) => schema.parseAsync(value) }`.
