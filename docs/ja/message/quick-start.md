---
description: "@chojs/message でメソッドをトピックにサブスクライブし、Deno、Node.js、Bun 上でメッセージをインメモリで配信し、同じアプリケーションにブローカーを接続します。"
---

# 在庫メッセージを受信する

入荷通知をハンドラーに配信し、その JSON ペイロードを調べ、アプリケーションを閉じます。最初の 3 つの手順は、ブローカーなしで 1 つのプロセス内で実行します。最後の手順で、同じアプリケーションにブローカーを接続します。プロジェクトディレクトリから始めます。[chō プロジェクトをセットアップする](/ja/guide/getting-started) で、各ランタイム用のプロジェクトを作成できます。このチュートリアルに必要なパッケージは `@chojs/message` だけです。

::: code-group

```sh [Deno]
deno add jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/message
```

:::

Node.js では、セットアップのページと同じように、プロジェクトが ES モジュール（`package.json` の `"type": "module"`）であり、`tsx` がインストールされている必要もあります。以下のエントリーポイントはトップレベルの `await` を使い、`tsx` が TypeScript のデコレーターを実行するためです。

## 1. トピックをサブスクライブする {#_1-subscribe-to-a-topic}

次の内容を `app.ts` として保存します。デコレーターのトピックセグメントが結合されて、リテラルのトピック `books.received` になります。ハンドラーは、受信したデータを使う前にチェックします。

<<< @/examples/message/app.ts

1. `@Controller({ topic: "books" })` と `@Subscribe("received")` が結合されて `books.received` になります。メソッドの名前を変えても、この公開アドレスは変わりません。
2. `ctx.json<unknown>()` はボディをデコードします。型チェックによって、ハンドラーがログに出力する前に、文字列の ISBN を持つオブジェクトに絞り込まれます。例外がスローされると、この配信は失敗します。
3. `@Module({ controllers: [Inventory] })` によって、サブスクリプションが検出可能になります。エクスポートされたファクトリーを呼び出すと、ルートテーブルが構築されます。

## 2. メッセージを配信する {#_2-deliver-a-message}

エントリーポイントを `main.ts` として `app.ts` の隣に保存します。トピックによってハンドラーが選ばれます。

<<< @/examples/message/main.ts

`value` は入荷を JSON テキストとして運びます。配信には `key` と `headers` も指定できますが、このハンドラーはどちらも読みません。`await app.handle(...)` は、ハンドラーの完了を待ちます。`finally` ブロックは、配信が拒否された場合でもアプリケーションを解放します。

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

どれも次のように出力します。

```text
Received 9780140268867 on books.received
```

Deno で `--allow-env` が必要なのは、chō がアプリケーションの作成時に変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取るためです。このフラグがないと、Deno は停止して権限を求めます。このサブスクリプションは何も返さないため、`handle` が返す Promise は `undefined` に解決します。問い合わせに答えるには、[サブスクリプションから返信を返します](/ja/message/replies)。

## 3. 試してみる: 2 つの失敗 {#_3-try-it-two-failures}

以下の変更は、どちらも `handle` を拒否させます。`main.ts` はエラーをキャッチしないため、ランタイムがスタックトレース付きでエラーを出力し、プロセスはゼロ以外のステータスで終了します。その時点で、`finally` ブロックはアプリケーションを解放済みです。

| `main.ts` の変更 | 実行結果 |
| --- | --- |
| 値を `'{"isbn":17}'` にする | ハンドラーがスローした `TypeError: Expected a string isbn` |
| トピックを `"books.missing"` にする | `ChoError: ChoMessage.handle(): no handler for the topic "books.missing"`。コードは [`CHO_MESSAGE_UNKNOWN_TOPIC`](/ja/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) で、ハンドラーは実行されていません |

したがって、`handle` を await する呼び出し元は、配信が処理されたかどうかを知ることができます。ブローカーアダプターは、同じ結果を使って、メッセージに確認応答を返すか、失敗ポリシーを適用します。次の手順の前に、有効な入荷に戻してください。

## 4. ブローカーを接続する {#_4-connect-a-broker}

`main.ts` は手作業で配信します。ワーカーは、その仕事をリンカーに任せます。リンカーは、アプリケーションのトピックをサブスクライブする、ブローカーアダプターのオブジェクトです。このファイルを `worker.ts` として `app.ts` の隣に保存します。Kafka アダプターを使います。

<<< @/examples/message/worker.ts

1. `Library` は `app.ts` のモジュールで、変更はありません。ブローカーのために `ChoMessage.create` に加わるのは `linker` オプションだけで、作成の時点ではまだどこにも接続しません。
2. `await app.start()` は接続し、`books.received` をサブスクライブします。ブローカーに到達できない場合は拒否され、エラーがプロセスを終了させる前に、`catch` ブロックがアプリケーションを閉じます。
3. 接続がある間、プロセスは実行を続けます。`SIGINT`（Ctrl+C）と `SIGTERM` は `app.close()` を呼び出し、これが受け付けを止め、処理中の配信を待ち、切断します。

このファイルには、アダプターのパッケージと動作中のブローカーが必要です。[Kafka から在庫イベントを消費する](/ja/message/kafka) では、`@chojs/vendor-kafka` をインストールし、ブローカーを起動し、2 つのトピックを作成し、この `worker.ts` を実行して、手順 2 の入荷をパブリッシュします。するとワーカーは、同じ `Received 9780140268867 on books.received` を出力します。

ほかのブローカーでは `linker` の行が変わるだけで、`app.ts` は何も変わりません。

| 必要なこと | 参照先 |
| --- | --- |
| ブローカーを選ぶ | [配信と返信のサポートを比較する](/ja/message/transports) |
| 応答を待つ呼び出し元 | [NATS 経由でサービスに返信を求める](/ja/message/nats) |
| ワーカーがオフラインの間もイベントを保持する（NATS） | [NATS JetStream で在庫イベントを配信する](/ja/message/jetstream) |
| リトライとデッドレターを備えたコンシューマーグループ | [Kafka から在庫イベントを消費する](/ja/message/kafka) |

[Cloudflare Workers](/ja/guide/cloudflare-workers) ではアダプターは動作しません。`app.handle` で配信してください。ハンドラーの実行前に各入荷をバリデーションするには、[メッセージの引数を読み取り、バリデーションする](/ja/message/arguments) に進みます。テストでハンドラーを確認するには、[ブローカーなしでサブスクリプションをテストする](/ja/message/testing) を参照してください。
