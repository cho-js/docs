---
description: "モジュールにサービスを登録してコントローラーに注入し、実行します。ワイヤリングが誤っているときに chō が報告するエラーの読み方も説明します。"
---

# コントローラーにサービスを注入する

依存性注入を使うと、コントローラーは必要なものをコンストラクターで宣言できます。この例では、モジュールが `Catalog` のプロバイダーを登録します。インジェクター、つまりアプリケーションのインスタンスを作成するオブジェクトが、カタログを構築して `Books` に渡します。一致する HTTP リクエストのたびに、`Books.find` は要求された ID をカタログで検索します。

このセクションのページは `@chojs/web` を使います。[このパッケージをインストールしたプロジェクト](/ja/guide/getting-started)で、このファイルを `app.ts` として保存します。

```ts
import { Args, ChoWeb, Controller, Get, Injectable, Module, Param } from "@chojs/web";

@Injectable()
class Catalog {
  readonly titles = new Map([["42", "The Odyssey"]]);
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const title = this.catalog.titles.get(id);
    return title === undefined
      ? new Response("Unknown book", { status: 404 })
      : { id, title };
  }
}

@Module({ providers: [Catalog], controllers: [Books] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

その隣に、次のファイルを `check.ts` として保存します。ポートを開かずに、アプリケーションを作成して 2 つのリクエストをそのハンドラーに渡します。

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  for (const id of ["42", "99"]) {
    const response = await app.handler(new Request("http://library/books/" + id));
    console.log(response.status, await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

```text
200 {"id":"42","title":"The Odyssey"}
404 Unknown book
```

Deno では、`--allow-env` によって、chō がインジェクターを作成するときにデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読めるようになります。このフラグがないと、Deno は停止して権限を求めます。このセクションのほかのページも、同じ 3 つのコマンドでファイルを実行します。

## 依存関係をたどる {#trace-the-dependency}

- `providers: [Catalog]` は、クラスを `Catalog` トークンで登録します。[`@Injectable()`](/api/core#symbol-Injectable) は、コンストラクターが依存関係を受け取らないことを宣言します。
- `dependencies: [Catalog]` は、コンストラクターの最初の引数にどのトークンを解決するかを chō に伝えます。コンパイラーは、コンストラクターをこのリストと照合して検査します。
- `controllers: [Books]` は、HTTP のエントリーポイントを登録します。`Books` を作成するとき、chō は `Books` を宣言しているモジュールで `Catalog` を探します。

1 つのインジェクターの中では、同じクラス登録の利用側は同じインスタンスを受け取ります。カタログは、リクエスト間で共有するタイトルを保持できます。リクエスト固有のデータは[リクエストコンテキスト](/ja/web/context)に置いてください。

## ワイヤリングエラーを読む {#read-a-wiring-error}

chō は、アプリケーションの作成時、インスタンスが 1 つも存在しないうちに、すべての宣言を検査します。誤りがどのように見えるかを確かめるために、`app.ts` のモジュールからプロバイダーを取り除きます:

```ts
@Module({ controllers: [Books] })
export class Library {}
```

`check.ts` をもう一度実行します。今度は `createApp()` が拒否され、ランタイムがキャッチされなかったエラーを報告します。Deno では、最初の行は次のとおりです:

```text
error: Uncaught (in promise) ChoError: Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.
```

Node.js と Bun は、同じ `ChoError` のメッセージに続けてスタックトレースを出力します。メッセージは左から右へ読みます:

| 部分 | 意味 |
| --- | --- |
| `Cannot resolve Catalog` | 何も提供していないトークンです。`token("branch")` で作ったトークンは、ここでは `InjectionToken(branch)` と表示されます。 |
| `(argument #0) of Books` | 利用側と、その依存関係リスト内の位置です。位置は 0 から数えます。 |
| `in module Library` | 利用側を宣言しているモジュールです。chō は、このモジュールと、そのインポートのエクスポートの中だけでトークンを探します。 |
| `Provide it there or import a module that exports it.` | 2 つの修正方法です。`Library` の `providers` に `Catalog` を追加するか、`exports` にそれを列挙しているモジュールをインポートします。 |

すべての依存関係は必須なので、依存関係が欠けていると、アプリケーションは必ず起動時に停止します。次の表は、新しいアプリケーションが最初に出会うワイヤリングエラーです。メッセージは、カタログの例に対して chō が出力するものです:

| 誤り | コード | メッセージ |
| --- | --- | --- |
| 何も提供していない依存関係 | `CHO_CORE_UNRESOLVED_DEPENDENCY` | `Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.` |
| `@Injectable` のない `providers` 内のクラス | `CHO_CORE_NOT_INJECTABLE` | `Class Catalog is not injectable. Did you forget @Injectable?` |
| `providers` に列挙されたコントローラー | `CHO_CORE_MISPLACED_PROVIDER` | `Class Books is a controller: declare it in "controllers", not in "providers".` |
| 1 つのモジュールに 2 回列挙されたトークン | `CHO_CORE_DUPLICATE_TOKEN` | `Catalog is declared more than once in module Library (as a provider and as a provider). Declare each token once.` |
| 互いを必要とする 2 つのプロバイダー | `CHO_CORE_CIRCULAR_DEPENDENCY` | `Circular dependency detected in module Library: Catalog → InjectionToken(loans) → Loans → Catalog` |

chō が発生させるエラーはすべて、安定した `code` を持つ `ChoError` です。メッセージは人が読むためのもので、リリースで文言が変わることがあります。そのため、エラーに応じて動作するコードは、`isChoError` でコードを確認します:

```ts
import { isChoError } from "@chojs/web";
import { createApp } from "./app.ts";

try {
  await createApp();
} catch (error) {
  if (isChoError(error, "CHO_CORE_UNRESOLVED_DEPENDENCY")) {
    console.error("Wiring:", error.message);
  } else {
    throw error;
  }
}
```

プロバイダーを取り除いたままだと、これは `Wiring:` に続けて上のメッセージを出力します。先へ進む前に `providers: [Catalog]` を元に戻してください。[アプリケーションの失敗を診断する](/ja/reference/errors) に、パッケージごとのコードの一覧があります。

## 次のステップを選ぶ {#choose-the-next-step}

| 要件 | 仕組み |
| --- | --- |
| 文字列、インターフェース、非同期に構築されるクライアントを注入する | [トークンとファクトリーで値を提供する](/ja/di/providers) |
| 固定値を渡す、実装を選ぶ、既存のサービスに別名を付ける | [値、クラス、別名、ファクトリーを提供する](/ja/di/recipes/bindings) |
| 操作ごとに新しいオブジェクトを作る、または 1 つのリクエスト内で共有する | [インスタンスを共有する、または操作ごとに作成する](/ja/di/recipes/lifetimes) |
| 1 つのカタログを複数のモジュールで使う | [モジュール間でプロバイダーを共有する](/ja/di/modules) |
| クライアントを解放する、またはテスト中に置き換える | [依存関係の初期化と破棄](/ja/di/lifecycle) |
| HTTP とメッセージのハンドラーの間でインスタンスを共有する | [HTTP とメッセージでストアを共有する](/ja/message/with-web) |
