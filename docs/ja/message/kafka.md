---
description: "chō のメッセージワーカーを Kafka のコンシューマーグループとして実行します。作成するトピック、パーティション内のリトライ、デッドレタートピック、型付きプロデューサーを扱います。"
---

# Kafka から在庫イベントを消費する

`@chojs/vendor-kafka` は、chō のメッセージアプリケーションのトピックを、1 つのコンシューマーグループとして Apache Kafka にサブスクライブします。確定した配信ごとにオフセットをコミットし、失敗したレコードをそのパーティション内で再試行し、失敗し続けるレコードをデッドレタートピックにパブリッシュします。

このアダプターは Apache Kafka 3.5 から 4.2 で動作します。クライアントライブラリの `@platformatic/kafka` は、Node.js 22.22、または 24.6 以降向けに書かれています。Deno 2.9 と Bun 1.4 では、アダプターはブローカーに対してテストされていますが、動作は保証されません。[Kafka の配信とリトライを検証する](/ja/message/kafka-check#check-the-adapter-on-your-runtime) で、使用するランタイム上でそのテストを実行できます。[Cloudflare Workers](/ja/guide/cloudflare-workers) では Kafka コンシューマーは動作しません。

このページでは、[クイックスタート](/ja/message/quick-start)の在庫ハンドラーをローカルのブローカーで実行します。手順には Docker、またはポート 9092 で動作する自前のブローカーが必要です。

## CLI テンプレートから始める {#start-with-the-cli-template}

[`cho` コマンド](/ja/guide/create-workspace)がインストールされていれば、生成したプロジェクトが、動作するコンシューマーへの最短の道です。以下の手順 1 から 5 は、同じものを手作業で構築します。

```sh
cho new inventory --kind message --yes
cd inventory
```

既定のプロジェクトは `apps/worker` です。手順 2 のようにブローカーを起動してトピック `worker.hello` を作成するか、`KAFKA_BROKERS` にブローカーのアドレスをカンマ区切りで設定します。次に `cho serve worker` を実行します。ワーカーが読み取り中であることを出力したら、`worker.hello` に `{"name":"Ada"}` をパブリッシュすると、`Hello, Ada!` がログに出力されます。

最初の実行では、テンプレートの 2 つの既定値が重要です。

- テンプレートのリンカーには `from` オプションがないため、グループは `"latest"` から開始します。ワーカーの最初の起動より前にパブリッシュされたメッセージはスキップされます。ワーカーが読み取りを始めてからパブリッシュしてください。
- テンプレートのリンカーには `deadLetter` のトピックがありません。失敗し続けるメッセージは、リトライの後でコンシューマーを停止させ、プロセスは終了します。ワーカーが実際のデータを扱う前に、以下の `worker.ts` のように `deadLetter` を追加してください。

既存のワークスペースでは、`cho add events --kind message --yes` と `cho serve events` を使います。プロジェクト名が、コンシューマーグループ（`events`）とサンプルのトピック（`events.hello`）の両方を決めます。サブスクリプションは `app.ts` にあります。`main.ts` のエントリーポイントは、Kafka リンカーを作成し、コンシューマーを起動し、SIGINT または SIGTERM でそれを閉じます。この分離によって、生成されたテストは、ブローカーなしでメッセージをローカルに配信できます。サブスクリプションを追加するには、メッセージプロジェクトで[コントローラーを生成します](/ja/guide/generate)。

## 1. アダプターをインストールする {#_1-install-the-adapter}

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-kafka
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-kafka
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-kafka
```

:::

クライアントライブラリは、アダプターと一緒にインストールされます。

## 2. ブローカーを起動してトピックを作成する {#_2-start-a-broker-and-create-the-topics}

ローカルインターフェースにバインドした、単一ノードのブローカーを起動します。

```sh
docker run -d --rm --name cho-docs-kafka -p 127.0.0.1:9092:9092 apache/kafka:4.1.0
```

`docker logs cho-docs-kafka` に `Kafka Server started` の行があれば、準備完了です。アダプターはトピックを作成しません。POSIX シェルから、ハンドラーのトピックと、そのデッドレターのトピックを作成します。

```sh
for topic in books.received books.received.failed; do
  docker exec cho-docs-kafka /opt/kafka/bin/kafka-topics.sh \
    --bootstrap-server localhost:9092 --create --if-not-exists \
    --topic "$topic" --partitions 1 --replication-factor 1
done
```

## 3. ワーカーを保存する {#_3-save-the-worker}

このファイルを `worker.ts` として、クイックスタートの `app.ts` の隣に保存します。クイックスタートの最後に出てくるファイルです。

<<< @/examples/message/worker.ts

1. `brokers` は、最初に接続するアドレスを列挙します。`groupId: "inventory"` はコンシューマーグループです。ワーカーのすべてのインスタンスが同じグループを持ち、Kafka がそれらの間でパーティションを分配します。
2. `from: "earliest"` は、コミット済みオフセットのないグループを、保持されている最初のレコードから開始させます。再起動すると、最後にコミットしたオフセットの後から再開します。
3. `retries: 2` と `retryDelay: 500` は、失敗したレコードをそのパーティションに留め、500 ms 間隔でさらに 2 回試行します。`deadLetter` は、それらを使い切ったレコードを受け取るトピックを指定します。
4. `await app.start()` は接続し、グループに参加します。どのブローカーも応答しなければ拒否され、`catch` ブロックがアプリケーションを閉じます。

::: details クイックスタートの `app.ts`
<<< @/examples/message/app.ts
:::

## 4. ワーカーを実行する {#start-the-consumer}

::: code-group

```sh [Deno]
deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Reading books.received
```

Deno では、クライアントライブラリが読み込み時にファイルを読むため、ワーカーには `--allow-net` に加えて `--allow-read` が必要です。`--allow-env` によって、chō は権限のプロンプトなしで 2 つのデバッグ変数を読み取れます。接続がある間、プロセスは Ctrl+C まで実行を続けます。

## 5. テストメッセージをパブリッシュする {#_5-publish-a-test-message}

2 つ目のターミナルで、ブローカーに付属するプロデューサーを使って、クイックスタートの入荷を送ります。

```sh
printf '%s\n' '{"isbn":"9780140268867"}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

ワーカーのターミナルには、ブローカーなしで `main.ts` が出力したのと同じ行が出力されます。

```text
Received 9780140268867 on books.received
```

その後、アダプターはレコードのオフセットをコミットします。[Kafka の配信とリトライを検証する](/ja/message/kafka-check) はここから続きます。ハンドラーが拒否するレコードをパブリッシュし、そのデッドレターを読み、グループのオフセットを調べます。終わったら、ワーカーを止めて `docker stop cho-docs-kafka` を実行します。

## リンカーのオプションを設定する {#set-the-linker-options}

| オプション | 既定値 | 効果 |
| --- | --- | --- |
| `brokers` | 必須 | 最初に接続するブローカー。`host:port` の形式 |
| `groupId` | 必須 | コンシューマーグループ。Kafka から見たアプリケーションの名前 |
| `clientId` | `groupId` の値 | ブローカーのログに記録される、このクライアントの名前 |
| `from` | `"latest"` | グループが一度も読んでいないトピックで開始する位置。`"earliest"` または `"latest"` |
| `retries` | `3` | 失敗したレコードを再試行する回数 |
| `retryDelay` | `1000` | リトライまでのミリ秒数。数値、またはリトライ番号（最初は `1`）の関数 |
| `deadLetter` | なし | デッドレターのトピック。名前、または元のトピックの関数 |
| `concurrency` | `1` | レコードを同時に実行するパーティションの数 |
| `onFatal` | エラーをスローする | コンシューマーが自ら停止した後で呼び出されます |
| `client` | なし | クライアントライブラリの接続オプション。`tls`、`sasl`、`connectTimeout` など |
| `consume` | なし | クライアントライブラリのその他のコンシューマーオプション。`sessionTimeout`、`maxBytes`、`maxWaitTime` など |

オプションが不足している、または誤っている場合、コンストラクターは [`CHO_KAFKA_INVALID_OPTION`](/ja/reference/error-codes#CHO_KAFKA_INVALID_OPTION) をスローし、未知のオプションの場合は `CHO_CORE_UNKNOWN_OPTION` をスローします。`from: "latest"` では、新しいグループは、最初の起動より前に送られたレコードを読みません。

TLS と SASL は `client` で設定します。chō のテストは平文の接続を使うため、TLS、SASL、圧縮はどのランタイムでもテストされていません。

```ts
new KafkaLinker({
  brokers: ["kafka-1:9093", "kafka-2:9093"],
  groupId: "inventory",
  retryDelay: (retry) => 500 * 2 ** retry, // 1 s, 2 s, 4 s
  deadLetter: (topic) => topic + ".failed",
  concurrency: 8,
  client: {
    tls: {},
    sasl: { mechanism: "SCRAM-SHA-512", username: "inventory", password },
  },
  consume: { sessionTimeout: 30_000 },
});
```

## 失敗ポリシーを選ぶ {#choose-the-failure-policy}

配信が失敗するのは、ハンドラーがスローし、どのエラーハンドラーもそれを確定しなかった場合です。Kafka は 1 件のレコードだけを拒否することができません。コンシューマーはパーティション内の位置をコミットし、それより前はすべて完了したことになります。そこで、アダプターは次の順に判断します。

1. **レコードをその場で再試行します**。`retries` 回、`retryDelay` の間隔で行います。その間パーティションは待機するため、順序が保たれます。
2. **その後、レコードはデッドになります。** `deadLetter` のトピックにパブリッシュされ、オフセットがコミットされます。パーティションは先に進みます。
3. **`deadLetter` がなければ、コンシューマーは** [`CHO_KAFKA_NO_DEAD_LETTER`](/ja/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER) **で停止します**。オフセットはコミットされないため、アプリケーションが再び起動すると、レコードはもう一度配信されます。デッドレターを送信できない場合も同じで、そのときは [`CHO_KAFKA_DEAD_LETTER_FAILED`](/ja/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED) になります。

[`validate()`](/ja/message/arguments) が拒否したレコード、つまり [`CHO_MESSAGE_INVALID_MESSAGE`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) で拒否される配信は、手順 1 を飛ばして、すぐにデッドになります。このページの在庫ハンドラーは独自の `TypeError` をスローするため、リトライを経ます。

エラーハンドラーは、アダプターが失敗を認識する前にレコードを確定します。`true` またはフォールバックの返信を返す [`@Catch`](/api/message#symbol-Catch) は、配信を処理済みとして終わらせます。オフセットはコミットされ、リトライもデッドレターもありません。ルールは [失敗した配信を確定するかどうかを決める](/ja/message/error-handling) にあります。

デッドレターは、キー、値、ヘッダーを含む元のままのレコードに、次のヘッダーを加えたものです。`cho-topic`、`cho-partition`、`cho-offset`、`cho-group`、`cho-attempts`、`cho-error`。これらの名前は `DEAD_LETTER_HEADERS` としてエクスポートされています。デッドレタートピックを、レコード自身のトピックにすることはできません。その場合、`ChoMessage.create` は `CHO_KAFKA_INVALID_DEAD_LETTER` で停止します。

## リンクされたプロデューサーでパブリッシュする {#publish-with-the-linked-producer}

Kafka には返信がありません。ハンドラーの戻り値は破棄され、`client.request` は [`CHO_MESSAGE_NO_REPLIES`](/ja/reference/error-codes#CHO_MESSAGE_NO_REPLIES) で拒否されます。別のサービスが必要とする結果は、それ自体を 1 件のレコードとして送ります。

[型付きイベント](/ja/message/contracts)の場合は、`KafkaLinker` を定数に保持し、`linker.sender` の上に `ChoMessageClient` を構築します。このファイルを `publish.ts` として保存します。送信だけを行うプロセスです。

<<< @/examples/message/kafka-publish.ts

`worker.ts` の代わりに `publish.ts` を指定して、ワーカーと同じように実行します。このプロセスが以下の 1 行目を出力し、動作中のワーカーが 2 行目を出力します。

```text
Published copy-17
```

```text
Received 9780140268867 on books.received
```

- センダーは、リンカーが構築された時点で存在し、アプリケーションが作成されると送信できるようになります。それより前は、[`CHO_KAFKA_NOT_LINKED`](/ja/reference/error-codes#CHO_KAFKA_NOT_LINKED) で拒否されます。
- プロデューサーは、最初のレコードで接続します。アプリケーションを開始したかどうかにかかわらず、`app.close()` がそれを閉じるため、送信だけを行うプロセスも、切断するには `close()` を呼び出す必要があります。
- `key: "copy-17"` は Kafka のキーです。同じキーを持つレコードは同じパーティションに送られるため、1 冊の蔵書の更新は順序が保たれます。

ワーカーのハンドラーからパブリッシュするには、クライアントをプロバイダーとしてアプリケーションに渡します。そのファイルは [配信を読み取り、処理する](/ja/message/handlers#publish-a-follow-up-event-from-a-handler) にあります。クライアントライブラリのプロデューサーも、`app.linked.instance.producer` として利用できます。これはバイト列を書き込みます。キー、値、ヘッダーは `Buffer` です。

```ts
import { Buffer } from "node:buffer";

await app.linked.instance.producer.send({
  messages: [{
    topic: "books.received",
    key: Buffer.from("copy-17"),
    value: Buffer.from(JSON.stringify({ isbn: "9780140268867" })),
  }],
});
```

解決した `send` は、パブリッシュされたことを報告します。コンシューマーがレコードを処理したことは意味しません。

## 再配信に備えて設計する {#design-for-redelivery}

配信は at-least-once（少なくとも 1 回）です。アプリケーションがコミットの前に停止した場合、またはその間にパーティションが別のインスタンスに移った場合、レコードはもう一度処理されます。コミットが失敗するとログに記録され、コンシューマーは先に進むため、レコードがもう一度配信されることがあります。2 回目の配信に耐える必要がある書き込みには、安定したイベント ID を使ってください。

1 つのパーティションのレコードは、`concurrency` の値にかかわらず、パーティションの順序で 1 件ずつ処理されます。`concurrency` は、異なるパーティションのレコードを同時にいくつ実行するかです。既定の `1` では、アプリケーションは一度に 1 件のレコードを処理し、リトライを待つレコードがほかのレコードを待たせます。Kafka は 1 つのパーティションのレコードをまとめて渡すため、`1` より大きい場合、アダプターは次のパーティションを見つけるために、最大 1024 件のレコードを先読みします。

## コンシューマーの致命的な失敗を処理する {#handle-a-fatal-consumer-failure}

コンシューマーが自ら停止するのは、3 つの場合です。`deadLetter` のトピックがないデッドのレコード、送信できないデッドレター、クライアントライブラリが復旧できなかった接続です。このとき、処理中のレコードを終わらせ、クライアントを閉じ、エラーを渡して `onFatal` を呼び出します。最初の 2 つの場合のエラー、およびトピックを再び読めなくなったコンシューマーのエラーは、コードを持つ [`ChoError`](/api/core#symbol-ChoError) です。コードは `CHO_KAFKA_NO_DEAD_LETTER`、`CHO_KAFKA_DEAD_LETTER_FAILED`、`CHO_KAFKA_CONSUME_FAILED` のいずれかです。その `cause` は、ハンドラーまたはクライアントのエラーです。

`onFatal` がなければ、エラーはキャッチされない例外としてスローされ、プロセスを終了させます。これは、ワーカーを実行している仕組みがワーカーを再起動できるようにするためです。別の処理をするには、`worker.ts` のリンカーに `onFatal` を渡します。

```ts
new KafkaLinker({
  brokers: ["localhost:9092"],
  groupId: "inventory",
  onFatal: async (error) => {
    console.error("The Kafka consumer stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

## 現在のパーティションとオフセットを調べる {#inspect-the-current-partition-and-offset}

ハンドラーでは、`ctx.key` と `ctx.headers` は文字列です。有効な UTF-8 でないキーやヘッダーは置換文字を使ってデコードされ、ヘッダーが繰り返されている場合は最後のものが使われます。バイト列とすべてのヘッダーは、`ctx.native` にあります。これは [`KafkaNative`](/api/vendor-kafka#symbol-KafkaNative) で、クライアントライブラリのレコードと試行の番号を持ちます。

```ts
import type { KafkaNative } from "@chojs/vendor-kafka";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as KafkaNative;
  attempt; //               1 the first time, 2 on the first retry
  message.partition; //     number
  message.offset; //        bigint
  message.timestamp; //     bigint, in milliseconds
  message.key; //           the bytes of the key
  message.headerEntries; // every header, as bytes, repeated ones included
}
```

`ctx.native` を読むハンドラーは、このアダプターでしか動作しません。`app.handle` では、ネイティブのレコードはありません。

## 知っておくべきこと {#things-to-know}

- **アダプターはトピックを作成しません**。デッドレタートピックも同じです。自分で作成するか、ブローカーの `auto.create.topics.enable` 設定でブローカーに作成させてください。
- **トピックの名前は変わりません。** chō のトピック `books.received` は、Kafka のトピック `books.received` です。Kafka の上限である 249 文字より長いトピックは、`CHO_KAFKA_INVALID_TOPIC` で `ChoMessage.create` を停止させます。
- **トゥームストーンは空の値として届きます。** 値のないレコードでは、`ctx.value` にバイトがなく、`ctx.text()` は `""`、`ctx.json()` は `undefined` です。
- **1 つのコンシューマーグループが、アプリケーションのすべてのトピックを読みます。** また、1 つのリンカーは 1 つのアプリケーションに対応します。同じ `KafkaLinker` を 2 つ目の `ChoMessage.create` に渡すと、`CHO_KAFKA_ALREADY_LINKED` がスローされます。
- **`app.close()`** は、読み取りを止め、処理中のレコードを待ち、グループを離脱し、切断します。完了しなかったレコードはコミットされず、Kafka がもう一度配信します。

コードの意味を調べるには、[アプリケーションの失敗を診断する](/ja/reference/errors) を参照してください。`CHO_DEBUGLOG=cho:kafka,cho:message` は、[ルーティング、注入、配信をトレースする](/ja/reference/debugging) で説明しているとおり、コンシューマーと各配信をトレースします。[互換性レポート](/ja/reference/compatibility#note-16)は、Node.js の公式サポートと、Deno と Bun でのブローカーテスト済みの動作を区別しています。
