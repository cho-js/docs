---
description: "引数リーダーに Standard Schema か parse オブジェクトを渡し、ルートに validate() を置くと、不正な入力にはハンドラーの前に 400 で応答します。"
---

# 入力のバリデーションと変換を行う

リクエストボディやクエリパラメーターは、外部のデータとして届きます。そのリーダーにバリデーターを渡し、ルートに [`validate()`](/api/web#symbol-validate) を置きます。バリデーターが返した値がメソッドの引数になるので、バリデーターで変換も行えます。

バリデーターは、次の 2 つのどちらかです。

- **Standard Schema。** これが主要な形式です。Zod、Valibot、ArkType など、[Standard Schema](https://standardschema.dev/) を実装するライブラリのスキーマをそのまま渡せます。`@chojs/web` はそのどれにも依存しません。
- **`parse(value)` メソッドを持つオブジェクト。** 値を返すか、スローします。自分で書くチェックに使います。

[アプリケーションの境界で 1 つのスキーマを使う](/ja/guide/standard-schema) では、Web アプリケーションとメッセージアプリケーションの両方について、2 つの形式とその型を説明しています。

## スキーマでボディを、`parse` でクエリをバリデーションする {#validate-a-body-with-a-schema-and-a-query-with-parse}

このサンプルでは、ボディに [Zod](https://zod.dev) 4 を、クエリに手書きの `parse` オブジェクトを使います。[本を JSON として配信する](/ja/web/quick-start) のような `@chojs/web` を入れたプロジェクトに Zod をインストールします。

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

この完結したファイルを `validation.ts` として保存します。プロジェクトの `app.ts` は変更しません。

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

| リクエスト | ステータス | 結果 |
| --- | --- | --- |
| 前後に空白のあるタイトルを付けた `POST /books` | 200 | ハンドラーは空白を取り除いたタイトルを受け取る。スキーマが変換した |
| 空白だけのタイトルとテキストの year を付けた `POST /books` | 400 | フィールドごとに 1 つの issue があり、それぞれ `path` を持つ |
| `GET /books` | 200 | `parse` がデフォルトの `{"page":1}` を与えた |
| `GET /books?page=2` | 200 | ハンドラーは文字列ではなく数値の `2` を受け取る |
| `GET /books?page=zero` | 400 | `source` は `"query"`、`key` は `"page"` |

不正な入力に対するデフォルトの応答は `400` で、`error: "Invalid request"`、`source`（`param`、`query`、`header`、`body`、`form` のいずれか）、リーダーにキーがある場合は `key`、そして `issues` 配列を含みます。各 issue は `message` を持ち、値の一部に関するものであれば、文字列または数値のキーからなる `path` も持ちます。ボディはどのライブラリでもこの形になります。ライブラリが issue に書き込むほかのフィールドは送られません。issue のメッセージはライブラリのもので、その文言はバージョンによって変わることがあります。

## ミドルウェアを配置する {#place-the-middleware}

`validate()` は、[`@Middlewares`](/api/web#symbol-Middlewares) でメソッド、コントローラー、またはフィーチャーモジュール（コントローラーを宣言するモジュール）に付けます。その配下のハンドラーが対象になります。アプリケーション全体のスイッチはありません。

- **バリデーションは、`validate()` をどこで宣言しても、同じ時点で実行されます。** ルートのすべてのミドルウェアのあと、ハンドラーの直前です。したがって、認証ミドルウェアは、chō がボディを読む前にリクエストを拒否できます。
- **ルートに `validate()` がなければ、バリデーターは実行されません。** ハンドラーは、リーダーが取り出したままの、変換されていない値を受け取ります。それでも、パラメーターの TypeScript の型はバリデーターから決まります。TypeScript の型注釈や `Body<T>()` だけでも、実行時のチェックは行われません。
- **パースできないボディ**（不正な JSON）には、`validate()` が不正な入力として応答します。このミドルウェアがなければ、ほかと同じエラーとして[ルートのエラー処理](/ja/web/error-handling)を通ります。
- **非同期のバリデーターに対応しています。** Promise を返すバリデーターは await されます。

## エラーの形式を決め、不正な入力と失敗を区別する {#on-invalid}

`validate({ onInvalid })` は、デフォルトの応答を置き換えます。この関数は、失敗した内容とリクエストコンテキストを受け取り、返したものがレスポンスになります。`undefined` を返すと、デフォルトの応答が選ばれます。

| 第 1 引数のプロパティ | 内容 |
| --- | --- |
| `source` | リーダーの読み取り元。`"param"`、`"query"`、`"header"`、`"body"`、`"form"` のいずれか |
| `key` | リーダーのキー（ある場合） |
| `issues` | 不正な内容。デフォルトのボディと同じ |
| `error` | 何かがスローされた場合の、スローされたもの。`parse` メソッドによるもの、またはパースできないボディによるもの。Standard Schema は不正な入力を結果で報告し、何もスローしないので、その場合 `error` はない |

**スローするスキーマは `400` にはなりません。** Standard Schema は、何が不正かを結果で伝えます。その `validate` 関数がスローしたもの（たとえば失敗した検索）は、ほかと同じエラーです。ルートのエラーハンドラーに渡り、デフォルトでは `500` で応答し、`onInvalid` は呼び出されません。`parse` オブジェクトには拒否する方法が 1 つしかないので、スローしたものはすべて不正な入力です。

この完結したファイルを `invalid.ts` として保存します。ライブラリなしで両方の結果を示すために、スキーマは手書きです。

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

ここではスタックトレースを短くしてあります。出力からは次のことがわかります。

1. 最初の行はデバッグログで、バリデーターがあるのに `validate()` がないハンドラーを示しています。バリデーターが無視されているように見えるときは、`CHO_DEBUGLOG=cho:web` を付けて実行してください。[ルーティング、注入、配信をトレースする](/ja/reference/debugging)
2. `shelf=7` は不正な入力です。`onInvalid` が `422` で応答します。
3. 同じ値でも `unchecked` では、送られたままハンドラーに届きます。このルートを対象にするものが何もないためです。
4. `shelf=offline` ではスキーマがスローします。エラーハンドラーが宣言されていないので、組み込みルーターがエラーをログに記録し、`500` で応答します。

## ドキュメント全体をバリデーションする {#validate-an-entire-document}

`Body("title", validator)` のようなフィールドリーダーは、独立したフィールドに向いています。複数のフィールドの整合性が必要なときは、[`Body`](/api/web#symbol-Body) 自体にバリデーターを使います。この例では、空白を正規化し、2 つの数量の関係をバリデーションします。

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

`@Middlewares(validate())` の下の POST ハンドラーに `@Args(Body(stock))` を付けます。これで、2 冊に対して予約が 3 件あるリクエストは、書き込みの前に失敗します。スキーマライブラリも同じ `parse` コントラクトを提供できます。非同期 API の名前が `parseAsync` であれば、`{ parse: (value) => schema.parseAsync(value) }` のように合わせます。
