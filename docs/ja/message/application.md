---
description: "ChoMessage アプリケーションを作成し、手動で配信するかブローカー上で開始し、処理中の配信が先に完了するように閉じる方法を説明します。"
---

# コンシューマーを開始し、配信し、閉じる

`await ChoMessage.create(Root, options)` は、宣言を検証し、依存関係を解決し、サブスクリプションをコンパイルします。リンカーを渡した場合は、作成時にアダプターを準備します。接続とサブスクライブは、`start` を呼び出したときに行われます。

| オプション | 効果 |
| --- | --- |
| `prefix` | すべてのトピックの前に名前空間を付けます |
| `linker` | ブローカーアダプターを取り付けます |
| `onError` | フォールバックの配信エラーハンドラーを設定します |
| `overrides` | 自身のインジェクターを所有するアプリケーションで、宣言済みのプロバイダーを置き換えます |

この表にないオプションは `CHO_CORE_UNKNOWN_OPTION` で拒否されます。誤ったトピックや重複したトピック、不足しているプロバイダー、作成できないミドルウェアも作成を拒否し、それまでに作成されたものは破棄されます。アプリケーションは `start()`、`handle()`、`close()` と、4 つの読み取り専用プロパティを公開します。`routes`（すべての完全なトピックとそのハンドラーの名前）、`graph`（同じサブスクリプションをツリーにしたもの）、`linked`（アダプター自身のオブジェクト）、`injector` です。

## メッセージを手動で配信する {#deliver-a-message-by-hand}

[クイックスタート](/ja/message/quick-start)の `main.ts` が完全な例です。`app.ts` から `createApp` をインポートし、入荷を 1 件配信して閉じます。

<<< @/examples/message/main.ts

`handle` は、完全に一致するトピックを選び、そのパイプラインを await します。成功すると、[返信](/ja/message/replies)または `undefined` を返します。未知のトピックは、ハンドラーが実行される前に [`CHO_MESSAGE_UNKNOWN_TOPIC`](/ja/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) で拒否されます。バイト列でも文字列でもない値は `CHO_MESSAGE_INVALID_VALUE` で拒否されます。この経路は、`start` もブローカーもなしで動作します。

## 閉じる操作と、閉じた後に拒否されるもの {#close-and-what-closing-refuses}

このファイルを `app.ts` の隣に `lifecycle.ts` として保存します。順序を誤って使われたアプリケーションが返す 2 つのコードを示します。

<<< @/examples/message/lifecycle.ts

::: code-group

```sh [Deno]
deno run --allow-env lifecycle.ts
```

```sh [Node.js]
npx tsx lifecycle.ts
```

```sh [Bun]
bun run lifecycle.ts
```

:::

```text
Received 9780140268867 on books.received
start: CHO_MESSAGE_NO_LINKER
handle after close: CHO_MESSAGE_CLOSED
```

- リンカーのないアプリケーションで `start()` を呼ぶと、[`CHO_MESSAGE_NO_LINKER`](/ja/reference/error-codes#CHO_MESSAGE_NO_LINKER) で拒否されます。手動での配信に start は不要です。
- `close()` が呼ばれた後は、`start()` と `handle()` は [`CHO_MESSAGE_CLOSED`](/ja/reference/error-codes#CHO_MESSAGE_CLOSED) で拒否されます。
- `await using app = …` は、ブロックの終わりでアプリケーションを閉じます。ブロックがスローした場合も同じです。これは `finally` の中の `await app.close()` と同じ呼び出しです。

Deno では、`--allow-env` を付けると、chō は権限プロンプトなしで 2 つのデバッグ用変数を読み取れます。

## 接続されたアプリケーションを管理する {#manage-a-connected-application}

ワーカーは、リンカーを付けてアプリケーションを作成し、開始し、シグナルを受けて閉じます。次はクイックスタートの `worker.ts` で、Kafka アダプターを使っています。[Kafka から在庫イベントを消費する](/ja/message/kafka) では、これをブローカーに対して実行します。

<<< @/examples/message/worker.ts

コンシューマーの準備ができたと報告する前に、`start()` を await します。`start()` は、アプリケーションがサブスクライブされた時点で解決し、ブローカーに到達できないときは拒否します。メッセージは、解決する前に届くことがあります。start を繰り返し呼んでも、最初の start の Promise が共有されます。失敗した場合も同じです。別の接続を試みるためにインスタンスを作成する前に、失敗したインスタンスを閉じます。

`close()` は、保留中の start を待ち、コンシューマーが一度も開始していなくてもリンカーの `stop()` を呼び出します。たとえば Kafka のプロデューサーは、最初のパブリッシュの時点ですでに接続を開いていることがあります。リンカーが停止するまでの間に引き渡された配信は処理されます。その後、アプリケーションは新しい配信を拒否し、追跡中の処理が確定するのを待ち、インジェクターを所有している場合は作成の逆順で破棄します。close を繰り返し呼んでも、シャットダウンの Promise が共有されます。リンカーの停止に失敗した場合も、インスタンスは同じように破棄され、`close()` はリンカーのエラーで拒否します。

`close()` にはタイムアウトがありません。処理中のハンドラーを、どれだけ時間がかかっても待ちます。ハンドラーは、アプリケーションが閉じようとしていることを示すシグナルを受け取りません。プラットフォームがプロセスに決まった停止時間しか与えない場合は、ハンドラーの処理時間を自分で制限します。

`app.linked.instance` はアダプターのクライアントです。NATS では接続、Kafka では `{ consumer, producer }` です。リンカーがなければ `undefined` です。NATS では、`start()` が解決する前にこれを読み取ると、[`CHO_NATS_NOT_STARTED`](/ja/reference/error-codes#CHO_NATS_NOT_STARTED) がスローされます。まだ接続がないためです。実行中のアプリケーションのトピックを一覧するには、`app.routes` を読み取るか、[`printEndpoints`](/ja/message/graph) を使います。別のアプリケーションのサービスインスタンスを使うには、[`ChoMessage.from`](/ja/message/with-web) を使います。

## ブローカーが HTTP でプッシュする配信を受け入れる {#accept-deliveries-a-broker-pushes-over-http}

ブローカーの中には、メッセージごとに HTTP エンドポイントを呼び出すものがあります。その場合、アダプターは不要です。Web アプリケーションのルートが `messages.handle` を呼び出し、レスポンスのステータスがブローカーに結果を伝えます。このファイルを `app.ts` の隣に `push.ts` として保存します。`@chojs/web` もインストールしておきます。

<<< @/examples/message/push.ts

このファイルは、メモリ内で自分自身に 2 つのリクエストを送り、そのステータスを出力します。その間にハンドラーの行が入ります。

```text
Received 9780140268867 on books.received
204
500
```

`deno run --allow-env push.ts`、`npx tsx push.ts`、`bun run push.ts` のいずれかで実行します。どのステータスでブローカーが再配信するかは、そのブローカーの規則によります。ポートで待ち受けるには、[HTTP とメッセージでストアを共有する](/ja/message/with-web#run-a-listener-and-a-consumer-together) のように `web` を `serve` に渡します。
