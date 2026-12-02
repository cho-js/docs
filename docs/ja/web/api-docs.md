---
description: "@Docがルートについて記録する内容と、ルート、引数リーダー、バリデーターがOpenAPIドキュメントのエントリーになる仕組みを説明します。"
---

# ツール向けにHTTP APIを記述する

[`@Doc`](/api/web#symbol-Doc)は、ルートとその引数リーダーだけではわからない、クライアントに必要な情報を記録します。概要、オペレーションID、レスポンス、認証情報です。リクエストの処理方法は何も変わりません。`@chojs/openapi`はこれらの宣言を1つのドキュメントにまとめます。パッケージのインストールとドキュメントの配信は[OpenAPI ドキュメントを公開する](/ja/web/openapi)で扱います。このページは、そのドキュメントに何が入るかのリファレンスです。

## コントローラーをドキュメント化する {#document-a-controller}

このサンプルは完結したファイルです。[OpenAPI ドキュメントを公開する](/ja/web/openapi)のプロジェクトのように、`@chojs/web`と`@chojs/openapi`を含むプロジェクトが必要です。その`app.ts`は変更しません。`describe.ts`として保存します。

```ts
import { openApiDocument } from "@chojs/openapi";
import {
  Args, ChoWeb, Controller, Delete, Doc, Get, Middlewares, Module, Param, Query, validate,
} from "@chojs/web";

const pageNumber = {
  parse(value: unknown): number {
    const page = Number(value ?? 1);
    if (!Number.isInteger(page) || page < 1) throw new Error("page is a positive integer");
    return page;
  },
};

@Doc({ tags: ["catalog"], security: [{ bearer: [] }] })
@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Doc({ summary: "List the books", security: [] })
  @Get("")
  @Args(Query("page", pageNumber))
  list(page: number) { return { page, books: [] }; }

  @Doc({
    operationId: "findBook",
    summary: "Find a book by catalog ID",
    responses: { 200: { description: "Book record" }, 404: { description: "Unknown ID" } },
  })
  @Get(":id")
  @Args(Param("id"))
  find(id: string) { return { id }; }

  @Doc({
    deprecated: true,
    responses: { 200: { description: "The cover", contentType: "image/png" } },
  })
  @Get(":id/cover")
  cover() { return new Response(null, { status: 404 }); }

  @Doc({ hidden: true })
  @Delete(":id")
  remove() { return null; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api" });
const document = openApiDocument(app, {
  info: { title: "Library catalog", version: "1.0.0" },
  securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
  toJsonSchema: (validator) =>
    validator === pageNumber ? { type: "integer", minimum: 1 } : undefined,
});
for (const [path, item] of Object.entries(document.paths)) {
  for (const [method, operation] of Object.entries(item)) {
    console.log(method.toUpperCase(), path, JSON.stringify(operation));
  }
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env describe.ts
```

```sh [Node.js]
npx tsx describe.ts
```

```sh [Bun]
bun run describe.ts
```

:::

```text
GET /api/books {"operationId":"Books.list","tags":["catalog"],"summary":"List the books","security":[],"parameters":[{"name":"page","in":"query","schema":{"type":"integer","minimum":1}}],"responses":{"200":{"description":"OK"},"400":{"description":"The request is not valid"}}}
GET /api/books/{id} {"operationId":"findBook","tags":["catalog"],"summary":"Find a book by catalog ID","security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"Book record"},"404":{"description":"Unknown ID"}}}
GET /api/books/{id}/cover {"operationId":"Books.cover","tags":["catalog"],"deprecated":true,"security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"The cover","content":{"image/png":{}}}}}
```

4つのルートが宣言され、3つのオペレーションが出力されます。`remove`は非表示です。`list`のオペレーションIDはデフォルトで、コントローラーのクラス名とメソッド名です。`security: []`により、コントローラーの`bearer`要件があっても公開になります。`cover`はタグと要件を継承し、非推奨としてマークされます。非表示のものも含め、すべてのルートは引き続きリクエストを処理します。

## `@Doc`の各フィールドの働き {#what-each-doc-field-does}

| `@Doc`のフィールド | 指定先 | ドキュメントでの扱い |
| --- | --- | --- |
| `summary` | メソッド | オペレーションの`summary` |
| `operationId` | メソッド | オペレーションの`operationId`。デフォルトは`Books.find`のようなクラス名とメソッド名です。リファクタリング後もクライアントに同じ名前を使わせたいときに設定します。表示される各オペレーションには一意のIDが必要です |
| `responses` | メソッド | ステータスごとに指定します。エントリーには`description`（デフォルトはステータスのリーズンフレーズ）、`schema`としてのバリデーター、`"text/csv"`のようなメディアタイプを表す`contentType`（デフォルトは`application/json`）を指定できます |
| `description` | メソッド | オペレーションの`description`。コントローラーやフィーチャーモジュールの説明はドキュメントに入りません |
| `tags` | メソッド、コントローラー、フィーチャーモジュール | 3つのレベルのタグが、重複なしで積み重なります。タグのないオペレーションには、コントローラーのクラス名から`Controller`接尾辞を除いたものが付きます |
| `hidden` | メソッド、コントローラー、フィーチャーモジュール | いずれかのレベルで`true`にすると、オペレーションは除外されます |
| `deprecated` | メソッド、コントローラー、フィーチャーモジュール | いずれかのレベルで`true`にすると、オペレーションは非推奨としてマークされます |
| `security` | メソッド、コントローラー、フィーチャーモジュール | 最も近い宣言がドキュメントのデフォルトより優先されます。`security: []`は公開オペレーションを表します |

`security`が名前を挙げるスキームは、サンプルの`bearer`のように、すべて`securitySchemes`オプションに登録します。スキームが見つからない場合は`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`で、オペレーションIDが重複している場合は`CHO_OPENAPI_DUPLICATE_OPERATION_ID`で生成が止まります。ドキュメント全体の`security`、サーバーURL（`servers`）、タグの説明（`tags`）、追加のドキュメントURL（`externalDocs`）は、`@Doc`ではなくジェネレーターのオプションです。

## 入力とレスポンスがOpenAPIのエントリーになる仕組み {#how-inputs-and-responses-become-openapi-entries}

| ハンドラーの宣言 | 生成されるコントラクト |
| --- | --- |
| パスセグメント`:id` | `id`という名前の必須の`in: path`パラメーター。リーダーがそれを読まなくても生成されます。`Param("id", v)`がスキーマを与えない限り文字列です |
| `Query("page", v)`または`Header("x-branch", v)` | 名前付きパラメーター。バリデーターの入力スキーマがあればそれを使い、なければ文字列です。キーで読むパラメーターは必須としてマークされません |
| `Query(v)`、`Header(v)`または`Param(v)` | バリデーターのオブジェクトスキーマのプロパティごとに1つのパラメーター。スキーマが必須とする場合は必須です |
| `Body(v)`または`Form(v)` | `application/json`または`application/x-www-form-urlencoded`の必須のリクエストボディ |
| `Body("title", v)`または`Form("title", v)` | そのメディアタイプのオブジェクトのプロパティ。プロパティもボディも必須としてマークされません |
| 独自のリーダー関数 | 何も生成されません。記述できるソースを持たないためです |
| `2xx`レスポンスの宣言なし | 説明が`OK`の`200`。`201`や`204`を返す場合は明示的にドキュメント化します |
| `2xx`レスポンスの宣言がない`@Sse` | `text/event-stream`の`200` |
| バリデーター付きのリーダーを対象とする`validate()` | `400`レスポンス。宣言済みの場合を除きます |
| `@Ws` | ルートは除外されます |

`@Get(":id")`と`@Delete(":isbn")`のように、パスがパラメーター名だけ異なるハンドラーは、最初のものの名前で1つのパスアイテムを共有します。OpenAPIはこれらを1つのパスとして扱います。

バリデーターのJSON Schemaは、バリデーターがStandard JSON Schemaを実装していればバリデーター自身から得られ、そうでなければ上の`pageNumber`のようにジェネレーターの`toJsonSchema`オプションから得られます。再利用可能な定義（`$defs`）は`components.schemas`に移され、その参照は書き換えられます。順序と、スキーマがない場合の動作は[スキーマの取得元](/ja/web/openapi#where-a-schema-comes-from)にあります。

開発中に、ドキュメント化されたURLの背後にあるコントローラー、モジュール、ミドルウェアを調べるには、`printEndpoints(app)`を使います。[`@chojs/dev`でルートを調べる](/ja/web/mounted-routes)
