---
description: "@chojs/vendor-cho の 10 個のミドルウェア。cors や bodyLimit から bearerAuth、compress まで、オプション、スコープ、エラーコードを説明します。"
---

# 組み込みミドルウェア（`@chojs/vendor-cho`）

`@chojs/vendor-cho` は、HTTP ライブラリに付属するようなミドルウェアを、標準の `Request` と `Response` に対して書いた形で提供します。いずれも、chō のミドルウェア `(ctx, next)` を返す関数です。

| ミドルウェア | 用途 |
| --- | --- |
| [`cors`](#cors) | ブラウザーからのクロスオリジンリクエスト |
| [`bodyLimit`](#bodylimit) | 一定のサイズを超えるリクエストボディの拒否 |
| [`secureHeaders`](#secureheaders) | ブラウザーがサイトを保護するために使うレスポンスヘッダー |
| [`logger`](#logger) | リクエストごとに 1 行のログ |
| [`timeout`](#timeout) | 時間がかかりすぎるリクエストへの応答 |
| [`requestId`](#requestid) | ログで追跡するための、リクエストごとの ID |
| [`etag`](#etag) | `ETag` と `304 Not Modified` |
| [`basicAuth`](#basicauth) | HTTP Basic 認証による、名前とパスワード |
| [`bearerAuth`](#bearerauth) | `Authorization: Bearer` で送るトークン |
| [`compress`](#compress) | レスポンスボディの圧縮 |

## インストール {#install}

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-cho
```

```sh [Node.js]
npx jsr add @chojs/vendor-cho
```

```sh [Bun]
bunx jsr add @chojs/vendor-cho
```

:::

## スコープと順序を決める {#scope-and-order}

このパッケージのミドルウェアは、次の 2 か所のどちらかに置きます。

| スコープ | 場所 | 実行される対象 | 使えるルーター |
| --- | --- | --- | --- |
| **ルーターのミドルウェア** | `new ChoLinker({ middlewares: [...] })` | すべてのリクエスト。どのルートにも一致しないものも含みます | 組み込みルーター |
| **ルートのミドルウェア** | フィーチャーモジュール、コントローラー、またはメソッドに付けた [`@Middlewares`](/api/web#symbol-Middlewares) | それらのルートに一致するリクエスト | 組み込みルーター、Hono、Fastify |

これらは通常の chō ミドルウェアなので、[Hono](/ja/adapters/hono) と [Fastify](/ja/adapters/fastify) では `@Middlewares` で宣言すれば動作します。これらのルーターですべてのリクエストに適用するには、ルーター自身のミドルウェアやプラグインを使ってください。ルートのスコープについては [ルートの前後でミドルウェアを実行する](/ja/web/middlewares) で説明しています。

リストの最初のミドルウェアが最も外側になります。このサンプルは、ルーターに 5 つ、コントローラーに 1 つ置きます。`@chojs/web` と `@chojs/vendor-cho` を必要とする完全なファイルで、チュートリアルの `app.ts` は使いません。`vendor.ts` として保存してください。

```ts
import {
  Args, Body, ChoLinker, ChoWeb, type ChoWebContext, Controller, Get, isChoError, Middlewares,
  Module, Post,
} from "@chojs/web";
import {
  basicAuth, bearerAuth, bodyLimit, cors, logger, REQUEST_ID, requestId, secureHeaders,
} from "@chojs/vendor-cho";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured(ctx: ChoWebContext) {
    return { id: "42", request: ctx.state.get(REQUEST_ID) };
  }

  @Post("")
  @Args(Body("title"))
  create(title: unknown) { return { title }; }
}

@Middlewares(bearerAuth({ token: "desk-token" })) // these routes only
@Controller({ route: "loans" })
class Loans {
  @Get("")
  list() { return []; }
}

@Module({ controllers: [Books, Loans] })
class Library {}

const app = await ChoWeb.create(Library, {
  linker: new ChoLinker({
    middlewares: [ // every request, in this order: the first is the outermost
      logger({ format: ({ method, path, status }) => `log: ${method} ${path} ${status}` }),
      requestId(),
      cors({ origin: "https://catalog.example" }),
      secureHeaders(),
      bodyLimit({ maxSize: 64 }),
    ],
  }),
});

const send = async (label: string, request: Request, ...headers: string[]) => {
  const response = await app.handler(request);
  const seen = headers.map((name) => name + "=" + response.headers.get(name));
  console.log(label, "->", response.status, await response.text(), seen.join(" "));
};
const origin = { origin: "https://catalog.example" };

await send("preflight", new Request("http://library/no/such/path", {
  method: "OPTIONS",
  headers: { ...origin, "access-control-request-method": "POST" },
}), "access-control-allow-origin", "access-control-allow-methods");
await send("read", new Request("http://library/books/featured", {
  headers: { ...origin, "x-request-id": "desk-7" },
}), "x-request-id", "access-control-allow-origin", "x-frame-options", "vary");
const large = JSON.stringify({ title: "A".repeat(100) });
await send("large", new Request("http://library/books", {
  method: "POST",
  headers: { "content-length": String(large.length) },
  body: large,
}));
await send("no token", new Request("http://library/loans"), "www-authenticate");
await send("token", new Request("http://library/loans", {
  headers: { authorization: "Bearer desk-token" },
}));

for (const make of [() => cors({ credentials: true }), () => basicAuth({ username: "desk", password: "" })]) {
  try {
    make();
  } catch (error) {
    if (!isChoError(error)) throw error;
    console.log(error.code + ": " + error.message);
  }
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env vendor.ts
```

```sh [Node.js]
npx tsx vendor.ts
```

```sh [Bun]
bun run vendor.ts
```

:::

```text
log: OPTIONS /no/such/path 204
preflight -> 204  access-control-allow-origin=https://catalog.example access-control-allow-methods=GET, HEAD, PUT, POST, DELETE, PATCH
log: GET /books/featured 200
read -> 200 {"id":"42","request":"desk-7"} x-request-id=desk-7 access-control-allow-origin=https://catalog.example x-frame-options=SAMEORIGIN vary=Origin
log: POST /books 413
large -> 413 Payload Too Large 
log: GET /loans 401
no token -> 401 Unauthorized www-authenticate=Bearer
log: GET /loans 200
token -> 200 [] 
CHO_VENDOR_INVALID_OPTION: cors(): credentials needs an origin that is not "*": list the origins that may send credentials, or give a function
CHO_VENDOR_INVALID_OPTION: basicAuth(): the username and the password must not be empty
```

各行が示していること:

- **`preflight`**: ルーターに置いた `cors` が、どのルートも宣言していないパスへの `OPTIONS` リクエストに応答しました。最初に置いた `logger` は、それを記録しています。
- **`read`**: `requestId` はクライアントが送った ID を保持し、ハンドラーはそれを `ctx.state` から読み取りました。レスポンスには `cors` と `secureHeaders` のヘッダーが付いています。
- **`large`**: `bodyLimit` は、ハンドラーが実行される前に 112 バイトのボディを拒否しました。
- **`no token`** と **`token`**: `bearerAuth` が保護しているのは `Loans` コントローラーだけです。
- 最後の 2 行はオプションの誤りで、ミドルウェアの作成時にスローされます。

ルーターのミドルウェアが `ctx.state` に入れたもの、たとえばリクエスト ID や認証済みのユーザーは、ルートのミドルウェアとハンドラーから参照できます。

## `cors` {#cors}

Cross-Origin Resource Sharing は、別のオリジンのページがブラウザーからアプリケーションを呼び出せるようにします。

```ts
cors({
  origin: ["https://example.com", "https://admin.example.com"],
  credentials: true,
  maxAge: 600,
});
```

| オプション | デフォルト | 用途 |
| --- | --- | --- |
| `origin` | `"*"` | 許可するオリジン。`"*"`、文字列、リスト、または `true` を返す関数 `(origin, ctx)`（`async` でもかまいません） |
| `methods` | `GET`、`HEAD`、`PUT`、`POST`、`DELETE`、`PATCH` | クロスオリジンリクエストが使えるメソッド |
| `allowedHeaders` | プリフライトリクエストが要求するヘッダー | クロスオリジンリクエストが送信できるリクエストヘッダー |
| `exposedHeaders` | なし | スクリプトが読み取れるレスポンスヘッダー |
| `credentials` | `false` | Cookie や認証情報付きでリクエストを送信できるかどうか。`"*"` ではない `origin` が必要です |
| `maxAge` | 送信しない | ブラウザーがプリフライトへの応答を保持できる時間（秒） |

動作は次のとおりです。

- **プリフライトリクエスト**（`Access-Control-Request-Method` 付きの `OPTIONS` リクエスト）には、ミドルウェア自身が `204` で応答します。ハンドラーは実行されません。
- **それ以外のリクエスト**は通常どおり実行され、そのレスポンスに CORS ヘッダーが追加されます。
- `Origin` ヘッダーのないリクエストは実行され、CORS ヘッダーは付きません。許可されていないオリジンからのリクエストも実行され、同じく CORS ヘッダーは付きません。レスポンスをページに渡すことを拒否するのはブラウザーです。
- **`credentials: true` には、`"*"` ではない `origin` が必要です。** サンプルが示すとおり、`cors({ credentials: true })` はミドルウェアの作成時に `CHO_VENDOR_INVALID_OPTION` をスローします。ブラウザーは認証情報付きの `*` を拒否します。その代わりにすべてのリクエストのオリジンをそのまま返すと、どのサイトでもユーザーの Cookie を使って応答を読み取れてしまいます。オリジンを列挙するか、関数を渡してください。
- `origin` が `"*"` でない場合は常に、`Vary: Origin` がすべてのレスポンスに追加されます。`Origin` ヘッダーのないリクエストへのレスポンスも含みます。これにより、キャッシュは応答を区別して保持します。

**ルーターに置いてください。** ブラウザーは、実際のリクエストのパスに、メソッド `OPTIONS` でプリフライトリクエストを送ります。ルートのミドルウェアは、ルートに一致するリクエストでしか実行されません。そのため、ルートに置くと、[`@Options`](/api/web#symbol-Options) ルートが存在する場所でしかプリフライトリクエストに応答しません。ルーターに置けば、すべてのパスで応答します。

## `bodyLimit` {#bodylimit}

ボディが上限より大きいリクエストを、`413 Payload Too Large` で拒否します。標準の `Request` を使うサーバーには、独自の上限がありません。これがなければ、ボディを読むハンドラーはボディをすべて読み込みます。

```ts
bodyLimit({ maxSize: 1024 * 1024 }); // 1 MB
```

| オプション | デフォルト | 用途 |
| --- | --- | --- |
| `maxSize` | 必須 | ボディの最大サイズ（バイト） |
| `onExceeded` | `413`、`Payload Too Large` | 代わりに応答する関数 `(ctx)` |

- サイズを宣言していて（`Content-Length`）、それが上限を超えるリクエストは、ただちに拒否されます。何も読み込まれません。
- サイズを宣言していないリクエスト（チャンク形式のボディ）は、読み込みながらカウントされます。上限を超えると、ハンドラーでの読み込みが、コード `CHO_VENDOR_BODY_TOO_LARGE` の `ChoError` で失敗します。チェーンの残りがそのエラーをどう扱っても、リクエストには `413` が返ります。
- アップロードのように、1 つのハンドラーだけ上限を大きくするには、`@Middlewares` で指定します。[マルチパートのファイルアップロードを受け付ける](/ja/recipes/uploads)

## `secureHeaders` {#secureheaders}

ブラウザーがサイトを保護するために使うレスポンスヘッダーを追加します。

```ts
secureHeaders({
  "content-security-policy": "default-src 'self'",
  "x-frame-options": "DENY",
  "strict-transport-security": false, // leave this default out
});
```

| ヘッダー | デフォルト |
| --- | --- |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Origin-Agent-Cluster` | `?1` |
| `Referrer-Policy` | `no-referrer` |
| `Strict-Transport-Security` | `max-age=15552000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `X-DNS-Prefetch-Control` | `off` |
| `X-Download-Options` | `noopen` |
| `X-Frame-Options` | `SAMEORIGIN` |
| `X-Permitted-Cross-Domain-Policies` | `none` |
| `X-XSS-Protection` | `0` |

オプションは、ヘッダー名をキーにして指定します。文字列はそのヘッダー（デフォルトのもの、またはそれ以外のもの）を設定し、`false` はデフォルトのヘッダーを外します。レスポンスにすでにあるヘッダーは、そのまま残ります。デフォルトでは `Content-Security-Policy` は付きません。

## `logger` {#logger}

リクエストが完了したときに、リクエストごとに 1 行を出力します: `GET /books/42 200 3ms`。クエリ文字列は含まれません。失敗したリクエストも記録され（`GET /books/42 failed 3ms`）、そのエラーはそのまま先へ伝わります。

```ts
logger({
  log: (line) => log.info(line), // default: console.log
  format: ({ method, path, status, ms }) =>
    JSON.stringify({ method, path, status, ms }),
});
```

`format` は、`method`、`path`、`status`（リクエストが失敗した場合は `undefined`）、`ms`、`error`、およびコンテキストを受け取ります。

## `timeout` {#timeout}

チェーンの残りが上限より長くかかった場合に、`504 Gateway Timeout` を返します。

```ts
timeout({ ms: 5000 });
```

| オプション | デフォルト | 用途 |
| --- | --- | --- |
| `ms` | 必須 | 上限（ミリ秒） |
| `onTimeout` | `504`、`Gateway Timeout` | 代わりに応答する関数 `(ctx)` |

リクエストには上限の時点で応答しますが、実行中だった処理は停止されません。JavaScript にはそれを止める手段がありません。その結果、またはエラーは破棄されます。

## `requestId` {#requestid}

すべてのリクエストに ID を付けます。リクエストに付いてきた ID（`x-request-id` ヘッダー）が短く安全な文字列であれば、それを使います。条件は、英字、数字、`_ - . = + / :` で 255 文字までです。そうでなければ、新しい UUID になります。ID は `ctx.state` に保持され、レスポンスにも付けて返されます。

```ts
import { REQUEST_ID, requestId } from "@chojs/vendor-cho";

requestId(); // or requestId({ header: "x-trace-id", generate: (ctx) => … })

// later, in a middleware or a handler
ctx.state.get(REQUEST_ID);
```

## `etag` {#etag}

各レスポンスにボディのハッシュをタグとして付け（`ETag`）、すでにそのタグを持っているリクエスト（`If-None-Match`）には、ボディなしの `304 Not Modified` を返します。

```ts
etag(); // or etag({ weak: true })
```

- `200` で応答した `GET` と `HEAD` のリクエストに適用されます。
- ハッシュを計算するために、ボディを丸ごと読み込みます。ストリーミングするルートには付けないでください。
- Server-Sent Events のストリーム（[`@Sse`](/api/web#symbol-Sse) ハンドラー）は、そのまま通します。ボディは読み込みません。
- すでに `ETag` があるレスポンスは、それを保持します。

## `basicAuth` {#basicauth}

HTTP Basic 認証で、名前とパスワードを要求します。それ以外には、ブラウザーに入力を求めさせる `WWW-Authenticate` ヘッダー付きの `401` を返します。HTTPS 上でのみ使ってください。

```ts
basicAuth({ username: "ada", password: "secret" });

basicAuth({
  realm: "Admin",
  verify: async (username, password, ctx) => {
    const user = await users.login(username, password);
    if (user) ctx.state.set("user", user);
    return user !== undefined;
  },
});
```

| オプション | デフォルト | 用途 |
| --- | --- | --- |
| `username`、`password` | `verify` がない場合は必須 | 受け入れる唯一のユーザー。比較は定数時間で行われます |
| `verify` | なし | この組の代わりに、受け入れるかどうかを返す関数 `(username, password, ctx)`。`async` でもかまいません |
| `realm` | `Secure Area` | チャレンジ `WWW-Authenticate: Basic realm="…"` に入る名前。ブラウザーが入力ダイアログに表示します |

**`username` または `password` が空の場合は**、サンプルの最後の行が示すとおり、ミドルウェアの作成時に `CHO_VENDOR_INVALID_OPTION` をスローします。パスワードを `env("ADMIN_PASSWORD") ?? ""` で読み取っていて環境変数が未設定の場合に、こうなります。アプリケーションは起動時に停止し、空のパスワードのまま配信することはありません。

## `bearerAuth` {#bearerauth}

`Authorization: Bearer <token>` として送られるトークンを要求します。このヘッダーのないリクエストには、`WWW-Authenticate: Bearer` 付きの `401` を返します。受け入れられないトークンを持つリクエストには、`error="invalid_token"` 付きの `401` を返します。

```ts
bearerAuth({ token: "s3cret" }); // or a list of tokens

bearerAuth({
  verify: async (token, ctx) => {
    const claims = await tokens.verify(token); // a JWT, say
    if (claims) ctx.state.set("claims", claims);
    return claims !== undefined;
  },
});
```

## `compress` {#compress}

受け入れ可能なクライアントに対して、レスポンスボディを `gzip` または `deflate` で圧縮します。

```ts
compress(); // or compress({ threshold: 4096 })
```

- レスポンスを圧縮できるのは、ボディがテキスト系の型（テキスト、JSON、XML、JavaScript、SVG）であり、まだ圧縮されておらず、`Cache-Control: no-transform` を指定しておらず、`threshold`（デフォルトは 1024 バイト）より小さい長さを宣言していない場合です。
- この判定では、メディアタイプのパラメーターは無視されます。`application/ld+json; charset=utf-8` は対象になります。
- **ボディの一部分は決して圧縮されません。** `206` レスポンス、または `Content-Range` ヘッダー付きのレスポンスは、そのまま通します。
- Server-Sent Events のストリーム（`@Sse` ハンドラー）は決して圧縮されません。イベントは届いたそのままの形で送り出されます。
- **`Vary: Accept-Encoding` は、圧縮可能なすべてのレスポンスに追加されます。** 圧縮なしで受け取るクライアントの場合も同じです。これにより、キャッシュは 2 つを区別して保持します。
- **強い `ETag` が弱い `ETag` になるのは、ボディが圧縮された場合だけです。** 圧縮されていないレスポンスは、タグをそのまま保持します。
- ボディはストリームとして圧縮されるため、ストリーミングされるレスポンスはストリーミングのままです。
- 標準の `CompressionStream` を使います。これがないランタイムでは、ミドルウェアは何も変更しません。Brotli には対応していません。

## エラー {#errors}

| コード | スローされる条件 | 場所 |
| --- | --- | --- |
| `CHO_VENDOR_INVALID_OPTION` | ミドルウェアのオプションが誤っている: `cors({ credentials: true })`、`basicAuth` の空のパスワード、バイト数として整数でない `maxSize` | ミドルウェアの作成時。つまり、アプリケーションが配信を始める前 |
| `CHO_VENDOR_BODY_TOO_LARGE` | 長さを宣言していないボディが `bodyLimit` の上限を超えた | ボディを読み込むハンドラーの中。ミドルウェアが `413` を返します |

どちらも `ChoError` です。コードは [`isChoError`](/api/core#symbol-isChoError) で判定します。リクエストを拒否するミドルウェアは `Response`（`401`、`413`、`504`）を返します。何もスローされず、エラーハンドラーも呼び出されません。

各ミドルウェアのすべてのルールは、[`@chojs/vendor-cho` の仕様](https://github.com/cho-js/cho/blob/main/vendor/cho/specs.md)にあります。
