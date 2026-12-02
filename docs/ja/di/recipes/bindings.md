---
description: "固定値、インターフェースの実装、別名、ファクトリー、コレクションを提供するプロバイダーのレシピを、実行可能な 1 つのファイルで紹介します。"
---

# 値、クラス、別名、ファクトリーを提供する

利用側がクラスで参照する場合、chō は [`@Injectable`](/api/core#symbol-Injectable) クラスを `providers` に直接受け取ります。明示的な結び付けのために、chō にはプロバイダーオブジェクトの形が 1 つだけあります。`provide` は利用側が要求するトークン、`deps` は入力を順に列挙したもの、`factory` は利用側が受け取る値を返すものです。

左の列は、NestJS と Angular がこれらの結び付けに付けている名前です。chō にこのようなオプションはなく、どれもファクトリーで書きます。

| 結び付けのパターン | chō での書き方 |
| --- | --- |
| `useValue` | 引数のないファクトリーから、構成値または既存のオブジェクトを返します |
| `useClass` | 公開トークンのファクトリーの中で、選んだ実装を構築します |
| `useExisting` | 元のトークンに依存し、解決されたオブジェクトを返します |
| `useFactory` | 入力のトークンを列挙し、結果を計算するか非同期に読み込みます |
| マルチプロバイダー(1 つのトークンに複数のプロバイダー) | 提供するものそれぞれに独自のトークンを与え、配列を返すファクトリーで集めます |

最初の 4 つのレシピは、図書館のラベルプリンターを組み立てます。各スニペットは、実行可能な同じ例 `labels.ts` の一部です。この例は[レシピをまとめて配線する](#wire-the-recipes-together)で実行します。

## 固定値を注入する {#inject-a-fixed-value}

<<< @/examples/di/labels.ts#value

これで、利用側は `BRANCH` を文字列として要求できます。既存のオブジェクトを渡すには、`factory: () => settings` のように、ファクトリーでそれをキャプチャします。その宣言のすべての利用側が、渡したオブジェクトを受け取ります。

## インターフェースの実装を選ぶ {#select-an-implementation-for-an-interface}

<<< @/examples/di/labels.ts#class

利用側は `PRINTER` を要求し、`LabelPrinter` だけに依存します。構築はファクトリーが受け持つので、`ShelfPrinter` は通常の TypeScript クラスで構いません。別の実装を使うには、ファクトリーを変更します。テストで記録用のプリンターに差し替えるには、`provider({ provide: PRINTER, factory: () => recordingPrinter })` で `PRINTER` をオーバーライドします。[テスト用のオーバーライド](/ja/di/lifecycle#overrides-for-tests)

## 既存のインスタンスに 2 つ目のトークンを与える {#give-an-existing-instance-a-second-token}

<<< @/examples/di/labels.ts#alias

両方のデスクが同じオブジェクトを受け取ります。別名のファクトリーで別の `ShelfPrinter` を構築すると、返却デスクは 2 つ目のインスタンスを受け取ることになります。元のものがすでに `@Injectable` クラスとして登録されている場合は、そのクラスを `deps` に入れ、同じようにそのインスタンスを返します。

## ほかのプロバイダーから値を組み立てる {#build-a-value-from-other-providers}

<<< @/examples/di/labels.ts#factory

chō は、外側の関数を呼び出す前にプリンターを解決します。結果として得られるバッチ関数はキャッシュされ、デスクはそれを毎回異なるタイトルで呼び出せます。非同期のセットアップでは、ファクトリーは Promise を返せます。インジェクターは、結果を待ってから、それに依存するコンストラクターまたはファクトリーに渡します。

## レシピをまとめて配線する {#wire-the-recipes-together}

<<< @/examples/di/labels.ts#consumer

コントローラーは `dependencies` に 3 つのトークンを列挙し、同じ順序でその値を受け取ります。実行するには、下の完全な例を、[`@chojs/web` をインストールしたプロジェクト](/ja/guide/getting-started)の `labels.ts` にコピーします。

::: details 完全な labels.ts
<<< @/examples/di/labels.ts
:::

::: code-group

```sh [Deno]
deno run --allow-env labels.ts
```

```sh [Node.js]
npx tsx labels.ts
```

```sh [Bun]
bun run labels.ts
```

:::

```text
Central | The Odyssey
true
```

1 行目はラベルです。2 行目は、プリンターの 2 つのトークンが同じインスタンスに解決されることを確認しています。Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読めるようになります。このフラグがないと、Deno は停止して権限を求めます。

## 複数の実装を集める {#collect-several-implementations}

2 つの**異なる**デバイスに印刷するデスクでは、それぞれに独自の結び付けを与えます。型付きコレクションのファクトリーで、その両方を要求します。`labels.ts` で、これらの宣言をコントローラーの前に置き、2 つのプロバイダーを `Library` の `providers` に追加します。

```ts
const ARCHIVE_PRINTER = token<LabelPrinter>("archive printer");
const ALL_PRINTERS = token<readonly LabelPrinter[]>("all printers");

const archivePrinterProvider = provider({
  provide: ARCHIVE_PRINTER,
  deps: [BRANCH],
  factory: (branch) => new ShelfPrinter(branch + " archive"),
});
const allPrintersProvider = provider({
  provide: ALL_PRINTERS,
  deps: [PRINTER, ARCHIVE_PRINTER],
  factory: (desk, archive) => [desk, archive],
});
```

`ALL_PRINTERS` を注入すると、宣言した順序でデバイスを反復処理できます。1 つのモジュールに同じトークンを 2 回登録すると重複した宣言になり、chō は起動時に `CHO_CORE_DUPLICATE_TOKEN` で拒否します。提供するものが別々のモジュールにある場合は、各トークンをエクスポートし、コレクションを宣言する場所でそれらのモジュールをインポートします。[モジュール間でプロバイダーを共有する](/ja/di/modules)

## 試してみる: 別名か、2 つ目のインスタンスか {#try-it-an-alias-or-a-second-instance}

`labels.ts` で、別名が独自のプリンターを構築するようにします。`returnsPrinterProvider` の `deps` と `factory` の行を次の行に置き換えます:

```ts
  factory: () => new ShelfPrinter("Returns"),
```

同じコマンドでファイルをもう一度実行します。出力は次のようになります:

```text
Central | The Odyssey
false
```

今度は、2 つのトークンが 2 つのプリンターを保持しています。両方の名前が 1 つのオブジェクトに到達しなければならない場合は、変更前のように別名を使います。そうであってはならない場合は、独自のファクトリーを持つ 2 つ目のトークンを使います。
