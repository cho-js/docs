---
description: "chō が想定するデコレーターのモード、各ランタイムでデコレーター付き TypeScript を実行するために必要なもの、引数リーダーとミドルウェアの置き場所を説明します。"
---

# デコレーターを設定する

デコレーターは、chō が起動時に結び付けるクラス、メソッド、依存関係を記録します。TypeScript の型は、宣言がコードに合っているかを検査します。実行時には、chō はデコレーターに渡された実際のトークンを使います。

## コンパイラーのモードを選ぶ {#select-a-compiler-mode}

標準のデコレーターを使うには、TypeScript 5 以降を使い、`experimentalDecorators` を指定しません。既存のプロジェクトが `experimentalDecorators` を有効にしている場合、chō はそのレガシーな呼び出し規約も受け付けます。Deno、Bun、Node のプロジェクトは、デコレーター付きのクラスを共有できます。

依存性注入は、`emitDecoratorMetadata` や `reflect-metadata` のインポートなしで動作します。インターフェースはコンパイル時に消えるため、インターフェースの形をした値には型付きトークンを与えます。

```ts
import { Injectable, token } from "@chojs/web";

export const SHELF = token<string>("default shelf");

@Injectable([SHELF])
export class LabelPrinter {
  constructor(readonly shelf: string) {}
}
```

このデコレーターは、`SHELF` をコンストラクターの 0 番目の位置に結び付けます。そのトークンの値を提供するモジュールは別に必要です。[トークンとファクトリーで値を提供する](/ja/di/providers) で、このプリンターを完成させて実行します。

## 各ランタイムに必要なもの {#what-each-runtime-needs}

| ランタイム | デコレーター付き TypeScript を実行するために必要なもの |
| --- | --- |
| Deno | 何も必要ありません。`deno run` は TypeScript のデコレーターを直接実行します。 |
| Bun | 何も必要ありません。`bun run` は TypeScript のデコレーターを直接実行します。 |
| Node.js | デコレーターを変換するツール。ファイルを `tsx` で実行する (`npm install --save-dev tsx` の後に `npx tsx main.ts`) か、TypeScript 5 以降でアプリケーションをコンパイルします。 |
| Cloudflare Workers | Wrangler。TypeScript のエントリーポイントをバンドルします。 |

`cho new` が生成するプロジェクトは、この理由から、どのランタイムでも `tsx` をインストールします。`tsx` は Node.js でプロジェクトとそのテストを実行します。Node.js 用のコマンドと `tsconfig.json` は [各プラットフォームで chō を実行する](/ja/guide/runtimes) にあります。

## パラメーターデコレーターは使わない {#no-parameter-decorators}

Web の引数リーダーはメソッドに付けます。その順序が、ディスパッチ時に渡される値の順序になります。メソッドは、それらの値の後にコンテキストを受け取ることもできます。`@chojs/web` をインストールしたプロジェクトで、次を `editions.ts` として保存します。

```ts
import { Args, ChoWeb, Controller, Get, Module, Param, Query } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"), Query("edition"))
  find(id: string, edition: string | undefined) {
    return { id, edition: edition ?? "first" };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  for (const path of ["/books/42?edition=second", "/books/42"]) {
    const response = await app.handler(new Request("http://library" + path));
    console.log(await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env editions.ts
```

```sh [Node.js]
npx tsx editions.ts
```

```sh [Bun]
bun run editions.ts
```

:::

```text
{"id":"42","edition":"second"}
{"id":"42","edition":"first"}
```

このメソッドは、`GET /books/42?edition=second` を `"42"` と `"second"` の組として読み取ります。Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取れます。このフラグがないと、Deno は停止して権限を尋ねます。パース済みのボディとカスタムリーダーについては、[リクエストデータをメソッドの引数にバインドする](/ja/web/arguments) で扱います。

## 順序と継承 {#order-and-inheritance}

実行順序が重要な場合は、単一の `@Middlewares(first, second)` を使います。ルーティングと入力の宣言は、パブリックなインスタンスメソッドにまとめて付けます。派生コントローラーは、デコレーター付きの基底メソッドを再利用できます。オーバーライドは、継承したルートを維持することも、新しいルートデコレーターを指定することもできます。

基底クラスをリファクタリングした後は、`@chojs/dev` の `printEndpoints(app)` を使って、実際に有効なメソッド、パス、コントローラーを確認します。`deno add jsr:@chojs/dev`、`npx jsr add @chojs/dev`、または `bunx jsr add @chojs/dev` でパッケージをインストールし、次を `inherit.ts` として保存して、上と同じ方法で実行します。

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { printEndpoints } from "@chojs/dev";

class Listing {
  @Get("")
  list() { return ["The Odyssey"]; }
}

@Controller({ route: "books" })
class Books extends Listing {}

@Controller({ route: "maps" })
class Maps extends Listing {
  @Get("all")
  override list() { return ["Ithaca"]; }
}

@Module({ controllers: [Books, Maps] })
class Library {}

const app = await ChoWeb.create(Library);
printEndpoints(app);
await app.close();
```

```text
HTTP
GET  /books     Books.list  Library
GET  /maps/all  Maps.list   Library
```

`Books` は `Listing.list` のルートを継承します。`Maps` はメソッドをオーバーライドし、独自のルートを宣言します。[アプリケーションを調べる](/ja/advanced/inspect-application)

## コントローラーをランタイム間で移す {#move-a-controller-between-runtimes}

デコレーターと、コンストラクターの依存関係の明示的なリストは、共有のソースファイルに置きます。ランタイム固有のリスナーやプロセスの API は、ランチャーに置きます。ランチャーを Deno から Node.js に変更するときは、その TypeScript ツールチェーンが、選択したデコレーター構文を引き続き変換することを確認してください。
