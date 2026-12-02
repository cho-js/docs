---
description: "@Subscribe、@Args、@Doc、コントラクトから生成した AsyncAPI 3.0 ドキュメントと、chō メッセージアプリケーションのトピックのページを配信します。"
cover:
  src: /social/asyncapi.png
  alt: chō が AsyncAPI 3.0 に対応しました。メッセージコントラクトを公開できます。
---


# メッセージコンシューマー向けの AsyncAPI ドキュメントを公開する

`@chojs/asyncapi` は、メッセージアプリケーションのサブスクリプションを AsyncAPI 3.0.0 ドキュメントに変換します。コンシューマー側のチームは、トピック、そのペイロード、ヘッダー、返信をブラウザーで調べられます。ドキュメントはメッセージグラフから作られるので、Kafka や NATS に接続する前に公開できます。

## トピックのカタログを配信する {#serve-a-topic-catalog}

[使用するランタイム向けにセットアップしたプロジェクト](/ja/guide/getting-started)に、3 つのパッケージを追加します。ドキュメントは Web アプリケーションが配信するので、`@chojs/web` はそのうちの 1 つです。

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message jsr:@chojs/asyncapi
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

:::

この例では、図書館が本の返却を記録します。ハンドラーは、読み取るフィールドとヘッダーを宣言し、クライアント向けに安定した名前をオペレーションに付けます。このファイルを `catalog.ts` として保存します。

<<< @/examples/message/asyncapi.ts

1. `@Subscribe("returned")` は、`books` の下にチャネルを定めます。`@Args` は、ジェネレーターが記述できるペイロードのフィールドとヘッダーを宣言します。
2. コントローラーの `@Doc` は、オペレーションをタグでまとめます。メソッドレベルの `operationId` は、TypeScript のメソッド名に依存しない安定した識別子をこのオペレーションに与えます。
3. `ChoMessage.from(web.injector)` は、メッセージグラフを構築します。`asyncApi(web, messages, …)` はそのグラフを読み取り、カタログを HTTP アプリケーションにマウントします。
4. `serve` は、マウントされたページを公開します。このカタログの生成に必要なのは宣言と Web エンドポイントだけなので、この例はブローカーなしで動作します。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env catalog.ts
```

```sh [Node.js]
npx tsx catalog.ts
```

```sh [Bun]
bun run catalog.ts
```

:::

```text
Catalog on http://localhost:3000/asyncapi
```

`http://localhost:3000/asyncapi` を開き、**Record a returned copy** を探します。このオペレーションは `books.returned` で受信します。そのメッセージは、`copyId` プロパティを持つオブジェクトと `branch` ヘッダーを記述しています。JSON ドキュメントは `/asyncapi/asyncapi.json` にあります。サーバーは Ctrl+C で停止します。Deno では、`--allow-net` がリスナーを許可し、`--allow-env` を付けると、chō は権限プロンプトなしで 2 つのデバッグ用変数を読み取れます。

`asyncApi` は、両方のアプリケーションを作成した後、`serve` の**前**に呼び出します。ドキュメントはその時点で 1 回だけ作られ、誤りがあればサーバーが起動する前にそこでスローされます。それより後に呼び出すと、Hono と Fastify のアダプターはルートを拒否します。

ライブのメッセージも消費するアプリケーションでは、`ChoMessage.from` にブローカーのリンカーを渡し、`serve` の後でコンシューマーを開始します。[HTTP とメッセージでストアを共有する](/ja/message/with-web#run-a-listener-and-a-consumer-together) に、そのエントリーポイントとシャットダウンの順序があります。メッセージだけを処理するアプリケーションは、ドキュメントのためだけに `ChoWeb` を作成します。

## ワイヤーフォーマットを記述する {#describe-the-wire-format}

| ハンドラーが宣言するもの | 読者に見えるもの |
| --- | --- |
| `@Subscribe("returned")` | メッセージアプリケーションのプレフィックスを含む、完全修飾されたトピックに対する receive オペレーション。 |
| `Value(schema)` または `Value("copyId", schema)` | JSON ペイロード、またはオブジェクトペイロードの名前付きプロパティ。名前付きリーダーだけでは、どのフィールドが必須かは定まりません。 |
| `Header("branch")`、`Header(schema)`、`Key(schema)` | 名前付きヘッダー、ヘッダーオブジェクト、または `x-key` 拡張の下のメッセージキー。 |
| `@Subscribe(contract)` | [共有コントラクト](/ja/message/contracts)のリクエストと返信のスキーマ。宛先はリクエスターが指定するので、返信はアドレスが null の専用チャネルを持ちます。 |

コンテキストを直接読み取るハンドラーや、独自の引数リーダーを使うハンドラーでは、それらの読み取りからペイロードは推論されません。

## コードからは分からないことを追加する {#add-what-the-code-cannot-tell}

`@chojs/message` の [`@Doc`](/api/message#symbol-Doc) は、ハンドラー、コントローラー、フィーチャーモジュールに付けます。

| オプション | 付ける場所 | ドキュメントでの内容 |
| --- | --- | --- |
| `summary` | ハンドラー | オペレーションの概要 |
| `description` | ハンドラー | その説明。Markdown は書いたとおりに表示されます |
| `reply` | ハンドラー | その返信: `{ description, schema }`。コントラクトのハンドラーは、すでにコントラクトのスキーマを持っています |
| `operationId` | ハンドラー | そのキー。既定値はコントローラーとメソッドで、`Returns.record` のようになります。キーは一意です |
| `tags` | ハンドラー、コントローラー、フィーチャーモジュール | その配下のオペレーションのタグ。タグは積み重なります。既定値は、`Controller` サフィックスを除いたコントローラーの名前です |
| `hidden` | ハンドラー、コントローラー、フィーチャーモジュール | `true` にすると、その配下のオペレーションをドキュメントから除外します。変わるのはドキュメントだけです |

グラフは、アプリケーションが受信するものを記述します。送信するメッセージは `sends` で文書化します。これは、アプリケーションが送信するコントラクトを、付けたいオペレーション ID をキーにして並べたものです。その他のオプションは、アプリケーション全体を記述します。

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  id: "urn:example:library:events",
  externalDocs: { url: "https://library.example/handbook" },
  tags: { circulation: "Loans, returns and reminders" },
  sends: { remindBorrower: ReminderDue },
  servers: {
    production: { host: "broker.example.com:9092", protocol: "kafka" },
  },
});
```

| オプション | 既定値 | 内容 |
| --- | --- | --- |
| `info` | 必須 | Info Object。`title` と `version` は必須です |
| `route` | `"asyncapi"` | ページとドキュメントのベースルート |
| `ui` | パッケージのページ | 独自のページのための関数、またはページなしにする `false` |
| `middlewares` | なし | 2 つのルートに適用する `@chojs/web` のミドルウェア関数 |
| `servers` | なし | 名前ごとのブローカー。それぞれ `host` と `protocol` を持ちます |
| `tags` | なし | 名前ごとのタグの説明 |
| `sends` | なし | アプリケーションが送信するコントラクト。オペレーション ID ごとに指定します |
| `id` | なし | アプリケーションの識別子となる URI |
| `externalDocs` | なし | 追加のドキュメントへのリンク: `{ url, description? }` |
| `toJsonSchema` | なし | 独自の JSON Schema を持たないバリデーターのための変換 |

リクエストと返信のスキーマは、どちらもバリデーターの**入力**を JSON Schema draft-07 で記述します。Standard JSON Schema のバリデーターは、自身の変換を提供します。それ以外のバリデーターには、`toJsonSchema(validator, io)` を指定します。変換がない場合、その部分は文書化されず、`cho:asyncapi` に 1 行のログが出ます。共有される定義は `components.schemas` に移されます。

このパッケージには 2 つのコードがあり、どちらも `asyncApi` が呼び出されたときにスローされます。`CHO_ASYNCAPI_INVALID_OPTION` は、`version` のない `info` のように、オプションが不足しているか誤っている場合です。`CHO_ASYNCAPI_DUPLICATE_OPERATION_ID` は、ハンドラーの `operationId` と同じ名前の `sends` エントリーのように、2 つのオペレーションが 1 つのキーを持つ場合です。存在しないオプションは `CHO_CORE_UNKNOWN_OPTION` になります。

## 公開方法を選ぶ {#choose-how-to-publish}

**非公開のカタログ。** 2 つのルートは、宣言されるのではなくマウントされます。Web アプリケーションのプレフィックスの外にあり、そのミドルウェアはこれらのルートには実行されません。専用のミドルウェアは `middlewares` で、別のアドレスは `route` で指定します。

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

const staffOnly: ChoWebMiddlewareFn = async (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") {
    return new Response(null, { status: 403 });
  }
  return await next();
};

asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  route: "internal/events",
  middlewares: [staffOnly],
});
```

これでページは `/internal/events` に、ドキュメントは `/internal/events/asyncapi.json` に置かれ、ヘッダーがなければどちらも `403` を返します。あるデプロイでドキュメントを出さないようにするには、そこで `asyncApi` を呼び出さないようにします。

**JSON のみ、または独自のページ。** `ui: false` を設定すると、`<route>/asyncapi.json` だけを配信します。既定の HTML ページはスタイルを内包しており、クライアント側の JavaScript も外部アセットも使いません。`ui` に関数を指定すると、その関数が別のページの HTML を返します。関数は、ドキュメント、JSON の URL、タイトルを受け取ります。

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  ui: ({ url, title }) =>
    `<!doctype html><title>${title}</title><a href="${url}">${title}</a>`,
});
```

**静的ファイル。** `asyncApiDocument` と `docsPage` を単独で使います。ドキュメントを取得する呼び出しは、毎回新しいプレーンオブジェクトを返します。

```ts
import { asyncApiDocument, docsPage } from "@chojs/asyncapi";

const spec = asyncApiDocument(messages, { info: { title: "Library events", version: "1.0" } });
const json = JSON.stringify(spec, null, 2);
const html = docsPage(spec, { url: "./asyncapi.json" });
// Write json and html to adjacent files when publishing a static catalog.
```

エクスポートは [`@chojs/asyncapi` API](/api/asyncapi) にあります。同じアプリケーションの HTTP ルートについては、[OpenAPI ドキュメントを公開する](/ja/web/openapi) を参照してください。2 つのカタログは並べて使えます。
