---
description: "ChoMessage.from で HTTP コントローラーとメッセージのサブスクライバーに同じサービスインスタンスを渡し、リスナーとコンシューマーを順に閉じます。"
---

# HTTP とメッセージでストアを共有する

HTTP コントローラーとメッセージのサブスクライバーは、同じ在庫インスタンスを使えます。先に Web アプリケーションを作成し、そのインジェクターを `ChoMessage.from` に渡します。すると、サブスクライバーが行った更新が HTTP ハンドラーから見えるようになります。

## 両方のエントリーポイントを 1 つのプロセスで実行する {#run-both-entry-points-in-one-process}

[使用するランタイム用にセットアップしたプロジェクト](/ja/guide/getting-started)に、2 つのパッケージを追加します。

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message
```

:::

次の内容を `main.ts` として保存します。ブローカーもポートも必要ありません。1 件のメッセージの配信と 1 件の HTTP リクエストの送信を、インメモリで行います。

<<< @/examples/shared/app.ts

1. `providers: [Inventory]` は、1 つの在庫を `Library` に登録します。両方のコントローラーが、コンストラクターの依存関係でこれを指定します。
2. `ChoWeb.create(Library)` がこの在庫を初期化します。`ChoMessage.from(web.injector)` は、同じ宣言に対してメッセージコントローラーを解決します。
3. `messages.handle` は `copy-17` の挿入を待ちます。その後の `web.handler` の呼び出しは、共有されたセットからそのキーを読み取ります。
4. 内側の `finally` は、メッセージの受け付けを閉じます。外側の `finally` は、共有インスタンスを所有する Web アプリケーションを閉じます。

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

```json
{"received":true}
```

Deno では、`--allow-env` によって、chō は権限のプロンプトなしで 2 つのデバッグ変数を読み取れます。同じ入荷キーを繰り返しても、セットは変わりません。

## 試してみる: 誤って 2 つのストアを作る {#try-it-two-stores-by-mistake}

`main.ts` で、`ChoMessage.from(web.injector)` を `ChoMessage.create(Library)` に置き換え、もう一度実行します。

```json
{"received":false}
```

`create` は、独自の `Inventory` を持つ 2 つ目のインジェクターを構築します。サブスクライバーはそちらにキーを追加し、HTTP ハンドラーは 1 つ目を読み取りました。`ChoMessage.from(web.injector)` に戻してください。

## ミドルウェアのスコープをトランスポートに限定する {#scope-middleware-to-its-transport}

HTTP のコントローラーとメッセージのコントローラーは、分けておきます。両方の種類を宣言するモジュールでは、トランスポート固有の [`@Middlewares`](/api/message#symbol-Middlewares) と [`@Catch`](/api/message#symbol-Catch) を、コントローラーまたはメソッドに付けます。モジュールレベルの宣言は両方のパイプラインから見えますが、それらのコンテキストと結果は異なります。

## インジェクターの所有者 {#who-owns-the-injector}

プロバイダーのオーバーライドは `ChoWeb.create` で構成します。`ChoMessage.from` はインジェクターを借用し、独自の `prefix`、`linker`、`onError` を受け付けます。`overrides` を渡すと、`CHO_CORE_UNKNOWN_OPTION` で拒否されます。コンシューマーを閉じると、その配信は最後まで処理され、共有の依存関係は所有者が引き続き利用できます。

## リスナーとコンシューマーを一緒に実行する {#run-a-listener-and-a-consumer-together}

デプロイされたサービスは、1 つのプロセスで、ポートをリッスンし、ブローカーからメッセージを消費します。`main.ts` で、クラスはそのままにして、`const web` から末尾までを次の内容に置き換えます。新しい行が使うインポートを追加します。`node:process` の `process`、`@chojs/web/serve` の `serve`、`@chojs/vendor-kafka` の `KafkaLinker` です。

<<< @/examples/message/with-web-server.ts#entry

`shutdown` の順序は重要です。最初にリスナーが閉じるため、新しいリクエストは届かなくなり、`closeTimeout` が処理中のリクエストを待つ時間を制限します。2 番目にコンシューマーが閉じます。受け付けを止め、配信の完了を待ちます。これらの配信は、まだ共有ストアに書き込むことがあります。最後に Web アプリケーションが閉じます。インジェクターを所有し、共有インスタンスを破棄するためです。`messages.close()` がそれらを破棄することはありません。

このエントリーポイントには、`@chojs/vendor-kafka`、動作中のブローカー、2 つのトピック `books.received` と `books.received.failed` が必要です。コマンドは [Kafka から在庫イベントを消費する](/ja/message/kafka) にあります。そのページの `worker.ts` が動作中なら、先に止めてください。どちらもグループ `inventory` を使うため、レコードを分け合ってしまいます。Deno での実行コマンドは `deno run --allow-read --allow-net --allow-env main.ts` です。Node.js と Bun では、上記のコマンドです。

サービスが動作している状態で、`curl http://localhost:3000/shipments/copy-17` は `{"received":false}` を返します。たとえば [Kafka のページ](/ja/message/kafka#publish-with-the-linked-producer)の `publish.ts` で、キー `copy-17` のレコードをパブリッシュすると、同じリクエストは `{"received":true}` を返します。
