---
description: "@chojs/openapi の openApi で、chō の HTTP アプリケーションに OpenAPI 3.1.1 ドキュメントとドキュメントページを配信します。"
---

# OpenAPI ドキュメントを公開する

クライアントがエンドポイントを調べ、OpenAPI 3.1.1 ドキュメントをダウンロードできるページをカタログに追加します。カタログはすでにパス、引数、バリデーター、レスポンスのステータスを宣言しています。`@chojs/openapi` は、作成済みのアプリケーションからそれらを読み取ります。

このページは [書き込み可能な本のカタログを作る](/ja/web/example) の `app.ts` と `catalog.ts` を土台にします。追加するファイルは `openapi.ts` の 1 つで、これが `main.ts` に代わるエントリーポイントになります。

## 1. パッケージを追加する {#_1-add-the-package}

::: code-group

```sh [Deno]
deno add jsr:@chojs/openapi
```

```sh [Node.js]
npx jsr add @chojs/openapi
```

```sh [Bun]
bunx jsr add @chojs/openapi
```

:::

## 2. カタログとそのドキュメントを配信する {#_2-serve-the-catalog-and-its-documentation}

このエントリーポイントを `app.ts` の隣に `openapi.ts` として保存します。[`openApi`](/api/openapi#symbol-openApi) は、アプリケーションを作成したあと、リスナーを起動する前に呼び出します。`info.version` の値は、カタログ API を識別します。

<<< @/examples/catalog/openapi.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env openapi.ts
```

```sh [Node.js]
npx tsx openapi.ts
```

```sh [Bun]
bun run openapi.ts
```

:::

```text
Documentation on http://127.0.0.1:3000/docs
```

`http://127.0.0.1:3000/docs` を開くと Swagger UI が表示されます。カタログのプレフィックスにより、オペレーションは `/api/books` の下に置かれます。`openApi` はページを `/docs` で、ドキュメントを `/docs/openapi.json` で配信します。

## 3. クライアントが受け取る内容を確認する {#_3-check-what-clients-receive}

2 つ目のターミナルで実行します。

```console
$ curl -s http://127.0.0.1:3000/docs/openapi.json
{"openapi":"3.1.1","info":{"title":"Library catalog","version":"1.0.0"},"paths":{"/api/books":{"post":{"operationId":"createBook","tags":["Books"],"summary":"Add a book to the catalog","requestBody":{"content":{"application/json":{"schema":{"type":"object","properties":{"title":{"type":"string","pattern":"\\S"}}}}}},"responses":{"201":{"description":"Book created","content":{"application/json":{}}},"400":{"description":"The request is not valid"}}}},"/api/books/{id}":{"get":{"operationId":"findBook","tags":["Books"],"summary":"Find a book by ID","parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"OK"},"404":{"description":"Book not found"}}}}}}
```

| ドキュメント内 | このカタログでは | 由来 |
| --- | --- | --- |
| `paths["/api/books/{id}"].get` | 必須のパスパラメーター `id` を持つオペレーション `findBook` | `@Get(":id")` と `@Doc` |
| `paths["/api/books"].post.requestBody` | 文字列の `title` プロパティを持つ `application/json` オブジェクト | `Body("title", bookTitle)` と `toJsonSchema` オプション |
| `paths["/api/books"].post.responses` | 作成を表す `201` と、不正な入力を表す `400` | `@Doc` のレスポンスと、バリデーター付きの引数を対象にする `validate()` |
| `tags` | `Books` | コントローラーのクラス名。`tags` を設定する `@Doc` がないためです |

`openApi` は、呼び出された時点でドキュメントを 1 回だけ組み立てます。各デコレーターが何を提供し、`@Doc` が何を加えるかは [ツール向けにHTTP APIを記述する](/ja/web/api-docs) にまとめてあります。

## ページと、それを開ける人を決める {#choose-the-page-and-who-can-open-it}

`openApi` は 2 つのルートを `app.mount` で追加します。これらは**マウントされたルート**です。コントローラーが宣言したものではなく、作成済みのアプリケーションに追加されたルートを指します。[ルートをマウントする](/ja/web/application#mount-a-route)

| オプション | デフォルト | 内容 |
| --- | --- | --- |
| `route` | `"docs"` | 2 つのルートのベースルート。デコレーターのルートと同じ書き方です。`route: "internal/api-docs"` とすると、ドキュメントは `/internal/api-docs/openapi.json` に置かれます |
| `ui` | `"swagger"` | ページが読み込むクライアント。`"swagger"`、`"scalar"`、`"redoc"`、または `{ url, title }` を受け取って HTML を返す関数です。`false` にするとドキュメントだけを配信します |
| `assets` | jsDelivr CDN | 自分でホストする、クライアントのファイルのコピーのベース URL |
| `middlewares` | なし | 2 つのルートで実行されるミドルウェア関数 `(ctx, next)` |

マウントされることで、次のようになります。

- **ルートはアプリケーションのプレフィックスの下には置かれません。** `prefix: "api"` を指定しても、ページは `/docs` のままです。`route` がパス全体になります。
- **モジュールやコントローラーのミドルウェアは実行されず、`@Catch` ハンドラーも実行されません。** ページとドキュメントへのアクセスを制限するには、アクセスチェックを `middlewares` に渡します。両方のルートがそれを実行します。`securitySchemes` と `security` は、API クライアントに認証情報を説明するだけです。強制はリクエストのミドルウェアで行います。
- **ドキュメントには含まれません。** ほかのマウントされたルートも同じです。ドキュメントは宣言から作られるためです。
- **最後に登録されます。** 組み込みルーターと Hono では、最初に宣言された一致するルートが応答します。そのため、パスの最上位に `@Get(":slug")` を持つコントローラーがあると、それ自身が `GET /docs` に応答し、ページには到達しません。`/docs/openapi.json` のドキュメントは 2 セグメントなので、引き続き応答します。宣言されたどのルートにも一致しない `route` を選んでください。
- **ページは自身のアドレスからドキュメントを見つけます。** ページへのリクエストのパスに `/openapi.json` を付けたものです。パスを書き換えるプロキシの背後では、クライアントが API の公開アドレスを把握できるように `servers` を設定します。
- **ある環境でドキュメントを出さないようにするには、** そこで `openApi` を呼び出さないようにします。

**コンテンツセキュリティポリシーを使う場合。** ページはスクリプトを 1 つ、`cdn.jsdelivr.net` または `assets` から読み込みます。Swagger UI のページは同じ場所からスタイルシートも読み込み、短いインラインスクリプトを持ちます。Scalar のページにもインラインスクリプトがあります。この 2 つのルートに適用するポリシーは、これらを許可する必要があります。Swagger UI、Scalar、Redoc にはそれ以外にも独自の要件（インラインスタイル、フォント、ワーカー）があり、それぞれのドキュメントに記載されています。

## プロバイダーから得たオプションで 2 つ目のドキュメントを公開する {#publish-a-second-document-with-options-from-a-provider}

異なる `route` で `openApi` を呼び出すたびに、アプリケーションには独自のオプションを持つドキュメントがもう 1 つ加わります。`openApi` の実行時にはアプリケーションが存在するので、オプションをプロバイダーから得られます。インジェクターに問い合わせてください。

このサンプルは完結したファイルです。必要なのは `@chojs/web` と `@chojs/openapi` を入れたプロジェクトだけで、カタログの `app.ts` は使いません。`two-docs.ts` として保存します。

```ts
import { openApi } from "@chojs/openapi";
import {
  ChoWeb, type ChoWebMiddlewareFn, Controller, env, Get, HttpError, Injectable, isChoError, Module,
} from "@chojs/web";

@Injectable()
class Release {
  readonly version = env("RELEASE") ?? "1.0.0";
  readonly publicUrl = env("PUBLIC_URL") ?? "https://library.example";
}

@Controller({ route: "books" })
class Books {
  @Get("")
  list() { return []; }
}

@Module({ providers: [Release], controllers: [Books] })
class Library {}

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });
const release = await app.injector.resolve(Release); // the application exists: ask a provider

const info = { title: "Library catalog", version: release.version };
openApi(app, { info, servers: [{ url: release.publicUrl }] }); // /docs
openApi(app, { info, route: "internal/docs", ui: "redoc", middlewares: [staffOnly] });

const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers }));

const document = await (await get("/docs/openapi.json")).json();
console.log(document.info.version, JSON.stringify(document.servers), Object.keys(document.paths).join(" "));
console.log((await get("/internal/docs")).status);
console.log((await get("/internal/docs", { "x-staff": "yes" })).headers.get("content-type"));
console.log(app.routes.map((route) => route.path).join(" "));

try {
  openApi(app, { info, ui: "rapidoc" as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info: { title: "Library catalog" } as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info }); // /docs again
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env two-docs.ts
```

```sh [Node.js]
npx tsx two-docs.ts
```

```sh [Bun]
bun run two-docs.ts
```

:::

```text
1.0.0 [{"url":"https://library.example"}] /api/books
403
text/html; charset=utf-8
/api/books /docs /docs/openapi.json /internal/docs /internal/docs/openapi.json
CHO_OPENAPI_UNKNOWN_UI
CHO_OPENAPI_INVALID_OPTION
CHO_WEB_DUPLICATE_ROUTE
```

1 行ずつ見ていきます。公開ドキュメントには、`Release` プロバイダーが環境から読み取ったバージョンとサーバー URL が入ります（`RELEASE=2.3.0` を付けて実行すると、最初の値が変わります）。スタッフ用ページは、ヘッダーがなければ `403` を、あれば HTML を返します。`app.routes` は、宣言されたルートのあとに 4 つのマウントされたルートを列挙します。最後の 3 行は、次に説明するエラーです。

## オプションのエラー {#errors-of-the-options}

`openApi` は呼び出された時点でオプションを検査し、ドキュメントを作ります。そのため、誤りがあるとプロセスは待ち受けを始める前に止まります。どの失敗も、安定した `code` を持つ `ChoError` です。[`isChoError`](/api/core#symbol-isChoError) で判定してください。

| コード | スローされる条件 |
| --- | --- |
| `CHO_OPENAPI_INVALID_OPTION` | オプションがない、または `info`、その `title`、その `version` のいずれかが欠けているか空である |
| `CHO_OPENAPI_UNKNOWN_UI` | `ui` が `"swagger"`、`"scalar"`、`"redoc"`、`false`、関数のいずれでもない |
| `CHO_OPENAPI_DUPLICATE_OPERATION_ID` | 公開される 2 つのオペレーションが同じ `operationId` を持つ。両方のハンドラーの `@Doc` を見比べてください |
| `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME` | `@Doc` またはオプションの `security` 要件が、`securitySchemes` にないスキームを指している |
| `CHO_CORE_UNKNOWN_OPTION` | 既知でないオプションがある。メッセージに既知のオプションが示されます |
| `CHO_WEB_DUPLICATE_ROUTE` | 同じ `route` で `openApi` を 2 回呼び出した。2 つのルートはすでに存在します |

フレームワークのすべてのコードは [アプリケーションの失敗を診断する](/ja/reference/errors) にあります。

## ポートを開かずにドキュメントをエクスポートする {#export-a-document-without-opening-a-port}

[`openApiDocument`](/api/openapi#symbol-openApiDocument) は、ドキュメントをプレーンなオブジェクトとして返します。呼び出すたびに新しいオブジェクトです。`route`、`ui`、`assets`、`middlewares` を除き、`openApi` と同じオプションを受け取ります。これを `app.ts` の隣に `export.ts` として保存します。

```ts
import { openApiDocument } from "@chojs/openapi";
import { bookTitle, createApp } from "./app.ts";

const app = await createApp();
try {
  const document = openApiDocument(app, {
    info: { title: "Library catalog", version: "1.0.0" },
    toJsonSchema: (validator) =>
      validator === bookTitle ? { type: "string", pattern: "\\S" } : undefined,
  });
  console.log(JSON.stringify(document, null, 2));
} finally {
  await app.close();
}
```

クライアントジェネレーターや CI でのコントラクトチェックのために、出力をファイルにリダイレクトします。

::: code-group

```sh [Deno]
deno run --allow-env export.ts > openapi.json
```

```sh [Node.js]
npx tsx export.ts > openapi.json
```

```sh [Bun]
bun run export.ts > openapi.json
```

:::

ファイルの先頭は次のとおりです。

```json
{
  "openapi": "3.1.1",
  "info": {
    "title": "Library catalog",
    "version": "1.0.0"
  },
  "paths": {
    "/api/books": {
```

すでに別の場所でホストされているドキュメント用の HTML ページを生成するには、`docsPage({ url: "/openapi.json", title: "Library catalog", ui: "redoc" })` を使います。

## スキーマの出どころ {#where-a-schema-comes-from}

カタログの `bookTitle` は `parse` メソッドを持つオブジェクトです。このようなバリデーターは自分自身を記述できないため、`openapi.ts` と `export.ts` は `toJsonSchema` を渡しています。ジェネレーターは、バリデーターごとに次の順で探します。

1. **バリデーター。** Standard JSON Schema（`~standard.jsonSchema`）を実装しているものには、ターゲット `draft-2020-12` を指定して問い合わせます。Zod 4.2 以降と ArkType 2.1.28 以降は実装しているので、オプションは不要です。
2. **`toJsonSchema(validator, io)` オプション。** 認識できるバリデーターには JSON Schema を、それ以外には `undefined` を返します。`io` は、引数では `"input"`、レスポンスでは `"output"` です。
3. **どちらもない場合。** その引数やレスポンスはスキーマなしでドキュメントに入り、オペレーション自体は記述されます。`CHO_DEBUGLOG=cho:openapi` を付けて実行すると、欠けているスキーマが 1 つずつログに出ます。

変換を行うスキーマでは、クライアントが送る内容と、ハンドラーが受け取る値が異なることがあります。ジェネレーターは、引数には入力スキーマを、レスポンスには出力スキーマを求めます。どちらの場合も、実行時のバリデーションには設定したバリデーターが使われます。[アプリケーションの境界で 1 つのスキーマを使う](/ja/guide/standard-schema)

## そのほかの種類のエンドポイントと Workers {#other-kinds-of-endpoint-and-workers}

- **`@Ws` ルートは含まれません。** OpenAPI が記述するのはリクエストとレスポンスであり、ソケットのメッセージではありません。接続 URL、イベント、クローズコードは別に文書化してください。[WebSocket エンドポイントを追加する](/ja/web/websockets)
- **メッセージのサブスクリプションには専用のドキュメントがあります。** HTTP ルートとメッセージハンドラーを持つサービスは、1 つの Web アプリケーションで両方を公開できます。ルートには `openApi`、チャネルには [`asyncApi`](/ja/message/asyncapi) を使います。どちらも[共有のスキーマコンバーター](/api/core-utils#shared-json-schema-conversion)を使います。
- **Cloudflare Workers。** ジェネレーターは、サーバーランタイムと同じように `workerd` で動作します。minify した Worker バンドルでは、`wrangler.toml` に `keep_names = true` を設定してください。そうしないと、クラス名に由来するタグとデフォルトのオペレーション ID が、ミニファイアーによる名前の変更に伴って変わります。[Cloudflare Workers で HTTP アプリケーションを提供する](/ja/guide/cloudflare-workers)
