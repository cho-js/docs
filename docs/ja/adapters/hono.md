---
description: "chō の Web アプリケーションのルートを HonoLinker で Hono に登録し、Hono のミドルウェアを使い、ハンドラーから Hono のコンテキストにアクセスします。"
---

# Hono で chō のルートを配信する

[`HonoLinker`](/api/vendor-hono#symbol-HonoLinker) は、chō アプリケーションのコンパイル済みルートを [Hono](https://hono.dev) アプリケーションに登録します。`@chojs/vendor-hono` は**アダプター**、つまりこのリンカーを提供するパッケージです。照合は Hono が行い、コントローラーからは Hono のミドルウェアとネイティブのコンテキストが使えるようになります。ハンドラー、ミドルウェア、エラーハンドラー、レスポンスへの変換は chō のもののままなので、[本を JSON として配信する](/ja/web/quick-start) のコントローラーは変更なしで動作します。

## インストールして実行する {#install-and-run}

このセクションは、[本を JSON として配信する](/ja/web/quick-start) の `app.ts` をもとにしています。アダプターを追加します。

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-hono
```

```sh [Node.js]
npx jsr add @chojs/vendor-hono
```

```sh [Bun]
bunx jsr add @chojs/vendor-hono
```

:::

アダプターには Hono が付いてきます。このページの後半のサンプルのように、`hono` から直接インポートするファイルでは、プロジェクト自身の依存関係に Hono が必要です。

::: code-group

```sh [Deno]
deno add npm:hono
```

```sh [Node.js]
npm install hono
```

```sh [Bun]
bun add hono
```

:::

`main.ts` を次の内容に置き換えます。

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library on Hono, http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

コントローラーは、これまでどおりパスパラメーターを受け取ります。`app.linked.instance` は Hono アプリケーションです。1 つのリンカーが配信するアプリケーションは 1 つです。`ChoWeb.create` ごとに新しい `HonoLinker` を作成してください。

## Hono のミドルウェアを使う {#using-hono-middlewares}

Hono のミドルウェア（`cors()`、`basicAuth()`、`etag()` など）は、Hono のコンテキスト向けに書かれています。置く場所は 2 つあります。

- **一致しないものも含め、すべてのリクエストに適用する。** ミドルウェアを Hono アプリケーションに追加し、そのアプリケーションをリンカーに渡します。ルートはその後に登録されるため、ミドルウェアは各ルートをラップします。また、CORS のプリフライトリクエストのように、どのルートにも一致しないものにも応答します。`notFound` ハンドラーも同じ Hono アプリケーションに設定します。
- **1 つのフィーチャーモジュール、コントローラー、またはメソッドに適用する。** ミドルウェアを [`fromHono`](/api/vendor-hono#symbol-fromHono) でラップし、その結果を [`@Middlewares`](/api/web#symbol-Middlewares) に渡します。chō のミドルウェアの中のその位置で実行され、Hono 自身のコンテキストを受け取ります。

このサンプルは両方を使います。`@chojs/web`、`@chojs/vendor-hono`、`hono` を必要とする完全なファイルで、`app.ts` は使いません。`hono-middleware.ts` として保存してください。

```ts
import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { cors } from "hono/cors";
import { etag } from "hono/etag";
import { ChoWeb, Controller, Get, Middlewares, Module } from "@chojs/web";
import { fromHono, HonoLinker } from "@chojs/vendor-hono";

@Middlewares(fromHono(basicAuth({ username: "desk", password: "s3cret" })))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(fromHono(etag()))
  @Get("report")
  report() { return { open: 3 }; }
}

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }
}

@Module({ controllers: [Loans, Books] })
class Library {}

const hono = new Hono();
hono.use(cors({ origin: "https://catalog.example" })); // every request, matched or not
hono.notFound((c) => c.json({ error: "Unknown route" }, 404));

const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });

const show = async (label: string, request: Request, ...headers: string[]) => {
  const response = await app.handler(request);
  const seen = headers.map((name) => name + "=" + response.headers.get(name));
  console.log(label, "->", response.status, await response.text(), seen.join(" "));
};
const origin = { origin: "https://catalog.example" };
const desk = { authorization: "Basic " + btoa("desk:s3cret") };

await show("books", new Request("http://library/books/featured", { headers: origin }), "access-control-allow-origin");
await show("missing", new Request("http://library/nowhere", { headers: origin }), "access-control-allow-origin");
await show("preflight", new Request("http://library/loans/report", {
  method: "OPTIONS",
  headers: { ...origin, "access-control-request-method": "GET" },
}), "access-control-allow-origin");
await show("no password", new Request("http://library/loans/report"), "www-authenticate");
await show("desk", new Request("http://library/loans/report", { headers: desk }), "etag");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-middleware.ts
```

```sh [Node.js]
npx tsx hono-middleware.ts
```

```sh [Bun]
bun run hono-middleware.ts
```

:::

```text
books -> 200 ["42"] access-control-allow-origin=https://catalog.example
missing -> 404 {"error":"Unknown route"} access-control-allow-origin=https://catalog.example
preflight -> 204  access-control-allow-origin=https://catalog.example
no password -> 401 Unauthorized www-authenticate=Basic realm="Secure Area"
desk -> 200 {"open":3} etag="bf527e2eff1c874d6a34cb96dedb6632a025ce4f"
```

Hono アプリケーションに追加した `cors` は、一致したルート、未知のパス、プリフライトリクエストのすべてに適用されました。`basicAuth` が保護したのは `Loans` だけ、`etag` が適用されたのは `report` だけです。

`fromHono` でラップしたミドルウェアの中では、次のようになります。

| Hono のミドルウェアの中で | 起こること |
| --- | --- |
| `await next()` | chō のチェーンの残りが実行され、`c.res` がそのレスポンスになります |
| `c.res` の変更、または `c.header()` | Hono と同じく、レスポンスを変更します |
| `Response` を返す | リクエストに応答します |
| `HTTPException` をスローする | Hono と同じく、その例外のレスポンスで応答します |
| それ以外のものをスローする | エラーは chō のエラーハンドラー（`@Catch`、`onError`）に渡ります |

`bodyLimit` や `timeout` などの `@chojs/vendor-cho` のミドルウェアは通常の chō ミドルウェアであり、このアダプターでもラッパーなしで `@Middlewares` を通して動作します。[組み込みミドルウェア（`@chojs/vendor-cho`）](/ja/adapters/middlewares)

## ネイティブのバインディングを使う {#use-native-bindings}

`ctx.native` には Hono の `Context` が入っています。ホストが提供する場合は、その `env` プロパティも含まれます。それを使うハンドラーは、このアダプターでしか動作しません。標準のリクエストだけで足りるコントローラーは `ctx.req` を使えば、移植性を保てます。一致しないリクエストは Hono で設定し、ルートの失敗は [chō のエラーハンドラー](/ja/web/error-handling)で処理してください。

### Worker のバインディングを転送する {#forward-worker-bindings}

Cloudflare Worker では、バインディングは `fetch` の第 2 引数として届きます。このエントリーポイントは `BRANCH` バインディングを受け取り、各リクエストのバインディングを Hono に転送し、コンパイル済みのルートを Worker インスタンス内に保持します。`worker.ts` として保存してください。

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Bindings = { BRANCH: string };

@Controller()
class Branch {
  @Get("branch")
  current(ctx: ChoWebContext) {
    const native = ctx.native as Context<{ Bindings: Bindings }>;
    return { branch: native.env.BRANCH };
  }
}

@Module({ controllers: [Branch] })
class Library {}

const router = new Hono();
const ready = ChoWeb.create(Library, { linker: new HonoLinker(router) });

export default {
  async fetch(request: Request, env: Bindings) {
    await ready;
    return router.fetch(request, env);
  },
};
```

Worker に `BRANCH=central` を設定すると、`GET /branch` は `{"branch":"central"}` を返します。ミドルウェアが `waitUntil` を必要とする場合は、Worker の実行コンテキストも `router.fetch` の第 3 引数として転送してください。

どちらのルーターでも、ファクトリーやコントローラーのコードは `cloudflare:workers` から `env` と `waitUntil` をインポートすることもできます。サービスが Hono のコンテキストとは無関係にバインディングを必要とする場合は、こちらを使ってください。[Cloudflare Workers で HTTP アプリケーションを提供する](/ja/guide/cloudflare-workers#connect-a-binding-to-a-provider)

## Hono の変数を chō のハンドラーに渡す {#pass-a-hono-variable-to-a-cho-handler}

Hono のミドルウェアがすでにリクエスト ID を割り当てている場合は、コントローラーの中で Hono のコンテキストからそれを読み取ります。`HonoLinker` は素の `Hono` アプリケーションを受け取るので、変数はコンテキストの型に宣言し、その型を 2 か所で使います。ミドルウェアのコンテキスト引数と、コントローラーのキャストです。次の完全なファイルを `hono-variable.ts` として保存してください。

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Env = { Variables: { requestId: string } };

@Controller()
class Diagnostics {
  @Get("trace")
  trace(ctx: ChoWebContext) {
    const native = ctx.native as Context<Env>;
    return { id: native.get("requestId") };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const hono = new Hono();
hono.use(async (c: Context<Env>, next) => {
  c.set("requestId", crypto.randomUUID());
  await next();
});
const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });
const first = await app.handler(new Request("http://library/trace"));
const second = await app.handler(new Request("http://library/trace"));
const a = await first.json(), b = await second.json();
console.log(first.status, typeof a.id, a.id.length, a.id !== b.id ? "distinct" : "same");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-variable.ts
```

```sh [Node.js]
npx tsx hono-variable.ts
```

```sh [Bun]
bun run hono-variable.ts
```

:::

```text
200 string 36 distinct
```

ミドルウェアは Hono のコンテキストごとに変数を割り当てるため、2 つのリクエストは異なる ID を受け取りました。chō のミドルウェアがルーターをまたいで共有する値には、`ctx.state` を使ってください。[リクエストコンテキストを読む](/ja/web/context)

## 組み込みルーターと異なる動作 {#behavior-that-differs-from-the-built-in-router}

| 項目 | Hono の場合 |
| --- | --- |
| 照合の順序 | 組み込みルーターと同じく宣言順です。`@Get("featured")` を `@Get(":id")` より前に宣言してください |
| パスパラメーター | Hono がデコードします。不正なエンコードは送信されたまま渡されます。`GET /books/%` ではハンドラーに `"%"` が渡ります。組み込みルーターと Fastify は、これに `400` を返します。[パーセントエンコードされたパスパラメーター](/ja/web/routing#percent-encoded-path-parameters) |
| 一致しないリクエスト | Hono の `notFound` が応答します |
| `@Catch` も `onError` もないエラー | Hono のエラーハンドラーに渡ります。エラーハンドラーはそれをログに記録し、`500` を返します |
| `app.mount`、`openApi`、`devRoutes` | Hono アプリケーションが最初のリクエストに応答するまで受け付けます。それ以降は、Hono が独自のエラーをスローします。配信を始める前にマウントしてください |
| WebSocket | `@Ws` ルートは Hono の `GET` ルートであり、接続のアップグレードは chō が行います。ほかのリンカーと同じく `serve(app)` で配信します |
| ランタイム | Deno、Node.js、Bun、エッジランタイム。組み込みルーターに必要な `URLPattern` のないホストでは、こちらを選びます |

## エラー {#errors}

いずれも、安定した `code` を持つ `ChoError` です。[`isChoError`](/api/core#symbol-isChoError) で判定します。

| コード | スローされる条件 |
| --- | --- |
| `CHO_HONO_ALREADY_LINKED` | 1 つの `HonoLinker` を 2 回目の `ChoWeb.create` に渡した場合。その Hono アプリケーションは、すでに 1 回目のルートを保持しています。作成時にスローされます |
| `CHO_HONO_WRONG_ADAPTER` | `fromHono` で作ったミドルウェアが、別のリンカーで作成したアプリケーションで実行された場合。リクエストは失敗し、ルートのエラーハンドラーに渡ります |

照合、ミドルウェア、ネイティブのコンテキストに関するすべてのルールは、[Hono アダプターの仕様](https://github.com/cho-js/cho/blob/main/vendor/hono/specs.md)にあります。
