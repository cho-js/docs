---
description: "インジェクターが値を作成するタイミング、クローズ時に逆順で破棄する仕組み、テストで overrides を使ってプロバイダーを置き換える方法を説明します。"
---

# 依存関係の初期化と破棄

インジェクターは、プロバイダー宣言ごとに 1 つの結果をキャッシュします。同時に行われた参照は、同じ初期化を共有します。インジェクターは、ファクトリーまたはコンストラクターを呼び出す前に、宣言された依存関係を解決します。初期化の失敗もキャッシュします。失敗のあとで初期化をやり直すには、新しいアプリケーションを作成します。

| エントリーポイント | chō がグラフを検査するタイミング | インジェクターが値を構築するタイミング |
| --- | --- | --- |
| `await ChoWeb.create(App)` | 作成時 | 初期化時、リクエストの受け付けを始める前 |
| `ChoCommand.create(App)` | 作成時 | 選択されたコマンドのために必要に応じて |
| `await ChoMessage.create(App)` | 作成時 | 初期化時、ブローカーに接続する前 |
| `await ChoMessage.from(injector)` | 渡されたグラフを使用 | 既存のインジェクターとそのインスタンスを使用 |

## リソースに破棄処理を持たせる {#give-resources-a-disposer}

値は、標準の破棄メソッドである `[Symbol.asyncDispose]()` または `[Symbol.dispose]()` のいずれかを実装することで、シャットダウンに参加します。実装すべき chō のインターフェースはなく、登録するものもありません。アプリケーションがクローズするとき、インジェクターは自分が作成した値のうち、このメソッドを持つすべての値に対してそれを呼び出します。よくあるのは、注入可能なクラスの場合です:

```ts
import { Injectable } from "@chojs/web";

@Injectable()
export class Pool {
  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}
```

シャットダウンの前に完了しなければならないクリーンアップには、非同期のメソッドを使います。値が両方を実装している場合、chō は非同期のメソッドを優先します。

ファクトリーが返すものも同じように破棄されます。ここでは、ファクトリーは `node:fs/promises` で開いたファイルの Promise を返します。このモジュールは Deno、Node.js、Bun のすべてが提供しています。`AUDIT` の利用側はファイルハンドルを受け取ります。インジェクターがクローズするとき、ハンドル自身の `[Symbol.asyncDispose]()` が呼び出され、ファイルが閉じられます。

```ts
import { type FileHandle, open } from "node:fs/promises";
import { provider, token } from "@chojs/web";

const AUDIT = token<FileHandle>("audit file");
const auditProvider = provider({
  provide: AUDIT,
  factory: () => open("audit.log", "a"),
});
```

`auditProvider` は、それを所有するモジュールに登録します。Deno では、`--allow-read` と `--allow-write` でプロセスにファイルへのアクセスを許可します。

## 依存関係の順にクローズする {#close-in-dependency-order}

外部からの処理の流入を止め、実行中の処理が終わるのを待ってから、インジェクターを解放します。chō は作成と逆の順序で値を破棄し、共有オブジェクトは 1 回だけ破棄します。破棄が失敗しても残りの値の破棄を続け、失敗を `AggregateError` にまとめて報告します。`error.errors` の各エントリーで `CHO_CORE_DISPOSE_FAILED` を確認してください。その `cause` から、破棄処理が何をスローしたかがわかります。[アプリケーションの失敗を診断する](/ja/reference/errors) [リソースを解放する前に HTTP リクエストをドレインする](/ja/recipes/shutdown) と [HTTP とメッセージでストアを共有する](/ja/message/with-web) も参照してください。

順序を確かめるには、サービスに依存関係と破棄処理をそれぞれ持たせます。[`@chojs/web` をインストールしたプロジェクト](/ja/guide/getting-started)で、このファイルを `app.ts` として保存します。

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
export class Pool {
  constructor() {
    console.log("open pool");
  }

  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}

@Injectable([Pool])
class Loans {
  constructor(readonly pool: Pool) {
    console.log("open loans");
  }

  list() {
    return this.pool.loans();
  }

  async [Symbol.asyncDispose]() {
    console.log("flush loans");
  }
}

@Controller({ route: "loans", dependencies: [Loans] })
class Desk {
  constructor(readonly loans: Loans) {}

  @Get("")
  list() {
    return this.loans.list();
  }
}

@Module({ providers: [Pool, Loans], controllers: [Desk] })
export class Library {}
```

その隣に、次のファイルを `main.ts` として保存します。

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const response = await app.handler(new Request("http://library/loans"));
console.log(await response.text());
await app.close();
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

```text
open pool
open loans
["The Odyssey"]
flush loans
close pool
```

`Loans` は `Pool` に依存しているため、プールが最初に作成され、最後に破棄されます。`Loans` は、フラッシュしている間もプールを使えます。Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読めるようになります。このフラグがないと、Deno は停止して権限を求めます。

インジェクターが自分から破棄することはありません。3 種類のアプリケーションのいずれでも、`app.close()` が破棄を行います。プロバイダーが作成したリソースのクリーンアップはインジェクターに任せ、ランチャーが作成したものはランチャーでクローズしてください。

## テスト用のオーバーライド {#overrides-for-tests}

アプリケーションの作成時に `overrides: [provider({ provide: TOKEN, factory: () => fake })]` を渡します。これは、そのトークンに対するすべてのプロバイダー宣言を置き換えます。オーバーライドの依存関係は、元の宣言のスコープで解決されます。対応するプロバイダーがないトークンはセットアップのエラー `CHO_CORE_UNKNOWN_OVERRIDE` になるため、古くなったテストははっきりと失敗します。オーバーライドできるのはプロバイダーだけで、コントローラーとモジュールはできません。インジェクターを共有する場合は、それを所有するアプリケーションにオーバーライドを適用します。

次のテストは、`app.ts` のプールを置き換えます。そのファイルの隣に `app_test.ts` として保存します。テストは `node:test` と `node:assert/strict` を使い、これらは Deno、Node.js、Bun で動作します。

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library, Pool } from "./app.ts";

test("lists the loans of a fake pool", async () => {
  const fake = {
    loans: () => ["Ulysses"],
    [Symbol.asyncDispose]: async () => {},
  };
  const app = await ChoWeb.create(Library, {
    overrides: [provider({ provide: Pool, factory: () => fake })],
  });
  try {
    const response = await app.handler(new Request("http://library/loans"));
    assert.deepEqual(await response.json(), ["Ulysses"]);
  } finally {
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test --allow-env
```

```sh [Node.js]
npx tsx --test
```

```sh [Bun]
bun test
```

:::

どのランナーも、1 件のテストの成功を報告します。出力には `open loans` と `flush loans` がありますが、`open pool` はありません。本物のプールは一度も構築されないからです。

テストごとに新しいアプリケーションを作ると、キャッシュされたインスタンスが分離されます。アサーションが失敗したときもリソースが解放されるように、`finally` でクローズしてください。
