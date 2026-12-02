---
description: "ChoWebContextが保持するもの（req、url、params、state、native）と、ミドルウェアがリクエストごとの値をハンドラーに渡す方法を説明します。"
---

# リクエストコンテキストを読む

[`@Args`](/api/web#symbol-Args)のないハンドラーは、1つの[`ChoWebContext`](/api/web#symbol-ChoWebContext)を受け取ります。同じコンテキストが、ルートのミドルウェア、ハンドラー、そのエラーハンドラーを通して流れます。判断がリクエストの複数の部分に依存するときはコンテキストを使い、名前付きのフィールド1つで足りるときは[ハンドラーの引数](/ja/web/arguments)を使ってください。

| メンバー | 読み取れるもの、保存できるもの |
| --- | --- |
| `req` | 標準の`Request`。メソッド、ヘッダー、ボディ、中断シグナルを含みます |
| `url` | 最初のアクセス時に組み立てられる`URL` |
| `params` | 一致したパスがキャプチャした、デコード済みの文字列 |
| `state` | リクエストローカルな値のための、新しい`Map<PropertyKey, unknown>` |
| `native` | ルーターの下にあるHTTPライブラリのコンテキスト（Honoの`Context`、Fastifyのリクエストとリプライ）。組み込みルーターでは`undefined`です |

## リクエストの複数の部分を読み、ミドルウェアから値を渡す {#read-several-parts-of-a-request-and-pass-a-value-from-middleware}

このサンプルは完結したファイルです。[本を JSON として配信する](/ja/web/quick-start)のプロジェクトのように、`@chojs/web`を含むプロジェクトだけが必要です。その`app.ts`は変更しません。`context.ts`として保存します。

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, Controller, Get, Middlewares, Module,
} from "@chojs/web";

const CORRELATION_ID = Symbol("correlation id");

const correlate: ChoWebMiddlewareFn = async (ctx, next) => {
  ctx.state.set(CORRELATION_ID, ctx.req.headers.get("x-correlation-id") ?? crypto.randomUUID());
  return await next();
};

@Middlewares(correlate)
@Controller()
class Diagnostics {
  @Get("search")
  search(ctx: ChoWebContext) {
    return {
      terms: ctx.url.searchParams.getAll("q"),
      language: ctx.req.headers.get("accept-language") ?? "en",
    };
  }

  @Get("trace/:step")
  async trace(ctx: ChoWebContext) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { step: ctx.params.step, correlationId: ctx.state.get(CORRELATION_ID) };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const app = await ChoWeb.create(Library);
const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers })).then((r) => r.text());

console.log(await get("/search?q=sea&q=travel"));
const both = await Promise.all([
  get("/trace/one", { "x-correlation-id": "desk-1" }),
  get("/trace/two", { "x-correlation-id": "desk-2" }),
]);
console.log(both.join("\n"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env context.ts
```

```sh [Node.js]
npx tsx context.ts
```

```sh [Bun]
bun run context.ts
```

:::

```text
{"terms":["sea","travel"],"language":"en"}
{"step":"one","correlationId":"desk-1"}
{"step":"two","correlationId":"desk-2"}
```

`GET /search?q=sea&q=travel`では、`terms`に両方の値が順番どおりに入ります。`search`は、1つのコンテキストからURLとヘッダーを読みます。

`correlate`ミドルウェアは`x-correlation-id`ヘッダーを`ctx.state`にコピーし、`trace`は待機した後にそれを読みます。2つの`trace`リクエストは同時に実行され、それぞれが自分のIDを見ます。リクエストごとに新しい`state`マップが用意されるからです。コントローラーのフィールドではうまくいきません。コントローラーは一度だけ作成されるので、そのフィールドは同時に実行されるリクエストの間で共有されます。

シンボルのキーを使うと、別々に書かれたミドルウェアが同じエントリーを上書きすることを防げます。`@chojs/vendor-cho`の[`requestId`](/ja/adapters/middlewares#requestid)ミドルウェアは、リクエストIDについてこれを行い、レスポンスでそのIDを返します。

## ボディは一度だけ読む {#read-a-body-once}

`ctx.req`は、Fetchのボディ消費のルールに従います。ミドルウェアが`req.text()`を消費した後は、ハンドラーがそのリクエストから別途`req.json()`を読むことはできません。リーダーを1つ選んでその結果を`state`で渡すか、chōのキャッシュされる[ボディ引数](/ja/web/arguments)を使ってください。
