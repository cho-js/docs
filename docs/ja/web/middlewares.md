---
description: "モジュール、コントローラー、メソッドに関数またはクラスのミドルウェアを付けてルートを囲み、レイヤーが実行される順序を確認します。"
---

# ルートの前後でミドルウェアを実行する

webのミドルウェアは、リクエストコンテキストと`next`関数を受け取ります。`next()`を呼び出すと、残りのミドルウェアと最後にハンドラーが実行され、それらの`Response`で解決されます。経過時間を測ったり、最終的なレスポンスを変更したりするには、これをawaitします。

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

export const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};
```

## 2つのスコープ：ルートとルーター {#two-scopes-the-route-and-the-router}

| スコープ | 宣言方法 | 実行対象 |
| --- | --- | --- |
| **ルート** | メソッド、コントローラー、フィーチャーモジュール（コントローラーを宣言するモジュール）に付ける[`@Middlewares`](/api/web#symbol-Middlewares) | その下のルートに一致するリクエスト。何にも一致しないリクエストでは決して実行されません |
| **ルーター** | 組み込みルーター自身のオプションである`new ChoLinker({ middlewares: [...] })` | CORSのプリフライトや一致しないリクエストを含む、すべてのリクエスト |

このページはルートのスコープを扱います。ルーターのスコープと、両方で使える既製の関数（`cors`、`bodyLimit`、`requestId`、`bearerAuth`など）は、[組み込みミドルウェア（`@chojs/vendor-cho`）](/ja/adapters/middlewares)にあります。

## 順序を確認する {#see-the-order}

一致したルートでは、入ってくる処理は次の順に進みます。

1. フィーチャーモジュールのミドルウェア。
2. コントローラーのミドルウェア。
3. メソッドのミドルウェア。
4. 引数リーダーとメソッド。

`await next()`の後は、逆の順序で処理が戻ります。1つの`@Middlewares`に指定した複数のミドルウェアは、左から右へ実行されます。フィーチャーモジュールをインポートするだけのルートモジュールは、それらのルートにミドルウェアを追加しません。

このサンプルは、各レベルの関数ミドルウェアとクラスミドルウェアを含む完結したファイルです。[本を JSON として配信する](/ja/web/quick-start)のプロジェクトのように、`@chojs/web`を含むプロジェクトだけが必要です。その`app.ts`は変更しません。`middlewares.ts`として保存します。

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, type ChoWebNext, Controller, Get,
  Injectable, Middlewares, Module,
} from "@chojs/web";

const order: string[] = [];
const label = (name: string): ChoWebMiddlewareFn => async (_ctx, next) => {
  order.push(name + " enter");
  const response = await next();
  order.push(name + " leave");
  return response;
};

const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};

@Injectable()
class Desks {
  readonly open = new Set(["desk-1"]);
}

@Injectable([Desks])
class DeskOnly {
  constructor(readonly desks: Desks) {}

  handle(ctx: ChoWebContext, next: ChoWebNext) {
    const desk = ctx.req.headers.get("x-desk") ?? "";
    if (!this.desks.open.has(desk)) {
      return new Response("Unknown desk", { status: 403 }); // answers early
    }
    ctx.state.set("desk", desk); // for the handler
    return next();
  }
}

@Middlewares(label("controller"))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(label("method"))
  @Get("")
  list() {
    order.push("handler");
    return [];
  }

  @Middlewares(DeskOnly)
  @Get("mine")
  mine(ctx: ChoWebContext) {
    return { desk: ctx.state.get("desk") };
  }
}

@Middlewares(timing, label("module"))
@Module({ providers: [Desks, DeskOnly], controllers: [Loans] })
class Library {}

const app = await ChoWeb.create(Library);
await app.handler(new Request("http://library/loans"));
console.log(order.join(" > "));

const refused = await app.handler(new Request("http://library/loans/mine"));
console.log(await refused.text());
const allowed = await app.handler(
  new Request("http://library/loans/mine", { headers: { "x-desk": "desk-1" } }),
);
console.log(await allowed.text(), allowed.headers.has("x-time"));
await app.handler(new Request("http://library/missing"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts
```

```sh [Node.js]
npx tsx middlewares.ts
```

```sh [Bun]
bun run middlewares.ts
```

:::

```text
GET /loans 200
module enter > controller enter > method enter > handler > method leave > controller leave > module leave
GET /loans/mine 403
Unknown desk
GET /loans/mine 200
{"desk":"desk-1"} true
```

最後の`/missing`へのリクエストは、何も出力しません。一致するルートがなかったので、`timing`は実行されませんでした。

## 途中で打ち切るか、続行するか {#short-circuit-or-continue}

ミドルウェアは、`DeskOnly`が未知のデスクに対して行うように、`next()`を呼び出す前に自身の`Response`を返せます。内側のレイヤー、引数リーダー、ハンドラーはスキップされ、すでに`next()`を呼び出した外側のミドルウェアだけが再開します。`next()`の後に`Response`を返すと、下流のレスポンスが置き換えられます。`next()`の後に何も返さなければ、下流のレスポンスがそのまま渡されるので、`await next();`だけで十分です。

次の3つの誤りはリクエストを失敗させ、ルートの[エラーハンドラー](/ja/web/error-handling)に渡されます。

| 誤り | コード |
| --- | --- |
| `next()`を2回呼び出す | `CHO_CORE_NEXT_CALLED_TWICE` |
| `next()`を呼び出さずに何も返さない | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` |
| `Response`でないものを返す | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` |

## ミドルウェアにプロバイダーを注入する {#inject-a-provider-into-a-middleware}

プロバイダーを必要とするミドルウェアは、上の`DeskOnly`のように、`handle(ctx, next)`メソッドを持つクラスです。インジェクターは、フィーチャーモジュールのスコープで、依存関係とともにこれを一度だけ作成します。必要なことは2つです。

- クラスに依存関係とともに`@Injectable`を付け、宣言するモジュール、またはそのモジュールにエクスポートするモジュールの`providers`に列挙します。
- `@Middlewares`には、インスタンスではなくクラスそのものを渡します。

作成できないクラスは、`CHO_WEB_CREATE_FAILED`で`ChoWeb.create`を止めます。`handle`のないクラスは、`CHO_CORE_INVALID_MIDDLEWARE`で止めます。リクエストごとのデータは、クラスのフィールドではなく、必ず[`ctx.state`](/ja/web/context)で共有してください。1つのインスタンスがすべてのリクエストを処理するからです。

## HonoまたはFastify向けに書かれたミドルウェアを使う {#use-a-middleware-written-for-hono-or-fastify}

HTTPライブラリ向けに書かれたミドルウェアは、chōのシグネチャではなく、そのライブラリのシグネチャを持ちます。各アダプターパッケージには、それを`@Middlewares`用にラップする関数があります：[`fromHono`](/ja/adapters/hono#using-hono-middlewares)と[`fromFastify`](/ja/adapters/fastify#adapt-a-request-hook)。こうしたミドルウェアは、アプリケーションがそのアダプターのリンカーで作成された場合にだけ実行されます。
