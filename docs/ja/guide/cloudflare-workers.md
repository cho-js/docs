---
description: "chō の HTTP アプリケーションを Cloudflare Worker として実行します。Wrangler プロジェクト、プロバイダーが読み取るバインディング、遅延エントリーポイントを扱います。"
---

# Cloudflare Workers で HTTP アプリケーションを提供する

Cloudflare Workers は、Node.js、Deno、Bun に続いて chō が公式にサポートする 4 つ目のランタイムです。Worker はプラットフォームから Fetch の `Request` を受け取ります。`app.handler` を `fetch` としてエクスポートすれば、リスナーは Cloudflare が受け持ちます。Worker に `serve()` はありません。組み込みルーターと Hono はどちらもこのモデルに対応しています。

## Worker プロジェクトを作成する {#create-a-worker-project}

Worker プロジェクトは、Cloudflare のコマンドラインツールである Wrangler を開発用の依存関係として持つ npm プロジェクトです。Wrangler は TypeScript のエントリーポイントをバンドルし、Workers のランタイムである `workerd` でローカルに実行します。

```sh
mkdir library-api
cd library-api
npm init -y
npm pkg set type=module
npm install --save-dev wrangler
npx jsr add @chojs/web
```

Worker の実行に `tsconfig.json` は必要ありません。

## バインディングをプロバイダーに接続する {#connect-a-binding-to-a-provider}

このエントリーポイントを `src/index.ts` として保存します。

<<< @/examples/web/worker.ts

次の内容をプロジェクトのルートに `wrangler.toml` として保存します。エントリーポイントを指定し、バインディングを提供します。

```toml
name = "library-api"
main = "src/index.ts"
compatibility_date = "2025-09-01"
keep_names = true

[vars]
BRANCH = "central"
```

Worker をローカルで起動します。

```sh
npx wrangler dev
```

2 つ目のターミナルで、ルートにリクエストを送ります。

```console
$ curl http://localhost:8787/branch
{"branch":"central"}
```

`ChoWeb.create(Library)` の実行中に、インジェクターが `BranchConfig` を構築します。その `name` フィールドは `BRANCH` バインディングを読み取り、コントローラーは各レスポンスでその値を使います。レスポンスを返した後も続ける処理には、`cloudflare:workers` から `waitUntil` をインポートし、リクエストの処理中にプロミスを渡します。Hono では、[ネイティブコンテキスト](/ja/adapters/hono#forward-worker-bindings)からもバインディングと実行コンテキストを利用できます。

`keep_names` はバンドル時にクラス名と関数名を保持します。これにより、ログ、診断、生成される OpenAPI のタグにコントローラー名が残ります。chō のデバッグ設定を使うには、アプリケーションを作成する前に、関連する環境の値を `@chojs/web` の [`setEnv`](/ja/guide/environment#supply-worker-bindings-before-startup) に渡します。[ルーティング、注入、配信をトレースする](/ja/reference/debugging)

## 最初のリクエストでアプリケーションを作成する {#create-the-application-on-the-first-request}

Worker はリクエストの外では I/O を行いません。上のエントリーポイントはモジュールスコープでアプリケーションを作成します。これは、すべてのコンストラクターとファクトリーが値の計算やバインディングの読み取りしか行わない場合に適しています。そのいずれかが接続を開くなどの I/O を行う場合は、fetch ハンドラーの中でアプリケーションを作成し、そのプロミスを保持します。

次のエントリーポイントは、[本を JSON として配信する](/ja/web/quick-start) の `app.ts` を `src/app.ts` として保存したものに対して、これを行います。`src/index.ts` として保存します。

```ts
import { createApp } from "./app.ts";

let ready: ReturnType<typeof createApp> | undefined;
export default {
  async fetch(request: Request) {
    ready ??= createApp().catch((error) => {
      ready = undefined;
      throw error;
    });
    return (await ready).handler(request);
  },
};
```

最初のリクエストがアプリケーションを作成します。並行するリクエストは初期化のプロミスを共有し、同じアイソレート内の以降のリクエストはアプリケーションを再利用します。作成に失敗するとプロミスはクリアされ、次のリクエストが再試行します。`npx wrangler dev` を実行した状態で、`curl http://localhost:8787/api/books/42` は `{"id":"42","title":"The Odyssey"}` を返します。

アイソレートはいつでも破棄される可能性があります。アイソレートより長く残す必要がある永続的な状態は、外部のバインディングまたはサービスに置きます。

## リポジトリのサンプルを実行する {#run-the-example-of-the-repository}

フレームワークのリポジトリには、より大きな Worker と、その Wrangler 設定、ローカルの chō パッケージを指す TypeScript のパス設定が含まれています。[chō リポジトリ](https://github.com/cho-js/cho)のクローンで、次を実行します。

```sh
cd examples/worker
npx wrangler dev
```

2 つ目のターミナルで、挨拶をリクエストします。コントローラーは `name` クエリパラメーターを読み取り、注入された `Config` インスタンスの挨拶を使います。

```console
$ curl 'http://localhost:8787/hello?name=Ada'
{"message":"Hello, Ada"}
```

`/hello?name=` を試すと `400` レスポンスが返ります。このサンプルは、`waitUntil` で訪問カウンターの更新もスケジュールします。処理が終わると、`GET /visits` が現在のアイソレートでのカウントを表示します。アイソレート間で共有するカウンターには、永続的なバインディングを使います。[サンプルのソースと Wrangler 設定](https://github.com/cho-js/cho/tree/main/examples/worker)

## workerd で実行されるもの {#what-runs-in-workerd}

chō の専用 CI ジョブは、コア、Web、メッセージ、組み込みの HTTP ミドルウェア、Hono、OpenAPI のテストを Cloudflare の `workerd` ランタイム内で実行します。このスイートは互換性日付 `2025-09-01` を使います。テストハーネスは Node のアサーションのために `nodejs_compat` を有効にします。アプリケーションとバインディングの個別のテストは、上の Worker と同じく、このフラグなしで実行されます。

Workers では、メッセージを `app.handle` でローカルに配信します。Kafka と NATS のブローカー接続は、Node.js、Deno、または Bun のプロセスで実行します。CLI、Fastify、および [`serve()`](/api/web-serve#symbol-serve) などのプロセスリスナーは、Workers のテストスイートの対象外です。chō のチェックアウトからランタイムのチェックを再現するには、`tools/workerd/run.sh` を実行します。[フレームワークのテストハーネス](https://github.com/cho-js/cho/tree/main/tools/workerd)
