---
description: "SIGINT または SIGTERM で chō の HTTP サーバーを停止します。app.close() がプロバイダーを解放する前に、server.close() で処理中のリクエストをドレインします。"
---

# リソースを解放する前に HTTP リクエストをドレインする

HTTP リスナーはクライアントの接続を管理します。アプリケーションのインジェクターは、データベースのプールのような、自身が作成したプロバイダーの生存期間を管理します。先にリスナーを停止してください。そうすれば、ストアをまだ使っているリクエストが、ストアが閉じる前に完了できます。

## シャットダウンハンドラーを設定する {#install-a-shutdown-handler}

このサンプルは、独自のモジュールとリスナーを持つ完全なファイルです。必要なのは、[本を JSON として配信する](/ja/web/quick-start) のプロジェクトのような、`@chojs/web` を備えたプロジェクトだけで、そのプロジェクトの `app.ts` は使いません。`shutdown.ts` として保存してください。このエントリーポイントは、Deno、Node.js、Bun で変更なしに動作します。`node:process` は 3 つすべてで利用できます。Ctrl+C（`SIGINT`）と、サービスマネージャーの終了シグナル（`SIGTERM`）の両方を処理します。`Store` プロバイダーと遅いルートは、順序を見えるようにするためのものです。

```ts
import process from "node:process";
import { ChoWeb, Controller, Get, Injectable, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Injectable()
class Store {
  open = true;
  read() {
    if (!this.open) throw new Error("the store is closed");
    return { id: "42", title: "The Odyssey" };
  }
  [Symbol.asyncDispose]() {
    this.open = false;
    console.log("store closed");
    return Promise.resolve();
  }
}

@Controller({ route: "books", dependencies: [Store] })
class Books {
  constructor(readonly store: Store) {}

  @Get("slow")
  async slow() {
    await new Promise((resolve) => setTimeout(resolve, 3000)); // a long lookup
    return this.store.read(); // still needs the store
  }
}

@Module({ providers: [Store], controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000, closeTimeout: 10_000 });
console.log("Listening on http://127.0.0.1:" + server.port);
let closing: Promise<void> | undefined;

async function shutdown() {
  console.log("draining");
  try {
    await server.close(); // 1. no new request, and the active ones finish
  } finally {
    await app.close(); //    2. then the providers are disposed of
  }
  console.log("stopped");
}

function stop() {
  closing ??= shutdown().catch((error) => {
    console.error("Shutdown failed", error);
    process.exitCode = 1;
  });
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env shutdown.ts
```

```sh [Node.js]
npx tsx shutdown.ts
```

```sh [Bun]
bun run shutdown.ts
```

:::

## 試してみる: リクエストの途中でプロセスを停止する {#try-it-stop-the-process-during-a-request}

2 つ目のターミナルで、遅いリクエストを開始します。3 秒以内に、1 つ目のターミナルで Ctrl+C を押します。

```console
$ curl http://127.0.0.1:3000/books/slow
{"id":"42","title":"The Odyssey"}
```

リクエストは完了し、1 つ目のターミナルに順序が表示されます。

```text
Listening on http://127.0.0.1:3000
draining
store closed
stopped
```

`store closed` はレスポンスの後に出力されます。`server.close()` は処理中のリクエストを待ち、その後で初めて `app.close()` がストアを破棄しました。2 つの呼び出しが逆の順序であれば、遅いリクエストは閉じたストアに行き当たっていたはずです。その後、開いているものが何も残っていないため、プロセスは自然に終了します。

ドレイン中に送られた新しいリクエストは処理されません。Deno は `503` を返し、Node.js と Bun では接続が拒否されます。

## ドレインのタイムアウトを決める {#choose-a-drain-timeout}

`closeTimeout` は、まだ開いている接続を切断するまでに、サーバーが処理中のリクエストに与える時間（ミリ秒）です。指定しない場合、`server.close()` はリクエストが実行されている限り待ち続け、開いたままのイベントストリームがあると永久に保留されます。想定される最も長いリクエストをもとに値を決め、`app.close()` のための時間を残して、ホストの終了期限より短くしてください。スーパーバイザーが先にプロセスを強制終了すると、破棄は行われません。

長時間続く接続では、ハンドラーで `ctx.req.signal` を監視し、クライアントが切断したときにサブスクリプションやカーソルを解放してください。

## その他のリスナー {#other-listeners}

Fastify には `serve` がありません。`app.linked.instance.close()` を await してネイティブのリスナーを停止し、その後で `app.close()` を呼び出します。メッセージコンシューマーが Web アプリケーションのインジェクターを借りている場合は、`app.close()` を呼び出す前に、コンシューマーを閉じて処理中の配信を待ってください。[依存関係の初期化と破棄](/ja/di/lifecycle) · [HTTP とメッセージでストアを共有する](/ja/message/with-web)
