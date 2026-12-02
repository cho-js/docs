---
description: "クイックスタートを、注入されるストア、バリデーション付きのPOSTルート、Locationヘッダーで拡張し、各レスポンスをcurlで確認します。"
---

# 書き込み可能な本のカタログを作る

[本を JSON として配信する](/ja/web/quick-start)のアプリケーションを拡張し、クライアントが本を作成し、その`Location`をたどって、保存されたレコードを取得できるようにします。`catalog.ts`を追加し、`app.ts`を置き換え、`main.ts`はそのままにします。この例は、1つのアプリケーションが生きている間だけ、状態をメモリに保持します。

## 1. ストアに所有者を与える {#_1-give-the-store-an-owner}

`main.ts`の隣に`catalog.ts`を作成します。ストアは識別子を割り当て、レコードを所有します。HTTPとは独立してテストできます。

<<< @/examples/catalog/catalog.ts

## 2. ストアとルートを登録する {#_2-register-the-store-and-routes}

`app.ts`を次の内容に置き換えます。`main.ts`はそのままです。どちらのメソッドも、注入された同じ`Catalog`インスタンスを使います。POSTハンドラーは、バリデーターが成功した後にだけ、前後の空白を除いたタイトルを受け取ります。その[`@Doc`](/api/web#symbol-Doc)宣言は、APIの記述を読むツールのために`201`レスポンスを記録します。

<<< @/examples/catalog/app.ts

1. `dependencies: [Catalog]`は、`Library`に登録されたストアをコントローラーのコンストラクターに渡すよう、インジェクターに伝えます。そのため、POSTとその後のGETは、生成された同じ識別子を見つけられます。
2. `Body("title", bookTitle)`はフィールドを取り出します。`validate()`は`bookTitle.parse`を呼び出し、前後の空白を除いた文字列を`create`に渡します。不正な入力は、マップが変更される前に止まります。
3. `this.catalog.add(title)`はレコードを作成します。`Response.json`は実際のステータスと`Location`ヘッダーを設定します。`@Doc`は、そのレスポンスをOpenAPI向けに記述します。
4. `Param("id")`は、GETで識別子を読みます。`??`によるフォールバックは、検索でレコードが見つからないときにだけ404を返します。

## 3. レコードを作成して取得する {#_3-create-and-retrieve-a-record}

クイックスタートの`main.ts`を変更せずに使って、サーバーを起動します。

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

別のターミナルで、本を作成します。

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" The Odyssey "}'
HTTP/1.1 201 Created
location: /api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
Content-Type: application/json

{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

出力はDenoのもので、`date`と`content-length`の行は省いてあります。他のランタイムも、同じステータス、`Location`、ボディを出力します。識別子は異なります。ストアが本ごとに生成するからです。タイトルは前後の空白が除かれて届きます。`Location`ヘッダーのパスをコピーし、同じサーバーにリクエストします。

```console
$ curl http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

## 4. 2種類の失敗を確認する {#_4-check-two-distinct-failures}

空白だけのタイトルは、`create`が実行される前に、バリデーションミドルウェアが拒否します。

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" "}'
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":"Invalid request","source":"body","key":"title","issues":[{"message":"Supply a non-empty title"}]}
```

未知の識別子はルートに一致し、コントローラーが応答します。

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

| 送信 | 期待されるレスポンス | 応答したコンポーネント |
| --- | --- | --- |
| `{"title":" "}`を付けた`POST /api/books` | `key: "title"`を含む`400` | バリデーションミドルウェア |
| `GET /api/books/missing` | `{"error":"Book not found"}`を含む`404` | ルートの一致に成功した後のコントローラー |

## 試してみる：プロセスを再起動する {#try-it-restart-the-process}

Ctrl+Cでサーバーを止め、もう一度起動して、手順3でコピーしたパスをリクエストします。

```console
$ curl -i http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

新しいプロセスには、空のマップを持つ新しい`Catalog`があります。永続的なストレージを追加するには、データベースを使うストアを`Catalog`トークンで登録し、接続を所有するオブジェクトに[破棄](/ja/di/lifecycle)を実装します。

## 次のステップ {#next}

- [HTTP アプリケーションをメモリ内でテストする](/ja/web/testing)は、この書き込みと読み取りをポートなしで確認します。
- [OpenAPI ドキュメントを公開する](/ja/web/openapi)は、クライアントがこの2つのオペレーションを調べられるページを配信します。
