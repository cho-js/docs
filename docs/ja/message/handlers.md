---
description: "@Subscribe メソッドが ChoMessageContext から読み取るもの、配信を完了または失敗させる方法、後続のイベントをパブリッシュする方法を説明します。"
---

# 配信を読み取り、処理する

`@Subscribe("topic")` で宣言されたメソッドは、既定で [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) を受け取ります。選択したフィールドをパラメーターとして受け取るには、[引数リーダー](/ja/message/arguments)を使います。型付きのペイロードと返信を呼び出し側と共有するには、[コントラクト](/ja/message/contracts)をサブスクライブします。永続コンシューマーがイベントを確認応答する前に成功していなければならない書き込みは、必ず await します。

| メンバー | 1 回の配信での値 |
| --- | --- |
| `topic` | プレフィックスを含む、サブスクライブされた完全なトピック |
| `value` | 生の `Uint8Array`。値がない場合と null の場合は 0 バイトになります |
| `key` | 任意の文字列 |
| `headers` | 読み取り専用の文字列ディクショナリ。ヘッダーがなければ空のオブジェクトになります |
| `text()` | UTF-8 テキスト。遅延デコードされ、キャッシュされます |
| `json<T>()` | パースされた JSON。空のボディは `undefined` になり、無効な JSON はスローします |
| `state` | ミドルウェアとハンドラーの間で共有される新しいマップ |
| `native` | アダプターが提供する配信の詳細。手動での配信にはありません |

[クイックスタート](/ja/message/quick-start)のハンドラーは、`ctx.json<unknown>()` と `ctx.topic` を読み取ります。その `app.ts` は、この表のどのメンバーでも試せる完全なファイルです。

## ボディの表現を選ぶ {#pick-a-body-representation}

画像やエンコードされたペイロードには、`ctx.value` を直接使います。プレーンテキストには、`ctx.text()` を使います。構造化データでは、まず `ctx.json<unknown>()` を使い、永続化する前に形を検証します。ジェネリック型を指定しても、期待する型を TypeScript に伝えるだけです。メッセージキーは、そのテキストがレコードの識別子に見える場合でも、別の入力として扱います。

無効な JSON では `ctx.json()` が `SyntaxError` をスローし、ハンドラーの他のエラーと同じように配信が失敗します。[バリデーション付きの引数](/ja/message/arguments)は、同じ入力を `CHO_MESSAGE_INVALID_MESSAGE` に変えます。ブローカーアダプターは、これをリトライしません。

## 完了する、失敗させる、パブリッシュする {#finish-fail-or-publish}

イベントを完了するには何も返さず、呼び出し側に応答するには値を返します。たとえば、サブスクリプションから `false` を返すと、JSON の値 `false` が送信されます。失敗を報告するには、スローするか reject します。エンコードについては [サブスクリプションから返信を返す](/ja/message/replies) を、[`@Catch`](/api/message#symbol-Catch) が返す真偽値の別の意味については [失敗した配信を確定するかどうかを決める](/ja/message/error-handling) を参照してください。

`app.handle` は、ローカルのハンドラーを直接呼び出します。別のアプリケーションに届けるには、ブローカーを通じてパブリッシュします。以下のように型付きクライアントを使うか、[NATS の接続](/ja/message/nats#use-the-connection-directly)または [Kafka のプロデューサー](/ja/message/kafka#publish-with-the-linked-producer)を使います。

## ハンドラーから後続のイベントをパブリッシュする {#publish-a-follow-up-event-from-a-handler}

リンカーは、構築された瞬間から、つまりアプリケーションが存在する前から `sender` を持っています。そのためプロバイダーは、その上に [`ChoMessageClient`](/api/message#symbol-ChoMessageClient) を構築でき、コントローラーは、他のサービスと同じようにそのクライアントに依存できます。次のファイルは Kafka のワーカーで、そのハンドラーは、受け取った本がどこに配架されたかを通知します。`followup.ts` として保存します。ファイルはこれで完結しており、チュートリアルの他のファイルをインポートしません。

<<< @/examples/message/followup.ts

1. `BookShelved` は、型だけを持ち、バリデーターのないコントラクトです。`client.publish` は、その値を JSON としてエンコードします。
2. `linker.sender` は、プロバイダーのファクトリーの中で読み取られます。Kafka では `ChoMessage.create` が解決した後に、NATS では `app.start()` が呼ばれた後に送信できます。ハンドラーはそのどちらよりも後に実行されるので、センダーは常に準備ができています。
3. `await this.client.publish(...)` により、パブリッシュの失敗が配信の失敗になり、Kafka がそれをリトライします。

これには、`@chojs/vendor-kafka`、ブローカー、トピック `books.received`、`books.received.failed`、`books.shelved` が必要です。[Kafka から在庫イベントを消費する](/ja/message/kafka) の最初の 3 つの手順に従い、同じコマンドで `books.shelved` を作成し、`worker.ts` の代わりに `followup.ts` を実行します。有効な入荷ごとに `Shelved 9780140268867` と出力されます。

テストでは、ブローカーは不要です。`overrides` を通じて、`ChoMessageClient` のプロバイダーを、記録用のセンダーの上に構築したクライアントに置き換えます。記録用のセンダーは、渡されたものを保持する `publish(topic, delivery)` メソッドを持つオブジェクトです。`overrides` オプションは [ブローカーなしでサブスクリプションをテストする](/ja/message/testing) で示しています。
