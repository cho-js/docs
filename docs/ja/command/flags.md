---
description: "コマンドのフラグを宣言し、@chojs/command がコマンドラインの各単語をどう読み取り、どうやってコマンドを見つけるかを確認します。"
---

# フラグと位置引数を解析する

表記や型が意味を持つフラグは宣言します。たとえば、カタログの識別子は先頭にゼロが付くことがあります。フラグを `string` として宣言すると、その文字が保たれます。

`@chojs/command` をインストールしたプロジェクトに `import.ts` として保存します（インストールのコマンドは [棚ラベルの CLI を作る](/ja/command/quick-start) にあります）。2 つのアクションは、実行されたコマンドと受け取った引数を出力します。

<<< @/examples/command/import.ts

::: code-group

```sh [Deno]
deno run --allow-env import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Node.js]
npx tsx import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Bun]
bun run import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

:::

```text
import {"_":["books.csv"],"branch":"007","tag":["new","fiction"],"p":true,"preview":true,"color":false}
```

コマンドは、位置引数 `books.csv`、文字列 `"007"` としての branch、配列に入った 2 つのタグ、エイリアスの両方の名前での `true`、否定されたフラグの `false` を受け取ります。`string` がないと、数値に見えるフラグの値は数値になることがあります。Deno では、`--allow-env` を付けると、chō は 2 つのデバッグ用変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を、Deno が確認のために止まることなく読み取れます。

`import books.csv` だけの場合は、デフォルトが適用されます。

```text
import {"_":["books.csv"],"branch":"001","color":true,"preview":false,"p":false,"tag":[]}
```

## フラグの宣言を選ぶ {#choose-a-flag-declaration}

`@Action` の第 2 引数と `@Main` の第 1 引数は、[`CommandFlags`](/api/command#symbol-CommandFlags) オブジェクトです。

| 設定 | 意味 |
| --- | --- |
| `boolean` | 次の単語を消費しないスイッチ |
| `string` | 渡されたテキストをそのまま保つ |
| `collect` | 繰り返された値を配列に集める |
| `negatable` | 真偽値のオプションに `--no-name` を受け付ける |
| `alias` | 短いフラグを含む別名を対応付ける |
| `default` | フラグが省略されたときに使う値 |
| `describe` | コマンドのヘルプに表示されるテキスト |

コマンドのフラグは、そのコマンドが実行されるときに、そのときにだけ適用されます。上の `list` は `--branch` について何も知りません。不正な宣言は、クラスが定義されるときにスローされます。型の誤ったリストやマップには `CHO_COMMAND_INVALID_FLAGS`、表にないキー（たとえば `strings`）には `CHO_CORE_UNKNOWN_OPTION`、`help` または `version` という名前のフラグには `CHO_COMMAND_RESERVED_FLAG` です。

必須の値や許される組み合わせは、コマンドまたはミドルウェアの中で検査します。パーサーが扱うのは構文です。何が有効な入力であるかは、コマンドが決めます。

## 各単語の読み取り方 {#how-each-word-is-read}

宣言されていないフラグもハンドラーに届きます。その型はコマンドラインだけから決まります。次の表は、`import.ts` のあとに書いた引数と、コマンドが受け取るものを示します。各行は上のファイルで実行したものです。

| 引数 | 結果 |
| --- | --- |
| `import 007 0x10 1e3` | `_: ["007", "0x10", "1e3"]`。位置引数は入力されたままの文字列です |
| `import --branch 7` | `branch: "7"`。宣言された `string` は入力されたまま保たれ、`007` は `"007"` のままです |
| `import --out dir --copies=007` | `out: "dir"`、`copies: 7`。宣言されていないフラグは次の単語を値として取り、数値に見える値は数値になります |
| `import -xp` | `x: true`、`p: true`、`preview: true`。短いフラグはまとめて書けます |
| `import -5 3` | `_: ["-5", "3"]`。負の数は位置引数です。数字は、宣言されているときにだけフラグになります（`-1` には `boolean: ["1"]`） |
| `import --offset -5` | `offset: -5` |
| `import --branch ""` | `branch: ""`。空の単語は値です |
| `import -p=false`、`import --preview=false` | どちらの形式でも `preview: false` |
| `import --no-color`、`import --color=false` | `color: false` |
| `import a -- --branch b` | `_: ["a", "--branch", "b"]` で、`branch` はデフォルトのままです。`--` のあとの単語は位置引数です |
| `-- import a` | コマンドなし。`--` のあとの単語がコマンドを指すことはありません。グローバルヘルプがステータス `0` で出力されます。`bun run` は先頭の `--` を自分で消費するので、Bun ではこの行は `import` を実行します |
| `--help import` | `import` のヘルプ。`--help` と `--version` は値を取らず、コマンドに渡されることもありません |
| `--no-help import x`、`--help=false import x` | `import` を実行します。どちらの形式も予約済みフラグをオフにします |
| `--profile list import books.csv` | `profile: true` と `_: ["import", "books.csv"]` で `list` を実行します。理由は次の節で説明します |

## コマンドを見つける {#finding-the-command}

アクションモードでは、コマンドは、アクションの名前であり、かつフラグでも、アプリケーションが宣言したフラグの値でも、`--` のあとでもない最初の単語です。コマンドが見つかる前に値だとわかるのは、アプリケーションが `string` または `collect` として宣言したフラグの直後の単語だけです。`--profile list import books.csv` が `list` を実行するのはそのためです。`--profile` が値を取ることを示すものはなく、`list` はアクションの名前です。

コマンドの前に置けて値を取るフラグは、`parseOptions` に入れます。`import.ts` で、アプリケーションを作成する呼び出しを変更します。

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  parseOptions: { string: ["profile"], boolean: ["verbose"] },
});
```

これで、同じコマンドラインが `import` を選び、`"list"` を profile として渡します。

```text
import {"_":["books.csv"],"profile":"list","branch":"001","color":true,"verbose":false,"preview":false,"p":false,"tag":[]}
```

アクションが選ばれると、そのフラグの宣言はアプリケーションのパーサーのオプションと結合されます。[`ParserOptions`](/api/command#symbol-ParserOptions) は、コマンドと同じく `boolean`、`string`、`collect`、`negatable`、`alias`、`default` を受け取り、さらにパーサー独自の `stopEarly`、`"--"`、`unknown` を受け取ります。どの単語もアクションの名前でない場合、`--` より前の最初の位置引数が不明なアクションとして、ステータス `1` で報告されます。

## コンテキストを読み取る {#read-the-context}

コマンドメソッド、そのミドルウェア、そのエラーハンドラーは、実行ごとに 1 つの [`ChoCommandContext`](/api/command#symbol-ChoCommandContext) を受け取ります。

| プロパティ | 保持するもの |
| --- | --- |
| `args` | 解析済みのコマンドライン。`_` に位置引数が入り、ほかにフラグが入ります。アクションモードでは、`_` にアクションの名前は含まれません |
| `argv` | `run` に渡されたままのコマンドライン |
| `command` | 実行されるコマンド。`"main"`、またはアクションの名前 |
| `state` | その実行のための `Map`。ミドルウェアが設定したものを、後続のミドルウェアとコマンドが読み取ります |

chō は予約済みの長いフラグ `--help` と `--version` を消費します。これらが `args` に入ることはありません。`-h` や `-v` のような短い名前は、引き続きアプリケーションで使えます。

## 試してみる: 識別子のゼロを保つ {#try-it-keep-the-zeros-of-an-identifier}

宣言された `string` フラグと宣言されていないフラグに、同じ値を渡します。引数は、使っているランタイムの実行コマンド、たとえば `deno run --allow-env import.ts` のあとに書きます。

```console
$ deno run --allow-env import.ts import --branch 007 --copies 007
import {"_":[],"branch":"007","copies":7,"color":true,"preview":false,"p":false,"tag":[]}
```

`branch` はゼロを保ち、`copies` は数値 `7` になりました。`007` と `7` が別々の branch を指すなら、両者を区別しているのは `string` の宣言です。フラグがアクションの前に置かれる可能性があるなら、その宣言を `parseOptions` に入れておきます。
