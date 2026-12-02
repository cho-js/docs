---
description: "1 つのカタログサービスを HTTP ルート、コマンドラインのアクション、メッセージのサブスクリプションから呼び出し、Deno、Node.js、Bun でインメモリ実行します。"
---

# 1 つのカタログを HTTP、CLI、メッセージで公開する

この例の HTTP、コマンド、メッセージの各コントローラーは、いずれも `Catalog.shelf(id)` を呼び出します。それぞれが自分の入力形式から ID を読み取り、結果を HTTP レスポンス、CLI の終了ステータス、またはメッセージの返信に変換します。3 つの例はすべてインメモリで動作します。

## カタログにモジュールを用意する {#give-the-catalog-a-module}

プロジェクトディレクトリから始めます。[chō プロジェクトをセットアップする](/ja/guide/getting-started) で、ランタイムごとの作成方法を説明しています。このページでは、3 つのアプリケーションパッケージを使います。

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
deno add jsr:@chojs/command
deno add jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/web
npx jsr add @chojs/command
npx jsr add @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/web
bunx jsr add @chojs/command
bunx jsr add @chojs/message
```

:::

次の共有コードを `catalog.ts` として保存します。

```ts
import { Injectable, Module } from "@chojs/web";

@Injectable()
export class Catalog {
  private readonly shelves = new Map([["42", "B2"]]);

  shelf(id: string) {
    return this.shelves.get(id);
  }
}

@Module({ providers: [Catalog], exports: [Catalog] })
export class CatalogModule {}
```

`@Injectable()` は、コンストラクター依存関係のないカタログを宣言します。同じクラストークンで登録してエクスポートすることで、インポートする各モジュールは、自分のコントローラーでカタログを要求できます。検索は棚か `undefined` のどちらかを返すため、各コントローラーは、存在しない本を呼び出し側の語彙で表現できます。

各アプリケーションパッケージは `Injectable` と `Module` をエクスポートしており、そのいずれかで宣言したモジュールは、別の種類のアプリケーションからもインポートできます。このファイルでは `@chojs/web` からインポートしていますが、`@chojs/command` や `@chojs/message` でも同じです。これらの土台である内部パッケージ `@chojs/core` を、アプリケーションがインストールすることはありません。

以下の各ルートモジュールは、このモジュールをインポートし、自分のコントローラーを宣言します。それぞれ独立してデプロイできます。この方法で作成した各アプリケーションは、自分のインスタンスを所有します。プロセス間で可変の状態を共有するには、外部ストアを使ってください。1 つのプロセス内の 2 つのエントリーポイントについては、[HTTP とメッセージでストアを共有する](/ja/message/with-web) を参照してください。

## ブラウザーにリソースを返す {#return-a-resource-to-a-browser}

`http.ts` として保存します。ここでは、ID が存在しないことは HTTP の関心事です。カタログが HTTP エラーを組み立てる必要はありません。

```ts
import { Args, ChoWeb, Controller, Get, HttpError, Module, Param } from "@chojs/web";
import { Catalog, CatalogModule } from "./catalog.ts";

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const shelf = this.catalog.shelf(id);
    if (shelf === undefined) throw new HttpError(404, "Unknown book");
    return { id, shelf };
  }
}

@Module({ imports: [CatalogModule], controllers: [Books] })
class HttpRoot {}

const web = await ChoWeb.create(HttpRoot);
try {
  for (const id of ["42", "99"]) {
    const response = await web.handler(new Request("http://library/books/" + id));
    console.log(response.status, await response.text());
  }
} finally {
  await web.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env http.ts
```

```sh [Node.js]
npx tsx http.ts
```

```sh [Bun]
bun run http.ts
```

:::

```text
200 {"id":"42","shelf":"B2"}
404 {"error":"Unknown book"}
```

Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取れるようになります。このフラグがないと、Deno は停止して権限を求めます。

`@Args(Param("id"))` は URL から ID を取り出します。`catalog.shelf(id)` が共有の検索を実行します。`HttpError` をスローすると、見つからなかった結果に HTTP ステータスが付き、成功時のオブジェクトは JSON レスポンスになります。

同じハンドラーをソケットや Fetch イベント経由で公開するには、[各プラットフォームで chō を実行する](/ja/guide/runtimes) に進んでください。

## シェルに結果を報告する {#report-a-result-to-the-shell}

`cli.ts` として保存します。呼び出し側が必要とするのは、1 行のテキストと終了ステータスです。`0042` のような識別子をそのまま保つために、名前付きの文字列フラグを使います。

```ts
import { Action, ChoCommand, type ChoCommandContext, Controller, Module } from "@chojs/command";
import { Catalog, CatalogModule } from "./catalog.ts";

@Controller({ dependencies: [Catalog] })
class Desk {
  constructor(readonly catalog: Catalog) {}

  @Action("locate", { string: ["id"], describe: { id: "Book identifier" } })
  locate({ args }: ChoCommandContext) {
    const shelf = typeof args.id === "string" ? this.catalog.shelf(args.id) : undefined;
    if (shelf === undefined) {
      console.error("Unknown book");
      return 1;
    }
    console.log(shelf);
    return 0;
  }
}

@Module({ imports: [CatalogModule], controllers: [Desk] })
class CommandRoot {}

const cli = ChoCommand.create(CommandRoot, { name: "library" });
try {
  console.log(await cli.run(["locate", "--id", "42"]));
} finally {
  await cli.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env cli.ts
```

```sh [Node.js]
npx tsx cli.ts
```

```sh [Bun]
bun run cli.ts
```

:::

```text
B2
0
```

`string: ["id"]` は、フラグの読み取り方をパーサーに伝えます。アクションは、その文字列値を同じ検索に渡します。成功すると、アクションは棚を出力して `0` を返します。`run` がその値を返し、最後の行がそれを出力します。棚が見つからない場合は、診断メッセージを標準エラーに書き出し、ステータス `1` を返します。`"42"` を `"99"` に置き換えると、出力は `Unknown book`、続いて `1` になります。

`["locate", "--help"]` を渡すと、宣言から組み立てられたインターフェースを確認できます。

```text
Usage: library locate [options] [args]

Options:
  --id <value>  Book identifier
  --help        Show this help
  --version     Show the version
0
```

配布する実行ファイルでは、ランチャーがプロセスの引数を `run` に渡し、終了ステータスを引き継ぎます。[棚ラベルの CLI を作る](/ja/command/quick-start)

## 別のサービスに応答する {#answer-another-service}

`subscriber.ts` として保存します。トピックとリクエスト／返信の型は、呼び出し側のサービスからもインポートできるコントラクトにまとめます。存在しない本は、リクエスト元がコードで識別できるドメインエラーです。

```ts
import {
  ChoMessage, ChoMessageClient, contract, Controller, localSender,
  Module, ReplyError, Subscribe,
} from "@chojs/message";
import { Catalog, CatalogModule } from "./catalog.ts";

const Locate = contract<string, string>({ topic: "books.locate" });

@Controller({ dependencies: [Catalog] })
class Lookups {
  constructor(readonly catalog: Catalog) {}

  @Subscribe(Locate)
  locate(id: string) {
    const shelf = this.catalog.shelf(id);
    if (shelf === undefined) throw new ReplyError(404, "Unknown book");
    return shelf;
  }
}

@Module({ imports: [CatalogModule], controllers: [Lookups] })
class MessageRoot {}

const messages = await ChoMessage.create(MessageRoot);
try {
  const client = new ChoMessageClient(localSender(messages));
  console.log(await client.request(Locate, "42"));
} finally {
  await messages.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env subscriber.ts
```

```sh [Node.js]
npx tsx subscriber.ts
```

```sh [Bun]
bun run subscriber.ts
```

:::

`B2` と出力されます。

`@Subscribe(Locate)` は、メソッドを共有のトピックに結び付け、デコードした JSON 文字列を渡します。メソッドは、成功したリクエストには棚を返し、そうでなければ公開用の `ReplyError` をスローします。ローカルクライアントは、型付きの呼び出し側が NATS 経由で使うのと同じ JSON 変換を行います。リクエストが `"99"` の場合、`client.request` はその `ReplyError` で拒否されます。ここでは何もそれをキャッチしないため、ランタイムが `ReplyError: Unknown book` とスタックトレースを報告します。

呼び出し側が別のプロセスになったら、[NATS センダー](/ja/message/nats)を使います。返信のないイベントには、イベントコントラクトを定義し、[Kafka](/ja/message/kafka) または [JetStream](/ja/message/jetstream) を通じて発行します。信頼できないペイロードを受け付けるには、[共有コントラクト](/ja/message/contracts)に実行時バリデーターを追加してください。
