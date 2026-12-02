---
description: "NATS JetStream のストリームから chō のメッセージトピックを消費します。保存されたイベント、永続コンシューマー、遅延後のリトライ、デッドレター用サブジェクトを扱います。"
---

# NATS JetStream で在庫イベントを配信する

ワーカーがオフラインの間にパブリッシュされたイベントも受け取る必要があるときは、ストリームを使います。同じ chō アプリケーションの中で、棚の検索は Core NATS のリクエストに応答し続け、在庫の更新は永続的な JetStream コンシューマーを通すことができます。どのルートがどちらの動作になるかは、ストリームが取り込むサブジェクトによって決まります。

このページは [NATS 経由でサービスに返信を求める](/ja/message/nats) の続きです。そのページのプロジェクト、つまりパッケージ、`transport.ts`、`app.ts`、`contracts.ts`、`shelves.ts` を使います。ワーカーにオプションが 1 つ増え、`books.received` は保存されるイベントになります。

## 1. JetStream クライアントをインストールする {#_1-install-the-jetstream-client}

アダプターは、トランスポートをインポートしないのと同じように、JetStream クライアントもインポートしません。NATS のページのパッケージに、nats.js のクライアントを追加します。

::: code-group

```sh [Deno]
deno add jsr:@nats-io/jetstream
```

```sh [Node.js]
npm install @nats-io/jetstream
```

```sh [Bun]
bun add @nats-io/jetstream
```

:::

インポートは、3 つのランタイムのどれでも `@nats-io/jetstream` です。

## 2. JetStream を有効にしてサーバーを起動する {#_2-start-a-server-with-jetstream}

NATS のページのワーカーとサーバーを停止し、`-js` フラグを付けてサーバーを起動します。ログに `Server is ready` と出れば準備完了です。

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2 -js
```

## 3. ストリームを作成する {#_3-create-the-streams}

ストリームは自分で用意します。アダプターはストリームを作成しません。このファイルを `streams.ts` として保存します。トピック `books.received` を保存する `INVENTORY` と、そのトピックのデッドレターを保存する `INVENTORY_DEAD` を作成します。

<<< @/examples/message/jetstream-streams.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env streams.ts
```

```sh [Node.js]
npx tsx streams.ts
```

```sh [Bun]
bun run streams.ts
```

:::

```text
Created INVENTORY and INVENTORY_DEAD
```

`books.locate` はどのストリームのサブジェクトでもないので、そのルートは Core NATS のサブスクリプションのままで、リクエストに応答し続けます。

## 4. ワーカーを保存する {#_4-save-the-worker}

`worker.ts` を次の内容に置き換えます。NATS のページのワーカーとの違いは、`jetstream` オプションだけです。

<<< @/examples/message/jetstream-worker.ts

1. `client` は、リンカーが開いた接続から JetStream クライアントを作ります。
2. `streams: ["INVENTORY"]` は、リンカーがサーバーに問い合わせるストリームの名前を指定します。トピックがそのいずれかのサブジェクトであるルートは、そのストリームから消費されます。それ以外のルートはすべて Core NATS のサブスクリプションです。
3. `retries: 2` は、失敗した配信の後にさらに 2 回の配信を許可します。`retryDelay: 200` により、間隔は 200 ms です。
4. `deadLetter` は、リトライを使い切ったメッセージのサブジェクトを計算します。`dead.books.received` になり、`INVENTORY_DEAD` がこれを保存します。

## 5. ワーカーを実行する {#_5-run-the-worker}

::: code-group

```sh [Deno]
deno run --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Listening on books.received, books.locate
```

Deno では、`--allow-env` を付けると、chō は権限プロンプトなしで 2 つのデバッグ用変数を読み取れます。`start()` が [`CHO_NATS_STREAM_NOT_FOUND`](/ja/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) で拒否した場合は、`streams` オプションのストリームが存在しないか、サーバーが JetStream なしで動いています。手順 2 と 3 をやり直します。

この最初の開始時に、アダプターはルート用の永続コンシューマーを作成しました。名前はキューグループとトピックから付けられ、`library_books_received` になります。ワーカーのすべてのインスタンスがこれを共有し、各メッセージはそのうちの 1 つに届きます。

## 6. テストメッセージをパブリッシュする {#publish-with-a-storage-acknowledgment}

保存されたことの証明が必要なパブリッシャーは、JetStream クライアントを使います。JetStream クライアントは、保存されたメッセージのストリームとシーケンスで解決します。NATS のページのファイルの代わりに、このファイルを `publish.ts` として保存します。

<<< @/examples/message/jetstream-publish.ts

2 つ目のターミナルで、`deno run --allow-net --allow-env publish.ts`、`npx tsx publish.ts`、`bun run publish.ts` のいずれかで実行します。パブリッシャーは下の 1 行目を出力し、ワーカーのターミナルは 2 行目を出力します。

```text
Stored in INVENTORY as sequence 1
```

```text
Received 9780140268867 on books.received
```

`linker.sender` と、その上に構築した `ChoMessageClient` は、接続上でパブリッシュします。ストリームはそのようなメッセージも保存しますが、呼び出し側は確認応答を受け取りません。chō アプリケーションの中では、`start()` が解決した後なら、同じ接続の JetStream クライアントは `jetstream(app.linked.instance)` です。

::: warning ストリームのサブジェクトにリクエストしない
ストリームが取り込むサブジェクトへの `client.request` や `nc.request` によるリクエストは、ハンドラーが返したものではなく、`{"stream":"INVENTORY","seq":7}` のような JetStream のストレージ確認応答で解決します。センダーはこれを拒否しません。ストリームのトピックにはパブリッシュだけを行い、`books.locate` のようにリクエストするトピックは、すべてのストリームの外に置きます。
:::

## 7. 試してみる: ワーカーの停止中の配信 {#_7-try-it-a-delivery-while-the-worker-is-down}

Ctrl+C でワーカーを停止します。入荷を 1 件パブリッシュしてから、ワーカーをもう一度起動します。

```text
Stored in INVENTORY as sequence 2
```

```text
Listening on books.received, books.locate
Received 9780140268867 on books.received
```

ストリームがメッセージを保持し、永続コンシューマーは最後に確認応答したメッセージの次から続行しました。Core NATS では、同じメッセージは失われます。

## 8. 試してみる: リトライとデッドレター {#_8-try-it-a-retry-and-a-dead-letter}

ハンドラーが拒む入荷をパブリッシュします。`npx tsx publish.ts '{"isbn":17}'` のように、パブリッシュのコマンドに `'{"isbn":17}'` を追加します。これはシーケンス 3 として保存されます。ハンドラーは、最初の 1 回と 2 回のリトライの、合わせて 3 回の配信のたびにスローし、何も出力しません。その後、アダプターはメッセージを `dead.books.received` にパブリッシュし、そのメッセージを終了します。

このファイルを `dead.ts` として保存します。`INVENTORY_DEAD` の最初のメッセージを、診断用のヘッダーと一緒に読み取ります。

<<< @/examples/message/jetstream-dead.ts

`deno run --allow-net --allow-env dead.ts`、`npx tsx dead.ts`、`bun run dead.ts` のいずれかで実行します。

```text
dead letter: {"isbn":17} after 3 attempts: Expected a string isbn
```

## ストリームのオプションを設定する {#set-the-stream-options}

| `jetstream` のオプション | 既定値 | 制御する内容 |
| --- | --- | --- |
| `client` | 必須 | JetStream クライアントを作ります: `(nc) => jetstream(nc)` |
| `streams` | 必須 | アプリケーションのストリームの名前。少なくとも 1 つ必要です。ストリームのサブジェクトには、`books.>` のような NATS のワイルドカードを使えます |
| `retries` | `3` | 失敗したメッセージを再配信する回数 |
| `retryDelay` | `1000` | リトライまでのミリ秒数。数値、またはリトライ番号を受け取る関数。最初のリトライは `1` です |
| `deadLetter` | なし | デッドレターのサブジェクト。名前、またはトピックを受け取る関数 |
| `ackWait` | `30000` | サーバーがメッセージを再配信するまでにハンドラーに与えられるミリ秒数 |

`NatsLinker` のその他のオプションは、[その表](/ja/message/nats#configure-the-linker)にあります。`concurrency` は、ストリームのルートでは、まだ確定していないメッセージの数です。リトライを待っているメッセージも含みます。既定値の `1` では、ルートは、1 件が失敗した場合も含めて、メッセージを順番に処理します。それより大きい値では、1 件がリトライを待っている間に別のメッセージが処理されます。

## 失敗ポリシーを選ぶ {#choose-the-failure-policy}

| 結果 | コンシューマーが行うこと |
| --- | --- |
| ハンドラーが完了するか、`@Catch` が配信を確定する | メッセージを確認応答します。返された返信は破棄されます。ストリームのメッセージには、応答する相手がいないためです |
| ハンドラーの通常の失敗 | `retryDelay` の後で再配信するようサーバーに依頼します。`retries` 回までです |
| リトライを使い切ったか、バリデーションが [`CHO_MESSAGE_INVALID_MESSAGE`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) で失敗した | デッドレターをパブリッシュし、その後で配信を終了します。`deadLetter` がなければ、配信を終了してログに記録します。メッセージはストリームに残り、ルートは先へ進みます |
| デッドレターのパブリッシュが失敗する | `CHO_NATS_DEAD_LETTER_FAILED` をログに記録し、`retryDelay` の後の再配信のためにメッセージを残します。その配信では、デッドレターのパブリッシュだけを行います。ハンドラーがもう一度呼ばれることはありません |

デッドレターは、ペイロードとヘッダーを含む元のままのメッセージに、出どころを示すヘッダーを付けたものです。`cho-topic`、`cho-stream`、`cho-sequence`、`cho-consumer`、`cho-attempts`、`cho-error` が付きます。パッケージは、これらの名前を [`DEAD_LETTER_HEADERS`](/api/vendor-nats#symbol-DEAD_LETTER_HEADERS) としてエクスポートしています。

デッドレターが保持されるように、デッドレター用のサブジェクトは、いずれかのストリームのサブジェクトでなければなりません。それを保持するストリームがない場合、アダプターは開始時にエラーをログに記録しますが、アプリケーションはそのまま開始します。トピック自身を指す `deadLetter` は、`CHO_NATS_INVALID_DEAD_LETTER` で `ChoMessage.create` を止めます。デッドメッセージが際限なく処理され続けてしまうためです。

ハンドラーの中では、`ctx.native` は [`NatsStreamNative`](/api/vendor-nats#symbol-NatsStreamNative) です。JetStream クライアントのメッセージと、配信の回数を持ちます。

```ts
import type { NatsStreamNative } from "@chojs/vendor-nats";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as NatsStreamNative;
  attempt; //      1 the first time, 2 on the first retry
  message.seq; //  the sequence of the message in its stream
  message.time; // when the stream stored it
}
```

## 再起動で何が復旧するかを知る {#know-what-a-restart-recovers}

- **新しい永続コンシューマーは、ストリームを最初のメッセージから読み取ります。** ルートが存在する前にパブリッシュされたメッセージも対象です。これは JetStream の既定の動作で、末尾から始まる Kafka の新しいグループとは逆です。履歴のあるストリームに追加されたルートや、`queue` を変更したワーカーは、まずその履歴を処理します。コンシューマー名にキューグループが含まれるためです。
- **同じキューとトピックでの再起動は、** サーバーがコンシューマーのために保持している位置から**続行します。** アダプターは、開始のたびにコンシューマーを作成するか、オプションの内容に合わせて変更します。
- **配信は at-least-once（少なくとも 1 回）です。** メッセージは、クラッシュの後や、ハンドラーが `ackWait` より長く実行されたときに、2 回処理されます。アダプターはその時間を延長しないので、最初のハンドラーがまだ実行中でも、サーバーはこのインスタンスまたは別のインスタンスにメッセージを再配信します。`ackWait` は通常の最長の処理時間より大きく設定し、2 回目の配信が何も変えないように、書き込みと一緒に安定したイベント ID を記録します。
- **`app.close()` は、処理中のハンドラーを待ち、** そのメッセージは確認応答されます。受信済みでまだ処理されていないメッセージは、サーバーに戻され、ただちに再配信されます。

コンシューマーについて `start()` を拒否するコードは 3 つあります。[`CHO_NATS_STREAM_NOT_FOUND`](/ja/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) は、ストリームが存在しない場合です。[`CHO_NATS_DUPLICATE_CONSUMER`](/ja/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) は、`a.b_c` と `a_b.c` のように、2 つのトピックが 1 つのコンシューマー名になる場合です。トピックの `.` が名前では `_` になるためです。`CHO_NATS_CONSUMER_FAILED` は、サーバーがコンシューマーを拒否した場合です。JetStream クライアント以外のものを返す `client` オプションは、`CHO_NATS_INVALID_JETSTREAM` で拒否します。

コードの意味を調べるには、[アプリケーションの失敗を診断する](/ja/reference/errors) を参照してください。`CHO_DEBUGLOG=cho:nats` は、[ルーティング、注入、配信をトレースする](/ja/reference/debugging) の説明のとおり、デッドメッセージと破棄された返信を 1 件ずつログに記録します。
