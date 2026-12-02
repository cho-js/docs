---
description: "configure でライブラリモジュールに設定を渡し、構成済みモジュールを利用側で共有する方法と、configure が変更しないものを説明します。"
---

# ライブラリモジュールをアプリケーション向けに構成する

モジュールにアプリケーション固有の設定を渡すには [`configure`](/api/core#symbol-configure) を使います。この例では、`LabelsModule` がプリンターと既定の分館名を登録します。アプリケーションは分館を上書きし、プリンタークラスはそのまま再利用します。

## 既定値を公開する {#publish-a-default}

[`@chojs/web` をインストールしたプロジェクト](/ja/guide/getting-started)で、このファイルを `labels.ts` として保存します。これがライブラリ側です。

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

export const BRANCH = token<string>("branch");

@Injectable([BRANCH])
export class Labels {
  constructor(readonly branch: string) {}
  print(title: string) {
    return "[" + this.branch + "] " + title;
  }
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Labels],
  exports: [Labels],
})
export class LabelsModule {}
```

モジュールはプリンターをエクスポートします。TypeScript ファイルは呼び出し側が構成できるようにトークンをエクスポートしますが、設定そのものはモジュールのインジェクタースコープ内に閉じたままです。

## 分館を渡してプリンターを使う {#supply-the-branch-and-use-the-printer}

その隣に、アプリケーションを `main.ts` として保存します。

```ts
import { ChoWeb, configure, Controller, Get, Module, provider } from "@chojs/web";
import { BRANCH, Labels, LabelsModule } from "./labels.ts";

export const EastLabels = configure(LabelsModule, {
  name: "EastLabels",
  providers: [provider({ provide: BRANCH, factory: () => "east" })],
});

@Controller({ dependencies: [Labels] })
class Desk {
  constructor(readonly labels: Labels) {}

  @Get("label")
  label() {
    return this.labels.print("Odyssey");
  }
}

@Module({ imports: [EastLabels], controllers: [Desk] })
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
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

`[east] Odyssey` と出力されます。`EastLabels` の代わりに `imports: [LabelsModule]` と書くと、`[central] Odyssey` と出力されます。Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読めるようになります。このフラグがないと、Deno は停止して権限を求めます。

置き換えは、トークンによって元のプロバイダーと対応付けられます。構成済みのクラスは、モジュールのコントローラー、エクスポート、ミドルウェア、オプションを継承します。置き換えるファクトリーが設定サービスを必要とする場合は、同じ `configure` 呼び出しの `imports` にそのモジュールを含め、プロバイダーの `deps` にサービスのトークンを列挙します。インポートするモジュールは、そのトークンをエクスポートしている必要があります。

## どの利用側がインスタンスを共有するかを決める {#decide-which-consumers-share-the-instance}

利用側でプリンターを共有したい場所では、同じ `EastLabels` 定数をインポートします。`configure` を呼び出すたびに、独自のプロバイダーを持つ別のモジュールが作られます。元の `LabelsModule` をインポートするモジュールは、引き続き central の分館を受け取ります。構成ごとに意味のある名前を付けると、依存関係の診断でどの構成かを特定できます。

テストでアプリケーションのグラフ全体にわたってプロバイダーを差し替えるには、アプリケーションの作成時に `overrides` を渡します。1 つのモジュールに属する本番用の構成には、構成済みモジュールをそれを使う場所でインポートします。[依存関係の初期化と破棄](/ja/di/lifecycle) · [構成 API](/api/core#symbol-configure)

## configure が行わないこと {#what-configure-does-not-do}

- **受け取るのは `imports`、`providers`、`name` だけです。** コントローラー、エクスポート、`route` などのオプションは、モジュールが宣言したままです。ほかのキーはコンパイルが通らず、実行時には `CHO_CORE_UNKNOWN_OPTION` がスローされます: `configure(): unknown option "controllers". Known options: imports, name, providers`。
- **元のモジュールは変更しません。** 結果は、元のモジュールを拡張した新しいモジュールです。元のモジュールをインポートするモジュールは、構成済みのプロバイダーを受け取りません。
- **元のモジュールと構成済みモジュールは、1 つのインポート元で混在できません。** `imports: [LabelsModule, EastLabels]` とすると、2 つのモジュールが 1 つのトークンで異なるプリンターをエクスポートするため、`Labels` の注入は起動時に `CHO_CORE_AMBIGUOUS_TOKEN` で失敗します:

  ```text
  Labels is ambiguous in module Library: LabelsModule, EastLabels export different instances of it. Provide Labels in Library to choose which one to use.
  ```

  `configure` の結果はエクスポートした 1 つの定数に保持し、どこでもその定数をインポートしてください。

## 既定値を与えずに設定を必須にする {#require-a-setting-instead-of-defaulting-it}

`LabelsModule` には既定の分館が付属しています。妥当な既定値がないライブラリモジュールは、プレースホルダーを宣言します。これは、ファクトリーが何を渡すべきかを示すメッセージとともにスローするプロバイダーです。`configure` がプレースホルダーを置き換えるため、モジュールを構成したアプリケーションではこのファクトリーは実行されません。

```ts
provider({
  provide: BRANCH,
  factory: (): string => {
    throw new Error("Give BRANCH to LabelsModule with configure()");
  },
}),
```

モジュールを構成せずにインポートしたアプリケーションは起動しません。作成は `CHO_CORE_CREATE_FAILED` と、メッセージ `Failed to create InjectionToken(branch) in module LabelsModule` で拒否されます。ファクトリーがスローしたエラーは、その `cause` に入ります。
