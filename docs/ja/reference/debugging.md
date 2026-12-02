---
description: "CHO_DEBUGLOG で chō のデバッグコンテキストを有効にし、ルーティング、依存性注入、コマンド、メッセージ配信をトレースします。"
---

# ルーティング、注入、配信をトレースする

アプリケーションを作成する前に、デバッグコンテキストを選択します。chō は診断情報を stderr に書き込むため、コマンドの stdout はコマンド自身の出力のために空いたままです。

| コンテキスト | 調べられる内容 |
| --- | --- |
| `cho:di` | モジュールスコープ、解決、プロバイダーの作成と失敗 |
| `cho:web` | 登録されたメソッドとパスの組、起動時のエラー、ルートの例外 |
| `cho:openapi` | OpenAPI ドキュメントがスキーマなしで記述するバリデーターと、失敗したコンバーターのエラー |
| `cho:asyncapi` | AsyncAPI ドキュメントがスキーマなしで記述するバリデーターと、失敗したコンバーターのエラー |
| `cho:command` | 検出されたアクション、各実行の引数、選択されたコマンド、その所要時間と終了ステータス |
| `cho:message` | 完全なトピック、グラフの作成、`validate()` のないルートにあるバリデーター、配信の失敗 |
| `cho:kafka` | サブスクリプション、リトライ、デッドレターの処理、コミットの失敗、シャットダウン |
| `cho:nats` | コアのサブスクリプション、ストリームの永続コンシューマー、リトライ、デッドレターの配信、シャットダウン |

`CHO_DEBUGLOG` には、1 つの名前、またはカンマで区切った複数の名前を指定します。`*` で終わる名前は、その名前で始まるすべてのコンテキストを選択します。したがって `CHO_DEBUGLOG='cho:*'` はすべてを選択します。`CHO_DEBUG=1` でも、すべてのコンテキストが有効になります。

## HTTP アプリケーションをトレースする {#trace-an-http-application}

HTTP クイックスタート [本を JSON として配信する](/ja/web/quick-start) のフォルダーで、その `main.ts` を 2 つのコンテキストを指定して実行します。コマンドは POSIX シェル用です。

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web,cho:di deno run --allow-env --allow-net main.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web,cho:di npx tsx main.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web,cho:di bun run main.ts
```

:::

トレースには、モジュールグラフ、作成されたインスタンス、ルートとそのハンドラーが表示されます。最後の行は `main.ts` の stdout です。時刻は実行のたびに変わります。

```text
15:58:56.238 cho:di module Library: 2 declarations
15:58:56.239 cho:di graph of Library built: 1 modules +1ms
15:58:56.239 cho:di created Books in module Library +0ms
15:58:56.239 cho:di created Library in module Library +0ms
15:58:56.240 cho:di module Library initialized +0ms
15:58:56.240 cho:di resolve Books in module Library
15:58:56.240 cho:web GET /api/books/:id -> Books.find
15:58:56.241 cho:web application Library created +3ms
Library listening on http://127.0.0.1:3000
```

Deno では、chō に `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取る権限が必要です。chō は、設定の有無にかかわらず、アプリケーションの作成時に両方を読み取ります。`--allow-env` はすべての変数を許可します。権限プロンプトで止まらない最も範囲の狭いフラグは `--allow-env=CHO_DEBUG,CHO_DEBUGLOG` です。`CHO_DEBUGLOG` だけでは、Deno は `CHO_DEBUG` について確認を求めます。

環境バインディングを直接提供するホストでは、アプリケーションを作成する前に、アプリケーションパッケージから [`setEnv(bindings)`](/ja/guide/environment) を呼び出します。環境のソースはプロセス全体で共有され、ロガーは構築時に設定を読み取ります。

## コマンドをトレースする {#trace-a-command}

コマンドのクイックスタート [棚ラベルの CLI を作る](/ja/command/quick-start) のフォルダーで、その `cli.ts` を `cho:command` を指定して実行します。

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:command deno run --allow-env cli.ts label "The Odyssey" -s classics
```

```sh [Node.js]
CHO_DEBUGLOG=cho:command npx tsx cli.ts label "The Odyssey" -s classics
```

```sh [Bun]
CHO_DEBUGLOG=cho:command bun run cli.ts label "The Odyssey" -s classics
```

:::

```text
15:59:08.461 cho:command actions mode: label (Catalog.label)
15:59:08.462 cho:command run [ "label", "The Odyssey", "-s", "classics" ]
[classics] The Odyssey
15:59:08.462 cho:command label (Catalog.label) exited 0 +0ms
```

最初の行は、アプリケーションが見つけたアクションの一覧です。2 行目は `run` が受け取った単語を示し、最後の行は選択されたメソッドとその終了ステータスを示します。stdout に出力されるのは `[classics] The Odyssey` だけです。出力だけを見るには、コマンドに `2>/dev/null` を追加します。タイトルなしで `label` を実行すると、最後の行は `exited 2` で終わります。

## トレースを使って失敗を切り分ける {#use-the-trace-to-isolate-a-failure}

1. **HTTP メソッドが実行されない。** `cho:web` で、そのメソッドと完全なパスを探します。HTTP 動詞、アプリケーションのプレフィックス、リテラルのルートとパラメーターのルートの順序を比較します。パスが一致しない場合、アダプターはルートのミドルウェアより前に応答します。
2. **依存関係を作成できない。** `cho:di` で最初の失敗を探します。名前が示されたモジュールが、その依存関係が見えていなければならない場所です。ファクトリーが失敗した場合は、元のエラーの `cause` を調べます。
3. **Kafka のメッセージが 2 回現れる。** `cho:message` でハンドラーの失敗を、`cho:kafka` でリトライやコミットのエラーを調べます。ハンドラーが成功しても、その後のオフセットのコミットが失敗することがあります。
4. **CLI が予想外のステータスを返す。** `cho:command` がどのアクションを選択したかを確認します。次に、コマンド、ミドルウェア、エラーハンドラーの戻り値を、[失敗と終了コードを報告する](/ja/command/errors) の終了コードの表と比較します。

コード別、症状別にまとめた失敗については、[アプリケーションの失敗を診断する](/ja/reference/errors) を参照してください。
