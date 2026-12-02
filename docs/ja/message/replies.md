---
description: "@Subscribe メソッドの戻り値をメッセージの返信として返し、返信にヘッダーを付け、ReplyError でリクエスト元に失敗を伝えます。"
---

# サブスクリプションから返信を返す

サブスクリプションは、呼び出し元に値を返せます。ローカル配信では、`await app.handle(topic, delivery)` はエンコードされた返信を返し、ハンドラーが返信なしで完了した場合は `undefined` を返します。以下の例は、トピック `books.locate` での棚の検索です。続くページでは、この検索をそのまま使い、機能を追加していきます。まず型付きクライアントを備えた[コントラクト](/ja/message/contracts)、次に [NATS 接続](/ja/message/nats)です。

## 棚の検索を実行する {#run-a-shelf-lookup}

[クイックスタート](/ja/message/quick-start)のプロジェクトのように `@chojs/message` があるプロジェクトで、例を `replies.ts` として保存します。リクエストは蔵書 ID をプレーンテキストで運び、返信は棚のラベルのプレーンテキストです。未知の蔵書は、リクエスト元に知らせるべき失敗なので、ハンドラーはコードと説明を持つ `ReplyError` をスローします。

<<< @/examples/message/replies.ts

`ctx.text()` は、引用符のない蔵書 ID を読み取ります。成功時のパスは文字列を返し、chō はそれを UTF-8 のバイト列として送ります。呼び出し元は、バイト列をデコードする前に返信があるかを確認します。未知の蔵書の場合、`handle` は `ReplyError` そのもので拒否され、呼び出し元はその `code` と `description` を読み取ります。

::: code-group

```sh [Deno]
deno run --allow-env replies.ts
```

```sh [Node.js]
npx tsx replies.ts
```

```sh [Bun]
bun run replies.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

Deno では、`--allow-env` によって、chō は権限のプロンプトなしで 2 つのデバッグ変数を読み取れます。

## 返信の形式を選ぶ {#choose-the-reply-format}

以下のルールは、トピック文字列で宣言したサブスクリプションに適用されます。[コントラクトのサブスクリプション](/ja/message/contracts)は、文字列を含め、ハンドラーの戻り値を JSON としてエンコードします。その型付きクライアントは、この JSON をデコードし、返信のバリデーターが指定されていればそれを実行します。

| サブスクリプションの戻り値 | 呼び出し元が受け取るもの |
| --- | --- |
| なし、または `undefined` | `undefined`。処理は返信なしで成功しました |
| 文字列 | その UTF-8 バイト列。`new TextDecoder().decode(reply.value)` で読み取ります |
| `ArrayBuffer`、型付き配列、または `DataView` | バイナリデータ。ビューの場合は、その範囲内のバイトだけが含まれます |
| オブジェクト、配列、真偽値、数値、`null` などの JSON 値 | UTF-8 の JSON。`JSON.parse(new TextDecoder().decode(reply.value))` で読み取ります |

[`Reply`](/api/message#symbol-Reply) は、エンコードされたバイト列を `value` に、任意の文字列の `headers` を持ちます。長さ 0 のバイト配列または空文字列は、0 バイトの返信になります。この違いが重要な場合は、`reply === undefined` を確認してください。返されたオブジェクトに循環があるなどの理由でシリアライズに失敗すると、chō は [`CHO_MESSAGE_INVALID_REPLY`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) を、選択された[エラーハンドラー](/ja/message/error-handling)に送ります。

## 返信にヘッダーを付ける {#attach-headers-to-a-reply}

呼び出し元がメタデータも必要とする場合は、`@chojs/message` から [`ChoMessageReply`](/api/message#symbol-ChoMessageReply) をインポートします。`replies.ts` で、`return shelf;` を次の内容に置き換えます。

```ts
return new ChoMessageReply(shelf, {
  headers: { "Content-Type": "text/plain" },
});
```

呼び出し元は `reply.headers?.["Content-Type"]` を読み取り、これまでどおり `reply.value` をデコードします。成功した検索の `console.log` にこの式を追加すると、実行結果の最初の行は `copy-17 B2 text/plain` になります。このラッパーは、サブスクリプションでも [`@Catch`](/api/message#symbol-Catch) ハンドラーでも使えます。ヘッダーだけの確認応答を返すには、`new ChoMessageReply(undefined, { headers: { "X-Result": "accepted" } })` を返します。呼び出し元は、ペイロードが 0 バイトの、存在する返信を受け取ります。`{ value, headers }` のようなプレーンオブジェクトは、通常の JSON としてエンコードされます。

## 何が失敗したかをリクエスト元に伝える {#tell-the-requester-what-failed}

リクエスト元に伝えるべき失敗については、ハンドラーで [`ReplyError`](/api/message#symbol-ReplyError) をスローします。たとえば `new ReplyError(404, "Unknown copy")` です。ブローカーが返信に対応しているアダプターは、そのコードと説明で応答し、型付きクライアントは同じ `ReplyError` で拒否されます。このクラスのルールは次のとおりです。

- `code` は 1 以上の整数です。リクエスト元が期待するのは HTTP ステータスコードですが、それを強制するものはありません。
- `description` は、1 行の空でない文字列です。これは送信されます。第 3 引数で指定した `cause` はログに記録され、送信されることはありません。
- それ以外の値を指定すると、エラーの構築時に [`CHO_MESSAGE_INVALID_REPLY_ERROR`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_REPLY_ERROR) がスローされます。
- これは `ChoError` ではありません。`isReplyError(error)` または `isReplyError(error, 404)` で判定します。
- ほかのエラーと同じく、まず選択された `@Catch` に渡されます。返信を求めないメッセージの場合、および Kafka では、ほかと変わらない失敗した配信です。

それ以外のエラーは、リクエスト元にエラー自体のことを何も伝えません。元のメッセージはサービスのログに残ります。NATS では、リクエスト元は既定の `500` を、バリデーションが拒否したリクエストの場合は `400` を受け取ります。リンカーの `errorReply` オプションで、これらのエラーに対する別の応答を選べます。したがって、何を伝えるべきかをハンドラーが知っている場所では `ReplyError` をスローし、`errorReply` は予期しなかったエラーのために残しておきます。

値を返す [`@Catch`](/api/message#symbol-Catch) は、これとは別の働きをします。その値を通常の成功した返信として、配信を確定します。`replies.ts` で `Catch` をインポートし、`@Subscribe("locate")` とメソッドの間に次の行を追加します。

```ts
@Catch((error) => isReplyError(error, 404) ? "unshelved" : false)
```

実行結果の 2 行目は `copy-99 unshelved` になり、リクエスト元は、テキスト以外では失敗と棚を区別できなくなります。`false` を返すと、それ以外の失敗はすべて呼び出し元に見えるままになります。

## ブローカー経由で返信を受け取る {#receive-the-reply-through-a-broker}

直接配信では、返信はローカルの呼び出し元に返されます。[NATS アダプター](/ja/message/nats)では、リモートの呼び出し元がバイト列とヘッダーの両方を受け取ります。[Kafka アダプター](/ja/message/kafka)と、[JetStream ストリーム](/ja/message/jetstream)から消費されるルートは、返された返信を無視します。別のコンシューマーが結果を必要とする場合は、後続のイベントをパブリッシュします。そのパターンは [配信を読み取り、処理する](/ja/message/handlers#publish-a-follow-up-event-from-a-handler) にあります。

呼び出し元がデコード済みの結果だけを必要とする場合は、プレーンな値を返します。トランスポートのメタデータが必要な場合は、ヘッダー付きの `ChoMessageReply` を返します。型付きクライアントの `request` はデコード済みのペイロードだけを返すため、ヘッダーが必要な呼び出し元は、ブローカーの生の返信を読み取ります。
