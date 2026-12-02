---
description: "Deno、Node.js、Bun、Cloudflare Workers で、env、envBool、envNum、engine を使って環境変数を読み取り、ランタイムを判定します。"
---

# ランタイムをまたいで設定を読み取る

Web、コマンド、メッセージの各アプリケーションは、同じ環境ヘルパーをそれぞれのパッケージからインポートできます。たとえば、メッセージコンシューマーは起動時にブローカーの URL と設定を読み取れます。`@chojs/message` をインストールしたプロジェクトで、次を `config.ts` として保存します。

```ts
import { engine, env, envBool, envNum } from "@chojs/message";

const broker = env("NATS_URL") ?? "localhost:4222";
const verbose = envBool("VERBOSE");
const configured = envNum("BATCH_SIZE");
const batchSize = Number.isInteger(configured) && configured > 0 ? configured : 50;
if (verbose) console.log(engine(), broker, batchSize);
```

2 つの変数を設定して実行します。Deno では、`--allow-env` が環境へのアクセスを許可します。chō 自体もアプリケーションの作成時に `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取るため、このサイトの Deno コマンドは常にこのフラグを渡します。

::: code-group

```sh [Deno]
VERBOSE=1 BATCH_SIZE=200 deno run --allow-env config.ts
```

```sh [Node.js]
VERBOSE=1 BATCH_SIZE=200 npx tsx config.ts
```

```sh [Bun]
VERBOSE=1 BATCH_SIZE=200 bun run config.ts
```

:::

出力は、ランタイム、ブローカー、バッチサイズです。Deno では `deno localhost:4222 200` となり、ほかの 2 つでは最初の語が `node` または `bun` になります。`BATCH_SIZE` が空または未設定の場合、最後の値はフォールバックの `50` です。

| エクスポート | 動作 |
| --- | --- |
| `env(key)` | 文字列 (空文字列を含む) を返します。変数が存在しないかアクセスできない場合は `undefined` を返します。 |
| `envBool(key)` | `1`、`true`、`yes`、`on` を大文字と小文字の区別なく受け付けます。それ以外の値はすべて `false` になります。 |
| `envNum(key)` | JavaScript の `Number` 変換を適用します。未設定、空、または数値でない値は `NaN` になります。 |
| `engine(): EngineType` | 現在のホストを `node`、`deno`、`bun`、`workerd`、`edge`、`unknown` のいずれかとして識別します。アダプターを選ぶときは [ランタイムの互換性](/ja/reference/compatibility) を参照してください。 |

`envNum` は数値でない変数に対して `NaN` を返すため、上の `batchSize` のように、使う前に結果を確認します。

## 起動前に Worker のバインディングを渡す {#supply-worker-bindings-before-startup}

Worker には `process.env` がありません。[Worker](/ja/guide/cloudflare-workers) のエントリーポイントで、最初にバインディングを `setEnv` に渡します。

```ts
import { env as bindings } from "cloudflare:workers";
import { env, setEnv, type EnvSource } from "@chojs/web";

const source: EnvSource = bindings;
setEnv(source);
const branch = env("BRANCH") ?? "central";
```

起動時のコードと新しく作成されるロガーがバインディングを参照できるように、アプリケーションを作成する前に `setEnv` を呼び出します。設定したソースは、プログラムの存続期間中、3 つのアプリケーションパッケージすべてで共有されます。デプロイ全体に関わる設定はここで渡し、リクエスト固有の値はリクエストコンテキストに置きます。

`EnvSource` は、`key => settings.get(key)` のような検索関数でもかまいません。chō は最初にそこを参照します。結果が文字列でない場合、または検索がスローした場合は、利用可能であれば `process.env` を試します。プロセスの検索に戻すには、`setEnv(undefined)` を使います。これらのヘルパーは [`@chojs/core/utils`](/api/core-utils) からもエクスポートされています。これは、フレームワーク自身のパッケージがヘルパーをインポートする内部パッケージです。アプリケーションは、自分のアプリケーションパッケージからインポートします。3.8.0 より前のバージョンのプロジェクトには、これらのエクスポートがありません。[アップグレードノート](/ja/guide/upgrade-notes)を参照してください。
