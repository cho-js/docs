---
description: "モジュールがコントローラーに注入できる依存関係をどう決めるか、chō が起動時と各リクエスト、コマンド、メッセージごとに何を準備するかを説明します。"
---

# モジュール、依存関係、ディスパッチ

モジュールの宣言は、コントローラーが使える依存関係を決めます。インジェクターは、コントローラーを構築するときにそれらの依存関係を解決します。ディスパッチ時には、HTTP メソッドとパス、コマンド名、またはメッセージのトピックによって、実行するコントローラーメソッドが選ばれます。

## 依存関係の所有者を決める {#decide-who-owns-a-dependency}

![Library は CatalogModule をインポートし、Books コントローラーを宣言します。CatalogModule は Catalog を提供してエクスポートします。このインポートにより、Books はそのトークンを注入できます。](/diagrams/module-scope.svg)

`Library` は `CatalogModule` をインポートし、`CatalogModule` は `Catalog` トークンをエクスポートします。これにより、`Library` で宣言された `Books` コントローラーからカタログを利用できます。[`@chojs/web` をインストールしたプロジェクト](/ja/guide/getting-started)で、このファイルを `library.ts` として保存します。

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
class Catalog {
  titles() { return ["The Odyssey"]; }
}

@Module({ providers: [Catalog], exports: [Catalog] })
class CatalogModule {}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get("")
  list() { return this.catalog.titles(); }
}

@Module({ imports: [CatalogModule], controllers: [Books] })
export class Library {}
```

1. `@Injectable()` は、`Catalog` にコンストラクターの依存関係がないことを宣言します。`titles()` メソッドがカタログの操作を実装します。
2. `providers: [Catalog]` は、そのクラスをトークンとコンストラクターの両方として使う省略記法です。`exports: [Catalog]` は、`CatalogModule` をインポートするモジュールからトークンを見えるようにします。
3. `dependencies: [Catalog]` は、解決済みのカタログインスタンスを `Books` コンストラクターの第 1 引数として渡すようインジェクターに指示します。ハンドラーはそのインスタンスの `this.catalog.titles()` を呼び出します。
4. `@Get("")` は、`list` をコントローラーのベースルートに結び付けます。`GET /books` へのリクエストは、リストを JSON で返します。
5. `imports: [CatalogModule]` により、`Library` はエクスポートされたカタログを利用できます。コントローラーを宣言しているのは `Library` なので、インジェクターは `Books` を `Library` で解決します。

ルートの応答を確認するには、次のファイルを同じ場所に `main.ts` として保存します。アプリケーションを作成し、ポートを開かずに 1 件のリクエストをハンドラーに渡します。

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./library.ts";

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/books"));
  console.log(response.status, await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

`200 ["The Odyssey"]` と出力されます。Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取れます。このフラグがないと、Deno は停止して権限を尋ねます。

`Library` はフィーチャーモジュール、つまりコントローラーを宣言するモジュールです。`CatalogModule` をインポートする 2 つ目のフィーチャーは、同じインジェクター内の同じカタログインスタンスを使えます。2 つ目のフィーチャーでクラスをもう一度登録すると、別の宣言が作られます。インターフェース、数値、非同期に構築する接続には、型付きトークンをファクトリーとともに登録します。[モジュール間でプロバイダーを共有する](/ja/di/modules) · [トークンとファクトリーで値を提供する](/ja/di/providers)

## これらのクラスから依存関係グラフを描く {#draw-the-dependency-graph-from-these-classes}

開発ツールは `library.ts` のデコレーターを読み取り、そのグラフを Mermaid 図のソースとして出力します。`@chojs/dev` をインストールします。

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

次のファイルを `library.ts` と同じ場所に `graph.ts` として保存します。

```ts
import { toMermaid } from "@chojs/dev";
import { Library } from "./library.ts";

console.log(toMermaid(Library));
```

::: code-group

```sh [Deno]
deno run --allow-env graph.ts
```

```sh [Node.js]
npx tsx graph.ts
```

```sh [Bun]
bun run graph.ts
```

:::

```text
flowchart LR
  subgraph n0["Library"]
    n1(["Books"])
    n2[/"GET /books"/]
  end
  subgraph n3["CatalogModule"]
    n4["Catalog"]
  end
  n0 ==> n3
  n1 --> n4
  n1 --- n2
  classDef exported stroke-width:3px
  class n4 exported
```

`Library` から `CatalogModule` へのインポート (`n0 ==> n3`) をたどり、次に `Books` から `Catalog` への注入 (`n1 --> n4`) をたどります。このツールはインスタンスを作成せず、アプリケーションも起動しません。宣言を変更すると、次の実行で図が変わります。[アプリケーションを調べる](/ja/advanced/inspect-application)

## 起動時の処理と呼び出しごとの処理を分ける {#separate-startup-work-from-invocation-work}

この表の `App` は、各アプリケーションのルートモジュールを表します。上の `Library` は Web のルートです。コマンドアプリケーションには、コマンドコントローラーを持つルートが必要です。`ChoCommand.create(Library)` は `No @Main or @Action methods found in the application` をスローします。

| 境界 | chō が準備するもの | 入力ごとに起こること |
| --- | --- | --- |
| HTTP | `await ChoWeb.create(App)` が依存関係を解決し、ルートをコンパイルします | ルーターがメソッドとパスを照合し、コンテキストを作成して、一致したパイプラインを実行します |
| コマンド | `ChoCommand.create(App)` が宣言を検査し、パーサーを構築します | `run(argv)` がアクションを選び、初回の使用時にその依存関係を解決します。ヘルプとバージョンはより短い経路を通ります |
| メッセージ | `await ChoMessage.create(App)` が依存関係を解決し、トピックをコンパイルします。`start()` がリンカーを接続します。リンカーは、アダプターがブローカーに到達するために提供するオブジェクトです | 完全に一致するトピックがパイプラインを選びます。アダプターは、完了、返信、失敗をブローカーに応じて解釈します |

コントローラーは並行する入力を処理できます。その依存関係はインジェクターに属します。現在のリクエストのプリンシパル、コマンドのフラグ、配信のヘッダーは、その呼び出しに属します。ミドルウェアとハンドラーは、コンテキストの状態マップを通じて派生値をやり取りできます。[インスタンスを共有する、または操作ごとに作成する](/ja/di/recipes/lifetimes)

## リソースに所有者を与える {#give-resources-an-owner}

HTTP API とメッセージコンシューマーを 1 つのプロセスで動かすには、Web アプリを作成し、そのインジェクターを `ChoMessage.from(web.injector)` に渡します。これで両方のコントローラーが同じカタログを呼び出せます。`create` を独立して 2 回呼び出すと、各アプリケーションは独自のインジェクターを持ちます。プロセスをまたいで状態を共有するには、外部ストアが必要です。

シャットダウン時には、入力の受け付けを止め、カタログを使用中の処理を完了させ、最後にインジェクターの所有者を閉じます。インジェクターは破棄可能な値を作成と逆の順序で解放するため、サービスは接続が閉じる前にその接続を使い終えることができます。[HTTP とメッセージでストアを共有する](/ja/message/with-web) · [依存関係の初期化と破棄](/ja/di/lifecycle)
