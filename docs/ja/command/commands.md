---
description: "暗黙の @Main コマンド 1 つと、名前付きの @Action コマンドのどちらを使うかを選び、名前、グループ、継承されたコマンドの規則を学びます。"
---

# コマンドのレイアウトを選ぶ

`library "The Odyssey"` のように実行ファイルが引数を直接受け取る場合は、[`@Main`](/api/command#symbol-Main) を使います。`library label "The Odyssey"` のように最初の単語がサブコマンドを選ぶ場合は、`@Action("label")` を使います。

## 暗黙のコマンド 1 つ {#one-implicit-command}

`@chojs/command` をインストールしたプロジェクトに `count.ts` として保存します（インストールのコマンドは [棚ラベルの CLI を作る](/ja/command/quick-start) にあります）。

<<< @/examples/command/count.ts

::: code-group

```sh [Deno]
deno run --allow-env count.ts a b
```

```sh [Node.js]
npx tsx count.ts a b
```

```sh [Bun]
bun run count.ts a b
```

:::

どれも `main: 2` を出力します。`Count` はモジュールの `controllers` リストに登録されており、そのモジュールを `ChoCommand.create` が受け取ります。コンテキストはコマンドを `"main"` として識別します。すべての位置引数がハンドラーで使えます。どの単語もコマンド名として取られないので、`count.ts label x` も `main: 2` を出力します。`@Main` の第 1 引数は、`@Action` の第 2 引数と同じく、コマンドのフラグを宣言します。`count.ts -q a b` は何も出力しません。`count.ts --help` が出力する内容は [CLI と一致するヘルプを書く](/ja/command/help#a-single-command) にあります。Deno では、`--allow-env` を付けると、chō は 2 つのデバッグ用変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を、Deno が確認のために止まることなく読み取れます。

## 名前付きアクション {#named-actions}

公開インスタンスメソッドのそれぞれに `@Action(name, flags?)` を付け、そのコントローラーを登録します。アクションは、一致した名前を取り除いた引数を受け取ります。アクション、モジュール、プロセスのエントリーポイントの完全な例は [棚ラベルの CLI を作る](/ja/command/quick-start) にあります。

コマンドアプリケーションは、`@Main` を 1 つ、または名前付きアクションを 1 つ以上宣言しなければなりません。chō は作成時にモジュールグラフ全体を検査するので、インポートしたモジュールにある 2 つ目の `@Main` でも失敗します。コントローラーの通常のヘルパーメソッドは、コマンドとしてデコレートしない限り、実装の内部にとどまります。

名前と、それを持つメソッドの規則は次のとおりです。

- 名前は空でない文字列で、空白を含まず、`-` で始まりません。それ以外の文字はどれも使えます。`x-y`、`v1.2`、`42` は名前です。
- 名前はアプリケーション全体で 1 つの名前空間を共有します。どのコントローラーやモジュールにあっても、同じ名前のアクションが 2 つあればエラーです。
- 入れ子のサブコマンドはありません。`library shelf add` は位置引数 `add` を伴うアクション `shelf` であり、グループ `shelf` の中のアクション `add` ではありません。
- コマンドメソッドは、文字列の名前を持つ、公開された非 static のメソッドで、`@Main` または `@Action` を多くても 1 つ持ちます。

規則に違反すると、それぞれコードを持つ `ChoError` になります。デコレーターでの誤りは、クラスが定義されるときにスローされます。アプリケーション全体での誤りは、`ChoCommand.create` がスローします。

| 誤り | スローするもの | コード |
| --- | --- | --- |
| 空である、空白を含む、または `-` で始まる名前 | デコレーター | `CHO_COMMAND_INVALID_ARGUMENT` |
| static、`#private`、またはシンボル名のメソッドに付けた `@Main` や `@Action` | デコレーター | `CHO_COMMAND_INVALID_TARGET` |
| 1 つのメソッドに付けた 2 つ目の `@Main` や `@Action` | デコレーター | `CHO_COMMAND_DUPLICATE_DECORATOR` |
| アプリケーションにコマンドがない | `ChoCommand.create` | `CHO_COMMAND_NO_COMMANDS` |
| `@Main` と `@Action` の併用 | `ChoCommand.create` | `CHO_COMMAND_MIXED_COMMANDS` |
| 複数の `@Main` | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_MAIN` |
| 同じ名前のアクションが 2 つ | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_ACTION` |

重複のメッセージには両方のメソッドの名前が入ります。`Duplicate @Action("label"): declared on Catalog.label and Labels.print`。コードを判定する方法は [失敗と終了コードを報告する](/ja/command/errors#fail-at-startup) にあります。

## コマンドをグループ化し、拡張する {#group-and-extend-commands}

コントローラーを使うと、在庫管理やレポートといったアクションをグループにまとめられます。各コントローラーに [`@Help`](/api/command#symbol-Help) の見出しを付けると、グローバルヘルプでそのアクションがグループ化されます。見出しのないコントローラーのアクションは `Commands` の下に並びます。[CLI と一致するヘルプを書く](/ja/command/help) では両方を出力しています。別々のモジュールが、それぞれのプロバイダーを所有しながら、同じ実行ファイルにコマンドを提供できます。

サブクラスは、デコレートされたコマンドを基底クラスから継承します。オーバーライドは、自分でコマンドを宣言しない限り、継承したコマンドを保ちます。オーバーライドに付けた `@Help` や `@Middlewares` は親の宣言に追加され、`@Action(…)` を付けるとコマンドが置き換わります。`archive.ts` として保存します。

<<< @/examples/command/archive.ts

コントローラーは `Archive` だけです。その `list` メソッドは基底のメソッドをオーバーライドしますが、引き続きアクション `list` に応答します。

```console
$ deno run --allow-env archive.ts list classics
Archive
Books on shelf classics
$ deno run --allow-env archive.ts
Usage: library <command> [options] [args]

Commands:
  list   List the books of a shelf
  count

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

Node.js では `npx tsx archive.ts`、Bun では `bun run archive.ts` と書きます。コマンドをコントローラー間で移動したあとは、グローバルヘルプを確認し、公開される名前とグループ分けを検証します。

## コマンドの背後にあるモジュールを見つける {#find-the-module-behind-a-command}

[カタログ監査コマンドを作る](/ja/command/file-audit) では、ルートモジュールが `AuditModule` としてエクスポートされています。そのコマンドを一覧表示するインスペクターは、開発用のパッケージ `@chojs/dev` にあります。

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

監査の `app.ts` の隣に `inspect.ts` として保存します。

<<< @/examples/audit/inspect.ts

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
COMMAND
main  Audit.check  AuditModule
```

この表は `Audit.check` と、それを所有するモジュールを示しています。CLI を調べるには、モジュールのクラスを渡します。chō が宣言を読み取るとき、ファイルリーダーとアクションは実行されません。[アプリケーションを調べる](/ja/advanced/inspect-application)

## 試してみる: 2 つのレイアウトを混在させる {#try-it-mix-the-two-layouts}

`count.ts` で `Action` をインポートし、`Count` に 2 つ目のメソッドを追加します。

```ts
@Action("total")
total() {}
```

ファイルをもう一度実行します。コマンドラインが読まれる前に `ChoCommand.create` がスローし、ランタイムはエラーをスタックとともに出力します。

```text
ChoError: Mixing @Main and @Action methods in the same application is not allowed
```

その `code` は `CHO_COMMAND_MIXED_COMMANDS` です。`count` から `@Main()` を削除するか、`total` を削除して、レイアウトをどちらか 1 つにします。
