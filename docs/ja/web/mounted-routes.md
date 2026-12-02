---
description: "@chojs/devのprintEndpointsとdevRoutesで、chōのHTTPアプリケーションのルートをターミナルに一覧表示し、モジュールグラフを閲覧します。"
---

# `@chojs/dev`でルートを調べる

`@chojs/dev`は、デコレーターが宣言した内容を読みます。すべてのルートを、コントローラーメソッド、モジュール、ミドルウェアとともに出力し、アプリケーションを図示するページを配信します。コードを読む前に、「このURLを処理するのはどのメソッドか」に答えるために使ってください。

このページは、[書き込み可能な本のカタログを作る](/ja/web/example)の`app.ts`、`catalog.ts`、`main.ts`を土台にしています。`health.ts`と`dev.ts`の2つのファイルを追加し、`app.ts`に2行を加えます。

## 探す対象のエンドポイントを宣言する {#declare-an-endpoint-to-look-for}

ヘルスチェックは、アプリケーションのエンドポイントです。専用のモジュールのコントローラーに置けば、chōは他のルートと同じように、アプリケーションのプレフィックスを適用し、依存関係を注入し、ミドルウェアを実行します。これを`health.ts`として`app.ts`の隣に保存します。

```ts
import { Controller, Get, Module } from "@chojs/web";

@Controller({ route: "health" })
class Health {
  @Get("")
  status() {
    return { status: "ok" };
  }
}

@Module({ controllers: [Health] })
export class HealthModule {}
```

`@Controller`は共通のパスを宣言します。`@Get("")`は、そのパスへのGETを処理します。返されたオブジェクトがレスポンスボディになります。`HealthModule`はコントローラーを所有します。コントローラーを宣言するモジュールを、chōは**フィーチャーモジュール**と呼びます。

`app.ts`でインポートを追加し、`Library`の既存の`@Module`に`imports: [HealthModule]`を追加します。モジュールの他のオプションはすべて残してください。`providers: [Catalog]`の行があるからこそ、`Books`はストアを受け取れます。

```ts
import { HealthModule } from "./health.ts"; // new

@Module({ imports: [HealthModule], providers: [Catalog], controllers: [Books] }) // imports is new
export class Library {}
```

`app.ts`がまだクイックスタートのものであれば、そのモジュールに`providers`はありません。同じように`imports: [HealthModule]`を追加してください。

## `@chojs/dev`をインストールする {#install-chojs-dev}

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

## ルートを出力し、グラフを配信する {#print-the-routes-and-serve-the-graph}

この開発用のエントリーポイントを、`dev.ts`として`app.ts`の隣に保存します。開発中は、これが`main.ts`の代わりになります。

```ts
import { devRoutes, printEndpoints } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
printEndpoints(app);
devRoutes(app);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

```text
HTTP
POST  /api/books      Books.create   Library       middleware
GET   /api/books/:id  Books.find     Library       middleware
GET   /api/health     Health.status  HealthModule
Graph on http://127.0.0.1:3000/__cho
```

1. `printEndpoints(app)`は、エンドポイントごとに1行を出力します。メソッドと完全なパス、コントローラーメソッド、それを宣言するモジュール、そのエンドポイントで実行されるミドルウェアの関数名です（`middleware`は`validate()`が返す関数です）。`@Sse`と`@Ws`で宣言されたルートも、同じ見出しの下に並びます。
2. `devRoutes(app)`は、アプリケーションに2つのルートを追加します。`/__cho`のページと、`/__cho/graph.json`のJSONモデルです。ページを開いて`Health`を選ぶと、どのモジュールがそれを宣言しているかがわかります。
3. `serve`は、ツールが登録された後にリスナーを開きます。

2つ目のターミナルから、新しいエンドポイントとモデルを確認します。

```console
$ curl http://127.0.0.1:3000/api/health
{"status":"ok"}
$ curl -s http://127.0.0.1:3000/__cho/graph.json | head -c 60
{"root":"Library","nodes":[{"id":"Library","kind":"module","
```

## ページの場所と、開ける人を決める {#choose-where-the-page-is-and-who-can-open-it}

`devRoutes`は、2つのルートを`app.mount`で追加します。これらは**マウントされたルート**で、コントローラーが宣言するのではなく、作成済みのアプリケーションに追加されます。マウントされたルートはアプリケーションのプレフィックスの下に入らず、モジュールやコントローラーのミドルウェアも実行されません。[ルートをマウントする](/ja/web/application#mount-a-route)

| オプション | デフォルト | 内容 |
| --- | --- | --- |
| `route` | `"__cho"` | 2つのルートのベースルート。デコレーターのルートと同じ書き方です |
| `middlewares` | なし | 2つのルートで実行されるミドルウェア関数`(ctx, next)` |
| `title` | ルートモジュールの名前 | ページのタイトル |
| `assets` | jsDelivrのCDN | ページの3つのスクリプトファイルを置いたフォルダーのアドレス。自分でホストする場合に使います |

このページは、ルートに到達できる人なら誰にでもアプリケーションの構造を見せます。これは開発ツールです。本番環境では`devRoutes`を呼び出さないか、`middlewares`でアクセスチェックを付けてください。`NODE_ENV`が`production`でミドルウェアが渡されていない場合、`devRoutes`は`console.error`で警告を出力しますが、ルートはマウントします。

```ts
import { devRoutes } from "@chojs/dev";
import { type ChoWebMiddlewareFn, env } from "@chojs/web";
import { createApp } from "./app.ts";

const withToken: ChoWebMiddlewareFn = (ctx, next) => {
  const token = env("DEV_TOKEN");
  return token !== undefined && ctx.req.headers.get("x-dev-token") === token
    ? next()
    : new Response("Not Found", { status: 404 });
};

const app = await createApp();
devRoutes(app, { route: "internal/graph", title: "Library", middlewares: [withToken] });
```

環境変数に`DEV_TOKEN=s3cret`があるとき、`GET /internal/graph`は、`x-dev-token: s3cret`ヘッダーがなければ`404`で、あれば`200`で応答します。

## アプリケーションを作成せずに宣言を読む {#read-the-declarations-without-creating-the-application}

これらのツールは、ルートモジュールのクラスも受け取ります。その場合は何も作成されないので、アプリケーションが接続するはずのデータベースが要求されることはありません。これを`routes.ts`として`app.ts`の隣に保存します。

```ts
import { printEndpoints } from "@chojs/dev";
import { Library } from "./app.ts";

printEndpoints(Library);
```

::: code-group

```sh [Deno]
deno run --allow-env routes.ts
```

```sh [Node.js]
npx tsx routes.ts
```

```sh [Bun]
bun run routes.ts
```

:::

```text
HTTP
POST  /books      Books.create   Library       middleware
GET   /books/:id  Books.find     Library       middleware
GET   /health     Health.status  HealthModule
```

パスに`/api`はありません。プレフィックスは`ChoWeb.create`のオプションであり、宣言の一部ではないからです。他の種類のエンドポイント（`"sse"`、`"ws"`、`"message"`、`"command"`）を隠すには、2番目の引数として`{ types: ["http"] }`を渡します。

機械が読める一覧には`endpoints`を使います。同じ宣言から図のファイルを作るには、`graphPage`または`toMermaid`を使います。[アプリケーションを調べる](/ja/advanced/inspect-application)
