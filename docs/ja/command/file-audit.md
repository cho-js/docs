---
description: "カタログファイルに重複した識別子がないかを監査する単一コマンドの CLI を作り、ディスクを読まずにテストします。"
---

# カタログ監査コマンドを作る

カタログのインポートは、2 つのレコードが同じ識別子を使っていたら止まるべきです。ファイルを検査し、シェルスクリプトで扱いやすいステータスを報告する CLI を書きます。次に、ファイルシステムを読まずに重複の検出をテストします。同じファイルが Deno、Node.js、Bun で動きます。

このチュートリアルは、これまでのページで 1 つずつ紹介したものを組み合わせます。知らない用語があれば、先にそのページを読んでください。

| ここで使うもの | 紹介しているページ |
| --- | --- |
| `@Main`、暗黙のコマンド 1 つ | [コマンドのレイアウトを選ぶ](/ja/command/commands) |
| `token` と `provider`、クラスではない値 | [トークンとファクトリーで値を提供する](/ja/di/providers) |
| `overrides`、テストでのプロバイダーの置き換え | [CLI のコントラクトをテストする](/ja/command/testing) |
| ランチャー `cli.ts` とインストールのコマンド | [棚ラベルの CLI を作る](/ja/command/quick-start) |

## 1. 入力の操作を注入する {#_1-inject-the-input-operation}

`@chojs/command` をインストールしたディレクトリに、次の内容を `app.ts` として保存します。入力ファイルには、空でない行ごとに識別子が 1 つ入っています。コマンドは、その識別子を読み取る関数を `READ_CATALOG` トークンを通じて受け取ります。

<<< @/examples/audit/app.ts

1. `READ_CATALOG` は、ID の配列を非同期に返す関数の名前です。コントローラーは、このトークンをコンストラクターの依存関係として宣言します。
2. `factory: () => async () => …` では、インジェクターが外側の関数を 1 回呼び出してリーダーを取得します。`this.read()` を呼び出すたびに、その時点のファイルを開き、最新の内容を読み取ります。`readFile` は `node:fs/promises` のもので、3 つのランタイムすべてが提供しています。
3. `@Main()` は、実行ファイルが実行されると `check` を選びます。`seen` はこの呼び出しに属するので、同じアプリケーションを 2 回実行しても、それぞれ独立したセットから始まります。
4. 重複の分岐は診断を書き込み、`1` を返します。最後まで到達すると件数を出力して `0` を返し、ランチャーがそれをシェルに渡します。

## 2. ステータスをシェルに公開する {#_2-expose-the-status-to-the-shell}

ランチャーを `app.ts` の隣に `cli.ts` として保存します。棚ラベルのチュートリアルのランチャーをそのまま使います。どちらの例も `createApp` 関数をエクスポートしています。

<<< @/examples/audit/cli.ts

POSIX シェルで次を実行します。

::: code-group

```sh [Deno]
printf 'A17\nB21\n' > catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
printf 'A17\n' >> catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
echo $?
```

```sh [Node.js]
printf 'A17\nB21\n' > catalog.txt
npx tsx cli.ts
printf 'A17\n' >> catalog.txt
npx tsx cli.ts
echo $?
```

```sh [Bun]
printf 'A17\nB21\n' > catalog.txt
bun run cli.ts
printf 'A17\n' >> catalog.txt
bun run cli.ts
echo $?
```

:::

```text
Checked 2 identifiers
Duplicate identifier: A17
1
```

1 回目の呼び出しは `Checked 2 identifiers` を出力します。2 回目は stderr に `Duplicate identifier: A17` を報告し、ステータス `1` で終了します。[`@Main`](/api/command#symbol-Main) は呼び出しを直接受け取るので、`audit` というアクションの単語はありません。

Deno では、`--allow-read=catalog.txt` を付けるとリーダーがその 1 つのファイルを開けるようになり、`--allow-env` を付けると chō が 2 つのデバッグ用変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取れるようになります。どちらかのフラグがないと、Deno は止まって権限を尋ねます。

## 3. テストでディスクアクセスを置き換える {#_3-replace-disk-access-in-a-test}

`audit_test.ts` として保存します。オーバーライドがファイルの内容をメモリー上で渡すので、テストはカタログファイルを読まず、読み取りの権限も必要としません。

<<< @/examples/audit/audit_test.ts

::: code-group

```sh [Deno]
deno test audit_test.ts
```

```sh [Node.js]
npx tsx --test audit_test.ts
```

```sh [Bun]
bun test audit_test.ts
```

:::

2 つのテストが通ります。失敗するケースと通るケースの違いは偽のリーダーのデータだけで、どちらも、ランチャーが行う呼び出しである `run([])` を通じて本物の `check` メソッドを実行します。重複の検出もテストも、ファイルシステムの API には依存しません。

## 試してみる: 存在しないファイルを監査する {#try-it-audit-a-missing-file}

`catalog.txt` を削除し、ランチャーをもう一度実行します。リーダーは拒否され、エラーハンドラーは宣言されていないので、chō はエラーをステータス `1` で出力します。

```console
$ rm catalog.txt
$ deno run --allow-env --allow-read=catalog.txt cli.ts
Error: ENOENT: no such file or directory, open 'catalog.txt'
$ echo $?
1
```

Node.js では `npx tsx cli.ts`、Bun では `bun run cli.ts` と書きます。この失敗に専用のステータスとメッセージを与えるには、[失敗と終了コードを報告する](/ja/command/errors) にあるように、`ChoCommand.create` に `onError` を追加します。
