---
description: "chō の Web アプリケーション向けに、組み込みルーター、Hono、Fastify を比較し、ChoWeb.create に渡すリンカーを選びます。"
---

# HTTP アダプターを選ぶ

chō の Web アプリケーションは、各ルートを 1 つの関数にコンパイルします。この関数がルートのミドルウェア、ハンドラー、エラーハンドラーを実行します。これらの関数を受信リクエストにつなぐものを、3 つの言葉で呼び分けます。

- **ルーター**は、リクエストの HTTP メソッドとパスをルートに照合します。`@chojs/web` には `ChoRouter` が組み込まれています。Hono や Fastify で置き換えることもできます。
- **リンカー**は、`ChoWeb.create` の `linker` オプションに渡すオブジェクトです。コンパイル済みのルートをルーターに登録します。組み込みルーターには `ChoLinker`、Hono には `HonoLinker`、Fastify には `FastifyLinker` を使います。
- **アダプター**は、HTTP ライブラリ向けのリンカーを提供するパッケージです。`@chojs/vendor-hono` と `@chojs/vendor-fastify` があります。組み込みルーターにアダプターは不要です。

リンカーは、リクエストを受け取る環境と、アプリケーションに必要なネイティブ統合に応じて選びます。

## アダプターを比較する {#compare-the-adapters}

| 用途 | リンカー | 動作環境 | 配信する場所 |
| --- | --- | --- | --- |
| HTTP ライブラリを使わない、Fetch ベースのサービス | 組み込みの `ChoLinker`（デフォルト） | `URLPattern` を備えたランタイム: Deno、Node.js 24、Bun 1.3.4、Cloudflare Workers | `serve(app)`、または Worker の `fetch` エントリーポイント |
| Hono のミドルウェアや Hono のコンテキストを使う場合、または `URLPattern` のないホスト | `HonoLinker` | Deno、Node.js、Bun、エッジランタイム | `serve(app)`、または Worker の `fetch` エントリーポイント |
| Fastify のプラグインとフックを使う Node.js サービス | `FastifyLinker` | Node.js のみ | `app.linked.instance.listen(...)` |

## 動作 {#behavior}

リンカーは、各ルートを完全なパスとメソッドとともに受け取ります。依存性注入、引数の評価、バリデーション、レスポンスへの変換、ルート単位のエラー処理は chō がすでに行っているため、これらは 3 つのどれでも同じです。どのルートが一致するか、一致するものがないときに何を返すかは、ルーターが決めます。

| 動作 | 組み込み | Hono | Fastify |
| --- | --- | --- | --- |
| 静的パスとパラメーター付きパスが競合する場合 | 先に宣言したもの | 先に宣言したもの | 静的パスが優先 |
| `ctx.native` | `undefined` | Hono の `Context` | Fastify のリクエストとリプライ |
| 一致しない場合の応答をカスタマイズする | `notFound` オプション | `hono.notFound` | `setNotFoundHandler` |
| デコードできないパスパラメーター（`/books/%`） | `400` | 送信されたまま渡される | `400` |
| `@Catch` も `onError` もないエラー | `console.error` でログに記録し、`500` | Hono のエラーハンドラー: ログに記録し、`500` | Fastify のエラーハンドラー: `500` |
| 一致しないものも含め、すべてのリクエストに適用するミドルウェア | `ChoLinker` の `middlewares` オプション | `hono.use(...)` | インスタンスのプラグインとフック |
| インメモリでのリクエストテスト | `app.handler` | `app.handler` | `app.handler` または `inject` |
| ネットワーク越しのストリーミング | Fetch ハンドラー | Fetch ハンドラー | Fastify ネイティブのリスナー |
| `@Ws` ルート | 対応 | 対応 | 作成時に拒否される |
| ルートをマウントできる時点（`app.mount`、`openApi`、`devRoutes`） | いつでも。リクエストを処理した後でも可 | 最初のリクエストより前 | `ready()`、`listen()`、または最初に注入したリクエストより前 |

ホストの選択肢を残しておきたい場合は、3 つのどれでも、リテラルのルートをパラメーター付きのルートより前に置き、コントローラーでは Web API を使ってください。Cloudflare Workers では、組み込みルーターと Hono の両方が chō の `workerd` テストスイートで実行されています。[Cloudflare Workers で HTTP アプリケーションを提供する](/ja/guide/cloudflare-workers) · [ランタイムの互換性](/ja/reference/compatibility)

## 次に読む {#read-next}

- [組み込みルーターを設定する](/ja/adapters/cho): 一致するルートがないときの応答と、ルーターのミドルウェア。
- [組み込みミドルウェア（`@chojs/vendor-cho`）](/ja/adapters/middlewares): CORS、ボディサイズの上限、認証など。組み込みルーター向けにも、任意のリンカー上のルート向けにも使えます。
- [Hono で chō のルートを配信する](/ja/adapters/hono)
- [Fastify で chō のルートを配信する](/ja/adapters/fastify)
- [HTTP リンカーを実装する](/ja/adapters/custom): ルートを別のルーターに登録します。

## 試してみる: 1 つのリクエスト、2 つのルーター {#try-it-one-request-two-routers}

`@chojs/vendor-hono` をインストールしたうえで（コマンドは [Hono で chō のルートを配信する](/ja/adapters/hono) にあります）、次のコードを [本を JSON として配信する](/ja/web/quick-start) の `app.ts` と同じ場所に `compare.ts` として保存します。アプリケーションを 2 回作成し、それぞれのハンドラーに同じ 3 つのリクエストを送ります。

```ts
import { ChoWeb } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const builtIn = await ChoWeb.create(Library, { prefix: "api" });
const onHono = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });

for (const path of ["/api/books/42", "/api/books/%", "/nowhere"]) {
  const line = [path];
  for (const app of [builtIn, onHono]) {
    const response = await app.handler(new Request("http://library" + path));
    line.push(response.status + " " + await response.text());
  }
  console.log(line.join(" | "));
}
await builtIn.close();
await onHono.close();
```

::: code-group

```sh [Deno]
deno run --allow-env compare.ts
```

```sh [Node.js]
npx tsx compare.ts
```

```sh [Bun]
bun run compare.ts
```

:::

```text
/api/books/42 | 200 {"id":"42","title":"The Odyssey"} | 200 {"id":"42","title":"The Odyssey"}
/api/books/% | 400 {"error":"The path parameter \"id\" cannot be decoded"} | 200 {"id":"%","title":"The Odyssey"}
/nowhere | 404 Not Found | 404 404 Not Found
```

一致したルートは、どちらでも同じ応答を返します。表のうちルーターごとに異なる 2 つの行は、残りの行に現れています。不正なパラメーターと、一致するルートがないときの応答です。
