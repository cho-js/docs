---
description: "HTTP、CLI、メッセージのディスパッチャーなしで chō のインジェクターを使います。ランナーと拡張機能の作者向けです。"
---

# インジェクターを直接使う

::: warning ランナーと拡張機能の作者向け
このページは、chō の依存関係グラフの上に新しい種類のエントリーポイントや拡張機能を作る人のためのものです。アプリケーションには必要ありません。`@chojs/web`、`@chojs/command`、`@chojs/message` が、アプリケーションで使うすべてのデコレーターとプロバイダーのヘルパーをエクスポートしています。`@chojs/core` は内部用です。その API、とりわけ `snake_case` の関数は、メジャーバージョンを上げることなく、どのリリースでも変わる可能性があります。ビルドの対象とするバージョンを固定し、アップグレードするときは拡張機能を確認してください。
:::

ランナーが、HTTP、CLI、メッセージのディスパッチャーなしで chō の依存関係グラフを必要とするときは、`@chojs/core` を使います。

## サービスを解決する {#resolve-a-service}

`@chojs/core` をインストールします。

::: code-group

```sh [Deno]
deno add jsr:@chojs/core
```

```sh [Node.js]
npx jsr add @chojs/core
```

```sh [Bun]
bunx jsr add @chojs/core
```

:::

このファイルを `main.ts` として保存します。

```ts
import { Injectable, Injector, Module, provider, token } from "@chojs/core";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Stamp {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Stamp],
})
class Library {}

const injector = new Injector(Library);
try {
  const stamp = await injector.resolve(Stamp);
  console.log(stamp.branch); // central
} finally {
  await injector.dispose();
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

`central` と出力されます。Deno では、`--allow-env` によって、インジェクターが権限のプロンプトなしで `CHO_DEBUG` と `CHO_DEBUGLOG` を読めるようになります。

コンストラクターは、宣言と依存関係のエッジを同期的に検証します。`resolve(token, owner?)` は、必要な依存関係を初期化します。owner の既定値はルートモジュールです。グラフを先に初期化しておくには、`await injector.init()` を呼び出します。破棄では、作成と逆の順序で値が解放されます。

## グラフを調べる、または拡張する {#inspect-or-extend-the-graph}

| エントリーポイント | 用途 |
| --- | --- |
| [`@chojs/core`](/api/core) | `Injector`、デコレーター、プロバイダーとトークンのヘルパー |
| [`@chojs/core/di`](/api/core-di) | グラフの型、デコレーターの正規化、メタデータのレコード、注入可能なハンドラーのヘルパー |
| [`@chojs/core/utils`](/api/core-utils) | ミドルウェアの合成、ランタイムの検出、環境へのアクセス、デバッグログ |
| [`@chojs/core/utils/test_utils`](/api/core-utils-test_utils) | デコレーターの呼び出し規約を試し、コンソール出力をキャプチャするためのヘルパー |

`injector.meta` は宣言を記述し、`injector.graph` は解決されたそれらのリンクを記述します。`injector.modules()` は、インポートされるモジュールを、インポートする側より先に返します。`injector.controllers()` は、コントローラーをそれを宣言しているスコープとともに列挙します。このイテレーターから得たコントローラーを解決するときは、`node.owner` を使います。

## モジュールのスコープで解決する {#resolve-in-the-scope-of-a-module}

`resolve(token, owner)` は、`owner` のスコープ、つまりそのモジュールが提供するものと、そのインポートがエクスポートするものの中でトークンを探します。このファイルを `scope.ts` として保存し、`main.ts` と同じように実行します。`Accounts` は `Ledger` を提供しますが、エクスポートはしないので、ルートモジュールからは見えません。

```ts
import { Injectable, Injector, isChoError, Module } from "@chojs/core";

@Injectable()
class Ledger {}

@Module({ providers: [Ledger] })
class Accounts {}

@Module({ imports: [Accounts] })
class Library {}

const injector = new Injector(Library);
try {
  const ledger = await injector.resolve(Ledger, Accounts);
  console.log(ledger instanceof Ledger);
  await injector.resolve(Ledger);
} catch (error) {
  if (!isChoError(error, "CHO_CORE_NOT_VISIBLE")) throw error;
  console.log(error.message);
} finally {
  await injector.dispose();
}
```

```text
true
Ledger is not visible in module Library
```

`Accounts` に `exports: [Ledger]` を追加すると、2 回目の `resolve` は成功します。独自のディスパッチャーは、`injector.resolve(controller.token, controller.owner)` で、コントローラーをそれを宣言しているスコープで解決します。[`CHO_CORE_NOT_VISIBLE`](/ja/reference/error-codes#CHO_CORE_NOT_VISIBLE)

## プロバイダーを所有するモジュールを確認する {#see-which-module-owns-a-provider}

開発ツールは、何も作成せずに同じ宣言を読み取ります。`@chojs/core` と同じ方法で `@chojs/dev` をインストールし、`main.ts` の先頭にインポートを、末尾に残りの 2 行を追加します。

```ts
import { inspect, toMermaid } from "@chojs/dev";

const graph = inspect(Library);
console.log(toMermaid(graph));
```

実行すると、`central` のあとに、グラフが Mermaid のソースとして出力されます:

```text
flowchart LR
  subgraph n0["Library"]
    n1["InjectionToken(branch)"]
    n2["Stamp"]
  end
  n2 --> n1
```

`inspect(Library)` は、`BRANCH` のファクトリーを実行せずに、プロバイダーの宣言と依存関係のエッジを読み取ります。矢印は `Library` の中で、`Stamp` から、それが注入する分館のトークンへ向かいます。[アプリケーションを調べる](/ja/advanced/inspect-application) · [`ModuleScope`](/api/core#symbol-ModuleScope)

## ミドルウェアを合成する {#compose-middleware}

`compose(middlewares, endpoint)` は、メッセージのコンシューマーのように、結果なしで完了するチェーンを組み立てます。結果ディスクリプターを受け取るオーバーロードは、ミドルウェアが下流の結果の代わりにどの値を返してよいかも検査します。HTTP はこれをレスポンスに使い、CLI は終了コードに使います。同じミドルウェアから `next()` を 2 回呼び出すと、2 回目は拒否されます。

ジョブのランナーは、数値の結果を使って、完了したジョブとスキップされたジョブを区別できます。`compose` に、コンテキストの型、エンドポイント、有効な結果を判定する述語を渡します。このファイルを `skip.ts` として保存し、`main.ts` と同じように実行します。無効化されたジョブは、エンドポイントが実行される前にステータス 2 で完了するので、このファイルは `2` と出力します。

```ts
import { compose, type MiddlewareFn, type ResultKind } from "@chojs/core/utils";

type Job = { name: string; enabled: boolean };
const exitStatus: ResultKind<number> = {
  is: (value): value is number => typeof value === "number" && Number.isInteger(value),
  noun: "exit status",
  name: "an exit status",
};
const skipDisabled: MiddlewareFn<Job, number> = (job, next) =>
  job.enabled ? next() : 2;

const run = compose([skipDisabled], async (job: Job) => {
  console.log(job.name);
  return 0;
}, exitStatus);

console.log(await run({ name: "inventory", enabled: false })); // 2
```

成功するかスローするかだけの配信では、結果ディスクリプターを省略して void のオーバーロードを使います。その場合、ミドルウェアは `next` を呼び出す前に return することで、配信を終えられます。`next` は、1 回の呼び出しにつき 1 回だけ呼び出してください。[`compose`](/api/core-utils#symbol-compose)

独自のメソッド検出の動作する例については、[デコレーター付きメソッドのランナーを作る](/ja/advanced/cho-module) を参照してください。
