---
description: "ChoWeb.createでchōのHTTPアプリケーションを作成し、追加のルートをマウントし、serve(app)とそのオプションで配信し、シャットダウンします。"
---

# HTTPアプリケーションを作成して配信する

`ChoWeb.create`は依存関係グラフを初期化し、HTTPルートをコンパイルして**リンカー**に渡します。リンカーは、ルートをルーターに登録するオブジェクトです。`linker`オプションがなければ`ChoLinker`が使われ、chōの組み込みルーターを利用します。返されるアプリケーションは`Request`を受け付けられる状態です。ネットワークリスナーの起動は別の操作です。

このページのサンプルは、[本を JSON として配信する](/ja/web/quick-start)の`app.ts`を土台にしています。この`app.ts`は`Library`と`createApp`をエクスポートします。その`main.ts`が、最も短い完結したエントリーポイントです。

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp(); // ChoWeb.create(Library, { prefix: "api" })
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

サンプルは指定された名前で`app.ts`の隣に保存し、`main.ts`と同じように実行します。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env mount.ts
```

```sh [Node.js]
npx tsx mount.ts
```

```sh [Bun]
bun run mount.ts
```

:::

## オプション {#options}

`ChoWeb.create(Library, options)`：

| オプション | デフォルト | 効果 |
| --- | --- | --- |
| `prefix` | `""` | すべてのコントローラールートの前に相対セグメントを付けます |
| `linker` | `new ChoLinker()` | コンパイル済みのルートをルーターに登録します。[HTTP アダプターを選ぶ](/ja/adapters/) |
| `onError` | なし | どの`@Catch`も対象としないルートのための、フォールバックのエラーハンドラーを指定します。[ルートの失敗をHTTPレスポンスに変換する](/ja/web/error-handling) |
| `overrides` | なし | テスト用に、初期化の前に一致するプロバイダー宣言を置き換えます |

初期化またはリンクに失敗すると、作成は拒否され、chōは作成済みのインスタンスの解放を試みます。リスナーは、作成が成功してから起動してください。

## アプリケーションが公開するもの {#what-the-application-exposes}

| メンバー | 内容 |
| --- | --- |
| `app.handler` | `(request: Request) => Promise<Response>`。リスナーに渡すか、Workerの`fetch`としてエクスポートするか、[テスト](/ja/web/testing)で呼び出します |
| `app.upgrade(request)` | WebSocketへのアップグレードを求めるリクエストのルートを実行します。`serve(app)`がこれを呼び出します。テストからも呼び出せます。[WebSocket エンドポイントを追加する](/ja/web/websockets#test-a-socket-without-a-connection) |
| `app.routes` | 宣言されたものとマウントされたものを含むすべてのルート。それぞれ`method`、`path`、`name`を持ちます。宣言されたルートが宣言順に並び、その後にマウントされたルートが続きます |
| `app.mount(…)` | 作成済みのアプリケーションにルートを1つ追加します。後述します |
| `app.graph` | 宣言されたルートを、フィーチャーモジュール、コントローラー、メソッドのツリーとして、引数と`@Doc`とともに表したもの。ドキュメントツールがこれを読みます。マウントされたルートは含まれません |
| `app.linked.instance` | リンカーがルートを登録したルーター。`ChoRouter`、Honoアプリケーション、Fastifyアプリケーションのいずれかです |
| `app.injector` | アプリケーションのインスタンスを保持するインジェクター。[メッセージコンシューマー](/ja/message/with-web)と共有できます |
| `app.close()` | 開いているソケットを閉じ、インスタンスを破棄します。[シャットダウン](#shut-down-the-listener)を参照してください |

開発中は、`@chojs/dev`の`printEndpoints(app)`が実際のパスを出力し、対応するコントローラーメソッドを示します。[`@chojs/dev`でルートを調べる](/ja/web/mounted-routes)

## ルートをマウントする {#mount-a-route}

アプリケーションのルートは、そのコントローラーが宣言します。`app.mount`は、作成済みのアプリケーションにルートをもう1つ追加します。これが**マウントされたルート**です。アプリケーションのルートのドキュメントのように、アプリケーション自体から作られるために宣言できないルートのためにあります。`openApi(app, …)`と`devRoutes(app)`は、それぞれのページにこれを使います。ヘルスチェックを含め、通常のエンドポイントはコントローラーで宣言してください。

これを`mount.ts`として、クイックスタートの`app.ts`の隣に保存します。

```ts
import { ChoWeb, type ChoWebMiddlewareFn, HttpError, isChoError } from "@chojs/web";
import { Library } from "./app.ts";

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });

app.mount("GET", "health", () => ({ status: "ok" }), { name: "health" });
app.mount("GET", "internal/routes", () => app.routes.map((route) => route.method + " " + route.path), {
  middlewares: [staffOnly],
  name: "listRoutes",
});

const show = async (path: string, headers: Record<string, string> = {}) => {
  const response = await app.handler(new Request("http://library" + path, { headers }));
  console.log(path, "->", response.status, await response.text());
};
await show("/health");
await show("/api/health");
await show("/internal/routes");
await show("/internal/routes", { "x-staff": "yes" });

try {
  app.mount("GET", "health", () => "again");
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.log(error.code + ": " + error.message);
}
await app.close();
```

```text
/health -> 200 {"status":"ok"}
/api/health -> 404 Not Found
/internal/routes -> 403 {"error":"Staff only"}
/internal/routes -> 200 ["GET /api/books/:id","GET /health","GET /internal/routes"]
CHO_WEB_DUPLICATE_ROUTE: Duplicate route "GET /health": mounted as health and mounted as mounted
```

`app.mount(method, route, handler, options?)`：

| 引数 | 内容 |
| --- | --- |
| `method` | `"GET"`、`"POST"`、`"PUT"`、`"PATCH"`、`"DELETE"`、`"HEAD"`、`"OPTIONS"`のいずれか |
| `route` | ルート全体。デコレーターのルートと同じ書き方です：`"internal/docs"`、`"books/:id"`、`""` |
| `handler` | コンテキストを受け取る関数。戻り値は、宣言されたハンドラーの結果と同じように変換されます |
| `options.middlewares` | ハンドラーを囲むミドルウェア関数`(ctx, next)`。指定した順に実行されます |
| `options.name` | ログとエラーで使うルートの名前。デフォルトはハンドラー関数の名前、または`mounted`です |

マウントされたルートが宣言されたルートと異なる点は次のとおりです。

- **アプリケーションのプレフィックスの下に入りません。** ルートにはパス全体を書きます。上の`health`は`/health`に応答し、`/api/health`は存在しません。
- **最後のルートになります。** `app.routes`では他のルートの後に追加されます。最初に宣言されたルートが優先される場合（組み込みルーターとHono）、同じパスに一致する宣言されたルートが先に応答します。ルートに`@Get(":slug")`があれば、それが`/health`に応答します。
- **アプリケーションのものは何も実行されません。** フィーチャーモジュールやコントローラーのミドルウェアも、`@Catch`も実行されません。あるのは渡された`middlewares`だけで、関数に限られます。クラス、`@Args`、`@Sse`、`@Doc`は使えません。
- **エラーは`onError`にだけ渡されます。** `onError`がなければ、上の`403`のように`HttpError`は自身のステータスで応答し、それ以外はルーターが`500`で応答します。
- **すでに存在するルートは**`CHO_WEB_DUPLICATE_ROUTE`**をスローします。** 宣言されたルートまたはマウントされたルートと、メソッドとパスが同じ場合です。
- **配信する前にマウントします。** `ChoWeb.create`と`serve`の間で呼び出してください。それより後では、ルーター次第です。組み込みルーターはルートを受け付け、Honoはリクエストに一度応答した後はスローし、Fastifyは準備完了後にスローします。`app.close()`の後では、`mount`は`CHO_WEB_CLOSED`をスローします。

## アプリケーションを配信する {#serve-the-application}

`@chojs/web/serve`からインポートする`serve(app, options?)`は、現在のランタイムのサーバーでアプリケーションを実行します。Denoでは`Deno.serve`、Bunでは`Bun.serve`、Node.jsでは`node:http`サーバーです。そのため、同じエントリーポイントが3つのランタイムで動きます。

| オプション | デフォルト | 用途 |
| --- | --- | --- |
| `port` | `3000` | ポート。`0`は空いているポートを選びます |
| `hostname` | ランタイムのデフォルト。すべてのネットワークインターフェースで待ち受けます | 待ち受けるホスト名またはアドレス |
| `signal` | なし | 中断されるとサーバーを閉じる`AbortSignal` |
| `closeTimeout` | なし | クローズ時に、処理中のリクエストを待つ時間（ミリ秒）。これを過ぎると接続を切断します。`0`はすぐに切断します |
| `maxPayload` | 1 MiB | Node.jsとBunで、1つの[WebSocket](/ja/web/websockets)メッセージが保持できるバイト数。これより大きいメッセージは、コード`1009`でソケットを閉じます |

サーバーが待ち受けを始めると、4つのメンバーを持つオブジェクトで解決されます。

| メンバー | 内容 |
| --- | --- |
| `runtime` | `"deno"`、`"node"`、`"bun"`のいずれか |
| `port` | サーバーが待ち受けるポート。`0`を指定した場合は実際のポートです |
| `hostname` | 待ち受けるホスト名またはアドレス |
| `close()` | リクエストの受け付けを止め、開いているソケットをコード`1001`で閉じ、処理中のリクエストを待ちます |

これを`serve.ts`として`app.ts`の隣に保存し、同じ方法で実行します。

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
const stop = new AbortController();
const server = await serve(app, {
  hostname: "127.0.0.1",
  port: 0, // a free port
  signal: stop.signal,
  closeTimeout: 5_000,
});
console.log(server.runtime, server.hostname, server.port > 0);

const response = await fetch(`http://${server.hostname}:${server.port}/api/books/42`);
console.log(response.status, await response.text());

await server.close(); // or stop.abort()
await app.close();
const late = await app.handler(new Request("http://library/api/books/42"));
console.log(late.status, await late.text());
```

```text
deno 127.0.0.1 true
200 {"id":"42","title":"The Odyssey"}
503 Service Unavailable
```

最初の単語は、それぞれのランタイムでは`node`または`bun`になります。

**`serve(app)`か`serve(app.handler)`か。** `serve`はリクエストハンドラーだけを受け取ることもできます。ハンドラーだけの場合、サーバーは接続をWebSocketにアップグレードしません。そのためNode.jsとBunでは、`@Ws`ルートは`426`で応答します。配信するものがchōアプリケーションでない場合を除き、このサイトのすべての例と同じようにアプリケーションを渡してください。

その他の注意点：

- 開発用とドキュメント用のルート（`devRoutes`、`openApi`）は、`serve`を呼び出す前に登録します。また、`serve`が返す`port`を表示してください。`0`を指定した場合、要求したポートとは異なります。
- Denoでは、`serve`に`--allow-net`が必要です。
- Node.jsでは、`Request`のURLは`Host`ヘッダーから組み立てられます。`localhost/admin?`のように、ホストと省略可能なポートの形になっていない`Host`には、アプリケーションがリクエストを見る前に`400 Bad Request`で応答します。
- ミリ秒の整数でない`closeTimeout`や、正の整数でない`maxPayload`は、`CHO_WEB_INVALID_OPTION`で拒否されます。3つ以外のランタイムでは、`serve`は`CHO_WEB_NO_SERVER`で拒否されます。
- `serve`は独立したエントリーポイントなので、これを呼び出さないアプリケーションはそのコードを一切読み込みません。Cloudflare Workersでは開くリスナーがありません。エントリーモジュールは`export default { fetch: app.handler }`です。[Cloudflare Workers で HTTP アプリケーションを提供する](/ja/guide/cloudflare-workers)
- ランタイム自身のサーバーを呼び出すこともできます：`Deno.serve(app.handler)`または`Bun.serve({ fetch: app.handler })`。独自のBunまたはNode.jsサーバーでWebSocketルートを扱うために、`@chojs/web/serve`は`bunOptions(app)`と`nodeUpgrade(app)`をエクスポートします。[`@chojs/web/serve`](/api/web-serve)

## リスナーをシャットダウンする {#shut-down-the-listener}

`server.close()`をawaitして、リクエストの受け付けを止め、アクティブな接続の処理を完了させます。次に`app.close()`をawaitして、インジェクターが保持するリソースを作成の逆順で破棄します。プロバイダーをまだ使っているリクエストが完了できるよう、先にリスナーを止めてください。`app.close()`の後に`app.handler`に渡されたリクエストは、`serve.ts`の出力の最終行が示すように`503`を受け取ります。

イベントストリームを開いたままにするなど、終わらないリクエストがあると、`server.close()`はいつまでも完了しません。`closeTimeout`を使って、その時間が過ぎても処理中のものを切断してください。[リソースを解放する前に HTTP リクエストをドレインする](/ja/recipes/shutdown)
