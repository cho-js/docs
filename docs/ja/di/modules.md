---
description: "モジュールがトークンをエクスポートする方法、インポートする側が注入できるもの、非公開・あいまい・再エクスポートされたトークンに対して chō が報告する内容を説明します。"
---

# モジュール間でプロバイダーを共有する

モジュールは、ほかのモジュールがどの依存関係トークンを解決できるかを制御します。この例では、カタログモジュールが `Catalog` トークンをエクスポートし、分館の設定は非公開のままにします。レポートモジュールは、ストアを使うためにカタログモジュールをインポートします。

## スコープのルール {#scope-rules}

[`@chojs/web` をインストールしたプロジェクト](/ja/guide/getting-started)で、このファイルを `reports.ts` として保存します。

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Catalog {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Catalog],
  exports: [Catalog],
})
class CatalogModule {}

@Injectable([Catalog])
class Reports {
  constructor(readonly catalog: Catalog) {}
}

@Controller({ route: "reports", dependencies: [Reports] })
class ReportsDesk {
  constructor(readonly reports: Reports) {}

  @Get("branch")
  branch() {
    return this.reports.catalog.branch;
  }
}

@Module({ imports: [CatalogModule], providers: [Reports], controllers: [ReportsDesk] })
export class ReportsModule {}

const app = await ChoWeb.create(ReportsModule);
try {
  const response = await app.handler(new Request("http://library/reports/branch"));
  console.log(await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env reports.ts
```

```sh [Node.js]
npx tsx reports.ts
```

```sh [Bun]
bun run reports.ts
```

:::

`central` と出力されます。Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読めるようになります。このフラグがないと、Deno は停止して権限を求めます。

`Reports` が `Catalog` を注入できるのは、そのモジュールが `CatalogModule` を直接インポートしており、`CatalogModule` がこのトークンをエクスポートしているからです。`BRANCH` は非公開のままです。レポートモジュールが `BRANCH` に別のプロバイダーを宣言しても、カタログは自分のモジュールの設定を受け取ります。

境界を確かめるには、外側から非公開のトークンを要求してみます。`Reports` を `@Injectable([Catalog, BRANCH])` に変更し、コンストラクターに 2 つ目のパラメーター `readonly branch: string` を追加して、ファイルをもう一度実行します。アプリケーションは起動しません:

```text
ChoError: Cannot resolve InjectionToken(branch) (argument #1) of Reports in module ReportsModule. Provide it there or import a module that exports it.
```

[ワイヤリングエラーを読む](/ja/di/overview#read-a-wiring-error)で、このメッセージの各部分を説明しています。

## 参照をたどる {#follow-a-lookup}

1. 利用側を宣言しているモジュールから始めます。ローカルの宣言が優先されます。
2. そのモジュールが直接インポートしているモジュールのエクスポートを調べます。モジュールは、見えているトークンを再エクスポートして、もう 1 段階先まで利用可能にできます。
3. 2 つのインポートが、要求されたトークンに対して異なる宣言をエクスポートしている場合、解決はあいまいになります。異なる値には異なるトークンを使うか、ローカルのプロバイダーを宣言して意図した値を選びます。

同じモジュールを 2 つの経路でインポートすると、その宣言は共有されます。同じプロバイダークラスを 2 つのモジュールに登録すると、2 つのインスタンスが作られます。この違いは、コネクションプールやインメモリーのストアで重要になります。

これらのルールから 2 つの制限が導かれ、それぞれに起動時の固有のエラーがあります。

| 宣言 | コード | メッセージ |
| --- | --- | --- |
| `CatalogModule` をインポートするモジュールでの `exports: [CatalogModule]` | `CHO_CORE_INVALID_EXPORT` | `Module Shared exports the imported module CatalogModule. Re-exporting a module is not supported; export the tokens you need instead.` |
| どちらも `Catalog` を提供してエクスポートする 2 つのインポート `CatalogModule` と `Archive` | `CHO_CORE_AMBIGUOUS_TOKEN` | `Catalog is ambiguous in module Library: CatalogModule, Archive export different instances of it. Provide Catalog in Library to choose which one to use.` |

モジュールが再エクスポートするのはトークンであり、モジュールではありません。`CatalogModule` をインポートするモジュールに `exports: [Catalog]` と書きます。あいまいなトークンがエラーになるのは、何かがそれを注入またはエクスポートする場合だけです。

## コントローラーを追加する {#add-a-controller}

コントローラーは、そのエントリーポイントを所有するモジュールの `controllers` リストに登録します。コントローラーが使うサービスは `providers` に登録するか、別のモジュールからインポートします。モジュールは、見えているトークンを `dependencies` に列挙して、解決された値を自分のコンストラクターで受け取ることができます。

モジュールのインポートが制御するのは可視性であり、URL ではありません。1 つのモジュールのルートを共通のパスセグメントの下に置くには、モジュールにルートを指定します。`@Module({ route: "v1", controllers: [Books] })` とすると、ルートが `books` のコントローラーは `/v1/books` で応答します。メッセージモジュールは、同じように `topic` オプションを受け取ります。アプリケーションのすべてのモジュールで共有するセグメントには Web アプリケーションの `prefix` を使い、共通のトピック名前空間にはメッセージアプリケーションの `prefix` を使います。[メソッドを URL に対応付ける](/ja/web/routing) · [トピックに名前を付ける](/ja/message/topics)

## 1 つのクライアントのインスタンスを 2 つ構成する {#configure-two-instances-of-one-client}

クラストークンは、見えている 1 つの宣言を識別します。モジュールが異なる構成のクライアントを 2 つ必要とする場合は、それぞれに別のトークンを与え、両方を 1 つのモジュールから提供します。型は同じままで、識別子が参照を区別します。このモジュールは、上のようなファイルで `CatalogModule` の代わりに使えます。

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

class CatalogClient {
  constructor(readonly base: URL) {}
}

const ARCHIVE = token<CatalogClient>("archive catalog");
const CURRENT = token<CatalogClient>("current catalog");

@Injectable([ARCHIVE, CURRENT])
class CompareEditions {
  constructor(readonly archive: CatalogClient, readonly current: CatalogClient) {}
}

@Module({
  providers: [
    provider({ provide: ARCHIVE, factory: () => new CatalogClient(new URL("https://archive.example")) }),
    provider({ provide: CURRENT, factory: () => new CatalogClient(new URL("https://catalog.example")) }),
    CompareEditions,
  ],
  exports: [CompareEditions],
})
class EditionsModule {}
```

利用側のモジュールは、`EditionsModule` をインポートして `CompareEditions` を注入できます。そこで `[compare.archive.base.host, compare.current.base.host]` を返すコントローラーは、`["archive.example","catalog.example"]` と応答します。クライアントのトークンを非公開にしておくと、所有するモジュールは、インポートする側をすべて変更することなく接続の詳細を変更できます。インポートする側が別の構成を必要とする場合は、そのための別のプロバイダーを宣言し、そのプロバイダーのトークンを明示的に使います。

ライブラリモジュールが既定のプロバイダーを所有している場合は、[モジュールの構成](/ja/di/configured-modules)を使ってデプロイの設定を渡し、構成済みのインスタンスを利用側で共有します。
