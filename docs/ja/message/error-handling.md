---
description: "失敗したメッセージ配信を確定するか失敗のままにするために @Catch と onError が返すものと、その後に各ブローカーアダプターが行うことを説明します。"
---

# 失敗した配信を確定するかどうかを決める

スローしたハンドラーは、選択されたエラーハンドラーが明示的に確定しないかぎり、拒否された配信になります。この決定は、ブローカーアダプターが何を確認応答してよいかに影響します。

## 呼び出し側から見えること {#what-the-caller-observes}

| 結果 | `app.handle` または `route.handle` | ブローカーアダプターができること |
| --- | --- | --- |
| サブスクリプションが正常に完了する | [エンコードされた返信](/ja/message/replies)で解決します。返信がなければ `undefined` です | 対応していれば返信を転送し、その後で確認応答します |
| `@Catch` が `true` を返す | `undefined` で解決します | 返信なしで確認応答します |
| `@Catch` が `true`、`false`、`undefined` 以外のエンコード可能な値を返す | フォールバックの返信で解決します。`0`、`null`、`""` の場合も同じです | 対応していれば返信を転送し、その後で確認応答します |
| `@Catch` が `false` または `undefined` を返すか、エラーハンドラーが設定されていない | 元のエラーで拒否します | 失敗ポリシーを適用します |
| `@Catch` がスローするか、エンコードできない値を返す | 元のエラーで拒否します。二次的な失敗はログに記録されます | 失敗ポリシーを適用します |

したがって、ログを出力するだけのハンドラーは失敗をそのまま残し、それによってメッセージが失われることはありません。ミドルウェアはこの表に含まれません。ミドルウェアは[失敗を確定できません](/ja/message/middlewares#a-middleware-cannot-settle-a-failure)。

## 3 つの結果を実行する {#run-the-three-outcomes}

廃止されたスキーマは破棄しても安全なことがありますが、失敗した書き込みにはもう一度の試行が必要です。[クイックスタート](/ja/message/quick-start)のプロジェクトのように、`@chojs/message` があるプロジェクトに、このファイルを `failures.ts` として保存します。

<<< @/examples/message/failures.ts

1. `Inventory` の `@Catch` は、そのサブスクリプションに最も近いハンドラーです。廃止されたスキーマには `true` を返してその配信を確定し、それ以外には `false` を返します。
2. `Returns` は `@Catch` を宣言していないので、そのエラーはアプリケーションの `onError` に届きます。この関数はログを出力して何も返さないので、配信は失敗のままになります。
3. それぞれの配信を await します。確定した配信は解決し、失敗した配信はハンドラー自身のエラーで拒否します。

::: code-group

```sh [Deno]
deno run --allow-env failures.ts
```

```sh [Node.js]
npx tsx failures.ts
```

```sh [Bun]
bun run failures.ts
```

:::

```text
skipped books.received copy-3
rejected books.received Expected a string isbn
onError books.returned Expected a copy key
rejected books.returned Expected a copy key
```

1 件目の配信は解決しました。`skipped` の後に `rejected` の行が続いていません。2 件目は同じ `@Catch` に渡り、`@Catch` は `false` を返しました。3 件目は、`onError` がエラーを受け取ったことと、それでも配信が失敗したことを示しています。Deno では、`--allow-env` を付けると、chō は権限プロンプトなしで 2 つのデバッグ用変数を読み取れます。

## ポリシーの担当を選ぶ {#choose-the-policy-owner}

chō は、メソッド、コントローラー、宣言元のフィーチャーモジュールのうち、最も近い [`@Catch`](/api/message#symbol-Catch) を選択します。なければ、アプリケーションの `onError` を使います。例外を受け取るハンドラーはちょうど 1 つで、1 回の配信につき 1 回だけ呼び出されます。エラーはスローされたままの形で届きます。アプリケーション自身のエラーか、`CHO_MESSAGE_INVALID_MESSAGE` や `CHO_MESSAGE_INVALID_REPLY` のように chō が見つけた誤りを示すコード付きの `ChoError` です。

エラーハンドラーは、関数 `(error, ctx)`、または `handle(error, ctx)` メソッドを持つクラスです。非同期にすることもできます。クラスは、ミドルウェアクラスと同じようにインジェクターが作成するので、フィーチャーモジュールから見えるプロバイダーでなければなりません。作成できないクラスは、`CHO_MESSAGE_CREATE_FAILED` で `ChoMessage.create` を止めます。関数でもそのようなクラスでもない `onError` は、`CHO_CORE_INVALID_ERROR_HANDLER` で止めます。

## 各トランスポートが失敗をどう扱うか {#what-each-transport-does-with-a-failure}

リクエストでは、呼び出し側に特定の公開された失敗を伝えたいときに、`new ReplyError(404, "Unknown copy")` をスローします。chō は、まず選択された `@Catch` を適用します。失敗が Core NATS に届いた場合、型付きのリクエスターは `isReplyError(error, 404)` で判定できます。永続的なイベントでは、[`ReplyError`](/api/message#symbol-ReplyError) は通常の失敗ポリシーに従います。その規則は [サブスクリプションから返信を返す](/ja/message/replies#tell-the-requester-what-failed) にあります。

| トランスポート | 失敗のまま残った配信 |
| --- | --- |
| `app.handle` | エラーで拒否します。手動での配信は 1 回だけ試行します |
| [Core NATS](/ja/message/nats#map-a-failure-for-the-caller) | リクエストには、サービスエラーの返信で応答します。返信先アドレスなしでパブリッシュされたイベントは失われ、`cho:nats` にログが記録されます |
| [JetStream](/ja/message/jetstream#choose-the-failure-policy) | 遅延の後で再配信され、その後デッドレターとしてパブリッシュされて終了します |
| [Kafka](/ja/message/kafka#choose-the-failure-policy) | パーティション内で再試行され、その後デッドレターとしてパブリッシュされてコミットされます。デッドレター用のトピックがなければ、コンシューマーは停止します |

処理されなかった [`CHO_MESSAGE_INVALID_MESSAGE`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) は、Kafka と JetStream では通常のリトライを行わず、Core NATS は `400 Bad Request` で応答します。`@Catch` が返したフォールバックは、Core NATS では成功した返信として送信され、永続的なトランスポートではリトライとデッドレターを経由しません。

エラーが持つコードを調べるには、[アプリケーションの失敗を診断する](/ja/reference/errors) を参照してください。失敗した配信を 1 件ずつ観察するには、[ルーティング、注入、配信をトレースする](/ja/reference/debugging) の説明に従って `cho:message` のログを有効にします。
