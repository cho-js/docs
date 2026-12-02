---
description: "@Ws でリクエストを WebSocket にアップグレードし、@WsOpen、@WsMessage、@WsClose でイベントを処理し、配信して、接続なしでテストします。"
---

# WebSocket エンドポイントを追加する

クライアントが、長時間維持される 1 つの接続でメッセージを送り、イベントを受け取る必要があるときは、WebSocket を使います。ブラウザーが `EventSource` で受け取る一方向のフィードには、[サーバー送信イベント](/ja/web/sse)を使います。

このページでは、専用の 4 つのファイル `rooms.ts`、`rooms-main.ts`、`rooms-client.ts`、`rooms_test.ts` を使います。必要なのは [本を JSON として配信する](/ja/web/quick-start) のような `@chojs/web` を入れたプロジェクトだけで、その `app.ts` と `main.ts` は変更しません。

## ルームとその接続イベントを宣言する {#declare-a-room-and-its-connection-events}

これを `rooms.ts` として保存します。ハンドシェイクでルームを選びます。接続すると、クライアントはルーム名を受け取り、エコーハンドラーにテキストまたはバイナリのメッセージを送れます。

```ts
import {
  Args, ChoWeb, type ChoWebSocket, Controller, HttpError, Module, Param,
  Ws, WsClose, WsMessage, WsOpen,
} from "@chojs/web";

const rooms = new Set(["catalog", "archive"]);

@Controller({ route: "rooms" })
class Rooms {
  @Ws(":room")
  @Args(Param("room"))
  join(room: string) {
    if (!rooms.has(room)) throw new HttpError(404, "No such room"); // refused: no socket
    return { joined: room }; // the first message on the socket
  }

  @WsOpen()
  opened(socket: ChoWebSocket) { console.log("Joined", socket.ctx.params.room); }

  @WsMessage()
  echo(data: string | Uint8Array) { return data; }

  @WsClose()
  left(code: number, reason: string, socket: ChoWebSocket) {
    console.log("Left", socket.ctx.params.room, code, reason);
  }
}

@Module({ controllers: [Rooms] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

| デコレーター | メソッド | 受け取るもの |
| --- | --- | --- |
| `@Ws(route?)` | アップグレードされるリクエストを、接続ごとに 1 回処理する | どのハンドラーとも同じ。コンテキスト、または `@Args` |
| `@WsOpen()` | ソケットが開いたときに実行される | `socket` |
| `@WsMessage()` | 各メッセージを処理する | `data`、`socket` |
| `@WsClose()` | どちらの側が閉じた場合も、ソケットが閉じたときに 1 回実行される | `code`、`reason`、`socket` |

各コントローラーは、アップグレードメソッドを 1 つと、イベントごとに最大 1 つのハンドラーを宣言できます。2 つ目のソケットは、専用のコントローラーに置きます。コントローラーのインスタンスは接続間で共有されます。接続ごとの値は、`socket.ctx.state` か、ソケットをキーにしたストアに保持してください。コンテキストは、元の URL、パラメーター、ヘッダーを保持します。

## 配信して接続する {#serve-it-and-connect}

`serve` には `app.handler` ではなく、アプリケーション自体を渡します。Node.js と Bun では、リスナーがアップグレードを完了するために `app.upgrade` を必要とします。これを `rooms.ts` の隣に `rooms-main.ts` として保存します。

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./rooms.ts";

const app = await createApp();
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env rooms-main.ts
```

```sh [Node.js]
npx tsx rooms-main.ts
```

```sh [Bun]
bun run rooms-main.ts
```

:::

Deno、Node.js、Bun には `WebSocket` クライアントが組み込まれているので、スクリプトがブラウザーの代わりを務められます。これを `rooms-client.ts` として保存します。同じ行はブラウザーのページでも動きます。

```ts
const ws = new WebSocket("ws://127.0.0.1:3000/rooms/catalog");
ws.onmessage = ({ data }) => {
  console.log("received", data);
  if (data === "hello") ws.close(1000, "Finished");
};
ws.onopen = () => ws.send("hello");
ws.onclose = ({ code, reason }) => console.log("closed", code, reason);
```

::: code-group

```sh [Deno]
deno run --allow-net rooms-client.ts
```

```sh [Node.js]
npx tsx rooms-client.ts
```

```sh [Bun]
bun run rooms-client.ts
```

:::

クライアントは次のように出力します。

```text
received {"joined":"catalog"}
received hello
closed 1000 Finished
```

サーバーのターミナルには次のように出力されます。

```text
Joined catalog
Left catalog 1000 Finished
```

アップグレードは通常の GET ルートのパイプラインを通ります。フィーチャーモジュール、コントローラー、`@Ws` メソッドのミドルウェアがその前に実行され、`@Args`、`validate()`、`@Catch` も使えます。誰が参加できるかは、これらで決めます。ハンドシェイクを拒否するには、`join` が未知のルームに対して行うように、Fetch のレスポンスを返すか `HttpError` をスローします。`Upgrade: websocket` ヘッダーのない通常の GET は、ステータス 426 を受け取ります。

```console
$ curl -i http://127.0.0.1:3000/rooms/catalog
HTTP/1.1 426 Upgrade Required
```

ブラウザーは WebSocket に CORS を適用しません。どのページからでも、ユーザーの Cookie を付けてアプリケーションへの接続を開けます。Cookie で認証するエンドポイントでは、`@Ws` メソッドのミドルウェアでリクエストの `Origin` ヘッダーを確認してください。

**イベントメソッドにはリクエストがありません。** `@WsOpen`、`@WsMessage`、`@WsClose` のメソッドに `@Middlewares`、`@Catch`、`@Args`、`@Doc` を付けると、`ChoWeb.create` は `CHO_WEB_INVALID_SOCKET` で止まります。これらは `@Ws` メソッドに付けてください。同じコードは、1 つのイベントに 2 つのメソッドがある場合と、`@Ws` メソッドのないコントローラーにイベントメソッドがある場合にも報告されます。

## 送信、クローズ、後始末 {#send-close-and-clean-up}

メソッドはテキスト、バイト列、または JSON にシリアライズできる値を返すことができ、返したものがソケットに送られます。何も返さなければ、何も送られません。`@Ws` が返したものは最初のメッセージになり、`@WsOpen` の実行前に送られます。受信メッセージとは無関係に送るには、`socket.send(data)` を呼び出します。`socket.open` は接続の状態を示し、`socket.close(1000, "Finished")` は正常なクローズを開始します。UTF-8 で 123 バイトを超える理由は、その長さに切り詰められます。これはクローズフレームに入る長さです。接続は、非同期ハンドラーも含めて、イベントを順番に処理します。

`@WsClose` は、誰が閉じたかにかかわらず、開かれたすべてのソケットについて 1 回実行されます。サブスクリプションやルームへの参加を解除するために使います。

| 閉じた側 | `code`、`reason` |
| --- | --- |
| クライアント | クライアントが指定したもの。コードを指定しなかった場合は `1005` |
| アプリケーション（`socket.close()`） | アプリケーションが指定したもの。デフォルトは `1000` で理由なし |
| スローしたイベントメソッド | `1011`、`Internal Error` |
| `app.close()`、または `serve` の `close()` | `1001`、`Going Away` |
| 接続が切断された | `1006` |
| `maxPayload` を超えるメッセージ（Node.js と Bun） | `1009` |

イベントメソッドのエラーが黙って消えることはありません。`cho:web` デバッグコンテキストが有効ならそこに、そうでなければ `console.error` で記録されます。アプリケーションのシャットダウンでは、プロバイダーを破棄する前に接続を閉じます。

## 接続なしでソケットをテストする {#test-a-socket-without-a-connection}

`app.upgrade(request)` は、アップグレードを求めるリクエストに対してルートを実行します。ルートが受け入れたアップグレード、またはそれを拒否する `Response` で解決します。`upgrade.accept` は接続（ここでは送信内容を記録するもの）を受け取り、メッセージとクローズの渡し先を返します。これを `rooms.ts` の隣に `rooms_test.ts` として保存します。

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./rooms.ts";

const upgradeRequest = (room: string) =>
  new Request("http://library/rooms/" + room, { headers: { upgrade: "websocket" } });

test("a room greets, echoes and closes", async () => {
  const app = await createApp();
  try {
    const upgrade = await app.upgrade(upgradeRequest("catalog"));
    assert.ok(!(upgrade instanceof Response)); // the route accepted

    const sent: unknown[] = [];
    const events = upgrade.accept({
      send: (data) => void sent.push(data),
      close() {},
      native: undefined,
    });
    events.message("hello");
    events.closed(1000, "Finished");
    assert.deepEqual(sent, ['{"joined":"catalog"}', "hello"]);
  } finally {
    await app.close();
  }
});

test("an unknown room refuses the upgrade", async () => {
  const app = await createApp();
  try {
    const refused = await app.upgrade(upgradeRequest("cellar"));
    assert.ok(refused instanceof Response);
    assert.equal(refused.status, 404);
    assert.deepEqual(await refused.json(), { error: "No such room" });
  } finally {
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test rooms_test.ts
```

```sh [Node.js]
npx tsx --test rooms_test.ts
```

```sh [Bun]
bun test rooms_test.ts
```

:::

どのランナーも 2 件のテストの成功を報告し、コントローラーの `Joined catalog` と `Left catalog 1000 Finished` の行を出力します。

## ホストを選ぶ {#choose-the-host}

| ホスト | エントリーポイント |
| --- | --- |
| Deno | `serve(app)` または `Deno.serve(app.handler)` |
| Node.js | `serve(app)`、または既存の HTTP サーバーの `upgrade` イベントに `nodeUpgrade(app)` を接続する |
| Bun | `serve(app)` または `Bun.serve({ ...bunOptions(app) })` |
| Cloudflare Workers | `{ fetch: app.handler }` をエクスポートする。ソケットのペアはランタイムが提供する |

ハンドラーだけを渡す `serve(app.handler)` は、Node.js と Bun では何もアップグレードしません。その場合、WebSocket クライアントは `426` を受け取ります。

組み込みルーターと Hono は、これらのルートに対応しています。Fastify リンカーは、起動時にソケットルートを `CHO_FASTIFY_NO_SOCKET` で拒否します。Node.js と Bun では、`maxPayload` のデフォルトは 1 MiB です。Node.js サーバーは、メッセージ圧縮とサブプロトコルのネゴシエーションなしでプロトコルを実装しています。Worker の対応範囲は通常の Worker の fetch ハンドラーです。Durable Object のハイバネーションは対象外です。OpenAPI の生成では、WebSocket のハンドシェイクは省かれます。[ランタイムの互換性](/ja/reference/compatibility) · [`@chojs/web/serve`](/api/web-serve) · [完全なチャットの例](https://github.com/cho-js/cho/blob/main/examples/ws-chat.ts)
