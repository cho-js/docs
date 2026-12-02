---
description: "メッセージコントラクトでトピックとそのリクエスト、返信を一度だけ宣言し、@Subscribe で処理し、型付きクライアントでメモリ内または NATS 経由で呼び出します。"
---

# サービス間でメッセージコントラクトを共有する

メッセージコントラクトは、トピックと、リクエストおよび返信の型を定義します。両方のサービスが同じコントラクトをインポートします。このページでは、[サブスクリプションから返信を返す](/ja/message/replies) の棚の検索にコントラクトを与えます。トピックは同じ `books.locate` で、蔵書 ID を受け取って棚のラベルを返す点も、未知の蔵書に対して同じ `ReplyError` を返す点も変わりません。クライアントは、まずローカルのセンダーで動かし、次に NATS 経由で動かします。コントラクトにもサブスクライバーにも変更はありません。

ファイルは、[クイックスタート](/ja/message/quick-start)のプロジェクトのように、`@chojs/message` があるプロジェクトに置きます。

## 検索を定義する {#define-the-lookup}

コントラクトを `contracts.ts` として保存します。このファイルはアプリケーションのものを何もインポートしないので、両方のサービスがファイルとしても、パッケージとしてもインポートできます。この検索は、蔵書 ID を受け取り、棚のラベルを返します。どちらも空でない文字列で、JSON としてエンコードされます。ワイヤー上では引用符も含まれます。

<<< @/examples/message/contracts.ts

`nonemptyText.parse` は、未知の入力を受け取り、空白だけの値を拒否し、前後の空白を取り除いたテキストを返します。これを `request` と `reply` の両方に使うことで、両方向のワイヤーフォーマットが定義されます。受信側のハンドラーとリクエスト側のクライアントは、それぞれの検査を実行します。

Standard Schema は、入力と出力で異なる型を記述できます。パース専用のバリデーターでは、chō は await した結果から両方を推論します。イベントの場合は、`reply` を省略して `client.publish` を使います。コンパイル時の型だけが必要な場合は、`contract<Request, Reply>({ topic })` を使います。型パラメーターだけでは、実行時の検査は行われません。

コントラクトは、両方向とも JSON でやり取りします。前のページの検索と比べて、ワイヤー上で変わったのはこの 1 点だけです。トピック文字列で宣言されたハンドラーは、テキスト `copy-17` を読み取り、テキスト `B2` で応答します。こちらのハンドラーは、引用符付きの `"copy-17"` を受け取り、`"B2"` で応答します。

## サブスクライバーを実装する {#implement-the-subscriber}

サブスクライバーを、コントラクトの隣に `shelves.ts` として保存します。

<<< @/examples/message/shelves.ts

`@Subscribe(LocateCopy)` は、デコード済みのリクエストを渡し、その後に任意の配信コンテキストを渡します。ペイロードの読み取り方はすでに宣言されているので、同じメソッドに [`@Args`](/api/message#symbol-Args) を追加するとエラーになります。[`validate()`](/api/message#symbol-validate) は、受信側のルートでリクエストのバリデーターを実行します。クライアントは、応答を読み取るときに返信のバリデーターで検査します。

コントラクトには、トピック全体を書きます。宣言元のフィーチャーとコントローラーのトピックは、その先頭のセグメントと一致している必要があります。アプリケーションが `staging` のようなデプロイ用のプレフィックスを使う場合は、そのプレフィックスをアプリケーションのオプションとクライアントのオプションに指定します。すると両者は、同じコントラクトを使って `staging.books.locate` を宛先にします。

検索が失敗したことをリクエスターに伝えるには、ハンドラーがコードと 1 行の説明を付けて [`ReplyError`](/api/message#symbol-ReplyError) をスローします。これは、このセクションのすべてのページに共通する規則です。エラーハンドラーが代わりに返したものは通常の返信になり、クライアントはそれを棚のラベルとして読み取ろうとします。

## メモリ内で両方の結果を試す {#try-both-outcomes-in-memory}

呼び出し側を `lookup.ts` として保存します。[`localSender(app)`](/api/message#symbol-localSender) は、同じプロセス内のアプリケーションへ配信するセンダーなので、型付きクライアントはブローカーなしで動作します。

<<< @/examples/message/lookup.ts

::: code-group

```sh [Deno]
deno run --allow-env lookup.ts
```

```sh [Node.js]
npx tsx lookup.ts
```

```sh [Bun]
bun run lookup.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

この実行は、JSON エンコード、バリデーション、ハンドラー、返信のデコードを通ります。ローカルのセンダーでは、失敗した配信は、エラーそのものでリクエストを拒否します。ここでは `ReplyError` で、ハンドラーがそれ以外をスローした場合は元のエラーです。Deno では、`--allow-env` を付けると、chō は権限プロンプトなしで 2 つのデバッグ用変数を読み取れます。

## ブローカー経由で送信する {#send-through-a-broker}

ブローカー経由では、クライアントをリンカーのセンダーの上に構築します。`linker.sender` は、リンカーが構築された時点で存在します。NATS では、`app.start()` が呼ばれた後に送信でき、それより前は [`CHO_NATS_NOT_STARTED`](/ja/reference/error-codes#CHO_NATS_NOT_STARTED) で拒否します。問い合わせるだけのプロセスには、ハンドラーがありません。それでも、リンカーを付けて `ChoMessage` を作成し、開始します。接続を所有するのはアプリケーションだからです。

このファイルを `client.ts` として保存します。これがリクエスト側のサービスのすべてです。

<<< @/examples/message/nats-client.ts

`contracts.ts` はこのページのファイルをそのまま使い、`shelves.ts` のサブスクライバーも同じです。`transport.ts` と応答するワーカーは、[NATS 経由でサービスに返信を求める](/ja/message/nats) のものです。先にその手順 1 から 4 を行い、NATS サーバーとワーカーを実行しておきます。その後、2 つ目のターミナルで `client.ts` を実行します。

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

`prefix` と既定のリクエストタイムアウトは、クライアントに指定します。個々の呼び出しは `headers` と `key` を受け付け、リクエストでは `timeout` をミリ秒単位で上書きできます。指定がなければ、NATS のセンダーは 1000 ms 待ちます。Kafka はキーを保持し、`publish` に対応しています。Core NATS は `publish` と `request` の両方に対応し、キーを無視します。NATS でストレージの確認応答が必要な場合は、[JetStream のパブリッシャー](/ja/message/jetstream#publish-with-a-storage-acknowledgment)を使います。

| リクエスターから見えること | 対処方法 |
| --- | --- |
| ハンドラーが `ReplyError` をスローした | `isReplyError(error, 404)` で判定するか、公開されている `code` と `description` を読み取ります |
| ハンドラーがそれ以外のエラーをスローした | ブローカー経由では、コード `500` の `ReplyError` で、元のエラーの詳細は含まれません。`localSender` では、元のエラーです |
| リクエストがサブスクライバーのバリデーターを通らなかった | ブローカー経由では、コード `400` の `ReplyError`。`localSender` では、`CHO_MESSAGE_INVALID_MESSAGE` です |
| Core NATS のサブスクライバーがいないか、リクエストが期限切れになった | `isChoError` で [`CHO_MESSAGE_NO_RESPONDERS`](/ja/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS) または [`CHO_MESSAGE_REQUEST_TIMEOUT`](/ja/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) を判定します |
| センダーがパブリッシュにしか対応していない | `request` は [`CHO_MESSAGE_NO_REPLIES`](/ja/reference/error-codes#CHO_MESSAGE_NO_REPLIES) で拒否します |
| 応答が不正な JSON であるか、返信のバリデーターが拒否した | [`CHO_MESSAGE_UNEXPECTED_REPLY`](/ja/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) とその cause を調べます |

空の応答は、返信のバリデーターが実行される前に `undefined` としてデコードされます。生のバイト列や返信のヘッダーが必要な呼び出し側は、[NATS の接続](/ja/message/nats#use-the-connection-directly)を使います。4 行目を確認するには、ワーカーを止めて `client.ts` をもう一度実行します。どちらの行も `CHO_MESSAGE_NO_RESPONDERS` で終わります。

## ワイヤー上とハンドラー内で異なる型を使う {#use-different-types-on-the-wire-and-in-the-handler}

10 進数の ID を受け取る RPC では、入力が文字列で出力が数値のスキーマを使います。両方の側が同じコントラクトをインポートします。ここでは、返信もワイヤー上を文字列として流れます。この例では、Standard Schema ライブラリである Zod 4 を使います。プロジェクトに追加します。

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

このファイルを `next-id.ts` として保存し、`deno run --allow-env next-id.ts`、`npx tsx next-id.ts`、`bun run next-id.ts` のいずれかで実行します。

<<< @/examples/message/next-id.ts

`number 42` と出力されます。呼び出し側は文字列 `"41"` を送り、数値を受け取りました。

コントラクトの 4 つの型パラメーターは `Contract<Request, Reply, Sent, Returned>` です。ここでは `number, number, string, string` になります。クライアントは送信する値をシリアライズし、サブスクライバーはデコードされたリクエストをバリデーションします。ハンドラーは返信スキーマの入力を返し、呼び出し側はデコードされた返信をバリデーションして変換します。返信の値が拒否されると `CHO_MESSAGE_UNEXPECTED_REPLY` になります。Standard Schema のバリデーション関数の中でスローされた例外は、呼び出し側に伝播します。パース専用のバリデーターや入力の型が指定されていない場合、コントラクトの推論は出力をワイヤー上の型として使います。
