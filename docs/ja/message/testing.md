---
description: "Deno、Node.js、Bun で、node:test、app.handle、ローカルの型付きクライアント、プロバイダーのオーバーライドを使い、ブローカーなしでメッセージのサブスクリプションをテストします。"
---

# ブローカーなしでサブスクリプションをテストする

コンシューマーのテストでは、配信されたレコードがどうなったかをアサートします。有効な入力、無効な入力、トピックの検索のいずれにも、同じ `app.handle` の境界を使います。これは、実際のミドルウェアとエラーポリシーを実行します。

このページのテストは `node:test` と `node:assert/strict` を使います。どちらも Deno、Node.js、Bun のすべてが提供しています。1 つのテストファイルが、次のコマンドで 3 つのランタイム上で動作します。

::: code-group

```sh [Deno]
deno test inventory_test.ts
```

```sh [Node.js]
npx tsx --test inventory_test.ts
```

```sh [Bun]
bun test inventory_test.ts
```

:::

どのランナーも、成功したテスト 1 件、失敗なしと報告します。何も出力しないテストは、Deno で権限フラグを必要としません。ファイル名を指定しない場合、`deno test` と `bun test` は、名前が `_test.ts` で終わるすべてのファイルを実行します。

## パースとルーティングを検証する {#exercise-parsing-and-routing}

このファイルを `inventory_test.ts` として、[クイックスタート](/ja/message/quick-start)の `app.ts` の隣に保存します。

<<< @/examples/message/inventory_test.ts

拒否のアサーションは、期待する原因に一致させるべきです。そうしないと、トピックのタイプミスによってバリデーションのテストが通ってしまうことがあります。バイナリの配信を検証するには、値として `new TextEncoder().encode(payload)` を渡します。ミドルウェアが `headers` と `key` に依存する場合は、それらを明示的に指定します。

呼び出し元に応答するサブスクリプションでは、返信が存在することをアサートしてから、トピックの形式に従って `reply.value` をデコードします。結果がない場合は、成功した空の返信とは別にテストします。そのような呼び出し元は [サブスクリプションから返信を返す](/ja/message/replies) にあります。

## コントラクトを通してテストする {#test-through-a-contract}

プロデューサーとハンドラーがコントラクトを共有している場合は、`ChoMessageClient(localSender(app))` を作成し、`await client.request(contract, payload)` に対してアサートします。これにより、両方向の JSON 変換と返信のバリデーターが検証されます。このファイルを `shelves_test.ts` として、[サービス間でメッセージコントラクトを共有する](/ja/message/contracts) の `contracts.ts` と `shelves.ts` の隣に保存し、同じ 3 つのコマンドで実行します。

<<< @/examples/message/shelves_test.ts

ローカルにトピックがない場合は [`CHO_MESSAGE_UNKNOWN_TOPIC`](/ja/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) で、バリデーターが拒否したリクエストは [`CHO_MESSAGE_INVALID_MESSAGE`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) で拒否されます。タイムアウト、エラーからリモートの返信へのマッピング、永続的な再配信には、対応するブローカーが必要です。

## 副作用をアサートする {#assert-a-side-effect}

`overrides` を使って、宣言済みのメーラー、ライター、ストアを、記録用の実装に置き換えます。配信を await してから、その呼び出しに対してアサートします。このファイルを `stock_test.ts` として保存します。宣言された `Stock` はデータベースに書き込みますが、テストはその代わりに記録用のものを置きます。

<<< @/examples/message/stock_test.ts

オーバーライドは、アプリケーションが宣言するトークン（ここではクラス `Stock`）を指定し、`provider({ provide, factory })` がその代替を構築します。コントローラー、そのミドルウェア、そのエラーハンドラーは、実際のもののままです。`ChoMessage.from` で作成したアプリケーションは `overrides` を受け取りません。インジェクターを所有するアプリケーションに設定してください。HTTP から書き込みが見えることをテストするには、[Web のインジェクターを共有](/ja/message/with-web)し、配信の後で HTTP エンドポイントにリクエストします。

## ローカルのテストで確認できないこと {#what-a-local-test-does-not-cover}

ローカルの `handle` のテストが検証するのは、1 回の試行です。コミット、再配信、パーティションの割り当てなど、ブローカー固有の動作は、選んだアダプターと動作中のブローカーで検証します。手順は [Kafka の配信とリトライを検証する](/ja/message/kafka-check) と [NATS JetStream で在庫イベントを配信する](/ja/message/jetstream) にあります。
