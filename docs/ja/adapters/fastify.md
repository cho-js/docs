---
description: "Node.js 上で、chō の Web アプリケーションのルートを FastifyLinker で Fastify に登録し、Fastify のプラグイン、フック、ネイティブのリスナーを使います。"
---

# Fastify で chō のルートを配信する

サービスが Fastify のプラグイン、フック、またはネイティブのサーバーに依存する場合は、Fastify を使います。`@chojs/vendor-fastify` は**アダプター**です。つまり、chō のコンパイル済みルートを Fastify アプリケーションに登録するリンカー、[`FastifyLinker`](/api/vendor-fastify#symbol-FastifyLinker) を提供するパッケージです。照合は Fastify が行い、HTTP サーバーも Fastify が保持します。ハンドラー、ミドルウェア、エラーハンドラー、レスポンスへの変換は chō のもののままです。

**このアダプターは Node.js でのみ動作します。** Deno、Bun、エッジランタイムでは、[組み込みルーター](/ja/adapters/cho)または [Hono](/ja/adapters/hono) を使ってください。

## インストール {#install}

このページは、[本を JSON として配信する](/ja/web/quick-start) の `app.ts` を、その Node.js プロジェクトの中で使います。

```sh
npx jsr add @chojs/vendor-fastify
npm install fastify
```

アダプターには Fastify が付いてきます。2 行目は、Fastify をあなた自身の依存関係にします。下のサンプルは、インスタンスを自分で作成するために `fastify` をインポートするので、これが必要です。

## ネイティブのリスナーを起動する {#start-the-native-listener}

`main.ts` を次の内容に置き換えます。

```ts
import Fastify from "fastify";
import { ChoWeb } from "@chojs/web";
import { FastifyLinker } from "@chojs/vendor-fastify";
import { Library } from "./app.ts";

const native = Fastify({ logger: true });
const app = await ChoWeb.create(Library, {
  prefix: "api",
  linker: new FastifyLinker(native),
});

try {
  await native.listen({ port: 3000, host: "127.0.0.1" });
} catch (error) {
  await native.close();
  await app.close();
  throw error;
}
```

```sh
npx tsx main.ts
```

Fastify のロガーは、待ち受けを開始すると JSON を 1 行出力します。2 つ目のターミナルで次を実行します。

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

すると、1 つ目のターミナルにリクエストが表示されます。ここでは短縮しています。

```text
{"level":30,…,"msg":"Server listening at http://127.0.0.1:3000"}
{"level":30,…,"reqId":"req-1","req":{"method":"GET","url":"/api/books/42",…},"msg":"incoming request"}
{"level":30,…,"reqId":"req-1","res":{"statusCode":200},"responseTime":17.5,"msg":"request completed"}
```

配信には `serve(app)` ではなく、Fastify 自身の `listen` を使います。サーバーを保持しているのは Fastify です。シャットダウンでは、実行中のリクエストがなくなるように先に `native` を閉じ、その後で `app` を閉じます。chō は、Fastify がボディをパースしない Fastify プラグインの中にルートを登録します。そのため、リクエストボディは手つかずのまま `ctx.req` に届きます。

## Fastify のオプション、プラグイン、フックを使う {#using-fastify-options-plugins-and-hooks}

Fastify のプラグインとフックは、Fastify のリクエストとリプライ向けに書かれています。置く場所は 2 つあります。

- **すべてのルートに適用する。** リンカーに渡す前に、`native` でプラグインとフックを設定します。not-found ハンドラーとエラーハンドラーもそこで設定します。
- **1 つのフィーチャーモジュール、コントローラー、またはメソッドに適用する。** フックを [`fromFastify`](/api/vendor-fastify#symbol-fromFastify) でラップし、その結果を [`@Middlewares`](/api/web#symbol-Middlewares) に渡します。フックは、プリハンドラーでのチェックのような、ハンドラーの前のステップです。ハンドラーのレスポンスは変更できません。それが必要な場合や、フックではないプラグイン（`@fastify/cors`、`@fastify/helmet`）の場合は、プラグインを `native` に登録してください。

ハンドラー、ミドルウェア、エラーハンドラーは、Fastify のリクエストから作られた標準の `Request` を持つ [`ChoWebContext`](/api/web#symbol-ChoWebContext) を受け取ります。Fastify のリクエストとリプライは、その `native` プロパティです。`request.ip` のように Fastify にしかできないことには、`ctx.native` を [`FastifyNative`](/api/vendor-fastify#symbol-FastifyNative) に絞り込んで使います。それを使うハンドラーは、このアダプターでしか動作しません。chō のルートのボディは `ctx.req` から読み取ってください。`request.body` は設定されません。

`@chojs/vendor-cho` のミドルウェアは通常の chō ミドルウェアであり、このアダプターでもラッパーなしで `@Middlewares` を通して動作します。[組み込みミドルウェア（`@chojs/vendor-cho`）](/ja/adapters/middlewares)

## リクエストフックを適合させる {#adapt-a-request-hook}

特定のメディアタイプを要求するルートでは、chō がボディを読む前にフックを実行します。このサンプルは、Fastify のリクエストヘッダーを使い、Fastify のリプライオブジェクトで応答します。`ctx.native` 経由で `request.ip` を読むハンドラーと、Fastify インスタンスの not-found ハンドラーも含んでいます。完全なファイルであり、`app.ts` は使いません。`fastify-hook.ts` として保存してください。

```ts
import Fastify from "fastify";
import {
  ChoWeb, type ChoWebContext, Controller, Get, Middlewares, Module, Post,
} from "@chojs/web";
import { type FastifyNative, FastifyLinker, fromFastify } from "@chojs/vendor-fastify";

@Controller()
class Imports {
  @Middlewares(fromFastify(async (request, reply) => {
    const type = request.headers["content-type"]?.split(";")[0]?.trim();
    if (type !== "application/json") {
      return reply.code(415).send({ error: "Use application/json" });
    }
  }))
  @Post("imports")
  create() { return { accepted: true }; }

  @Get("ip")
  ip(ctx: ChoWebContext) {
    return { ip: (ctx.native as FastifyNative).request.ip };
  }
}

@Module({ controllers: [Imports] })
class Library {}

const native = Fastify();
native.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: "Unknown route" }));
const app = await ChoWeb.create(Library, { linker: new FastifyLinker(native) });

const send = async (method: "GET" | "POST", url: string, type?: string) => {
  const result = type
    ? await native.inject({ method, url, headers: { "content-type": type }, payload: "{}" })
    : await native.inject({ method, url });
  console.log(method, url, type ?? "", "->", result.statusCode, result.body);
};
await send("POST", "/imports", "text/plain");
await send("POST", "/imports", "application/json");
await send("GET", "/ip");
await send("GET", "/nowhere");

const response = await app.handler(new Request("http://library/ip"));
console.log("app.handler ->", response.status, await response.text());

await native.close();
await app.close();
```

```sh
npx tsx fastify-hook.ts
```

```text
POST /imports text/plain -> 415 {"error":"Use application/json"}
POST /imports application/json -> 200 {"accepted":true}
GET /ip  -> 200 {"ip":"127.0.0.1"}
GET /nowhere  -> 404 {"error":"Unknown route"}
app.handler -> 200 {"ip":"127.0.0.1"}
```

`text/plain` のリクエストは、`create` が呼び出されることなく `415` を受け取りました。JSON のリクエストはコントローラーに届きました。ほかのルーターでも実行したいチェックは、代わりに chō のミドルウェアで `ctx.req.headers` を読み取ります。

| フックの中で | 起こること |
| --- | --- |
| Promise が解決される、または `done()` を呼び出す | chō のチェーンの残りが実行されます |
| `reply.send()`、`reply.redirect()` | フックが応答しました。チェーンの残りは実行されません。その周りの chō ミドルウェアはステータスとヘッダーを参照できますが、変更はできません |
| スローする、拒否する、または `done(error)` を呼び出す | エラーは chō のエラーハンドラーに渡り、その後 Fastify のエラーハンドラーに渡ります |

## ソケットなしでテストする {#test-without-a-socket}

上のサンプルは、ポートを使わずにリクエストを送る 2 つの方法を両方使っています。

- `native.inject({ method, url })` は Fastify 自身のインターフェースで、Fastify の結果オブジェクトを返します。
- `app.handler(new Request(…))` は、ほかのリンカーと同じく Fetch のオブジェクトを受け取って返します。このアダプターでは、これも `inject` を通ります。

どちらも、リクエストボディとレスポンスボディを丸ごと読み込みます。`@Sse` ストリームは終了するまで収集されるため、この方法でテストできるのは有限のストリームだけです。ダウンロード、開いたままのイベントストリーム、クライアントの切断を検証するには、ネイティブのリスナーを使ってください。アプリケーションごとに、専用のリンカーと Fastify インスタンスを用意します。

## インスタンスの準備が完了する前に登録する {#register-before-the-instance-becomes-ready}

Fastify は、準備が完了した時点でルートを登録します。`listen()`、`ready()`、`inject()`、そして `app.handler` の最初の呼び出しのときです。ネイティブのプラグインとフックの登録、および `openApi`、`devRoutes`、`app.mount` の呼び出しは、その時点より前に行ってください。それ以降は、`app.mount` が `CHO_FASTIFY_MOUNT_TOO_LATE` をスローします。

## 組み込みルーターと異なる動作 {#behavior-that-differs-from-the-built-in-router}

| 項目 | Fastify の場合 |
| --- | --- |
| 照合の順序 | 宣言の位置にかかわらず、静的パスがパラメーターより優先されます。`featured` が `:id` より優先されます |
| パスパラメーター | Fastify がデコードします。デコードできないパスには `400` を返します |
| 一致しないリクエスト | Fastify の not-found ハンドラーが応答します |
| `@Catch` も `onError` もないエラー | Fastify のエラーハンドラーに渡ります。`500` を返し、ロガーが有効であればログに記録します |
| クライアントの切断 | レスポンスの送信前に接続が閉じると、`ctx.req.signal` が中断されます |
| WebSocket | 対応していません。`@Ws` ルートは、アプリケーションの作成時に拒否されます。[WebSocket エンドポイントを追加する](/ja/web/websockets) |

## エラー {#errors}

いずれも、安定した `code` を持つ `ChoError` です。[`isChoError`](/api/core#symbol-isChoError) で判定します。

| コード | スローされる条件 | 場所 |
| --- | --- | --- |
| `CHO_FASTIFY_ALREADY_LINKED` | 1 つの `FastifyLinker` を 2 回目の `ChoWeb.create` に渡した | 作成時 |
| `CHO_FASTIFY_NO_SOCKET` | アプリケーションに `@Ws` ルートがある | 作成時 |
| `CHO_FASTIFY_MOUNT_TOO_LATE` | Fastify の準備が完了した後でルートをマウントした | `app.mount` から |
| `CHO_FASTIFY_WRONG_ADAPTER` | `fromFastify` で作ったミドルウェアが、別のリンカーで作成したアプリケーションで実行された | リクエスト中。ルートのエラーハンドラーに渡ります |
| `CHO_FASTIFY_HOOK_FAILED` | フックがエラー値なしでスローまたは拒否した | リクエスト中。ルートのエラーハンドラーに渡ります |

フック自身が渡したエラーは、そのまま引き渡されます。すべてのルールは [Fastify アダプターの仕様](https://github.com/cho-js/cho/blob/main/vendor/fastify/specs.md)にあります。
