---
description: "型付きトークンとファクトリープロバイダーを使って、文字列、インターフェースの実装、非同期に構築される値をインジェクターに渡します。"
---

# トークンとファクトリーで値を提供する

**プロバイダー**は、インジェクターがトークンに対する値をどのように得るかを宣言します。クラスを直接登録すると、そのクラスがトークンとコンストラクターの両方として使われます。ファクトリーから値を提供するには、`provider({ provide, deps, factory })` を使います。`provider()` の呼び出しは宣言を作成します。インジェクターは、その宣言を解決するときにファクトリーを呼び出します。

構成用の文字列、インターフェースの実装、同じクラスで別々に構成した 2 つのクライアントなどの値には、型付きトークンを使います。同じトークンオブジェクトをエクスポートして再利用してください。`token()` を 2 回呼び出すと、説明が同一であっても異なるキーが作られます。

## 依存関係からプロバイダーを組み立てる {#build-a-provider-from-dependencies}

[`@chojs/web` をインストールしたプロジェクト](/ja/guide/getting-started)で、このファイルを `labels.ts` として保存します。

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("library branch");
const LABEL_PREFIX = token<string>("label prefix");

@Injectable([LABEL_PREFIX])
class Printer {
  constructor(readonly prefix: string) {}
  label(title: string) {
    return this.prefix + " " + title;
  }
}

@Module({
  providers: [
    provider({ provide: BRANCH, factory: () => "central" }),
    provider({
      provide: LABEL_PREFIX,
      deps: [BRANCH],
      factory: (branch) => "[" + branch.toUpperCase() + "]",
    }),
    Printer,
  ],
  exports: [Printer],
})
export class LabelsModule {}

@Controller({ dependencies: [Printer] })
class Desk {
  constructor(readonly printer: Printer) {}

  @Get("label")
  label() {
    return this.printer.label("The Odyssey");
  }
}

@Module({ imports: [LabelsModule], controllers: [Desk] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/label"));
  console.log(await response.text());
} finally {
  await app.close();
}
```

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

`[CENTRAL] The Odyssey` と出力されます。Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読めるようになります。このフラグがないと、Deno は停止して権限を求めます。

1. `provide: BRANCH` は、分館のトークンを `"central"` を返すファクトリーに結び付けます。このファクトリーは依存関係を必要としないので、宣言では `deps` を省略します。
2. `provide: LABEL_PREFIX` は、2 つ目の結び付けを宣言します。その `deps: [BRANCH]` は、分館を解決し、その文字列をファクトリーの最初の引数として渡すようインジェクターに伝えます。結果は `"[CENTRAL]"` です。
3. モジュールの `providers` リストにある `Printer` は、クラスをそれ自身のトークンで登録します。`@Injectable([LABEL_PREFIX])` は、そのコンストラクター引数を宣言します。作成されたインスタンスは、`label(title)` メソッドが実行されるたびにこのプレフィックスを使います。
4. `Desk` は、`dependencies: [Printer]` を通じてプリンターを受け取ります。そのモジュールは `LabelsModule` をインポートします。`LabelsModule` はプリンターをエクスポートし、2 つのトークンは非公開のままにします。

ファクトリーは Promise を返すこともできます。インジェクターは、解決された値を待ってから、それに依存するファクトリーまたはコンストラクターに渡します。

## 宣言を利用側に合わせる {#match-the-declaration-to-the-consumer}

| 利用側 | 入力を宣言する場所 | 値を受け取るもの |
| --- | --- | --- |
| プロバイダークラス | `@Injectable([A, B])` | コンストラクター |
| コントローラーまたはモジュール | デコレーターのオプションの `dependencies: [A, B]` | コンストラクター |
| ファクトリープロバイダー | `provider({...})` の `deps: [A, B]` | ファクトリー関数 |

コンストラクターのパラメーターが 3 つなら、3 つのトークンをすべて同じ順序で列挙します。TypeScript は、互換性のない型を検出できます。2 つの文字列トークンは値の型が同じなので、その相対的な順序は自分で確認する必要があります。値の型を推論させるには、型付きトークンを使います。シンボルも実行時のキーとして使えます。

テストのためにこれらの宣言の 1 つを置き換えるには、元の `provide` トークンを持つプロバイダーを [`overrides`](/ja/di/lifecycle#overrides-for-tests) に渡します。

NestJS と Angular は、プロバイダーの形式を `useValue`、`useClass`、`useExisting`、`useFactory` と呼び、1 つのトークンに複数のプロバイダーがあるものをマルチプロバイダーと呼びます。chō にあるのは `factory` という 1 つの形式だけです。[値、クラス、別名、ファクトリーを提供する](/ja/di/recipes/bindings) に、それぞれに相当する書き方があります。

## トークンと依存関係のルール {#rules-of-tokens-and-dependencies}

- **文字列はトークンではありません。** 2 つのパッケージが同じ文字列を選ぶ可能性があるからです。トークンは、クラス、`token<T>()` で作った値、またはシンボルです。`@Injectable(["branch"])` はコンパイルが通らず、実行時にはデコレーターが `CHO_CORE_INVALID_OPTION` を `all dependencies must be classes, symbols or injection tokens: "branch"` とともにスローします。
- **すべての依存関係は必須です。** オプションの依存関係はありません。何も提供していないトークンがあると、アプリケーションは起動時に [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/ja/di/overview#read-a-wiring-error) で停止します。存在しないことがある値には、既定値を提供してください。
- **リストはデコレーターの中に書きます。** コンパイラーは、`@Injectable([A, B])` または `dependencies: [A, B]` と書かれたリストに対してコンストラクターを検査するので、異なる 2 つの型の順序が誤っているとコンパイルが通りません。`const deps = [B, A]` と `@Injectable(deps)` のように変数に入れたリストは検査されません。
- **宣言ごとに値は 1 つです。** インジェクターは、ファクトリーまたはコンストラクターを 1 回だけ呼び出し、すべての利用側に同じ値を渡します。新しいオブジェクトを得る方法は、[インスタンスを共有する、または操作ごとに作成する](/ja/di/recipes/lifetimes) で説明しています。

## 試してみる: 環境から分館を読み取る {#try-it-read-the-branch-from-the-environment}

プロバイダーが変わっても、利用側は変わりません。`labels.ts` の `@chojs/web` からのインポートに `env` を追加し、最初のプロバイダーを、デプロイの設定を読み取るものに置き換えます:

```ts
provider({ provide: BRANCH, factory: () => env("BRANCH") ?? "central" }),
```

::: code-group

```sh [Deno]
BRANCH=east deno run --allow-env labels.ts
```

```sh [Node.js]
BRANCH=east npx tsx labels.ts
```

```sh [Bun]
BRANCH=east bun run labels.ts
```

:::

`[EAST] The Odyssey` と出力され、変数を指定しなければ再び `[CENTRAL] The Odyssey` と出力されます。設定の取得に I/O が必要な場合は、ファクトリーから Promise を返します。利用側は解決された値を受け取ります。
