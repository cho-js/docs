---
description: "メソッドデコレーターと、インジェクター上で動くランナーを使って、chō に新しい種類のエントリーポイント(名前付きジョブ)を作ります。"
---

# デコレーター付きメソッドのランナーを作る

::: warning ランナーと拡張機能の作者向け
このページは、chō に新しい種類のエントリーポイントを追加する人のためのものです。アプリケーションには必要ありません。このページは内部用の `@chojs/core` を使います。その API、とりわけ `snake_case` の関数は、メジャーバージョンを上げることなく、どのリリースでも変わる可能性があります。ビルドの対象とするバージョンを固定し、アップグレードするときは拡張機能を確認してください。
:::

トランスポートアダプターは、chō がすでに理解しているルートを利用します。新しい種類のエントリーポイントを導入するパッケージは、メソッドの記述と検出も自分で行う必要があります。この例では、必要なときに実行する名前付きジョブを実装します。

## ジョブを宣言する {#declare-a-job}

[インジェクターを直接使う](/ja/advanced/core#resolve-a-service) と同じように `@chojs/core` をインストールします。デコレーターを `job.ts` として保存します。

<<< @/examples/jobs/job.ts

`@Job("refresh")` は [`decorated_method`](/api/core-di#symbol-decorated_method) を呼び出して、標準とレガシーのデコレーター引数を正規化します。そして、パッケージ固有のシンボルをメソッドのメタデータに書き込みます。

## ジョブを検出して実行する {#discover-and-run-the-jobs}

その隣に、ランナーを `main.ts` として保存します。

<<< @/examples/jobs/main.ts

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

```text
Jobs: refresh, reindex
Catalog refreshed
```

1. `injector.controllers()` は、各コントローラーを、それを宣言しているモジュールとともに返します。ランナーは、ジョブのシンボルを持つメソッドだけを読み取り、公開名の重複を拒否します。
2. 名前の一覧は、コントローラーが 1 つも作成されないうちに出力されます。そのため、ジョブの一覧表示は、ジョブが必要とするリソースに依存しません。
3. 登録された関数を呼び出すと、`node.owner` でコントローラーが解決され、`this` を保ったままインスタンスのメソッドが呼び出されます。
4. `finally` は、成功時と失敗時のどちらでもインジェクターを解放します。

## 試してみる {#try-it}

`@Job("reindex")` を `@Job("refresh")` に変更し、`main.ts` をもう一度実行します。どちらのジョブも実行されないうちに、検出が失敗します。プロセスはキャッチされなかった `Error: Duplicate job: refresh` で終了し、一覧も `Catalog refreshed` も出力されません。

## コントラクトを拡張する {#extend-the-contract}

ミドルウェアに対応するには、下流の呼び出しが何を返すかを決めます。宣言しているモジュール、コントローラー、メソッドのミドルウェアを、この順序で集めます。注入可能なミドルウェアクラスには [`resolve_handle`](/api/core-di#symbol-resolve_handle) を使い、ディスパッチには `@chojs/core/utils` の [`compose`](/api/core-utils#symbol-compose) を使います。エラーを伝播させるのか、変換するのか、確定済みとみなすのかを定義します。これらのセマンティクスを、デコレーターとコンテキストの型とともに公開してください。

拡張機能は、標準とレガシーのデコレーター、継承されたメソッド、重複した名前、失敗した非同期ジョブでテストします。

## 両方のデコレーター規約を試す {#exercise-both-decorator-conventions}

core のテストヘルパーを使うと、サポートされている両方の呼び出し形式で、`Job` を通常のメソッドに適用できます。あるケースのメタデータが別のケースを満たしてしまわないように、ケースごとに新しいメソッドまたはクラスを使います。このファイルを `job.ts` の隣に `conventions.ts` として保存し、`main.ts` と同じように実行します。

```ts
import { read_method_metadata } from "@chojs/core/di";
import { legacy, tc39, tc39_record } from "@chojs/core/utils/test_utils";
import { Job } from "./job.ts";

class OlderJobs { refresh() {} }
legacy(Job("refresh"), OlderJobs, "refresh");
console.log(read_method_metadata(OlderJobs, "refresh"));

class StandardJobs { refresh() {} }
const method = StandardJobs.prototype.refresh;
tc39(Job("refresh"), method, "refresh");
console.log(tc39_record(method, "refresh"));
```

どちらのレコードにも、ジョブのシンボルと名前 `refresh` が入っています。Deno での出力は次のとおりです:

```text
{ Symbol(library.jobs.name): "refresh" }
{ Symbol(library.jobs.name): "refresh" }
```

Node.js と Bun は、同じ 2 つのレコードをそれぞれの形式で出力します。

## 実行の出力をキャプチャする {#capture-the-output-of-a-run}

CLI の拡張機能では、公開される出力と数値の結果をまとめてキャプチャします。このファイルを `capture.ts` として保存し、同じ方法で実行します。結果の `0` と、ログに出力された行の配列 `Catalog refreshed` が出力されます。

```ts
import { capture } from "@chojs/core/utils/test_utils";

const { result, output } = await capture(async () => {
  console.log("Catalog refreshed");
  return 0;
});
console.log(result, output.log); // 0, ["Catalog refreshed"]
```

[`@chojs/core/utils/test_utils`](/api/core-utils-test_utils)
