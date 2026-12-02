---
description: "chō のルートで ctx.req.formData() を使ってマルチパートのファイルアップロードを受け付け、@chojs/vendor-cho の bodyLimit でリクエストサイズを制限します。"
---

# マルチパートのファイルアップロードを受け付ける

ブラウザーのファイルアップロードは `multipart/form-data` を使います。`ctx.req.formData()` で読み取ってください。chō の引数リーダー [`Form`](/api/web#symbol-Form) は、URL エンコードされたテキストフィールド用です。

## リクエストを制限し、ファイルを調べる {#limit-the-request-and-inspect-the-file}

`@chojs/web` にはリクエストボディのサイズを制限するものがないため、アップロードのルートには `@chojs/vendor-cho` の [`bodyLimit`](/ja/adapters/middlewares#bodylimit) が必要です。パッケージをインストールします。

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

このサンプルは、独自のモジュールとリスナーを持つ完全なファイルです。必要なのは、[本を JSON として配信する](/ja/web/quick-start) のプロジェクトのような、`@chojs/web` と `@chojs/vendor-cho` を備えたプロジェクトだけで、そのプロジェクトの `app.ts` は使いません。`uploads.ts` として保存してください。

```ts
import { ChoWeb, type ChoWebContext, Controller, Middlewares, Module, Post } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { bodyLimit } from "@chojs/vendor-cho";

@Controller()
class Imports {
  @Middlewares(bodyLimit({ maxSize: 2 * 1024 * 1024 }))
  @Post("imports")
  async upload(ctx: ChoWebContext) {
    let form: FormData;
    try {
      form = await ctx.req.formData();
    } catch {
      return new Response("Expected a multipart form", { status: 400 });
    }
    const file = form.get("catalog");
    if (!(file instanceof File) || file.size === 0) {
      return new Response("Supply a file in the catalog field", { status: 400 });
    }
    return Response.json({ filename: file.name, bytes: file.size });
  }
}

@Module({ controllers: [Imports] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env uploads.ts
```

```sh [Node.js]
npx tsx uploads.ts
```

```sh [Bun]
bun run uploads.ts
```

:::

## 試してみる: ファイルを 1 つ送り、続いて拒否されるリクエストを 3 つ送る {#try-it-send-a-file-then-three-requests-that-are-refused}

```console
$ printf 'id,title\n42,The Odyssey\n' > books.csv
$ curl -F 'catalog=@books.csv' http://127.0.0.1:3000/imports
{"filename":"books.csv","bytes":24}
$ curl -F 'other=@books.csv' http://127.0.0.1:3000/imports
Supply a file in the catalog field
$ curl -H 'content-type: text/plain' -d 'plain text' http://127.0.0.1:3000/imports
Expected a multipart form
$ head -c 3000000 /dev/zero > big.csv
$ curl -s -o /dev/null -w '%{http_code}\n' -F 'catalog=@big.csv' http://127.0.0.1:3000/imports
413
```

2 番目と 3 番目の応答は `400` です。最後のリクエストは 2 MiB の上限を超える長さを宣言しているため、メソッドが実行される前に `bodyLimit` が拒否します。上限は、マルチパートのフレーミングを含むリクエストボディ全体を数えます。

長さを宣言していないリクエスト（`curl -H 'Transfer-Encoding: chunked' -F 'catalog=@big.csv' …`）は、`formData()` が読み込む間にカウントされます。その場合、読み込みはメソッドの中で失敗し、メソッドが何を返しても、ミドルウェアは `413` を返します。したがって、アップロードされたファイルを永続化する前の判断は、メソッドのある行に到達したことではなく、レスポンスをもとに行ってください。

## 小さなファイル 1 つより先へ {#beyond-one-small-file}

複数ファイルのフィールドでは、`form.getAll("catalog")` を調べ、各エントリーを検証してください。渡されたファイル名は表示用のメタデータとして扱い、バイト列を永続化する場合は保存用のキーを生成します。`formData()` はフォーム全体をメモリに保持します。大きな生のアップロードでは、ストリーミング形式を選び、バックプレッシャーとキャンセルに対応したストレージライターに `ctx.req.body` を渡してください。
