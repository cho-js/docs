---
description: "共有サービス、呼び出しごとの新しいオブジェクト、HTTP リクエストごとに 1 つのオブジェクトのレシピと、3 つのランタイムで動く確認方法を紹介します。"
---

# インスタンスを共有する、または操作ごとに作成する

各インジェクターは、プロバイダー宣言ごとに 1 つの値をキャッシュします。オブジェクトを共有するには、そのクラスか、そのオブジェクトを返すファクトリーを登録します。操作ごとにオブジェクトを作成するには、作成用の関数を返すファクトリーを登録します。

| 望む存続期間 | 登録するもの | オブジェクトが作成される場所 |
| --- | --- | --- |
| 共有サービス(シングルトン) | サービスクラス、またはそのインスタンスを返すファクトリー | chō が宣言を解決するときに 1 回 |
| 必要なときに新規作成(トランジェント) | オブジェクトを構築する関数 | 利用側が注入された関数を呼び出すたび |
| 1 つの HTTP リクエスト内で共有 | 同じ作成関数とルートミドルウェア | 一致したリクエストのミドルウェアで 1 回 |

## 1 つのサービスを機能間で共有する {#share-one-service-across-features}

サービスを、それを所有する 1 つのモジュールに登録し、そのトークンをエクスポートして、必要な場所でそのモジュールをインポートします。利用側は、所有する宣言のキャッシュされたインスタンスを共有します。2 つ目のモジュールでクラスをもう一度宣言すると、別のインスタンスが作られます。登録の全体は [モジュール間でプロバイダーを共有する](/ja/di/modules) で説明しています。

## 必要なときに新しいオブジェクトを作成する {#create-a-fresh-object-on-demand}

`NEW_SLIP` トークンは、貸出票を作成する関数を識別します。利用側はこの関数を 1 回受け取り、各トランザクションの開始時に呼び出します。

<<< @/examples/di/slips.ts#creator

外側の関数は、プロバイダー宣言に対して 1 回だけ実行されます。内側の関数は、利用側が `newSlip()` を呼び出すたびに実行されます。2 回呼び出すと、同じリクエスト内であっても 2 つの異なる貸出票が作られます。リソースを所有するオブジェクトの場合、呼び出し側がクリーンアップも手配する必要があります。chō が追跡するのはプロバイダーの結果であり、ここではそれは作成関数です。

## 1 つの HTTP リクエストの間オブジェクトを共有する {#share-the-object-for-one-http-request}

ミドルウェアで作成関数を呼び出し、貸出票を `ctx.state` に保存します。コントローラーは、その同じ貸出票を読み取ります。リクエストが重なった場合も含めて、ボディと `X-Slip-Id` ヘッダーは一致します。

<<< @/examples/di/slips.ts#request

`slipProvider` と `OpenSlip` を `providers` に、`Checkout` を `controllers` に登録します。`Symbol` は、リクエストの状態マップ内のエントリーを識別します。`NEW_SLIP` は、共有される作成関数の DI トークンです。メッセージのコンシューマーでは、同じパターンを配信コンテキストに適用して、1 回の配信の間、値を共有します。[配信を読み取り、処理する](/ja/message/handlers)

::: details 完全な app.ts
<<< @/examples/di/slips.ts
:::

試すには、完全な例を、[`@chojs/web` をインストールしたプロジェクト](/ja/guide/getting-started)に `app.ts` として保存します。その隣に、次のファイルを `check.ts` として保存します。

```ts
import assert from "node:assert/strict";
import { createApp } from "./app.ts";

const app = await createApp();
try {
  async function readSlip() {
    const response = await app.handler(new Request("http://library.test/slip"));
    assert.equal(response.status, 200);
    const { id } = await response.json();
    assert.equal(id, response.headers.get("X-Slip-Id"));
    return id;
  }
  const [first, second] = await Promise.all([readSlip(), readSlip()]);
  assert.notEqual(first, second);
  console.log("two requests, two slips");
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

`two requests, two slips` と出力されます。アサーションは、成功したときは何も出力しません。いずれかが失敗すると、実行はその行の前に `AssertionError` で終了します。Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読めるようになります。このフラグがないと、Deno は停止して権限を求めます。

2 つのリクエストは重なっており、それぞれのレスポンスは、ボディとヘッダーの両方に自分の貸出票の ID を持ちます。ミドルウェアはリクエストごとに 1 つの貸出票を作成し、コントローラーはその同じ貸出票をリクエストの状態から読み取りました。
