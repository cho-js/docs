---
description: "@chojs/dev で chō メッセージアプリケーションのトピックを一覧し、トピックのコントローラーを見つけ、メッセージグラフからコントラクトのメタデータを読み取ります。"
---

# メッセージのサブスクリプションを調べる

トピックのコントローラーを見つけるには、ルートモジュールを `@chojs/dev` に渡します。`@chojs/dev` は、アプリケーションの作成も、プロバイダーのファクトリーの呼び出しも、ブローカーへの接続も行わずに、`@Subscribe` の宣言を読み取ります。

## サブスクリプションとその持ち主を見つける {#find-the-subscription-and-its-owner}

[クイックスタート](/ja/message/quick-start)のプロジェクトに `@chojs/dev` を追加します。

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

このファイルを `app.ts` の隣に `inspect.ts` として保存します。

<<< @/examples/message/inspect.ts

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
MESSAGE
books.received  Inventory.receive  Library
[] null
```

`printEndpoints` は表を出力します。完全なトピック、ハンドラー、それを宣言するモジュールです。`endpoints` は、同じ行をオブジェクトとして返します。この検索では、`books.received` のサブスクリプションを選び、そのミドルウェアの名前と最も近いエラーハンドラーの名前を読み取ります。クイックスタートのハンドラーは、自分でペイロードを検証し、どちらも宣言していないので、最後の行は `[] null` になります。Deno では、`--allow-env` を付けると、chō は権限プロンプトなしで 2 つのデバッグ用変数を読み取れます。

ルートモジュールにはデプロイ用のプレフィックスがありません。ブローカーから見たとおりのトピックを確認するには、作成済みのアプリケーションを同じ関数に渡します。`prefix: "prod"` で作成したアプリケーションに対する `printEndpoints(app, { types: ["message"] })` は、`prod.books.received` を出力します。プレフィックスについては [トピックに名前を付ける](/ja/message/topics) で説明しています。[アプリケーションを調べる](/ja/advanced/inspect-application) では、HTTP ルート、依存関係グラフ、`@chojs/dev` のブラウザーページを扱っています。

## コントラクトとバリデーターのメタデータを読み取る {#read-contract-and-validator-metadata}

`@chojs/message/graph` エントリーポイントは、拡張機能が使うコンパイル済みのノードを公開します。`MethodRef` では、`args` が順序付きのリーダーを保持し、`validated` が `validate()` の対象になっているかを記録し、`contract` が `@Subscribe` に渡されたコントラクトを、ある場合に保持します。AsyncAPI ジェネレーターは、この情報を読み取ってペイロードと返信を記述します。[メッセージコンシューマー向けの AsyncAPI ドキュメントを公開する](/ja/message/asyncapi) を参照してください。エクスポートは [`@chojs/message/graph` API](/api/message-graph) に一覧があります。

## 表現を選ぶ {#choose-the-representation}

| 表現 | 含まれるもの | 主な用途 |
| --- | --- | --- |
| `app.graph` | `AppRef.features`、`FeatureRef.controllers`、`ControllerRef.methods`、ローカルのミドルウェア、エラーポリシー、ドキュメント | ハンドラーやポリシーを、それを宣言したモジュールやコントローラーに結び付ける |
| `method.args` と `method.contract` | 順序付きのリーダーとその任意の `info`、および宣言されている場合は共有コントラクト | ペイロード、キー、ヘッダー、返信を記述する。カスタムリーダーにはメタデータがないことがあります |
| `app.routes` | ルートごとに、完全なトピック 1 つ、修飾されたハンドラー名、呼び出し可能なパイプライン | 作成済みのアプリケーションのトピックを一覧する、または実行可能なルートをブローカーのリンカーに渡す |
| `@chojs/dev` | プロバイダーを初期化せずにルートモジュールから読み取った宣言 | 実際のクライアントを作成するのが望ましくないときに、構成を調べる |

`method.handler` は、バインドされたメソッドとその引数リーダーを表します。ミドルウェアとエラーポリシーをすべて実行する必要がある配信には、`app.handle` またはコンパイル済みのルートを使います。継承されたタグ、宣言された返信、スキーマを含むカタログを公開するには、AsyncAPI との連携を使います。ルートをブローカーに渡す方法は、[コンパイル済みのサブスクリプションにブローカーを接続する](/ja/message/adapters) を参照してください。
