---
description: "chō のルートから固定の上流オリジンへ fetch で GET を転送し、ステータスとボディをそのまま渡し、上流が失敗したときは 502 を返します。"
---

# カタログの検索を上流サービスに転送する

HTTP コントローラーは、別のサービスの 1 つの操作を公開できます。下のメソッドは、GET を固定の上流オリジンに転送し、レスポンスボディをストリーミングし、上流のステータスを保ちます。

このサンプルは、独自のモジュールとリスナーを持つ完全なファイルです。必要なのは、[本を JSON として配信する](/ja/web/quick-start) のプロジェクトのような、`@chojs/web` を備えたプロジェクトだけで、そのプロジェクトの `app.ts` は使いません。`proxy.ts` として保存してください。チュートリアルのカタログアプリケーションでは、このコントローラーが `Books` を**置き換えます**。どちらも `GET books/:id` を宣言しており、1 つのメソッドとパスにハンドラーが 2 つあると、アプリケーションは `CHO_WEB_DUPLICATE_ROUTE` で停止します。

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, env, Get, Module, Param,
} from "@chojs/web";
import { serve } from "@chojs/web/serve";

const catalogOrigin = env("CATALOG_ORIGIN") ?? "https://catalog.example";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  async find(id: string, ctx: ChoWebContext) {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) {
      return new Response("Invalid book ID", { status: 400 });
    }
    const target = new URL("/v1/books/" + id, catalogOrigin);
    const edition = ctx.url.searchParams.get("edition");
    if (edition !== null) target.searchParams.set("edition", edition);
    let upstream: Response;
    try {
      upstream = await fetch(target, {
        headers: { accept: "application/json" },
        signal: ctx.req.signal,
        redirect: "error",
      });
    } catch (error) {
      if (ctx.req.signal.aborted) throw error;
      return new Response("Catalog unavailable", { status: 502 });
    }
    const headers = new Headers();
    const type = upstream.headers.get("content-type");
    if (type) headers.set("content-type", type);
    return new Response(upstream.body, { status: upstream.status, headers });
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Proxy on http://127.0.0.1:" + server.port + " -> " + catalogOrigin);
```

オリジンは環境変数 `CATALOG_ORIGIN` から取得し、ファイルの読み込み時に `env` で 1 回だけ読み取ります。リクエストから組み立てるのはパスだけで、それもパターンを通過した ID だけを使います。

## 上流の代役 {#a-stand-in-for-the-upstream}

実際のサービスなしでプロキシを試すには、この 2 つ目のファイルを `upstream.ts` として保存します。ポート `3001` で `/v1/books/42` に応答し、それ以外の ID には `404` を返します。

```ts
import { Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Controller({ route: "v1/books" })
class Records {
  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    console.log("upstream received", ctx.url.pathname + ctx.url.search);
    return id === "42"
      ? { id, title: "The Odyssey", edition: ctx.url.searchParams.get("edition") }
      : Response.json({ error: "No such record" }, { status: 404 });
  }
}

@Module({ controllers: [Records] })
class CatalogService {}

const app = await ChoWeb.create(CatalogService);
await serve(app, { hostname: "127.0.0.1", port: 3001 });
console.log("Catalog service on http://127.0.0.1:3001");
```

1 つのターミナルでこれを起動します。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env upstream.ts
```

```sh [Node.js]
npx tsx upstream.ts
```

```sh [Bun]
bun run upstream.ts
```

:::

そして 2 つ目のターミナルで、それを指すようにしてプロキシを起動します。

::: code-group

```sh [Deno]
CATALOG_ORIGIN=http://127.0.0.1:3001 deno run --allow-net --allow-env proxy.ts
```

```sh [Node.js]
CATALOG_ORIGIN=http://127.0.0.1:3001 npx tsx proxy.ts
```

```sh [Bun]
CATALOG_ORIGIN=http://127.0.0.1:3001 bun run proxy.ts
```

:::

```text
Proxy on http://127.0.0.1:3000 -> http://127.0.0.1:3001
```

## 境界を確認する {#check-the-boundary}

3 つ目のターミナルで次を実行します。

```console
$ curl 'http://127.0.0.1:3000/books/42?edition=second&debug=1'
{"id":"42","title":"The Odyssey","edition":"second"}
$ curl -i http://127.0.0.1:3000/books/7
HTTP/1.1 404 Not Found
…
{"error":"No such record"}
$ curl http://127.0.0.1:3000/books/a.b
Invalid book ID
```

上流のターミナルには、受け取ったリクエストが表示されます。

```text
upstream received /v1/books/42?edition=second
upstream received /v1/books/7
```

- **転送されるのは、選択したクエリフィールドだけです。** `debug=1` は上流に届かず、クライアントのヘッダーも届きませんでした。プロキシは自身の `Accept` を送信します。上流がサービスの認証情報を要求する場合は、プロバイダーで設定から読み取り、ここで追加してください。
- **上流のステータスとボディはそのまま通過します。** 上の `404` は上流のものです。
- **拒否された ID がプロセスの外に出ることはありません。** `a.b` には `400` が返り、上流のログには現れません。
- **ボディはストリームとして通過します。** 送信するヘッダーはプロキシが決めます。上流の `Content-Length` と `Content-Encoding` を省くことで、`fetch` がすでにデコードしたかもしれない表現について誤った記述をせずに済みます。

次に、Ctrl+C で上流を停止し、もう一度リクエストします。

```console
$ curl -i http://127.0.0.1:3000/books/42
HTTP/1.1 502 Bad Gateway
…
Catalog unavailable
```

接続の失敗や予期しないリダイレクト（`redirect: "error"`）は、`502` になります。

## キャンセルと、より大きなルート {#cancellation-and-larger-routes}

`signal: ctx.req.signal` は、送信するリクエストを受信したリクエストに結び付けます。時間のかかる検索の途中で呼び出し元が切断すると、`fetch` は中断され、上流も処理を止められます。その場合、`catch` はエラーを再スローします。応答する相手がもういないためです。

リクエストボディも受け付けるルートでは、ストリームを転送する前に、対応するメディアタイプ、メソッド、サイズの上限を決めてください。[リクエストデータをメソッドの引数にバインドする](/ja/web/arguments) · [組み込みミドルウェア（`@chojs/vendor-cho`）](/ja/adapters/middlewares)
