---
description: "@chojs/web に組み込まれたルーターを ChoLinker で設定します。一致するルートがないときの応答とミドルウェア、パスに一致するルートの調べ方を扱います。"
---

# 組み込みルーターを設定する

`ChoWeb.create(Library)` は、デフォルトで [`ChoLinker`](/api/web#symbol-ChoLinker) を使います。これは `@chojs/web` に組み込まれたルーターのリンカーです。アプリケーションの作成時に各ルートを `URLPattern` にコンパイルし、ほかのパッケージを必要としません。`URLPattern` がグローバルに存在する環境であればどこでも動作します。Deno、Node.js 24、Bun 1.3.4、Cloudflare Workers です。それ以外のホストでは、作成が `CHO_WEB_NO_URL_PATTERN` で失敗します。その場合は [Hono](/ja/adapters/hono) を使ってください。

ルーターにオプションを渡すには、リンカーを自分で作成します。オプションは `notFound` と `middlewares` の 2 つです。

## 一致しないリクエストをカスタマイズし、すべてのリクエストをラップし、一致を調べる {#customize-unmatched-requests-wrap-every-request-inspect-a-match}

このサンプルは、[本を JSON として配信する](/ja/web/quick-start) の `app.ts` をもとにしています。同じ場所に `router.ts` として保存してください。

```ts
import { ChoLinker, ChoWeb, type ChoWebMiddlewareFn } from "@chojs/web";
import { Library } from "./app.ts";

const showParams: ChoWebMiddlewareFn = async (ctx, next) => {
  const response = await next();
  response.headers.set("x-route-params", JSON.stringify(ctx.params));
  return response;
};

const app = await ChoWeb.create(Library, {
  prefix: "api",
  linker: new ChoLinker({
    middlewares: [showParams],
    notFound: (request) =>
      Response.json(
        { error: "No route", path: new URL(request.url).pathname },
        { status: 404 },
      ),
  }),
});

const match = app.linked.instance.match("GET", "/api/books/42");
console.log(match?.route.name, JSON.stringify(match?.params));
console.log(app.linked.instance.match("POST", "/api/books/42"));

for (const path of ["/api/books/42", "/missing"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text(), response.headers.get("x-route-params"));
}
const head = await app.handler(new Request("http://library/api/books/42", { method: "HEAD" }));
console.log("HEAD ->", head.status, JSON.stringify(await head.text()));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env router.ts
```

```sh [Node.js]
npx tsx router.ts
```

```sh [Bun]
bun run router.ts
```

:::

```text
Books.find {"id":"42"}
undefined
/api/books/42 -> 200 {"id":"42","title":"The Odyssey"} {"id":"42"}
/missing -> 404 {"error":"No route","path":"/missing"} {}
HEAD -> 200 ""
```

- **`notFound`** は、どのルートにも一致しないすべてのリクエストに応答します。パスが別の HTTP メソッドで存在する場合も同じです。指定しない場合、一致しないリクエストにはプレーンテキストの `404 Not Found` を返します。
- **`middlewares`** は、すべてのリクエストをラップする `(ctx, next)` 形式の関数です。一致するルートがないときの応答も対象になります。ルーターは先にルートを見つけ、その周りでミドルウェアを実行します。そのため `ctx.params` には一致したルートのパラメーターが入り、一致しない場合は空になります。ヘッダーの出力がそれを示しています。`ctx.state` は、ルート自身のミドルウェアとハンドラーが参照するのと同じオブジェクトです。ルーターのミドルウェアがそこに入れた値、たとえばリクエスト ID は、それらに届きます。このスコープは、CORS のプリフライト、リクエスト ID、アクセスログに使ってください。[組み込みミドルウェア（`@chojs/vendor-cho`）](/ja/adapters/middlewares)
- **`app.linked.instance`** は `ChoRouter` です。その `match(method, path)` は、ミドルウェアもメソッドも実行せずに、HTTP メソッドとパス名の完全一致を調べます。上の `POST` はどれにも一致しません。`router.routes` は、ルートを宣言順に並べたものです。
- `@Head` ルートのない **`HEAD`** には、`@Get` メソッドがボディなしで応答します。`match` はこのフォールバックを適用しません。`router.fetch` と `app.handler` は適用します。

`app.handler` は、`router.fetch` にアプリケーションのクローズ状態を加えたものです。`app.close()` の後は `503` を返します。テストでは `app.handler` を使ってください。

## 不一致、`HttpError`、失敗は 3 つの別々の経路 {#a-miss-an-httperror-and-a-failure-are-three-paths}

一致するルートがないときの応答は、リンカーが決めます。一致したルートがスローしたエラーは、`notFound` には届きません。[ルートのエラー処理](/ja/web/error-handling)に従います。次の完全なファイルを `miss-or-error.ts` として保存してください。`app.ts` は使いません。

```ts
import { ChoLinker, ChoWeb, Controller, Get, HttpError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get("lost")
  lost() { throw new HttpError(410, "Withdrawn from the catalog"); }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, {
  linker: new ChoLinker({ notFound: () => new Response("No such page", { status: 404 }) }),
  onError: (error) =>
    error instanceof Error && error.message.includes("corrupt")
      ? Response.json({ error: "Try again later" }, { status: 503 })
      : undefined,
});
for (const path of ["/books/missing", "/books/lost", "/books/broken"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text());
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env miss-or-error.ts
```

```sh [Node.js]
npx tsx miss-or-error.ts
```

```sh [Bun]
bun run miss-or-error.ts
```

:::

```text
/books/missing -> 404 No such page
/books/lost -> 410 {"error":"Withdrawn from the catalog"}
/books/broken -> 503 {"error":"Try again later"}
```

| リクエスト | 応答するもの |
| --- | --- |
| どのルートにも一致しない | リンカーの `notFound` |
| メソッドが [`HttpError`](/api/web#symbol-HttpError) をスローする | 最も近い `@Catch`、またはアプリケーションの `onError`。ただし、それが存在して値を返す場合に限ります。そうでなければ、ルートがエラーのステータスとメッセージで応答します |
| メソッドがそれ以外のものをスローする | 最も近い `@Catch`、またはアプリケーションの `onError`。どちらもない場合、またはそのエラーハンドラーが何も返さない場合、ルーターはエラーを `console.error` でログに記録し、`500` を返します |
| ルーターのミドルウェアまたは `notFound` がスローする | `HttpError` には、そのステータスで応答します。それ以外は `console.error` でログに記録し、`500` を返します |

## このルーターのその他のルール {#other-rules-of-this-router}

| 項目 | 動作 |
| --- | --- |
| 照合の順序 | 宣言順です。`@Get("featured")` を `@Get(":id")` より前に宣言してください |
| パス | 書かれたとおりに照合します。大文字と小文字、末尾のスラッシュは区別されます。パラメーターは 1 つのセグメントに一致し、空のセグメントには一致しません |
| パスパラメーター | パーセントデコードを 1 回行います。デコードできないもの（`/books/%`）には `400` を返し、ルートは実行されません。[パーセントエンコードされたパスパラメーター](/ja/web/routing#percent-encoded-path-parameters) |
| `ctx.native` | `undefined` です。このルーターにはランタイムのコンテキストがありません |
| マウントされたルート | `app.mount` はいつでもルートを追加できます。ルーターがリクエストに応答した後でも可能です。追加したルートは、ほかのルートの後に照合されます |
| 複数のアプリケーション | 1 つの `ChoLinker` を複数の `ChoWeb.create` 呼び出しに渡せます。呼び出しごとに新しいルーターが作られます |
