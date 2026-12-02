---
description: "ハンドラーが受け取るものを、@ArgsとリーダーのParam、Query、Header、Body、Form、または独自のリーダー関数で宣言します。"
---

# リクエストデータをメソッドの引数にバインドする

[`@Args`](/api/web#symbol-Args)は、メソッドの入力をパラメーターの順に記述します。`PUT /books/42?notify=yes`に対して、下の`update`ハンドラーは`"42"`、`"yes"`、パース済みのリクエストボディを受け取ります。最後に省略可能なコンテキストパラメーターを置けば、引き続きリクエストにアクセスできます。

このサンプルは完結したファイルです。[本を JSON として配信する](/ja/web/quick-start)のプロジェクトのように、`@chojs/web`を含むプロジェクトだけが必要です。その`app.ts`は変更しません。`arguments.ts`として保存します。

```ts
import {
  Args, Body, ChoWeb, type ChoWebContext, Controller, Get, Module, Param, Put, Query,
} from "@chojs/web";

const tags = (ctx: ChoWebContext) => ctx.url.searchParams.getAll("tag");

@Controller({ route: "books" })
class Books {
  @Put(":id")
  @Args(Param("id"), Query("notify"), Body())
  update(id: string, notify: string | undefined, body: unknown, ctx: ChoWebContext) {
    return { id, notify, body, path: ctx.url.pathname };
  }

  @Get("search")
  @Args(tags)
  search(values: string[]) { return { tags: values }; }

  @Put(":id/title")
  @Args(Body("title"), Body("constructor"))
  retitle(title: unknown, inherited: unknown) {
    return { title, inherited: inherited === undefined ? "undefined" : "set" };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (request: Request) => {
  const response = await app.handler(request);
  console.log(response.status, await response.text());
};
await show(new Request("http://library/books/42?notify=yes", {
  method: "PUT",
  body: JSON.stringify({ title: "The Odyssey" }),
}));
await show(new Request("http://library/books/search?tag=epic&tag=greek"));
await show(new Request("http://library/books/42/title", {
  method: "PUT",
  body: JSON.stringify({ title: "The Iliad" }),
}));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env arguments.ts
```

```sh [Node.js]
npx tsx arguments.ts
```

```sh [Bun]
bun run arguments.ts
```

:::

```text
200 {"id":"42","notify":"yes","body":{"title":"The Odyssey"},"path":"/books/42"}
200 {"tags":["epic","greek"]}
200 {"title":"The Iliad","inherited":"undefined"}
```

## リーダーを選ぶ {#choose-a-reader}

| リーダー | ソース全体 | 名前付きの値 |
| --- | --- | --- |
| `Param` | デコード済みのパスパラメーター | 文字列。chōは作成時に、名前を完全なパスと照合します |
| `Query` | クエリキーと最初の値のマップ | 最初の値、または`undefined` |
| `Header` | 名前を小文字にしたリクエストヘッダー | 大文字と小文字を区別しない検索の結果、または`undefined` |
| `Body` | パース済みのJSON。入力が空なら`undefined` | オブジェクトのプロパティ、または`undefined` |
| `Form` | URLエンコードされたフィールドと最初の値のマップ | フィールドの最初の値、または`undefined` |

ソース全体を得るには、リーダーを引数なしで呼び出します。1つのフィールドを得るには、文字列のキーを渡します。結果を変換するには、最後の引数としてバリデーターを渡し、ルートに[`validate()`](/ja/web/validation)を付けます。

`Body("key")`と`Form("key")`は、ボディ自身が持つキーを読み、継承されたキーは読みません。上の3番目のリクエストがそれを示しています。そのキーを持たないボディに対して`Body("constructor")`は`undefined`になります。JavaScriptの`body.constructor`であれば`Object`関数になるところです。

## 繰り返される値とボディを扱う {#work-with-repeated-values-and-bodies}

クエリのすべての値を得るには、`ctx.url.searchParams.getAll("tag")`を使います。マルチパートフォームには、`await ctx.req.formData()`を使います。[`Form`](/api/web#symbol-Form)はURLエンコードされたテキストをパースします。chōがボディをどう解釈するかは、リクエストのコンテンツタイプとは関係なく、選んだボディリーダーで決まります。

複数の[`Body`](/api/web#symbol-Body)引数は、キャッシュされた同じJSONのパース結果を使えます。`Body`と`Form`は、元になるテキストの読み取りを共有し、それぞれのパース済みの表現をキャッシュします。エンドポイントが受け付ける入力に合ったリーダーを選んでください。リーダーを宣言したハンドラーは、自分で`ctx.req`を読んではいけません。`Body()`がストリームを消費した後に`req.json()`を呼び出すと失敗します。

**ボディはサイズにかかわらず全体が読み込まれます。** `@chojs/web`には上限を設定するものがありません。ボディを受け取るルートに`@chojs/vendor-cho`の[`bodyLimit`](/ja/adapters/middlewares#bodylimit)を付けるか、アプリケーションの前段にあるプロキシの上限に頼ってください。

## カスタムリーダーを定義する {#define-a-custom-reader}

リーダーは、`(ctx) => value`という形の任意の関数です。上のサンプルの`tags`がその例です。繰り返されるクエリキーのすべての値を返します。これは`Query("tag")`ではできません。

```ts
const tags = (ctx: ChoWebContext) => ctx.url.searchParams.getAll("tag");
```

リーダーはPromiseを返せます。chōは、ルートのミドルウェアが次へ処理を渡した後、メソッドの直前に、リーダーを順に評価します。先のリーダーが失敗すると、後の読み取りは行われず、ハンドラーもスキップされます。TypeScriptは各パラメーターを、そのリーダーが返す型と照合するので、上の`search(values: number[])`はコンパイルできません。それでも、同じ型の2つのパラメーターをうっかり入れ替えてしまうことはあり得ます。

`@Args`を持つハンドラーも、`update`のように、最後の引数として[リクエストコンテキスト](/ja/web/context)を受け取ります。元のリクエストの転送など、どのリーダーも扱わないものに使ってください。
