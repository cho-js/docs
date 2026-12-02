---
description: "@Sse でサーバー送信イベントのストリームを宣言し、開始前に拒否し、接続を維持し、メモリ内と curl でテストします。"
---

# サーバー送信イベントを送る

クライアントが 1 つの HTTP レスポンスで複数のイベントを受け取る必要があるときは、[`@Sse`](/api/web#symbol-Sse) を使います。プロデューサーには非同期ジェネレーターが便利です。`yield` のたびにイベントが 1 つ書き込まれ、イテレーターが完了するとレスポンスが終わります。

このページでは、専用の 3 つのファイル `sse.ts`、`sse-main.ts`、`sse_test.ts` を使います。必要なのは [本を JSON として配信する](/ja/web/quick-start) のような `@chojs/web` を入れたプロジェクトだけで、その `app.ts` と `main.ts` は変更しません。

## 3 つのストリームを宣言する {#declare-three-streams}

これを `sse.ts` として保存します。

```ts
import {
  Args, Body, ChoWeb, type ChoWebContext, Controller, Header, Module, Param, Sse,
} from "@chojs/web";

const imports = new Set(["7"]);

@Controller({ route: "imports" })
class Imports {
  // A finite stream: every yield is one event.
  @Sse("progress")
  async *progress() {
    yield { event: "progress", id: "1", data: { rows: 25 } };
    yield { event: "complete", id: "2", data: { rows: 50 } };
  }

  // A plain method can refuse before the stream starts.
  @Sse(":id/events")
  @Args(Param("id"), Header("last-event-id"))
  events(id: string, last: string | undefined) {
    if (!imports.has(id)) return new Response("No such import", { status: 404 });
    if (last === "2") return new Response(null, { status: 204 }); // nothing more: stop reconnecting
    return this.progress();
  }

  // A stream that answers a POST, stays open and keeps the connection alive.
  @Sse("watch", { method: "POST", keepAlive: 1000 })
  @Args(Body<{ shelf: string }>())
  async *watch(body: { shelf: string }, ctx: ChoWebContext) {
    try {
      yield { event: "watching", data: body.shelf };
      await new Promise((resolve) => ctx.req.signal.addEventListener("abort", resolve));
    } finally {
      console.log("stopped watching", body.shelf);
    }
  }
}

@Module({ controllers: [Imports] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

このエントリーポイントをその隣に `sse-main.ts` として保存し、起動します。

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./sse.ts";

const app = await createApp();
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env sse-main.ts
```

```sh [Node.js]
npx tsx sse-main.ts
```

```sh [Bun]
bun run sse-main.ts
```

:::

## イベントストリームを観察する {#observe-the-event-stream}

2 つ目のターミナルで、有限のストリームをリクエストします。`-N` フラグは curl の出力バッファリングを無効にします。

```console
$ curl -iN http://127.0.0.1:3000/imports/progress
HTTP/1.1 200 OK
content-type: text/event-stream
cache-control: no-cache, no-transform
x-accel-buffering: no

event: progress
id: 1
data: {"rows":25}

event: complete
id: 2
data: {"rows":50}

```

ランタイムは、`date` や `transfer-encoding` などの独自の行を追加します。chō は、すべてのイベントストリームに 3 つのヘッダーを設定します。

| ヘッダー | 値 | 理由 |
| --- | --- | --- |
| `content-type` | `text/event-stream` | `EventSource` が期待する値 |
| `cache-control` | `no-cache, no-transform` | 経路上でイベントが保持されたり書き換えられたりしないようにする |
| `x-accel-buffering` | `no` | リバースプロキシとしての nginx が、レスポンスをためずに各イベントをすぐに渡す。ほかはこのヘッダーを無視する |

ブラウザーは、名前付きイベントを次のように購読します。

```js
const source = new EventSource("/imports/progress");
source.addEventListener("progress", (event) => console.log(JSON.parse(event.data)));
source.addEventListener("complete", () => source.close());
```

**`EventSource` は正常終了のあとに再接続します。** イテレーターが完了するとレスポンスが終わり、ブラウザーはストリームをもう一度開きます。止めるには、上のようにクライアントが `source.close()` を呼び出すか、サーバーが次のリクエストにステータス `204` で応答します。サンプルの `events` は、クライアントが最後のイベントを報告した時点でそうしています。

```console
$ curl -i -H 'Last-Event-ID: 2' http://127.0.0.1:3000/imports/7/events
HTTP/1.1 204 No Content
```

## イベントのフィールドを選ぶ {#choose-the-event-fields}

| フィールド | ワイヤー上の意味 |
| --- | --- |
| `data` | 必須。文字列はそのまま書き込まれ、それ以外の値は JSON エンコードされる |
| `event` | ブラウザーイベントの名前。指定しないと、ブラウザーは `message` を発火する |
| `id` | 最後のイベントの識別子。再接続するクライアントは、これを `Last-Event-ID` として送り返す |
| `retry` | クライアントの再接続までの遅延（ミリ秒） |

文字列だけを yield するのは、`data` だけを持つイベントの省略形です。再開に対応するには、`Header("last-event-id")` を読み、自分のデータソースの対応する位置から再開します。それ以外のものを yield すると、ストリームは `CHO_WEB_INVALID_EVENT` で打ち切られます。

## ストリームの開始前に拒否する {#refuse-before-the-stream-starts}

ハンドラーより前に実行されるものは、どのルートとも同じように動作します。ミドルウェア、`@Args`、[`validate()`](/ja/web/validation) は、拒否するリクエストに `401` や `400` で応答します。

`async *` メソッドの本体は違います。本体は、chō が `200` を送ったあと、反復の開始時に動き始めるので、別のステータスで応答できません。拒否できる必要があるハンドラーは、`@Sse` を付けた通常のメソッドにして、`events` のように `Response` か非同期イテラブルのどちらかを返します。

```console
$ curl -i http://127.0.0.1:3000/imports/9/events
HTTP/1.1 404 Not Found
Content-Type: text/plain;charset=UTF-8

No such import
$ curl -N http://127.0.0.1:3000/imports/7/events
event: progress
id: 1
data: {"rows":25}

event: complete
id: 2
data: {"rows":50}

```

反復中の失敗はストリームを終了させます。レスポンスがすでに始まっているので、`@Catch` も `onError` も呼び出されません。エラーをログに記録したり、クライアントに知らせるイベントを `yield` したりするには、ジェネレーターの中でエラーを捕捉します。chō は、打ち切られたストリームを `cho:web` デバッグコンテキストに報告します。[ルートの失敗をHTTPレスポンスに変換する](/ja/web/error-handling)

## 長時間の接続を扱う {#handle-long-lived-connections}

`@Sse(route, options)` は 2 つのオプションを受け取ります。

| オプション | デフォルト | 用途 |
| --- | --- | --- |
| `method` | `"GET"` | HTTP メソッド。`GET`、`POST`、`PUT`、`PATCH`、`DELETE` のいずれか。`EventSource` は `GET` しか送らない。ボディ付きのリクエストに応答するストリームは `fetch` で読む |
| `keepAlive` | なし | 何も送らないまま指定のミリ秒数が過ぎるとコメント行を送り、プロキシがアイドル状態の接続を閉じないようにする。クライアントはこれを無視する |

サンプルの `watch` は両方を使います。JSON ボディを読み、イベントを 1 つ送り、クライアントがいなくなるまで待ちます。数秒後に Ctrl+C で curl を止めます。

```console
$ curl -N -d '{"shelf":"B7"}' http://127.0.0.1:3000/imports/watch
event: watching
data: B7

:

:

^C
```

`:` の各行はキープアライブのコメントで、ここでは 1 秒に 1 回です。本番環境では `15000` が一般的な値です。curl が止まると、サーバーのターミナルに次の行が出力されます。

```text
stopped watching B7
```

クライアントが切断すると、chō は反復を終了させるのでジェネレーターの `finally` が実行され、サーバーは `ctx.req.signal` を中止します。待機中の `async *` メソッドは、await しているものが決着して初めて終了します。そのため、`watch` のように長い待機はシグナルに結び付け、サブスクリプションは `finally` で解放してください。Deno では、`request.signal` を最初に読んだときに、ランタイムが従来の中止動作についての通知を 1 回だけ出力します。これは Deno によるもので、エラーではありません。

開いているストリームについて、さらに 2 つの点があります。

- **ミドルウェアがレスポンスを見るのは、ストリームが開いたときであり、終わったときではありません。** `await next()` のあとでヘッダーを追加でき、計測されるのは最初の 1 バイトまでの時間です。ボディを読んではいけません。読むと、ストリームの終わりまで待つことになります。`@chojs/vendor-cho` の `etag` と `compress` のミドルウェアは、イベントストリームをそのまま通します。
- **開いているストリームは処理中のリクエストです。** `server.close()` はその終了を待ち、ストリームに終わりがなければ永久に待ちます。`serve` に `closeTimeout` を指定してください。[リソースを解放する前に HTTP リクエストをドレインする](/ja/recipes/shutdown)

生のバイトストリームについては、[レコードが利用可能になり次第、レスポンスをストリーミングする](/ja/recipes/streaming) を参照してください。

## 個々のイベントをテストする {#test-individual-events}

`progress` ストリームは終わるので、テストはボディ全体を読めます。開いたままのストリームでは、テスト対象のイベントだけを読んでからリーダーをキャンセルします。そのようなストリームで `response.text()` を使うと、永久に待つことになります。これを `sse.ts` の隣に `sse_test.ts` として保存します。

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./sse.ts";

test("the import stream sends two events and ends", async () => {
  const app = await createApp();
  try {
    const response = await app.handler(new Request("http://library/imports/progress"));
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^text\/event-stream/);
    const frames = (await response.text()).trimEnd().split("\n\n");
    assert.equal(frames.length, 2);
    assert.ok(frames[0]?.includes("event: progress\n"));
    assert.ok(frames[1]?.includes('data: {"rows":50}'));
  } finally {
    await app.close();
  }
});

test("an open stream is read one event at a time", async () => {
  const app = await createApp();
  const client = new AbortController();
  const response = await app.handler(new Request("http://library/imports/watch", {
    method: "POST",
    body: JSON.stringify({ shelf: "B7" }),
    signal: client.signal,
  }));
  const reader = response.body!.getReader();
  try {
    const { value } = await reader.read();
    assert.equal(new TextDecoder().decode(value), "event: watching\ndata: B7\n\n");
  } finally {
    client.abort(); // the client goes away: the handler's wait ends
    await reader.cancel();
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test sse_test.ts
```

```sh [Node.js]
npx tsx --test sse_test.ts
```

```sh [Bun]
bun test sse_test.ts
```

:::

どのランナーも 2 件のテストの成功を報告し、ハンドラーの `stopped watching B7` 行を出力します。Deno では次のとおりです。

```text
running 2 tests from ./sse_test.ts
the import stream sends two events and ends ... ok (11ms)
an open stream is read one event at a time ...
------- output -------
stopped watching B7
----- output end -----
an open stream is read one event at a time ... ok (1ms)

ok | 2 passed | 0 failed (13ms)
```

メモリ内ではリクエストのシグナルを中止するものがないので、2 つ目のテストは独自の `AbortSignal` を渡して中止します。クライアントが切断したときにサーバーが行うのと同じです。Fastify を使う場合、開いたストリームは Fastify のネイティブリスナーでテストしてください。`app.handler` は Fastify のインジェクションを経由し、インジェクションはレスポンス全体を集めてしまいます。[Fastify で chō のルートを配信する](/ja/adapters/fastify)
