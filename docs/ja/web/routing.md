---
description: "chō が 4 つのレベルからルートのパスを組み立てる方法、2 つが一致したときにどちらが選ばれるか、ルートの規則とエラーコードを説明します。"
---

# メソッドを URL に対応付ける

ルートは、HTTP 動詞とパスによって公開インスタンスメソッドを特定します。[`@Get`](/api/web#symbol-Get)、[`@Post`](/api/web#symbol-Post)、[`@Put`](/api/web#symbol-Put)、[`@Patch`](/api/web#symbol-Patch)、[`@Delete`](/api/web#symbol-Delete)、[`@Head`](/api/web#symbol-Head)、[`@Options`](/api/web#symbol-Options) のいずれかを使います。現在のパスには `""` を渡します。すべてのレベルが空の場合、`@Get("")` は `/` を配信します。

このページのサンプルは完結したファイルです。必要なのは [本を JSON として配信する](/ja/web/quick-start) のような `@chojs/web` を入れたプロジェクトだけで、その `app.ts` は変更しません。それぞれを指定の名前で保存して実行します。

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

## 完全なパスを組み立てる {#assemble-the-full-path}

| レベル | 例 | ここまでの結果 |
| --- | --- | --- |
| アプリケーションの `prefix` | `"api"` | `/api` |
| 宣言するモジュールの `route` | `"v1"` | `/api/v1` |
| コントローラーの `route` | `"books"` | `/api/v1/books` |
| メソッドのルート | `":id"` | `/api/v1/books/:id` |

宣言するモジュールとは、`controllers` にそのコントローラーを列挙しているモジュールです。chō はこのようなモジュールを**フィーチャーモジュール**と呼びます。パスに寄与するのはそのモジュールだけです。別のモジュールから `BooksModule` をインポートしても、そのルートがインポート側の `route` の下に入れ子になることはありません。すべての機能で共有するパスセグメントには、アプリケーションのプレフィックスを使います。

## 一致の順序 {#matching-order}

これを `routing.ts` として保存します。フィーチャーのルートとアプリケーションのプレフィックスの下に、固定パスと、パラメーター付きの兄弟ルートを宣言し、メモリ内で 10 件のリクエストを送ります。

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

固定パスは、パラメーター付きの兄弟ルートより前に宣言します。組み込みルーターと Hono は、最初に宣言された一致するルートを選びます。Fastify は、どこで宣言されていても静的なルートを優先します。上の順序なら、`GET /books/featured` は 3 つすべてで `featured` に届きます。

ほかの行からは、組み込みルーターについて次のことがわかります。

- **大文字小文字と末尾のスラッシュは区別されます。** `/Books/42` と `/books/42/` は何にも一致しません。
- **既知のパスでも、動詞が違えば `405` ではなく `404` です。** ルーターは動詞とパスをまとめて照合します。
- **`HEAD` は `GET` にフォールバックします。** 明示的な `@Head` ルートがなければ、`GET` のメソッドが応答し、ボディは送られません。提供されている 3 つのリンカーはいずれもこう動作します。
- **インポートする側のモジュールのルートは追加されません。** `Library` は `route: "admin"` を持ちますがコントローラーを宣言していないので、`/api/admin/v1/…` は存在しません。

## ルートの規則とエラーコード {#route-rules-and-their-error-codes}

規則に違反するルートは、配信を始める前にアプリケーションを止めます。メソッドのルートはクラスが定義されたときに、ほかのレベルは `ChoWeb.create` の実行時に検査されます。どの失敗も、安定した `code` を持つ `ChoError` です。

| 規則 | 違反したときのコード |
| --- | --- |
| `"books/:id"` のように相対セグメントで書く。先頭や末尾のスラッシュ、空のセグメント、`.` や `..` は使えない | `CHO_WEB_INVALID_ROUTE` |
| パラメーターはセグメント全体を占める `:name` で、英字、数字、アンダースコアを使う。ワイルドカード、省略可能なセグメント、パターンはない | `CHO_WEB_INVALID_ROUTE` |
| パラメーター名は、4 つのレベルを通した完全なパスの中で 1 回だけ現れる。コントローラーの `:id` とメソッドの `:id` は拒否される | `CHO_WEB_INVALID_ROUTE` |
| 1 つのメソッドとパスは 1 つのハンドラーに属する。パラメーター名は区別に使われない。`books/:id` と `books/:isbn` は同じパス | `CHO_WEB_DUPLICATE_ROUTE` |
| `Param("name")` は、メソッドの完全なパスにあるパラメーターを指す | `CHO_WEB_UNKNOWN_PARAM` |

これを `route-errors.ts` として保存し、同じ方法で実行すると、そのうち 3 つを確認できます。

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

判定には、メッセージではなく [`isChoError`](/api/core#symbol-isChoError) でコードを使ってください。文言は変わることがあります。[アプリケーションの失敗を診断する](/ja/reference/errors)

## 基底クラスからルートを継承する {#inherit-routes-from-a-base-class}

コントローラーは、自身のルートに加えて基底クラスのルートも持ちます。基底クラスにデコレーターは不要です。`@Controller` を付けた各サブクラスは、継承したメソッドを自身の `route` の下に持ちます。

- オーバーライドは、独自に宣言しないかぎり、継承したルートと継承した `@Args` を**保持**します。
- オーバーライドに付けた `@Middlewares` は、継承したミドルウェアに**追加**されます。継承したものが先に実行されます。
- オーバーライドに付けた HTTP メソッドデコレーターは、継承したルートを**置き換え**ます。

これを `inherit.ts` として保存し、同じ方法で実行します。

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

`Books.find` はルート `:id` と `Param("id")` を保持し、両方のミドルウェアの内側で実行されました。`base` が `books` を包むので、戻りの経路では `books` が先にヘッダーを追加します。`Maps.list` は `/maps/all` に移動し、`/maps` はもう存在しません。

## 実行されないルートを見つける {#find-a-route-that-never-runs}

`404` が返ったら、ハンドラーをデバッグする前に、何が登録されたかを確認します。それを示すツールが 2 つあります。

**デバッグログ。** `CHO_DEBUGLOG=cho:web` を設定すると、chō はアプリケーションの作成時に、各ルートをメソッド、完全なパス、ハンドラーとともに stderr に書き出します。上の `routing.ts` では次のようになります。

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

動詞、プレフィックス、大文字小文字、固定ルートとパラメーター付きルートの順序を、送ったリクエストと見比べます。同じログには、エラーハンドラーが受け取った各エラーも記録されます。[ルーティング、注入、配信をトレースする](/ja/reference/debugging)

**エンドポイントの表。** `@chojs/dev` の `printEndpoints(app)` は、同じルートをモジュールとミドルウェアとともに出力します。`@Sse` と `@Ws` のルートも列挙されるように、`types` フィルターなしで呼び出します。インストールコマンドと完全な例は [`@chojs/dev`でルートを調べる](/ja/web/mounted-routes) にあります。

```ts
import { printEndpoints } from "@chojs/dev";

printEndpoints(app);
```

期待したメソッドとパスがあるなら、同じリクエストを `app.handler` に送り、レスポンスを調べます。固定ルートとパラメーター付きルートが重なっている場合は、どちらが先に宣言されているかを確認します。どちらが選ばれるかを決めるのは chō ではなくルーターです。

## パーセントエンコードされたパスパラメーター {#percent-encoded-path-parameters}

上の `byId` ハンドラーでは、`GET /books/First%20Edition` は `Param("id")` に `"First Edition"` を渡します。組み込みルーターは、取り出したセグメントを 1 回だけデコードするので、`/books/a%2Fb` は 1 つの ID `"a/b"` を渡します。その値をそのまま検索に渡してください。

不正なエンコードの扱いはルーターによって異なります。組み込みルーターでは、`GET /books/%` はルートハンドラーの実行前に HTTP 400 になります。ルーターレベルのミドルウェアは、その場合もレスポンスを包めます。`ChoRouter.match` を直接呼び出すと、ステータス 400 の `HttpError` がスローされます。Fastify も 400 で応答します。Hono は、不正なパラメーターを受け取ったまま渡します。
