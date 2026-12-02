---
description: "chō のルートから、生成したレポートやディスク上のファイルを Content-Disposition 付きでダウンロードとして送信します。Deno、Node.js、Bun に対応します。"
---

# ファイルをダウンロードとして送信する

`Content-Disposition` を `attachment` に設定し、バイト列に合った `Content-Type` を選びます。レスポンスボディは、メモリからでもファイルストリームからでも作れます。

このサンプルは、独自のモジュールとリスナーを持つ完全なファイルです。必要なのは、[本を JSON として配信する](/ja/web/quick-start) のプロジェクトのような、`@chojs/web` を備えたプロジェクトだけで、そのプロジェクトの `app.ts` は使いません。`downloads.ts` として保存してください。ルートは 2 つあります。メモリ上で生成する小さなレポートと、`node:fs` でディスクからストリーミングする既存のファイルです。`node:fs` は Deno、Node.js、Bun のいずれにもあります。

```ts
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

const archivePath = "./exports/catalog.zip"; // a fixed path the application owns

@Controller()
class Downloads {
  @Get("inventory.csv")
  inventory() {
    const report = "id,title\r\n41,The Iliad\r\n42,The Odyssey\r\n";
    return new Response(report, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="inventory.csv"',
      },
    });
  }

  @Get("archive")
  async archive() {
    let size: number;
    try {
      size = (await stat(archivePath)).size;
    } catch (error) {
      if ((error as { code?: string }).code === "ENOENT") {
        return new Response("Export unavailable", { status: 404 });
      }
      throw error;
    }
    const body = Readable.toWeb(createReadStream(archivePath)) as ReadableStream<Uint8Array>;
    return new Response(body, {
      headers: {
        "content-type": "application/zip",
        "content-length": String(size),
        "content-disposition": 'attachment; filename="catalog 2026.zip"',
      },
    });
  }
}

@Module({ controllers: [Downloads] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

2 つ目のルート用のファイルを作成してから、サーバーを起動します。Deno では、プロセスにこのフォルダーの読み取り権限が必要です。

```sh
mkdir -p exports
head -c 300000 /dev/urandom > exports/catalog.zip
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env --allow-read=exports downloads.ts
```

```sh [Node.js]
npx tsx downloads.ts
```

```sh [Bun]
bun run downloads.ts
```

:::

## 生成したレポートを確認する {#check-the-generated-report}

```console
$ curl -D - -o inventory.csv http://127.0.0.1:3000/inventory.csv
HTTP/1.1 200 OK
content-type: text/csv; charset=utf-8
content-disposition: attachment; filename="inventory.csv"
content-length: 40

$ cat inventory.csv
id,title
41,The Iliad
42,The Odyssey
```

これは Deno の出力で、`date` の行は省いています。ルートが設定する 2 つのヘッダーは、Node.js と Bun でも同じです。それ以外のヘッダー行はランタイムによって異なります。動的に生成する CSV では、CSV ライターを使ってフィールドの値を引用符で囲み、エスケープしてください。

## ディスク上のファイルを確認する {#check-the-file-from-disk}

```console
$ curl -s -D - -o got.zip http://127.0.0.1:3000/archive
HTTP/1.1 200 OK
content-type: application/zip
content-disposition: attachment; filename="catalog 2026.zip"
content-length: 300000

$ cmp got.zip exports/catalog.zip && echo identical
identical
$ mv exports/catalog.zip exports/away.zip
$ curl -i http://127.0.0.1:3000/archive
HTTP/1.1 404 Not Found
```

- `stat` はレスポンスを作成する前に実行されるため、ファイルがない場合は `404` になります。ボディの送信が始まった後では、エラーはダウンロードを途中で打ち切ることしかできません。
- `Readable.toWeb(createReadStream(path))` は、`Response` が受け取る `ReadableStream` を返します。ファイルは丸ごと読み込まれるのではなく、クライアントが消費するのに合わせて読み取られます。
- ルートは、`stat` の結果から `content-length` を宣言します。Deno と Node.js はそれを送信します。Bun はストリームを、長さなしのチャンク形式で送信します。
- ダウンロード時のファイル名は、保存先のパスとは無関係に決めます。ここでの例のように空白を含む名前は、二重引用符で囲む必要があります。ユーザーが選んだエクスポートの場合は、識別子からアプリケーションが所有するパスを引いてください。リクエストからパスを組み立ててはいけません。
- ブラウザーがファイルをインラインで表示する場合は、ストリームを変更する前に `Content-Disposition` を確認してください。

[Fastify](/ja/adapters/fastify) でダウンロードをテストするときは、ネイティブのリスナーを使ってください。Fastify では `app.handler` がボディをバッファリングします。
