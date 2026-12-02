---
description: "@Help とフラグの宣言でコマンドを説明し、--help と --version が出力する正確なテキストを確認します。"
---

# CLI と一致するヘルプを書く

ヘルプは、コントローラーとメソッドのメタデータから生成されます。ハンドラーが通常必要とするサービスがオフラインでも、ユーザーはインストール済みのコマンドを調べられます。chō は起動時に宣言を検査し、コマンドの依存関係は、コマンドが実際に実行されるときに構築します。

## 操作を一度だけ説明する {#describe-an-operation-once}

`@chojs/command` をインストールしたプロジェクトに `help.ts` として保存します（インストールのコマンドは [棚ラベルの CLI を作る](/ja/command/quick-start) にあります）。

<<< @/examples/command/help.ts

::: code-group

```sh [Deno]
deno run --allow-env help.ts --help
deno run --allow-env help.ts label --help
```

```sh [Node.js]
npx tsx help.ts --help
npx tsx help.ts label --help
```

```sh [Bun]
bun run help.ts --help
bun run help.ts label --help
```

:::

Deno では、`--allow-env` を付けると、chō は 2 つのデバッグ用変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を、Deno が確認のために止まることなく読み取れます。ヘルプは stdout に出力され、ステータスは `0` です。

## グローバルヘルプ {#the-global-help}

`help.ts --help` と、引数なしの `help.ts` は、すべてのアクションを出力します。

```text
Usage: library <command> [options] [args]

Catalog:
  label   Print a shelf label
  import  Import books from a file

Commands:
  overdue

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

- 使用法の行は、`ChoCommand.create` に渡した `name` で始まります。
- アクションは、そのコントローラーの `@Help` の最初の行の下にグループ化されます。`@Help` のないコントローラーのアクションは `Commands` の下に入ります。
- 各アクションには、それ自身の `@Help` の最初の行が表示されます。`overdue` のように `@Help` のないアクションは、名前だけで表示されます。
- グループとアクションは、宣言の順序を保ちます。
- `--help` を付けた不明なアクションも、このテキストを出力します。`help.ts nope --help`。`--help` がなければ、不明なアクションはステータス `1` のエラーです。

## 1 つのアクションのヘルプ {#the-help-of-one-action}

`help.ts label --help` は、完全な説明と、そのアクションが宣言するフラグを出力します。

```text
Usage: library label [options] [args]

Print a shelf label
Pass the book title as one quoted argument.

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

`help.ts import --help` は、フラグのそのほかの書き方を示します。

```text
Usage: library import [options] [args]

Import books from a file

Options:
  -p, --preview     Read the file and change nothing
  --tag <value>...  Attach a tag
  --[no-]color
  --help            Show this help
  --version         Show the version
```

| オプションの表記 | 意味 |
| --- | --- |
| `-p, --preview` | フラグと、`alias` にあるその別名。短いものが先 |
| `--shelf <value>` | `string` フラグ。値を取ります |
| `--tag <value>...` | `collect` フラグ。繰り返せます |
| `--[no-]color` | `negatable` フラグ。`--color` または `--no-color` |
| `(default: general)` | `default` にあるそのフラグのエントリー。説明のあとに表示されます |
| `--help`、`--version` | 2 つの予約済みフラグ。どのヘルプでも最後に表示されます |

フラグは、`boolean`、`string`、`collect`、`negatable` のいずれかに名前があると表示されます。上の `color` のように `negatable` だけが宣言するフラグは、値のない `--[no-]color` として表示されます。`alias`、`default`、`describe` にしか名前のないフラグは表示されません。`describe` のエントリーだけでは行は追加されません。`describe` マップは [`CommandFlags`](/api/command#symbol-CommandFlags) のキーです。フラグは `boolean`、`string`、`collect`、`negatable` の順に並びます。

## 単一のコマンド {#a-single-command}

`@Main` モードでは、ヘルプのテキストは 1 つです。使用法、コントローラーの `@Help`、メソッドの `@Help`、そしてオプションの順です。[コマンドのレイアウトを選ぶ](/ja/command/commands#one-implicit-command) の `count.ts` は、両方のテキストとフラグ 1 つを持っています。`deno run --allow-env count.ts --help` は次のように出力します。

```text
Usage: count [options] [args]

Count words

Print the number of arguments
Quote an argument to keep its spaces.

Options:
  -q, --quiet  Print nothing
  --help       Show this help
  --version    Show the version
```

コントローラーのヘルプはプログラムの説明に、メソッドのヘルプは使い方の詳細に使います。アクションモードでは、コマンドの一覧の中で意味が通る最初の行を、各メソッドに付けます。

## 公開インターフェースを確認する {#check-the-public-interface}

| 呼び出し | 出力 |
| --- | --- |
| 名前付きアクションのある `library` | グローバルな使用法とコマンドのグループ |
| `library --help` | グローバルヘルプ。`@Main` モードでは単一のコマンドのヘルプ |
| `library label --help`、`library --help label` | `label` の使用法、説明、フラグ |
| `library nope --help` | グローバルヘルプ |
| `library --version` | そのバージョンで設定されていれば `library version 1.0.0` |
| `version` オプションのない `library --version` | `library (no version)` |

`@Help` のテキストは、空でない文字列でなければなりません。コマンドラインに `--help` と `--version` の両方があると、`--help` が優先されます。エイリアス、デフォルト、引数の例を見直すときは、実際のヘルプコマンドを実行します。

## 試してみる: 説明のないフラグに説明を付ける {#try-it-describe-the-flag-without-a-description}

`import` のヘルプでは、`--[no-]color` にテキストがありません。`help.ts` で、そのアクションの `describe` マップにエントリーを追加します。

```ts
describe: {
  preview: "Read the file and change nothing",
  tag: "Attach a tag",
  color: "Colour the report",
},
```

`import --help` をもう一度実行します。その行は次のようになります。

```text
  --[no-]color      Colour the report
```
