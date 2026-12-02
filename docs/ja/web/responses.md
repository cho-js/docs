---
description: "ハンドラーの戻り値を chō が Response に変換する仕組みと、ステータスやヘッダーのために自分で Response を返す場面を説明します。"
---

# レスポンスのステータス、ボディ、ヘッダーを設定する

一般的な JSON レスポンスにはオブジェクトを返します。クライアントが特定のステータスやヘッダーを必要とするときは、Fetch の `Response` を返します。

| ハンドラーの結果 | レスポンス |
| --- | --- |
| `{ id: "42" }`、配列、数値、真偽値、日付、`null` | JSON、ステータス `200` |
| 文字列 | `text/plain;charset=UTF-8` のテキスト、ステータス `200` |
| `undefined`（戻り値のないメソッドを含む） | 空のボディ、ステータス `204` |
| `Uint8Array`、`ArrayBuffer`、そのほかの配列ビュー、`Blob`、`FormData`、`URLSearchParams`、`ReadableStream` | プラットフォームが適用するヘッダーを伴う Fetch のボディ、ステータス `200` |
| `Response` | そのステータス、ヘッダー、ボディ |

chō は、これらの規則を適用する前に Promise を待ちます。JSON で表せない値（`BigInt`、循環参照）は、`JSON.stringify` の `TypeError` でリクエストを失敗させます。レコードが見つからない場合は明示的に確認してください。検索の結果として `undefined` を返すと、クライアントには `204` が送られます。

## それぞれの変換を確認する {#see-each-conversion}

このサンプルは完結したファイルです。必要なのは [本を JSON として配信する](/ja/web/quick-start) のような `@chojs/web` を入れたプロジェクトだけで、その `app.ts` は変更しません。`responses.ts` として保存します。

```ts
import { Args, ChoWeb, Controller, Delete, Get, Module, Param, Post } from "@chojs/web";

const books = new Map([["42", { id: "42", title: "The Odyssey" }]]);

@Controller({ route: "books" })
class Books {
  @Get("")
  list() { return [...books.values()]; }

  @Get("motto")
  motto() { return "Sing, O muse"; }

  @Get("cover")
  cover() { return new Uint8Array([0x89, 0x50, 0x4e, 0x47]); }

  @Post("")
  create() {
    const book = { id: "43", title: "The Iliad" };
    books.set(book.id, book);
    return Response.json(book, {
      status: 201,
      headers: { location: "/books/" + encodeURIComponent(book.id) },
    });
  }

  @Delete(":id")
  @Args(Param("id"))
  remove(id: string) {
    if (!books.delete(id)) {
      return Response.json({ error: "Book not found" }, { status: 404 });
    }
    // no return: 204
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  const type = response.headers.get("content-type") ?? "(no content type)";
  const location = response.headers.get("location");
  const body = type.includes("json") || type.includes("text")
    ? await response.text()
    : (await response.arrayBuffer()).byteLength + " bytes";
  console.log(method, path, "->", response.status, "|", type, "|", body, location ? "| location: " + location : "");
};
await show("GET", "/books");
await show("GET", "/books/motto");
await show("GET", "/books/cover");
await show("POST", "/books");
await show("DELETE", "/books/43");
await show("DELETE", "/books/43");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env responses.ts
```

```sh [Node.js]
npx tsx responses.ts
```

```sh [Bun]
bun run responses.ts
```

:::

```text
GET /books -> 200 | application/json | [{"id":"42","title":"The Odyssey"}] 
GET /books/motto -> 200 | text/plain;charset=UTF-8 | Sing, O muse 
GET /books/cover -> 200 | (no content type) | 4 bytes 
POST /books -> 201 | application/json | {"id":"43","title":"The Iliad"} | location: /books/43
DELETE /books/43 -> 204 | (no content type) | 0 bytes 
DELETE /books/43 -> 404 | application/json | {"error":"Book not found"} 
```

Bun は JSON のコンテンツタイプを `application/json;charset=utf-8` と書きます。それ以外は 3 つのランタイムで同じです。

## 作成を伝える {#report-creation}

上の `create` は、ステータス `201` と `Location` ヘッダーを付けた `Response.json` を返します。オブジェクトを返すだけでは `200` になるためです。`Location` には、アプリケーションのプレフィックスも含めた実際の公開パスを設定します。[書き込み可能な本のカタログを作る](/ja/web/example) の `create` メソッドが `/api/books/…` と書くのはそのためです。

## 意図した空の結果を返す {#return-a-deliberate-empty-result}

`remove` は、削除に成功すると何も返さず、クライアントは空のボディの `204` を受け取ります。存在しない本に対しては、ステータス `404` の `Response` を返します。出力の最後の 2 行は、同じリクエストを 2 回送った結果です。この違いはエンドポイントのコントラクトの一部なので、両方をテストしてください。

## ボディをストリーミングまたはダウンロードさせる {#stream-or-download-a-body}

バイトストリームを `new Response(stream, { headers })` で包むと、メディアタイプを指定できます。ブラウザーでダウンロードさせる場合は、`Content-Disposition` も設定します。型付きのイベントストリームでは、[`@Sse`](/api/web#symbol-Sse) がイベントのフレーミングとレスポンスヘッダーを処理します。[レコードが利用可能になり次第、レスポンスをストリーミングする](/ja/recipes/streaming) · [ファイルをダウンロードとして送信する](/ja/recipes/downloads) · [サーバー送信イベントを送る](/ja/web/sse)
