---
description: "@chojs/dev を使って、chō アプリケーションを起動せずに、そのエンドポイントを一覧表示し、モジュールと依存関係を図にします。"
---

# アプリケーションを調べる

`@chojs/dev` は、アプリケーションが公開しているハンドラーを一覧表示し、そのモジュールと依存関係がどのようにつながっているかを示します。ルートモジュールを渡してください。アプリケーションを起動することも、プロバイダーのファクトリーを呼び出すこともなく、デコレーターのメタデータを読み取ります。

このページのサンプルは、[書き込み可能な本のカタログを作る](/ja/web/example) の `app.ts` から `Library` と `createApp` をインポートします。[本を JSON として配信する](/ja/web/quick-start) の `app.ts` も同じ 2 つの名前をエクスポートしており、ルートが 1 つでプロバイダーなしですが、同じように使えます。各サンプルは `app.ts` の隣に保存します。

## 開発ツールをインストールする {#install-the-development-tools}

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

## エンドポイントを一覧表示する {#list-the-endpoints}

このファイルを `inspect.ts` として保存します。

```ts
import { endpoints, printEndpoints } from "@chojs/dev";
import { createApp, Library } from "./app.ts";

printEndpoints(Library);

const app = await createApp();
try {
  printEndpoints(app, { types: ["http"] });
  for (const endpoint of endpoints(app)) {
    console.log(endpoint.type, endpoint.method, endpoint.path, endpoint.handler);
  }
} finally {
  await app.close();
}
```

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
HTTP
POST  /books      Books.create  Library  middleware
GET   /books/:id  Books.find    Library  middleware
HTTP
POST  /api/books      Books.create  Library  middleware
GET   /api/books/:id  Books.find    Library  middleware
http POST /api/books create
http GET /api/books/:id find
```

各行には、到達先、それを処理するメソッド、そのモジュール、そこで実行されるミドルウェアの名前が並びます。ここでの `middleware` は、`validate()` が返す関数の名前です。

1 つ目の表はルートモジュールだけから読み取られるので、何も作成されません。2 つ目の表はアプリケーションから読み取られ、アプリケーションだけが知っている情報が加わります。`api` プレフィックスと、Web アプリケーションの場合は `app.mount` ですでに追加されたルートです。Web アプリケーションとメッセージアプリケーションのどちらも渡せます。コマンドラインアプリケーションの場合は、ルートモジュールを渡します。

| 関数 | 得られるもの |
| --- | --- |
| `printEndpoints(target, options?)` | `console.log` で書き出される表 |
| `formatEndpoints(target, options?)` | 文字列としての表 |
| `endpoints(target)` | `ChoDevEndpoint` 型のレコードとしてのエンドポイント |

オプションは `types` の 1 つだけです。表示するエンドポイントの種類を、`"http"`、`"sse"`、`"ws"`、`"message"`、`"command"` の中から指定します。

## 依存関係をたどる {#trace-a-dependency}

このファイルを `graph.ts` として保存し、`inspect.ts` と同じように実行します。

```ts
import { filterGraph, inspect, toMermaid } from "@chojs/dev";
import { Library } from "./app.ts";

const graph = inspect(Library);
if (graph.error) console.error(graph.error.code, graph.error.message);

for (const edge of graph.edges) {
  console.log(edge.kind + ": " + edge.from + " -> " + edge.to);
}

const controller = graph.nodes.find((node) => node.kind === "controller");
if (controller) {
  const nearby = filterGraph(graph, { around: controller.id, depth: 1 });
  console.log(toMermaid(nearby));
}
```

```text
injects: Library/Books -> Library/Catalog
flowchart LR
  subgraph n0["Library"]
    n1["Catalog"]
    n2(["Books"])
    n3[/"POST /books"/]
    n4[/"GET /books/:id"/]
  end
  n2 --> n1
  n2 --- n3
  n2 --- n4
```

最初の行は、カタログの例にある唯一の依存関係です。コントローラー `Books` がプロバイダー `Catalog` を注入しており、どちらも `Library` で宣言されています。残りは、コントローラーとそこから 1 ステップ先にあるものを表す Mermaid のソースです。GitHub 上の Markdown ファイルか、任意の Mermaid ビューアーに貼り付けると、図を見られます。

`inspect` は `ChoDevTarget`(ルートモジュール、インジェクター、Web またはメッセージのアプリケーション、既存のグラフのいずれか)を受け取り、シリアライズ可能な `ChoDevGraph` を返します。グラフは、ルートの ID、ノード、エッジ、そして `error` に入る任意の診断情報を保持します。依存関係が欠けているか、あいまいな場合は、診断情報の付いた部分的なグラフが残ります。種類が `missing` のノードを探し、そこに入ってくるエッジをたどると、誰がそれを要求したかがわかります。循環インポートを含む不正なモジュールメタデータは、グラフが得られる前にスローされます。

`filterGraph` は `ChoDevFilter` を受け取ります。`kinds` と、名前、ルート、トピック、コマンドを大文字小文字を区別せずに探す `search` を組み合わせます。近傍を得るには、`around` にノードの ID を指定します。`depth` の既定値は 1 ステップです。一致したエンドポイントは、文脈のためにそのコントローラーとモジュールを残します。`toMermaid` と `toDot` は同じフィルターを受け取り、Mermaid または Graphviz の図のソースを返します。

| モデルの型 | 読み取る内容 |
| --- | --- |
| `ChoDevNode`、`ChoDevNodeKind` | `kind` で絞り込みます。すべてのノードは、ID、表示名、所有するモジュールを持ちます |
| `ChoDevModule`、`ChoDevController` | ミドルウェアの名前と、割り当てられたエラーハンドラー。モジュールは、自分がルートかどうかも示します |
| `ChoDevProvider`、`ChoDevMissing` | 宣言されたトークン、またはグラフが解決できなかった依存関係 |
| `ChoDevEndpoint`、`ChoDevSocketEvent` | ハンドラーと、そのパス、トピック、またはコマンド。ソケットのエンドポイントは、処理するイベントも列挙します |
| `ChoDevEdge` | `imports`、`exports`、`injects` のいずれかの関係の `from` と `to` |
| `ChoDevInjector`、`ChoDevApplication` | 既存のインジェクターまたはアプリケーションを調べるための構造的インターフェース |
| `ChoDevErrorCode` | [このパッケージのコード](/ja/reference/error-codes#chojs-dev): 不正なターゲット、不正なオプション、未知のノード ID |

## ブラウザーでグラフを開く {#open-the-graph-in-a-browser}

`devRoutes` は、Web アプリケーションにインタラクティブなページをマウントします。このファイルを `dev.ts` として保存します。これは `main.ts` の隣に置く 2 つ目のランチャーで、自分のマシンで使うためのものです。

```ts
import { devRoutes } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
devRoutes(app, { title: "Library application" });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-env --allow-net dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

`Graph on http://127.0.0.1:3000/__cho` と出力されます。図を見るにはそのアドレスを開き、グラフを JSON で得るには `/__cho/graph.json` を開きます。このページは描画用のライブラリを CDN から読み込むので、ブラウザーはネットワークに接続している必要があります。サーバーは Ctrl+C で停止します。

::: warning 本番環境ではマウントしないでください
このページは、ルートに到達できる人なら誰にでも、アプリケーションのモジュール、プロバイダー、ルートを見せます。`devRoutes` は開発用のランチャーにとどめるか、`middlewares` オプションの認証ミドルウェアで 2 つのルートを保護してください。`middlewares` なしでマウントされ、`NODE_ENV` が `production` の場合、`devRoutes` は `console.error` に警告を書き出しますが、ルートはそのままマウントします。
:::

2 つのルートはどちらも、アプリケーションのグローバルプレフィックスの外側にあります。ここでは `/api/__cho` ではなく `/__cho` です。共通のベースを変更するには、`route` を設定します。モジュールやコントローラーのミドルウェアは、これらのルートでは実行されません。実行されるのは、オプションの `middlewares` だけです。グラフは、`devRoutes` が呼び出されたときに 1 回だけ読み取られます。一覧に入るのは呼び出しより前にマウントされたルートなので、`openApi` のルートを表示させたい場合は、先に `openApi` を呼び出してください。

単体のレポートにするには、`graphPage(Library, { title: "Library" })` が返す HTML 文字列を保存します。このページはグラフを埋め込み、ビューアーのライブラリを CDN から読み込みます。自分でホストするには、`GraphPageOptions` または `DevRoutesOptions` の `assets` に、`cytoscape.min.js`、`elk.bundled.js`、`cytoscape-elk.js` を含むディレクトリを設定します。エクスポートされている `PAGE_VERSIONS` に、ビューアーが使うバージョンの一覧があります。
