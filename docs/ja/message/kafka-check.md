---
description: "ローカルの Kafka ブローカーで、失敗するレコードを chō アダプターがどう扱うかを確かめ、デッドレターを読み、グループのコミット済みオフセットを調べます。"
---

# Kafka の配信とリトライを検証する

ローカルのブローカーを使って、インメモリのサブスクリプションテストでは扱えない部分、つまりリトライ、デッドレター、コミット済みオフセットを確認します。この手順は [Kafka から在庫イベントを消費する](/ja/message/kafka) の続きです。ハンドラーが受け入れるレコードと拒否するレコードを 1 件ずつ送り、アダプターが何をコミットしたかを調べます。

## 1. Kafka のページから始める {#_1-start-from-the-kafka-page}

Kafka のページの手順 1 から 4 を行います。これで次の 3 つが動作中、または用意された状態になります。

- `127.0.0.1:9092` のブローカー `cho-docs-kafka`。ログに `Kafka Server started` の行があります。
- トピック `books.received` と `books.received.failed`。どちらもパーティションは 1 つなので、以下のオフセットを追いやすくなります。
- `worker.ts`。グループ `inventory`、`retries: 2`、`deadLetter: (topic) => topic + ".failed"` で実行され、`Reading books.received` を出力した状態です。

このページの数値は、新しいトピックでのものです。Kafka のページの手順 5 でパブリッシュした場合、以下の各オフセットは送信済みのレコードの数だけ大きくなります。

## 2. 有効な入荷と無効な入荷をパブリッシュする {#_2-publish-a-valid-and-an-invalid-shipment}

```sh
printf '%s\n' '{"isbn":"9780140268867"}' '{"isbn":17}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

ワーカーは、最初のレコードについて 1 行を出力します。

```text
Received 9780140268867 on books.received
```

2 件目のレコードはハンドラーのチェックで失敗します。`retries: 2` なので、最初の試行と 500 ms 間隔の 2 回のリトライが行われ、何も出力されません。その後、アダプターはこのレコードを `books.received.failed` にパブリッシュします。このデッドレターを読みます。

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server localhost:9092 --topic books.received.failed \
  --from-beginning --max-messages 1 --property print.headers=true
```

元のペイロード `{"isbn":17}` と診断用のヘッダーが表示されるはずです。ヘッダーには `cho-topic:books.received`、`cho-group:inventory`、`cho-attempts:3`、`cho-error:Expected a string isbn` などが含まれます。アダプターは、デッドレターをパブリッシュした後で元のレコードをコミットします。

## 3. グループの進み具合を調べる {#_3-inspect-the-group-s-progress}

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-consumer-groups.sh \
  --bootstrap-server localhost:9092 --describe --group inventory
```

この 2 件のレコードだけを持つ新しいトピックでは、`CURRENT-OFFSET` が `2` に、`LAG` が `0` になるまで待ちます。Ctrl+C でワーカーを止め、同じグループでもう一度起動します。`Reading books.received` は出力されますが、`Received` の行は出力されません。2 件のレコードにはコミット済みオフセットがあり、`from: "earliest"` はコミット済みオフセットのないグループにだけ適用されるためです。新しい有効なレコードは、届いた時点で処理されます。

オフセットが進んだことからわかるのは、レコードが処理済みとして、またはデッドレターとして確定されたことです。ハンドラーの書き込みが成功したかどうかはわかりません。コミット済みの位置に加えて、副作用またはデッドレタートピックも確認してください。

## 4. デッドレターが届かないとき {#_4-when-the-dead-letter-does-not-arrive}

デッドレターのコンシューマーが何も出力せずに待ち続ける場合は、次の順に確認します。

- ワーカーの `brokers` のアドレスと `groupId`。
- エラーハンドラー。[`@Catch`](/api/message#symbol-Catch) または `onError` が `true` やフォールバックの返信でエラーを確定すると、リトライとデッドレターは行われません。レコードは処理済みとしてコミットされます。
- ワーカーのターミナル。`deadLetter` オプションがない場合、またはデッドレターを送信できない場合、コンシューマーは [`CHO_KAFKA_NO_DEAD_LETTER`](/ja/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER) または [`CHO_KAFKA_DEAD_LETTER_FAILED`](/ja/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED) で停止し、プロセスはそのエラーで終了します。

各試行を見るには、デバッグログを有効にしてワーカーを起動します。変数については [ルーティング、注入、配信をトレースする](/ja/reference/debugging) を参照してください。

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:message,cho:kafka deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:message,cho:kafka npx tsx worker.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:message,cho:kafka bun run worker.ts
```

:::

ワーカーを止め、`docker stop cho-docs-kafka` を実行して、ローカルのブローカーとそのデータを破棄します。

## 使用するランタイムでアダプターを確認する {#check-the-adapter-on-your-runtime}

このセクションは任意です。アダプターのテストは公開パッケージに含まれないため、chō のリポジトリが必要です。テストは、実際のブローカーに対して、コミット済みオフセット、リトライ、パーティション内の順序、グループのリバランスを確認します。chō の CI はこれらを Node.js で実行します。Deno や Bun でアダプターに頼る前、またはクライアントライブラリをアップグレードした後に、自分で実行してください。

```sh
git clone https://github.com/cho-js/cho.git
cd cho
deno install
tools/brokers.sh start kafka
```

`tools/brokers.sh` には Docker と、空いているポート 9092 が必要です。`cho-kafka` という名前のブローカーを起動し、準備ができるまで待ちます。`KAFKA_BROKERS` を設定すると、ブローカーを使うテストが有効になります。Node.js のコマンドには、パス上の `tsx` が必要です。

::: code-group

```sh [Deno]
KAFKA_BROKERS=localhost:9092 deno test --allow-all vendor/kafka/kafka_test.ts
```

```sh [Node.js]
KAFKA_BROKERS=localhost:9092 npx tsx --test vendor/kafka/kafka_test.ts
```

```sh [Bun]
KAFKA_BROKERS=localhost:9092 bun test --timeout 120000 vendor/kafka/kafka_test.ts
```

:::

`tools/brokers.sh stop` を実行して、テスト用のブローカーを削除します。ブローカーを必要としないテストと、実際のサーバーに対する NATS と JetStream のテストは、CI で Node.js、Deno、Bun 上で実行されます。Cloudflare Workers には専用の [workerd テストジョブ](/ja/guide/cloudflare-workers#what-runs-in-workerd)があります。
