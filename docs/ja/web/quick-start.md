---
description: "@chojs/web でルートを 1 つ定義し、Deno、Node.js、Bun で配信して、curl とメモリ内の両方でレスポンスを確認します。"
---

# 本を JSON として配信する

`GET /api/books/:id` に読み取り専用のエンドポイントを作ります。ルートを定義し、サーバーを起動し、リクエストを送ります。プロジェクトディレクトリから始めます。[chō プロジェクトをセットアップする](/ja/guide/getting-started) で、ランタイムごとに作成できます。このチュートリアルに必要なパッケージは `@chojs/web` だけです。

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
```

```sh [Node.js]
npx jsr add @chojs/web
```

```sh [Bun]
bunx jsr add @chojs/web
```

:::

Node.js では、セットアップのページと同じように、プロジェクトを ES モジュール（`package.json` の `"type": "module"`）にし、`tsx` をインストールしておく必要もあります。このサイトのエントリーポイントはトップレベルの `await` を使い、TypeScript のデコレーターは `tsx` が実行するためです。

## 1. アプリケーションを定義する {#_1-define-the-application}

このファイルを `app.ts` として保存します。

<<< @/examples/web/app.ts

1. `@Controller({ route: "books" })` は、コントローラーのメソッドが共有するパスセグメントを指定します。
2. `@Get(":id")` は、さらに 1 つのセグメントに一致します。`@Args(Param("id"))` は、デコードしたその値を `find` の第 1 引数に読み込みます。したがって、URL `/api/books/42` からは文字列 `"42"` が渡されます。
3. `return { id, title: "The Odyssey" }` がレスポンスボディになります。chō はオブジェクトをシリアライズし、JSON のコンテンツタイプを設定します。
4. `@Module` はコントローラーを登録します。`ChoWeb.create(Library, { prefix: "api" })` は、共通のプレフィックスの下にルートをコンパイルします。

## 2. ローカルサーバーを起動する {#_2-start-a-local-server}

このファイルをその隣に `main.ts` として保存します。リスナーを別のファイルに分けておくと、テストから `app.ts` を直接インポートできます。

<<< @/examples/web/main.ts

`await createApp()` は、プロセスがポートを開く前に初期化を終えます。`serve(app, …)` は、受信したリクエストをアプリケーションのハンドラーに転送します。これは、あとでメモリ内で使うのと同じ関数です。返されるサーバーから、待ち受けているポートを取得できます。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

どれも `Library listening on http://127.0.0.1:3000` と出力します。Deno で `--allow-env` が必要なのは、chō がアプリケーションの作成時に `CHO_DEBUG` と `CHO_DEBUGLOG` の変数を読むためです。このフラグがないと、Deno は停止して権限を求めます。

## 3. ルートを確認する {#_3-check-the-route}

2 つ目のターミナルで、次を実行します。

```console
$ curl -i http://127.0.0.1:3000/api/books/42
HTTP/1.1 200 OK
content-type: application/json
content-length: 33

{"id":"42","title":"The Odyssey"}
```

これは Deno の出力から `date` 行を除いたものです。ステータス行とボディは Node.js と Bun でも同じです。ヘッダー行はランタイムによって異なります（たとえば Node.js は、長さの代わりに `Transfer-Encoding: chunked` を送ります）。アプリケーションのプレフィックスを付けずに `/books/42` をリクエストすると、ルーターの `404 Not Found` を確認できます。サーバーは Ctrl+C で停止します。

## 4. 同じリクエストをメモリ内で送る {#_4-send-the-same-request-in-memory}

`app.handler` は標準の `Request` を受け取って `Response` を返すので、ポートなしでルートを確認できます。このファイルを `app.ts` の隣に `check.ts` として保存します。

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  const response = await app.handler(new Request("http://library/api/books/42"));
  console.log(response.status, await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

```text
200 {"id":"42","title":"The Odyssey"}
```

## 試してみる: すべてのルートを一度に移動する {#try-it-move-every-route-at-once}

`app.ts` で `prefix: "api"` を `prefix: "v2"` に変更し、サーバーを再起動して、次を実行します。

```console
$ curl http://127.0.0.1:3000/v2/books/42
{"id":"42","title":"The Odyssey"}
$ curl http://127.0.0.1:3000/api/books/42
Not Found
```

プレフィックスはアプリケーションに属するので、すべてのコントローラーが一緒に移動します。本のエンドポイントだけを移動するには、代わりにコントローラーの `route` を変更します。次のページに進む前に、プレフィックスを `api` に戻してください。

## 次へ {#next}

- [書き込み可能な本のカタログを作る](/ja/web/example) では、このアプリケーションにストアと `POST` ルートを追加します。
- [HTTP アプリケーションをメモリ内でテストする](/ja/web/testing) では、上の確認をテストにします。
- [Cloudflare Workers で HTTP アプリケーションを提供する](/ja/guide/cloudflare-workers) では、同じハンドラーを Worker としてエクスポートします。
