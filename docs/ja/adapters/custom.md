---
description: "chō の Web アプリケーションのコンパイル済みルートを独自のルーターに登録するリンカーを書きます。一致するたびに route.handle を呼び出します。"
---

# HTTP リンカーを実装する

**リンカー**は、chō アプリケーションのコンパイル済みルートをルーターに登録します。`ChoWeb.create` の `linker` オプションが受け取るのがこれです。アダプターのないルーターから chō のルートを配信するには、リンカーを自分で書きます。リンカーに配管作業はありません。受け取るルートはどれも、そのまま呼び出せる状態です。`route.handle` がリクエストコンテキストを作成し、ミドルウェアを実行し、引数を解決し、コントローラーを呼び出し、結果を変換します。あなたのコードは、リクエストをルートに照合し、パスパラメーターを渡すだけです。

## コントラクト {#the-contract}

型は `@chojs/web/linker` にあります。

| `Route` のメンバー | 内容 |
| --- | --- |
| `method` | 大文字の HTTP メソッド: `"GET"` |
| `path` | アプリケーションのプレフィックスを含む完全なパス。パラメーターは `:name` 形式: `"/api/books/:id"` |
| `name` | ルートが宣言されている場所。ログ用: `"Books.find"` |
| `handle(req, params?, native?, state?)` | 一致したリクエストに `Promise<Response>` で応答します |
| `socket` | `@Ws` ルートでは `true`。それ以外では存在しません |

`Linker<T>` のメソッドは `link(routes)` の 1 つだけです。ルートを宣言順に受け取り、`Linked<T>` を返します。

| `Linked<T>` のメンバー | 説明 |
| --- | --- |
| `instance` | ルーター自身のオブジェクト。アプリケーションはこれを `app.linked.instance` として公開します |
| `handler` | `(req: Request) => Promise<Response>` 形式の関数。これが `app.handler` になります |
| `mount(route)` | `link` の後にルートをもう 1 つ登録します。`app.mount` が呼び出すのがこれで、`openApi` と `devRoutes` もこれを通ります |

## ルーターを接続する {#connect-a-router}

下のルーターは、コントラクトの呼び出しがすべて見えるように手書きしたものです。ルートのリストを持ち、セグメントごとに比較します。既存の HTTP ライブラリを使う場合、`add` はそのライブラリの登録呼び出しに、`fetch` はそのリクエストハンドラーになります。これを `table-linker.ts` として保存してください。

```ts
import type { Linked, Linker, Route } from "@chojs/web/linker";

/** What handlers of an application on this router see as `ctx.native`. */
export type TableNative = { readonly matched: string };

/** A router written by hand: a list of routes, compared segment by segment. */
export class TableRouter {
  readonly #routes: Route[] = [];

  add(route: Route): void {
    this.#routes.push(route);
  }

  #find(method: string, pathname: string) {
    const actual = pathname.split("/");
    for (const route of this.#routes) {
      const expected = route.path.split("/");
      if (route.method !== method || expected.length !== actual.length) continue;
      const params: Record<string, string> = {};
      const matches = expected.every((segment, index) => {
        if (!segment.startsWith(":")) return segment === actual[index];
        if (actual[index] === "") return false;
        params[segment.slice(1)] = decodeURIComponent(actual[index]!);
        return true;
      });
      if (matches) return { route, params };
    }
    return undefined;
  }

  readonly fetch = async (req: Request): Promise<Response> => {
    const { pathname } = new URL(req.url);
    let found;
    try {
      // This router's choice: HEAD is answered by the GET route.
      found = this.#find(req.method, pathname) ??
        (req.method === "HEAD" ? this.#find("GET", pathname) : undefined);
    } catch {
      return new Response("Bad Request", { status: 400 }); // decodeURIComponent threw
    }
    if (!found) return new Response("Not Found", { status: 404 });

    const native: TableNative = { matched: found.route.name };
    const state = new Map<PropertyKey, unknown>([["router", "table"]]);
    try {
      // The contract: the same Request, the decoded parameters, and optionally
      // this router's own context and the state of the request.
      const response = await found.route.handle(req, found.params, native, state);
      return req.method === "HEAD" ? new Response(null, response) : response;
    } catch (error) {
      // The route rejected: it failed and no error handler answered.
      console.error(found.route.name, "failed:", (error as Error).message);
      return new Response("Internal Server Error", { status: 500 });
    }
  };
}

export class TableLinker implements Linker<TableRouter> {
  link(routes: readonly Route[]): Linked<TableRouter> {
    const instance = new TableRouter();
    const mount = (route: Route) => instance.add(route);
    routes.forEach(mount); // the declared routes, in declaration order
    return { instance, handler: instance.fetch, mount }; // mount: for app.mount, later
  }
}
```

`route.handle` の 4 つの引数は次のとおりです。

1. **`req`**: ルーターが受け取った `Request`。コピーではなく、同じオブジェクトです。
2. **`params`**: 一致したパスパラメーター。デコード済みです。`Param("id")` がこれを読み取ります。
3. **`native`**（省略可）: ルーター自身のリクエストコンテキスト。ハンドラーからは `ctx.native` として見えます。
4. **`state`**（省略可）: リクエスト用の `Map`。ルートより前に何かが実行され、引き継ぐ値がある場合に渡します。ハンドラーからは `ctx.state` として見えます。渡さない場合、ルートは空の `Map` で始まります。

`handle` はレスポンスで解決されます。`HttpError` の場合も同じで、ルート自身がそれに応答します。**拒否される**のは、ルートが失敗し、どのエラーハンドラーも応答しなかった場合だけです。そのとき何を返すかはルーターが決めます。付属のリンカーは `500` を返します。

## 実行する {#run-it}

これを `table-linker.ts` と同じ場所に `table-check.ts` として保存してください。どちらのファイルにも必要なのは `@chojs/web` だけです。

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param,
} from "@chojs/web";
import { TableLinker, type TableNative } from "./table-linker.ts";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }

  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    const native = ctx.native as TableNative;
    return { id, matched: native.matched, router: ctx.state.get("router") };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api", linker: new TableLinker() });
app.mount("GET", "health", () => ({ status: "ok" })); // goes through Linked.mount

const send = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  console.log(method, path, "->", response.status, await response.text());
};
await send("GET", "/api/books/featured");
await send("GET", "/api/books/First%20Edition");
await send("GET", "/api/books/%");
await send("HEAD", "/api/books/42");
await send("GET", "/api/shelves");
await send("GET", "/api/books/broken");
await send("GET", "/health");
console.log(app.routes.map((route) => route.method + " " + route.path).join(", "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env table-check.ts
```

```sh [Node.js]
npx tsx table-check.ts
```

```sh [Bun]
bun run table-check.ts
```

:::

```text
GET /api/books/featured -> 200 ["42"]
GET /api/books/First%20Edition -> 200 {"id":"First Edition","matched":"Books.find","router":"table"}
GET /api/books/% -> 400 Bad Request
HEAD /api/books/42 -> 200 
GET /api/shelves -> 404 Not Found
Books.broken failed: shelf index is corrupt
GET /api/books/broken -> 500 Internal Server Error
GET /health -> 200 {"status":"ok"}
GET /api/books/featured, GET /api/books/broken, GET /api/books/:id, GET /health
```

この 7 つのリクエストは、新しいリンカーが通過すべきチェックです。パラメーター付きの兄弟ルートより前に宣言したリテラルのルート、パーセントエンコードされたパラメーター、不正なパラメーター、`HEAD`、未知のパス、エラーハンドラーなしでスローするメソッド、`mount` で後から登録したルートです。ハンドラーは、ルーターが渡したとおりの `ctx.native` と `ctx.state` を読み取りました。ルーターがストリーミングを保証する場合は、ストリーミングのルートも追加してください。

## ルーターが決めること {#what-the-router-decides}

chō は次の点をルーターに任せています。付属の 3 つのリンカーも、いくつかの点で異なります。自分の選択は、リンカーの利用者が読む場所に明記してください。付属のリンカーの答えは [HTTP アダプターを選ぶ](/ja/adapters/) にあります。

- リテラルのパスとパラメーター付きのパスの両方が一致するとき、**どちらのルートが優先されるか**。`TableRouter` は先に宣言したものを選びます。
- **`@Head` ルートのない `HEAD`。** 付属のリンカーは、`@Get` ルートにボディなしで応答させます。
- **一致するルートがないときの応答**と、デコードできないパスパラメーターへの応答。
- **拒否された `handle` が何になるか**と、それをどこにログとして記録するか。
- **パラメーターの構文。** ルーターのパラメーターの書き方が異なる場合は、登録時に chō の `:name` セグメントを変換します。
- **`mount` が使えなくなる時点。** `mount` は、`link` とまったく同じようにルートを登録しなければなりません。`HEAD` への応答も `ctx.native` も同じで、すでにあるルートの後に照合されます。`mount` は同期的です。サーバーの準備が完了した、またはリクエストに応答したなどの理由でルーターがルートを受け付けられなくなった場合は、`mount` からスローしてください。そうすれば `app.routes` は正確なままです。

## WebSocket にアップグレードするルート {#routes-that-upgrade-to-a-websocket}

`@Ws` ルートは `socket: true` 付きで届きます。ほかの `GET` ルートと同じように登録してください。アップグレードは chō が `app.handler`、`app.upgrade`、または `serve(app)` の中で行います。次の 2 つのルールが守られていれば、リンカーがほかにすることはありません。

- **ルートは、ルーターが受け取った `Request` をそのまま受け取ります。** chō は、受け入れたアップグレードをそのオブジェクトで識別します。リクエストのコピーをルートに渡すルーターは、すべてのアップグレードを拒否することになります。
- **ルートの応答は、そのステータスのまま送り出されます。** 受け入れたルートは `426` を返し、アップグレードを行う側がそのレスポンスを置き換えます。ステータスが変わらなければ、ヘッダーを追加するためにレスポンスをコピーしてもかまいません。

`TableRouter` はどちらも守っているため、`@Ws` コントローラーは変更なしでそのまま動作します。サーバー自体を保持するルーターは、アップグレードを `serve` に任せられません。`app.upgrade` で接続をアップグレードするか、`FastifyLinker` のように `link` でそのようなルートを拒否します。[WebSocket エンドポイントを追加する](/ja/web/websockets)
