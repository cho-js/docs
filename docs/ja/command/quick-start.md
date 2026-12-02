---
description: "@chojs/command でコマンドを 1 つ宣言し、Deno、Node.js、Bun で実行して、その出力、ヘルプ、終了コードを確認します。"
---

# 棚ラベルの CLI を作る

コマンド `library label "The Odyssey" --shelf classics` はラベルを出力します。タイトルがない場合は、そのことをシェルスクリプトにも伝えます。まずプロジェクトディレクトリを用意します。[chō プロジェクトをセットアップする](/ja/guide/getting-started) で、各ランタイム向けのプロジェクトを作成できます。このチュートリアルに必要なパッケージは `@chojs/command` だけです。

::: code-group

```sh [Deno]
deno add jsr:@chojs/command
```

```sh [Node.js]
npx jsr add @chojs/command
```

```sh [Bun]
bunx jsr add @chojs/command
```

:::

Node.js では、セットアップのページで行っているように、プロジェクトを ES モジュールにし（`package.json` に `"type": "module"`）、`tsx` をインストールしておく必要もあります。後述のランチャーはトップレベルの `await` を使い、TypeScript のデコレーターは `tsx` が実行するためです。

## 1. コマンドを宣言する {#_1-declare-the-command}

`app.ts` として保存します。

<<< @/examples/command/app.ts

1. `@Help` はツールとそのアクションを説明します。`@Action("label", …)` により、最初の引数 `label` がこのメソッドを選択します。
2. `string: ["shelf"]` は shelf の値をテキストのまま保ちます。`alias` により、呼び出し側は `-s` と書けます。`default` はオプションがないときに `general` を補い、`describe` はヘルプでの説明になります。
3. `const [title] = args._` は最初の位置引数を読み取ります。それがなければ、アクションは stderr に書き込み、ステータス `2` を返します。成功した場合はラベルを出力し、そのまま関数の末尾に達して、ステータス `0` になります。
4. `@Module` はコントローラーを登録します。`ChoCommand.create` は、表示用のプログラム名とバージョンをパーサーに渡します。

## 2. プロセスに接続する {#_2-connect-the-process}

`app.ts` の隣に `cli.ts` として保存します。プロセスが引数をどこに保持し、終了コードをどう報告するかを知っているのは、このエントリーポイントだけです。

<<< @/examples/command/cli.ts

`node:process` は Deno、Node.js、Bun のいずれにもあるので、1 つのランチャーで 3 つすべてに対応できます。`process.argv.slice(2)` は、ランタイムとスクリプト名を除いた引数のリストです。`run` は終了コードで解決され、自分でプロセスを終了させることはありません。`finally` でアプリケーションをクローズすると、アプリケーションが作成したものが解放され、その後 `process.exit(code)` がステータスをシェルに報告します。

## 3. 成功、ヘルプ、失敗を試す {#_3-try-success-help-and-failure}

::: code-group

```sh [Deno]
deno run --allow-env cli.ts label "The Odyssey" -s classics
deno run --allow-env cli.ts label --help
deno run --allow-env cli.ts label
```

```sh [Node.js]
npx tsx cli.ts label "The Odyssey" -s classics
npx tsx cli.ts label --help
npx tsx cli.ts label
```

```sh [Bun]
bun run cli.ts label "The Odyssey" -s classics
bun run cli.ts label --help
bun run cli.ts label
```

:::

Deno で `--allow-env` が必要なのは、chō がアプリケーションの作成時に変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取るためです。このフラグがないと、Deno は停止して権限を求めます。`--allow-env=CHO_DEBUG,CHO_DEBUGLOG` とすれば、この 2 つの変数だけを許可できます。

1 つ目の呼び出しはラベルを出力します。

```text
[classics] The Odyssey
```

2 つ目は、chō が宣言から組み立てたヘルプを出力します。

```text
Usage: library label [options] [args]

Print a label for a book

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

最後の呼び出しは `Supply a book title.` を stderr に出力します。POSIX シェルでは、直後に `echo $?` を実行するとステータス `2` を確認できます。

## 試してみる: chō 自身が返す応答 {#try-it-the-answers-cho-gives-itself}

`label` に到達しないコマンドラインが 3 つあります。これらにはアプリケーションが応答し、どれに当たったのかはステータスからスクリプトにわかります。使っているランタイムの実行コマンド（`deno run --allow-env cli.ts`、`npx tsx cli.ts`、`bun run cli.ts` のいずれか）の後ろに書いてください。

| 引数 | 出力 | ステータス |
| --- | --- | --- |
| なし | 下記のグローバルヘルプ | `0` |
| `--version` | `library version 1.0.0` | `0` |
| `shelve` | stderr に `Error: Action 'shelve' not found. Use --help for usage information.` | `1` |

```text
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

## 次へ {#next}

- [コマンドのレイアウトを選ぶ](/ja/command/commands): `@Main` による暗黙のコマンド 1 つか、複数の名前付きアクションか。
- 上で使った宣言については、[フラグと位置引数を解析する](/ja/command/flags) と [CLI と一致するヘルプを書く](/ja/command/help)。
- [CLI のコントラクトをテストする](/ja/command/testing): 引数のリストを渡して `run` を呼び出し、ステータスをアサートします。
- [カタログ監査コマンドを作る](/ja/command/file-audit): 注入されたファイルリーダーを使う、単一コマンドの完全なプロジェクト。
- [CLI を配布する](/ja/command/shipping): `cli.ts` を `library` という名前の実行ファイルにする方法。
