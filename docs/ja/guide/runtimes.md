---
description: "Deno、Node.js、Bun、Cloudflare Workers で chō アプリケーションを実行するために必要なもの：バージョン、コマンド、TypeScript の設定、エントリーポイント。"
---

# 各プラットフォームで chō を実行する

chō が公式にサポートするランタイムは、**Deno、Node.js、Bun、Cloudflare Workers** の 4 つです。HTTP コントローラーは、4 つすべてで同じ Fetch ハンドラーを使います。サーバープロセスはリスナーを開きます。Cloudflare は、Worker がエクスポートした `fetch` ハンドラーを呼び出します。エントリーポイントごとに、使用するアダプターに合わせてランタイムを選んでください。

| プラットフォーム | バージョン | デコレーター付き TypeScript の実行 | HTTP リクエストの受信 | CLI 引数の読み取り |
| --- | --- | --- | --- | --- |
| Deno | 2 以降 | `deno run` | `serve(app)` | `process.argv.slice(2)` |
| Node.js | 24 以降 | `tsx` またはコンパイル済み ESM | `serve(app)` または Fastify | `process.argv.slice(2)` |
| Bun | 1.3.4 以降 | `bun run` | `serve(app)` | `process.argv.slice(2)` |
| Cloudflare Workers | CI では互換性日付 `2025-09-01` | Wrangler でバンドル | `{ fetch: app.handler }` をエクスポート | — |

## 3 つのランタイムに 1 つのエントリーポイント {#one-entry-point-for-three-runtimes}

`@chojs/web/serve` の [`serve`](/api/web-serve#symbol-serve) は、ランタイムのサーバーを選びます。Deno では `Deno.serve`、Bun では `Bun.serve`、Node.js では `node:http` サーバーです。そのため、同じ `main.ts` が 3 つのランタイムで動きます。

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const server = await serve(app, { port: 3000 });
console.log("Library listening on http://localhost:" + server.port);
```

ここでの `app.ts` は、[本を JSON として配信する](/ja/web/quick-start) の `app.ts` と同じく、ルートモジュール `Library` をエクスポートします。`serve` にはアプリケーションを渡してください。`serve(app.handler)` のようにハンドラーだけを渡すこともできますが、Node.js と Bun では、その方法で起動したサーバーは接続を [WebSocket](/ja/web/websockets) にアップグレードしません。

コマンドラインのランチャーも、同じように移植性があります。Deno、Node.js、Bun のすべてが提供する `node:process` から `process` をインポートし、`process.argv.slice(2)` を `run` に渡して、その結果を `process.exit` に渡します。[棚ラベルの CLI を作る](/ja/command/quick-start)

## Deno {#deno}

アプリケーションパッケージは `deno add jsr:@chojs/web` でインストールします。リスナーは次のコマンドで起動します。

```sh
deno run --allow-net --allow-env main.ts
```

`--allow-net` はポートを開くためのものです。`--allow-env` は chō 自身のためのものです。chō はアプリケーションの作成時にデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取ります。このフラグがないと、Deno はターミナルで停止して権限を求めます。インメモリのクイックスタートやコマンドラインツールのようにポートを開かないアプリケーションは、`deno run --allow-env` で実行できます。Deno は TypeScript のデコレーターを直接実行するため、`tsconfig.json` は不要です。型チェックは `deno check main.ts` で行います。

## Node.js {#node-js}

Node.js 24 以降と、ESM プロジェクト（`package.json` に `"type": "module"`）を使います。`npx jsr add @chojs/web` でインストールし、TypeScript ファイルは `tsx` で実行します。

```sh
npm install --save-dev tsx typescript @types/node
npx tsx main.ts
```

Node.js は TypeScript のデコレーターを実行できないため、`tsx` が変換します。`tsx` は、このサイトのエントリーポイントで使うトップレベルの `await` にも対応しています。型チェックをするには、`cho new` がすべてのプロジェクトに書き出す `tsconfig.json` を保存し、`npx tsc --noEmit` を実行します。

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Preserve",
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true,
    "types": ["node"]
  }
}
```

ファイルは `.ts` 拡張子を付けて互いをインポートし、フォルダーには何もコンパイルされません。`allowImportingTsExtensions` と `noEmit` はそのことを表しています。`types` は、`@types/node` の Node.js の型を指定します。新しいプロジェクトでは `experimentalDecorators` を設定しません。chō は標準デコレーター向けに書かれており、レガシーデコレーターも受け付けます。[デコレーターを設定する](/ja/guide/decorators)

Node.js では、`serve` がネイティブの HTTP サーバーを Fetch に橋渡しします。[Fastify](/ja/adapters/fastify) を使う場合は、Fastify インスタンスが直接リッスンできます。`URLPattern` のないバージョンの Node.js では、組み込みルーターの代わりに [Hono アダプター](/ja/adapters/hono)を選んでください。

## Bun {#bun}

Bun 1.3.4 以降を使います。このバージョンから、組み込みルーターに必要な `URLPattern` が提供されます。`bunx jsr add @chojs/web` でインストールし、`bun run main.ts` を実行します。Bun は TypeScript のデコレーターを直接実行します。アダプター間の違いをデバッグするときは、デプロイ先と同じランタイムで `app.handler` を試してください。

## Cloudflare Workers {#cloudflare-workers}

Worker には開くべきリスナーがありません。アプリケーションのハンドラーを `fetch` としてエクスポートすると、Wrangler が TypeScript をバンドルします。[Cloudflare Workers で HTTP アプリケーションを提供する](/ja/guide/cloudflare-workers) に、完全なエントリーポイント、Wrangler の設定、バインディング、そして最初のリクエストでアプリケーションを作成するエントリーポイントがあります。

パッケージごとのサポート状況、WebSocket ホスティングの詳細、バージョン固有の例外については、[ランタイムの互換性](/ja/reference/compatibility) を参照してください。

## 開発者ツール {#developer-tools}

[アプリケーションインスペクター](/ja/advanced/inspect-application)は、Worker の内部も含め、4 つすべてのランタイムでメタデータを読み取ります。[ワークスペース CLI](/ja/guide/create-workspace) と[対話式の質問](/ja/command/prompts)は、Deno、Node.js または Bun のターミナルで動作します。Workers を対象とする場合は、プロジェクトをローカルで作成し、[Worker の fetch エントリーポイント](/ja/guide/cloudflare-workers)を使ってください。

## ランタイムごとの機能 {#capabilities-by-runtime}

| 機能 | Node.js | Deno | Bun | Cloudflare Workers |
| --- | --- | --- | --- | --- |
| 組み込み HTTP ルーター、Hono、OpenAPI、依存性注入 | 対応 | 対応 | 対応 | `workerd` でテスト済み |
| `app.handle` による `@chojs/message` のローカル配信 | 対応 | 対応 | 対応 | `workerd` でテスト済み |
| Kafka のプロデューサーとコンシューマー | クライアントのネイティブランタイム | 2.9 でテスト済み | 1.4 でテスト済み | — |
| NATS ブローカーアダプター | 対応 | 対応 | 対応 | — |
| Fastify HTTP アダプター | 対応 | — | — | — |

Kafka は、Deno と Bun では Node 互換レイヤーを使います。インストール、Deno の権限、ブローカーでの検証については、[Kafka から在庫イベントを消費する](/ja/message/kafka) に従ってください。NATS では、[使用するランタイム向けのトランスポート](/ja/message/nats)を指定します。

## デプロイごとにエントリーポイントを選ぶ {#choose-entry-points-per-deployment}

1 つのサービスが、Cloudflare Workers から HTTP を公開しつつ、同じカタログの Kafka イベントを Node.js、Bun または Deno のプロセスで消費できます。サービスのコードとコントラクトは、デプロイ間で共有します。各デプロイの接続とバインディングは、それぞれのモジュール設定で指定します。
