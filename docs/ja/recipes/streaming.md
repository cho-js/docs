---
description: "chō のルートから改行区切りの JSON を ReadableStream として返します。クライアントは、次のレコードが生成されている間に各レコードを読み取れます。"
---

# レコードが利用可能になり次第、レスポンスをストリーミングする

クライアントが各レコードを個別に処理できる場合は、改行区切りの JSON を使います。ボディが `ReadableStream<Uint8Array>` である `Response` を返してください。下のコードでは、1 回の pull でレコードを 1 つ読み取るので、生成側が大きな JSON 配列を組み立てる必要はありません。

## 非同期のデータソースをエンコードする {#encode-an-async-data-source}

このサンプルは、独自のモジュールとリスナーを持つ完全なファイルです。必要なのは、[本を JSON として配信する](/ja/web/quick-start) のプロジェクトのような、`@chojs/web` を備えたプロジェクトだけで、そのプロジェクトの `app.ts` は使いません。`streaming.ts` として保存してください。

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

function asNdjson(records: AsyncIterable<unknown>): Response {
  const iterator = records[Symbol.asyncIterator]();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const row = await iterator.next();
        if (row.done) controller.close();
        else controller.enqueue(encoder.encode(JSON.stringify(row.value) + "\n"));
      } catch (error) {
        controller.error(error);
        await iterator.return?.();
      }
    },
    async cancel() { await iterator.return?.(); },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8" },
  });
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Controller()
class Exports {
  @Get("export")
  export() {
    async function* books() {
      try {
        yield { id: "41", title: "The Iliad" };
        await pause(2000); // stands for a slow source
        yield { id: "42", title: "The Odyssey" };
      } finally {
        console.log("source released"); // also when the client leaves early
      }
    }
    return asNdjson(books());
  }
}

@Module({ controllers: [Exports] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

`asNdjson` は、任意の `AsyncIterable` をレスポンスに変換します。`pull` はソースにレコードを 1 つずつ要求するので、クライアントが遅ければソースも遅くなります。`cancel` はクライアントが離脱したときに実行され、ソースが保持しているものを解放する機会を与えます。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env streaming.ts
```

```sh [Node.js]
npx tsx streaming.ts
```

```sh [Bun]
bun run streaming.ts
```

:::

## 試してみる: レコードが届く様子を見る {#try-it-watch-the-records-arrive}

2 つ目のターミナルで実行します。`-N` を付けると、`curl` はバイト列を届いた順に出力します。

```console
$ curl -N http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
{"id":"42","title":"The Odyssey"}
```

1 行目はすぐに表示され、2 行目は 2 秒後、リクエストがまだ開いている間に表示されます。ストリームが終了すると、サーバーのターミナルに `source released` と出力されます。

次は途中で離脱します。`--max-time 1` は、1 秒後に接続を閉じます。

```console
$ curl -N --max-time 1 http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
curl: (28) Operation timed out after 1006 milliseconds with 32 bytes received
```

サーバーは約 1 秒後に再び `source released` と出力します。ストリームがキャンセルされ、ジェネレーターの保留中のステップが終わった時点で、その `finally` が実行されました。

## クライアントと実際のソースに必要なこと {#what-a-client-and-a-real-source-need}

各行は単独でパースできますが、ネットワークのチャンクは 1 行を分割することも、複数の行を含むこともあります。クライアントは、読み取りの合間に不完全な行をバッファリングします。

データベースのカーソルでは、ブロックする可能性のある操作に `ctx.req.signal` を渡し、上のジェネレーターのように、生成側の `finally` でカーソルを解放してください。クライアントに意味のある HTTP ステータスが必要な場合は、ストリーミングのレスポンスを返す**前に**、権限を確認し、失敗する可能性のあるリソースを取得してください。ボディの送信が始まると、ステータスは送信済みです。生成側のエラーは、ストリームを終了させることしかできません。

[Fastify](/ja/adapters/fastify) では、`app.handler` がボディをバッファリングします。レコードが 1 つずつ届く様子を見るには、ネイティブのリスナーを使ってください。
