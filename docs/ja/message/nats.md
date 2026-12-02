---
description: "chō のメッセージワーカーを Core NATS で実行し、イベントをパブリッシュし、型付きクライアントで返信を求め、失敗をリクエスト元向けにマッピングします。"
---

# NATS 経由でサービスに返信を求める

呼び出し元が、動作中のメッセージサービスからの応答を必要とする場合は、`@chojs/vendor-nats` を使います。chō の完全なトピックは、それぞれ同じ名前の NATS サブジェクトになります。複数のインスタンスが同じキューグループでサブスクライブしている場合、NATS は各メッセージを処理するインスタンスを 1 つ選びます。

このページでは、[クイックスタート](/ja/message/quick-start)の在庫ハンドラーと、[サービス間でメッセージコントラクトを共有する](/ja/message/contracts) の棚の検索を、1 つのワーカーで実行します。その後、ワーカーに入荷をパブリッシュし、棚を問い合わせます。手順には Docker、またはポート 4222 で動作する自前の NATS サーバーが必要です。

## 1. アダプターとトランスポートをインストールする {#_1-install-the-adapter-and-a-transport}

アダプターはトランスポートをインポートしません。アプリケーションが、ランタイムのトランスポートパッケージで作成した接続をアダプターに渡します。Deno では `@nats-io/transport-deno`、Node.js と Bun では `@nats-io/transport-node` です。

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-nats jsr:@nats-io/transport-deno
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-nats
npm install @nats-io/transport-node
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-nats
bun add @nats-io/transport-node
```

:::

## 2. NATS サーバーを起動する {#_2-start-a-nats-server}

サーバーを専用のターミナルで実行し、動かしたままにします。このコマンドは、サーバーをローカルインターフェースにバインドします。ログに `Server is ready` と出力されれば、準備完了です。

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2
```

Core NATS には、ワーカーの起動前に作成するストリームもトピックもありません。

## 3. ワーカーを保存する {#_3-save-the-worker}

ランタイムによって異なるのは、トランスポートの 1 行だけです。それを `transport.ts` として保存します。このページのほかのファイルはすべて、そこから `connect` をインポートします。

::: code-group

<<< @/examples/message/transport.deno.ts [Deno]

<<< @/examples/message/transport.ts [Node.js]

<<< @/examples/message/transport.ts [Bun]

:::

ワーカーを `worker.ts` として保存します。プロジェクトに、Kafka を使うクイックスタートの `worker.ts` がある場合は、このファイルで置き換えます。

<<< @/examples/message/nats-worker.ts

1. `Worker` は 2 つのフィーチャーモジュールをインポートするため、アプリケーションには 2 つのトピックがあります。イベントの `books.received` と、返信のあるリクエストの `books.locate` です。
2. `connect` は、アダプターが `start()` で 1 回だけ呼び出す関数です。サーバー、認証情報、TLS、再接続ポリシーは、トランスポートの `connect` のオプションです。
3. `queue: "library"` はキューグループです。このワーカーのすべてのインスタンスに同じ名前を付けると、NATS は各メッセージをそのうちの 1 つに渡します。
4. `await app.start()` は接続し、サーバーがサブスクリプションを受け付けた時点で解決します。サーバーに到達できない場合はトランスポートのエラーで拒否され、`catch` ブロックがアプリケーションを閉じます。

::: details `worker.ts` がインポートする 3 つのファイル
クイックスタートの `app.ts`:

<<< @/examples/message/app.ts

コントラクトのページの `contracts.ts` と `shelves.ts`:

<<< @/examples/message/contracts.ts

<<< @/examples/message/shelves.ts
:::

## 4. ワーカーを実行する {#_4-run-the-worker}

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

接続がある間、プロセスは Ctrl+C まで実行を続けます。Deno では、`--allow-net` が接続を許可し、`--allow-env` によって、chō は権限のプロンプトなしで 2 つのデバッグ変数を読み取れます。

## 5. テストメッセージをパブリッシュする {#_5-publish-a-test-message}

このファイルを `publish.ts` として保存します。これは chō を使わない素の NATS クライアントで、別の言語で書かれたパブリッシャーと同じ立場です。

<<< @/examples/message/nats-publish.ts

2 つ目のターミナルで実行します。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env publish.ts
```

```sh [Node.js]
npx tsx publish.ts
```

```sh [Bun]
bun run publish.ts
```

:::

パブリッシャーが以下の 1 行目を出力し、ワーカーのターミナルに 2 行目が出力されます。

```text
Published {"isbn":"9780140268867"}
```

```text
Received 9780140268867 on books.received
```

`nats` コマンドラインツールがインストールされていれば、`nats pub books.received '{"isbn":"9780140268867"}'` で同じメッセージをパブリッシュできます。

次に、ハンドラーが拒否する入荷をパブリッシュします。`npx tsx publish.ts '{"isbn":17}'` のように、コマンドに `'{"isbn":17}'` を追加します。パブリッシャーは 1 行を出力し、ワーカーは何も出力しません。ハンドラーはスローしましたが、返信を求めた者はおらず、Core NATS には再配信するものがありません。メッセージは失われます。このような失敗をログで確認するには、`CHO_DEBUGLOG=cho:nats` を指定してワーカーを起動します。失われてはならないイベントについては、[NATS JetStream で在庫イベントを配信する](/ja/message/jetstream) に進んでください。

## 6. 返信を求める {#_6-ask-for-a-reply}

このファイルを `client.ts` として保存します。これは 2 つ目のアプリケーションで、独自のハンドラーを持たず、接続を所有し、`linker.sender` を通じて送信します。

<<< @/examples/message/nats-client.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env client.ts
```

```sh [Node.js]
npx tsx client.ts
```

```sh [Bun]
bun run client.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

`shelves.ts` のハンドラーは、最初のリクエストに `"B2"` を返し、2 つ目のリクエストでは `new ReplyError(404, "Unknown copy")` をスローしました。アダプターはそのコードと説明を送り、クライアントは同じ `ReplyError` で拒否されました。リクエスト元が観測できるそのほかのことは、[サービス間でメッセージコントラクトを共有する](/ja/message/contracts#send-through-a-broker) にすべて挙げています。

### 試してみる: 誰も応答しない {#try-it-nobody-answers}

Ctrl+C でワーカーを止め、`client.ts` をもう一度実行します。

```text
copy-17 CHO_MESSAGE_NO_RESPONDERS
copy-99 CHO_MESSAGE_NO_RESPONDERS
```

NATS は、そのサブジェクトをリッスンするサブスクリプションがないことを、すぐにリクエスト元に伝え、センダーは [`CHO_MESSAGE_NO_RESPONDERS`](/ja/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS) で拒否されます。サブスクライバーが存在し、時間内に応答しない場合、コードは [`CHO_MESSAGE_REQUEST_TIMEOUT`](/ja/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) です。リクエストまたはクライアントが `timeout` を設定しない限り、リクエストは 1000 ms 待ちます。このページの残りのために、ワーカーをもう一度起動してください。

## リクエストとイベントのどちらかを選ぶ {#choose-between-a-request-and-an-event}

ハンドラーは、呼び出し元が待っているかどうかを知りません。同じハンドラーが `publish` と `request` の両方に対応します。

| サブスクリプションの結果 | メッセージが返信を求めている | メッセージが返信を求めていない |
| --- | --- | --- |
| 値を返す | リクエスト元は、エンコードされたペイロードと、[返信ヘッダー](/ja/message/replies#attach-headers-to-a-reply)があればそれを受け取ります | アダプターは値を破棄します。`cho:nats` のログは、そのハンドラーについて 1 回だけそのことを記録します |
| 何も返さない | リクエスト元は空の返信を受け取るため、タイムアウトまで待つことはありません | 処理は終了します |
| chō のエラー処理の後で失敗する | リクエスト元はエラー返信を受け取ります | イベントは失われます。失敗は `cho:nats` のログに記録されます |

Core NATS の配信は at-most-once（最大 1 回）です。リッスンしているインスタンスがない間、または接続が失われている間にパブリッシュされたメッセージは、受信されません。呼び出し元が結果を知る必要がある場合は、リクエストを使ってください。

## リンカーを構成する {#configure-the-linker}

| オプション | 既定値 | 制御する内容 |
| --- | --- | --- |
| `connect` | 必須 | `start()` で接続を開く関数。リンカーがその接続を所有し、アプリケーションが閉じるときに閉じます |
| `queue` | 必須 | キューグループ。1 つのサービスのインスタンスに同じ名前を付けると、仕事が分配されます |
| `concurrency` | `1` | **1 つのトピックについて**処理中にできるハンドラーの数。`1` は、トピック内の順序を保ちます。トピック同士が互いを待つことはありません |
| `errorReply` | `500 Internal Error` | `ReplyError` でないエラーについて、リクエスト元に伝える内容: `(error, message) => ({ code, description, value? })` |
| `onFatal` | エラーをスローする | アダプターが自ら停止した後で呼び出されます |
| `jetstream` | なし | アプリケーションのストリーム。オプションは [NATS JetStream で在庫イベントを配信する](/ja/message/jetstream) にあります |

オプションが不足している、または誤っている場合、コンストラクターは [`CHO_NATS_INVALID_OPTION`](/ja/reference/error-codes#CHO_NATS_INVALID_OPTION) をスローし、未知のオプションの場合は `CHO_CORE_UNKNOWN_OPTION` をスローします。`connect` が NATS の接続以外のものを返すと、`start()` は `CHO_NATS_INVALID_CONNECTION` で拒否されます。

`@nats-io/nats-core` には `wsconnect` もあり、これは任意のランタイムで WebSocket を通じて接続します。アダプターはその接続を受け付けますが、chō のテストはこれを対象にしていません。

## 失敗を呼び出し元向けにマッピングする {#map-a-failure-for-the-caller}

失敗したリクエストには、エラー返信で応答します。空のペイロードと、NATS のサービスが応答に使う 2 つのヘッダー、`Nats-Service-Error-Code` と `Nats-Service-Error` です。その内容は、エラーによって決まります。

| 配信が失敗した原因 | コード | 説明 |
| --- | --- | --- |
| ハンドラーがスローした [`ReplyError`](/api/message#symbol-ReplyError) | その `code` | その `description` |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE)、つまり `validate()` が拒否したリクエスト | `400` | `Bad Request` |
| そのほかのエラー | `500` | `Internal Error` |

元のエラーのメッセージはログに記録され、送信されることはありません。リクエスト元が知るべきでないことを伝えてしまうおそれがあるためです。ハンドラーについてのルールは [サブスクリプションから返信を返す](/ja/message/replies#tell-the-requester-what-failed) にあります。何を伝えるべきかをハンドラーが知っている場所で `ReplyError` をスローする、というものです。`errorReply` は、それ以外のすべてのエラーのためのものです。`ReplyError` については呼び出されません。エラーと NATS メッセージを受け取り、コード、説明、任意のペイロードを返します。何も返さない場合は、表の既定値が送られます。

```ts
class IndexOffline extends Error {}

new NatsLinker({
  connect: () => connect({ servers: "127.0.0.1:4222" }),
  queue: "library",
  errorReply: (error) =>
    error instanceof IndexOffline
      ? { code: 503, description: "Shelf index offline" }
      : undefined, // the default answer
});
```

値を返す [`@Catch`](/api/message#symbol-Catch) は、エラー返信ではありません。その値は、エラーヘッダーのない、通常の成功した返信として送られます。サーバーが受け付けるサイズより大きい返信や、NATS が拒否するヘッダーを持つ返信など、送信できない返信は `CHO_NATS_REPLY_FAILED` としてログに記録され、リクエスト元はそれに対するエラー返信を受け取ります。

## 接続を直接使う {#use-the-connection-directly}

リクエスト元に chō は必要ありません。どの NATS クライアントでもワーカーに問い合わせることができ、エラーは 2 つのヘッダーから読み取ります。ヘッダーの名前は、`@chojs/vendor-nats` が `ERROR_HEADERS` としてエクスポートしています。このファイルを `request.ts` として保存し、`publish.ts` のコマンドのファイル名を新しいものに変えて実行します。

<<< @/examples/message/nats-request.ts

```text
copy-17 B2
copy-99 404 Unknown copy
```

サブスクライバーがコントラクトで宣言されているため、リクエストは `"copy-17"` を引用符付きの JSON として運びます。`nats` ツールでは、同じリクエストは `nats request books.locate '"copy-17"'` です。ペイロードをデコードする前に、エラーヘッダーを読んでください。エラー返信のペイロードは空です。

chō アプリケーションの中では、`start()` が解決した後、同じ接続を `app.linked.instance` として利用できます。その型は、`connect` が返すものの型です。

```ts
await app.start();
const nc = app.linked.instance;

nc.publish("books.received", JSON.stringify({ isbn: "9780140268867" }));
const reply = await nc.request("books.locate", JSON.stringify("copy-17"));
```

`start()` が解決する前に `app.linked.instance` を読むと、[`CHO_NATS_NOT_STARTED`](/ja/reference/error-codes#CHO_NATS_NOT_STARTED) がスローされます。`linker.sender` も、`start()` が呼び出される前に使うと、同じコードで拒否されます。

## ネイティブの NATS メッセージを読む {#read-the-native-nats-message}

ハンドラーでは、`ctx.headers` は各ヘッダーの最初の値を持ち、`ctx.key` は `undefined` です。NATS にはキーがないためです。`client.publish` に渡したキーは送信されません。繰り返されるヘッダーや返信アドレスが必要な場合は、`ctx.native` からクライアントライブラリのメッセージを読み取ります。

```ts
import type { NatsNative } from "@chojs/vendor-nats";

@Subscribe("audited")
audited(ctx: ChoMessageContext) {
  const { message } = ctx.native as NatsNative;
  message.subject; //                   "books.audited"
  message.reply; //                     where a reply goes, when one was asked
  message.headers?.values("Branch"); // every value of a repeated header
}
```

`ctx.native` を読むハンドラーは、このアダプターでしか動作しません。`app.handle` では、ネイティブのメッセージはありません。

## 閉じた接続や拒否されたサブスクリプションを処理する {#handle-a-closed-connection-or-a-refused-subscription}

アダプターが自ら停止するのは、2 つの場合です。1 つは、接続が閉じ、クライアントが再接続しない場合で、`CHO_NATS_CONNECTION_CLOSED` になります。もう 1 つは、サーバーが拒否した場合などにサブスクリプションが失敗した場合で、`CHO_NATS_SUBSCRIPTION_FAILED` になります。このとき、処理中のメッセージを終わらせ、まだ開いているものを閉じ、エラーを渡して `onFatal` を呼び出します。エラーの `cause` は、クライアントのエラーです。

`onFatal` がなければ、エラーはキャッチされない例外としてスローされ、プロセスを終了させます。これは、ワーカーを実行している仕組みがワーカーを再起動できるようにするためです。別の処理をするには、`worker.ts` のリンカーに `onFatal` を渡します。

```ts
new NatsLinker({
  connect: () =>
    connect({ servers: "127.0.0.1:4222", maxReconnectAttempts: -1 }),
  queue: "library",
  onFatal: async (error) => {
    console.error("The NATS adapter stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

nats.js は自動的に再接続します。既定では 2 秒間隔で 10 回です。`maxReconnectAttempts: -1` を指定すると、あきらめずに再接続を続けます。接続が失われている間にパブリッシュされたものは、受信されません。

## 知っておくべきこと {#things-to-know}

- **ストリームのサブジェクトへのリクエストには、ハンドラーは応答しません。** `jetstream` オプションがある場合、ストリームが取り込むサブジェクトに送ったリクエストは、`{"stream":"INVENTORY","seq":7}` のような JetStream のストレージの確認応答で解決します。センダーはそれを拒否しません。問い合わせるトピックはストリームの外に置き、それ以外には `publish` を使ってください。
- **1 つのリンカーは 1 つのアプリケーションに対応します。** 同じ `NatsLinker` を 2 つ目の `ChoMessage.create` に渡すと、`CHO_NATS_ALREADY_LINKED` がスローされます。
- **遅いハンドラーでは、メッセージがメモリにバッファされます。** NATS はパブリッシュされた速さでメッセージを送り、クライアントは待機中のメッセージをワーカーのメモリに保持します。パブリッシャーより遅い状態が続くハンドラーには、メッセージをサーバー側に保持する[ストリーム](/ja/message/jetstream)が必要です。
- **閉じるときは、受信済みのものに応答します。** `app.close()` は、これ以上送らないようサーバーに伝え、受信済みのすべてのメッセージを処理して応答し、その後で接続を閉じます。その後に送られたリクエストは、キューグループの別のインスタンスに届くか、応答者なしとしてすぐに失敗します。
- **ペイロードのないメッセージ**は、空の値でハンドラーに届きます。`ctx.text()` は `""`、`ctx.json()` は `undefined` です。

コードの意味を調べるには、[アプリケーションの失敗を診断する](/ja/reference/errors) を参照してください。`CHO_DEBUGLOG=cho:nats,cho:message` は、[ルーティング、注入、配信をトレースする](/ja/reference/debugging) で説明しているとおり、サブスクリプションと配信をトレースします。
