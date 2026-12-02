---
description: "node:test を使い、Deno、Node.js、Bun で、Request を app.handler に送ってポートなしで chō の HTTP アプリケーションをテストします。"
---

# HTTP アプリケーションをメモリ内でテストする

標準の `Request` を `app.handler` に直接送ります。これにより、ルーティング、ミドルウェア、引数のバリデーション、依存性注入、レスポンスの変換が実行されます。テストは、ネットワーククライアントが受け取るのと同じステータス、ヘッダー、ボディを検査できます。

このページのテストは、Deno、Node.js、Bun のすべてで動く `node:test` と `node:assert/strict` を使います。[書き込み可能な本のカタログを作る](/ja/web/example) の `app.ts` と `catalog.ts` を土台にします。

## 書き込みのあとの読み取りをテストする {#test-a-write-followed-by-a-read}

このファイルを `app.ts` の隣に `catalog_test.ts` として保存します。

<<< @/examples/catalog/catalog_test.ts

::: code-group

```sh [Deno]
deno test catalog_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts
```

```sh [Bun]
bun test catalog_test.ts
```

:::

どのランナーも 1 件のテストの成功を報告します。Deno では次のとおりです。

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)

ok | 1 passed | 0 failed (12ms)
```

テストは、サーバーが返した URL を通してリソースを読み取ります。そのため、ストアが本を挿入していても、`Location` が壊れていればテストは失敗します。レスポンスボディは 1 回しか読めないので、テストはパースした値を保持します。テストごとに新しいアプリケーションを作るとデータが分離され、`finally` の `app.close()` は、アサーションが失敗したときにもプロバイダーを解放します。

## 外部の依存関係を置き換える {#replace-an-external-dependency}

ストアや API クライアントを差し替えるには、アプリケーションの作成時に、そのトークンに登録されたプロバイダーをオーバーライドします。ここでは、オーバーライドのファクトリーが、すでに本を 1 冊含むカタログを返します。コントローラーはこれまでどおり `Catalog` を要求し、そのフィクスチャーを受け取ります。このファイルを `app.ts` の隣に `fixture_test.ts` として保存します。

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library } from "./app.ts";
import { Catalog } from "./catalog.ts";

test("a book of the fixture is found, another is not", async () => {
  const fixture = new Catalog();
  const book = fixture.add("The Iliad");
  const app = await ChoWeb.create(Library, {
    prefix: "api",
    overrides: [provider({ provide: Catalog, factory: () => fixture })],
  });
  try {
    const found = await app.handler(new Request("http://library/api/books/" + book.id));
    assert.equal(found.status, 200);
    assert.deepEqual(await found.json(), book);

    const missing = await app.handler(new Request("http://library/api/books/missing"));
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: "Book not found" });
  } finally {
    await app.close();
  }
});
```

両方のファイルをまとめて実行します。

::: code-group

```sh [Deno]
deno test catalog_test.ts fixture_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts fixture_test.ts
```

```sh [Bun]
bun test catalog_test.ts fixture_test.ts
```

:::

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)
running 1 test from ./fixture_test.ts
a book of the fixture is found, another is not ... ok (10ms)

ok | 2 passed | 0 failed (53ms)
```

`overrides` はモジュールグラフのどこにあるプロバイダーでも置き換えるので、テスト専用のモジュールは不要です。

## テストの境界を選ぶ {#select-the-test-boundary}

| 確認したいもの | 使うもの |
| --- | --- |
| ルート、ミドルウェア、バリデーション、エラーハンドラー、not-found の応答 | 上のとおり `app.handler`。アプリケーションの作成時に指定したルーターを経由する |
| WebSocket ルート | 記録用の接続を渡した `app.upgrade(request)`: [WebSocket エンドポイントを追加する](/ja/web/websockets#test-a-socket-without-a-connection) |
| 有限のイベントストリーム | `app.handler` のあと、ボディをテキストとして読む: [サーバー送信イベントを送る](/ja/web/sse#test-individual-events) |
| Fastify のプラグインとフック | Fastify の `inject`: [Fastify で chō のルートを配信する](/ja/adapters/fastify#test-without-a-socket) |
| クライアントの切断、接続のドレイン、開いたイベントストリーム | ポート `0` で待ち受けるサーバー: [リソースを解放する前に HTTP リクエストをドレインする](/ja/recipes/shutdown) |

リクエストが期待したメソッドに届かなかった理由を調べるには、環境に `CHO_DEBUGLOG=cho:web` を設定してテストを実行します（Deno では `deno test` に `--allow-env` を追加します）。すると chō は、登録されたすべてのルートと各ルートエラーを stderr に記録します。[ルーティング、注入、配信をトレースする](/ja/reference/debugging)
