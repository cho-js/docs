---
description: "Linker、Linked、Route、Sender の各型で chō メッセージ用のブローカーアダプターを書く方法と、開始、停止、リトライ、リクエストの規則を説明します。"
---

# コンパイル済みのサブスクリプションにブローカーを接続する

メッセージパッケージは、パース、ミドルウェア、エラー処理を受け持ちます。アダプターは、接続とブローカーの確認応答ポリシーを受け持ちます。アダプターへの入力は、完全なトピック名を持つルートのリストです。

## ライフサイクルを実装する {#implement-the-lifecycle}

| 段階 | アダプターの責務 |
| --- | --- |
| `link(routes)` | トピックのインデックスを作り、`instance`、`start`、`stop` を持つ `Linked<T>` を返します。この段階ではブローカーへの I/O を行いません |
| `start()` | 接続してサブスクライブします。サブスクリプションの準備ができたら解決します |
| 受信したレコード | `Delivery` に変換し、選択した `route.handle(delivery, native)` を呼び出して await します |
| `stop()` | 受け入れを止め、処理中の操作を確定し、クライアントのリソースを閉じます |

[`Linker`](/api/message#symbol-Linker)、[`Linked`](/api/message#symbol-Linked)、[`Route`](/api/message#symbol-Route)、[`Delivery`](/api/message#symbol-Delivery) は `@chojs/message/linker` からインポートします。キーとヘッダーは文字列です。値はバイト列、文字列、`null` のいずれかです。ポータブルなハンドラーが無視できるブローカー固有の詳細には `native` を使います。

## 完全なリンカーを実行する {#run-a-complete-linker}

このリンカーはメモリ内のブローカーです。4 つの段階とセンダーを備え、失敗した配信は 3 回まで試行し、有効でないメッセージはリトライしません。[クイックスタート](/ja/message/quick-start)の `app.ts` の隣に `adapter.ts` として保存します。

<<< @/examples/message/adapter.ts

::: code-group

```sh [Deno]
deno run --allow-env adapter.ts
```

```sh [Node.js]
npx tsx adapter.ts
```

```sh [Bun]
bun run adapter.ts
```

:::

```text
Received 9780140268867 on books.received
dead after 3 attempt(s): Expected a string isbn
```

2 件目の入荷ではハンドラーが `TypeError` をスローしました。これは通常の失敗なので、リンカーは 3 回試行しました。Deno では、`--allow-env` を付けると、chō は権限プロンプトなしで 2 つのデバッグ用変数を読み取れます。

## アダプターの規則に従う {#follow-the-rules-of-an-adapter}

`ChoMessage` は、型には表れない 4 つのことを前提にしています。

- **`stop()` は、`start()` が呼ばれなかった場合や失敗した場合にも呼ばれます。** `app.close()` は必ずリンカーを停止します。これにより、最初のパブリッシュのために接続したプロデューサーのように、早い段階で開かれたクライアントも閉じられます。`stop()` は、これらのどの状態でも動作するように書きます。
- **センダーは構築時から存在します。** アプリケーションは、`ChoMessage.create` を呼び出す前に `linker.sender` の上に [`ChoMessageClient`](/api/message#symbol-ChoMessageClient) を構築します。そのため `sender` は、コンストラクターが設定するプロパティです。まだ送信できないときは、アダプターのコードで拒否します。NATS のアダプターは `CHO_NATS_NOT_STARTED`、Kafka のアダプターは `CHO_KAFKA_NOT_LINKED` です。
- **応答のない `request` は `request_error` で拒否します。** これは `@chojs/message/linker` からインポートします。`request_error("CHO_MESSAGE_NO_RESPONDERS", topic)` は、誰も待ち受けていないとブローカーが伝えた場合のエラーです。`request_error("CHO_MESSAGE_REQUEST_TIMEOUT", topic)` は、応答が時間内に届かなかった場合のエラーです。これにより呼び出し側は、どのアダプターでも同じ 2 つのコードで判定できます。
- **無効なメッセージは再配信しません。** [`CHO_MESSAGE_INVALID_MESSAGE`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) で拒否された配信は `validate()` が拒んだものであり、次回も拒まれます。`isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` で判別し、ただちにデッドメッセージ用のポリシーを適用します。

`link()` は、アプリケーションの作成時に 1 回だけ呼ばれます。chō の 2 つのアダプターは 2 回目の呼び出しでスローするので、1 つのリンカーは 1 つのアプリケーションだけに使われます。

## クライアント向けにセンダーを公開する {#expose-a-sender-for-clients}

`link` に渡されるルートは、受信する配信を処理します。送信する[コントラクトメッセージ](/ja/message/contracts)のためには、`@chojs/message/linker` の [`Sender`](/api/message#symbol-Sender) を実装した `sender` を公開します。その `publish(topic, delivery)` は、任意のキーとヘッダーを付けてバイト列を送信します。返信に対応するブローカーでは `request(topic, delivery, options?)` を実装し、呼び出し側のタイムアウトを守ります。パブリッシュ専用のセンダーは、このメソッドを省略できます。その場合 `ChoMessageClient` は、リクエストを [`CHO_MESSAGE_NO_REPLIES`](/ja/reference/error-codes#CHO_MESSAGE_NO_REPLIES) で拒否します。

リクエスターには、失敗を [`ReplyError`](/api/message#symbol-ReplyError) で伝えます。ブローカーからの応答がハンドラーの失敗を示している場合、`request` はその応答から構築した `new ReplyError(code, description)` で拒否します。NATS のセンダーは、2 つのエラーヘッダーからこれを構築します。

## 配信と確認応答を区別する {#keep-delivery-and-acknowledgment-distinct}

次のコールバックは、`ack` と `retry` の操作を公開するクライアントを使って、この境界を示します。これらの操作は実際のブローカーに合わせて置き換えます。

```ts
import type { Delivery, Reply, Route } from "@chojs/message/linker";

interface BrokerRecord {
  delivery: Delivery;
  sendReply?(reply: Reply): Promise<void>;
  ack(): Promise<void>;
  retry(error: unknown): Promise<void>;
}

async function dispatch(route: Route, record: BrokerRecord) {
  try {
    const reply = await route.handle(record.delivery, record);
    if (reply && record.sendReply) await record.sendReply(reply);
  } catch (error) {
    await record.retry(error);
    return;
  }
  await record.ack();
}
```

`dispatch` では、`route.handle(record.delivery, record)` がポータブルなデータをルートに渡し、ブローカーのレコードを `ctx.native` として渡します。任意の返信は、すでにエンコードされています。`try` の中で `sendReply` を await しているので、送信の失敗もこのアダプターのリトライポリシーの対象になります。`retry` の後で早期に `return` することで、その試行が確認応答もされてしまうことを防ぎます。最後の `ack` は、処理が成功した場合にだけ実行されます。

返信先アドレスを持つリクエストでは、`sendReply` をそのアドレスにバインドし、`reply.value` を送信し、対応していれば `reply.headers` をコピーし、ブローカーの相関 ID を引き継ぎます。イベント専用のアダプターは、結果を無視できます。この例では返信の送信失敗をリトライ可能として扱うので、配信がもう一度実行されることがあります。[Core NATS アダプター](/ja/message/nats)には独自のポリシーがあり、リクエストのハンドラーが何も返さないときに空のレスポンスを返すことも含まれます。

確認応答の失敗は、ハンドラーがデータを書き込んだ後に起こることがあります。その書き込みを設計するときは、再配信を考慮します。順序、並行性、リトライの上限、リトライを使い切ったときの動作を定めます。[Kafka アダプター](/ja/message/kafka)は、具体的なブローカーについてこれらの決定を文書化しています。

## 公開エントリーポイントを選ぶ {#choose-the-public-entry-point}

アダプターを書くには、`Linker` と `Sender` を `@chojs/message/linker` からインポートします。そのエクスポートは [Linker API](/api/message-linker) に一覧があります。サブスクリプションを記述するツールは、[メッセージのサブスクリプションを調べる](/ja/message/graph) が示すように、`@chojs/message/graph` からグラフの型をインポートします。一方、アダプターを使うアプリケーションは、`@chojs/message` を通じてコントローラーを宣言します。既存の 2 つのアダプターが何を決めたかは、[配信と返信のサポートを比較する](/ja/message/transports) を参照してください。
