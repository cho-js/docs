---
description: "chō のコマンドラインアプリケーションのランチャーを、ツール名の付いた実行ファイルにします。コンパイルするか、bin エントリー経由でインストールします。"
---

# CLI を配布する

チュートリアルでは `deno run --allow-env cli.ts label …` を実行します。ツールのユーザーが入力するのは `library label …` です。このページでは、[棚ラベルの CLI を作る](/ja/command/quick-start) の `app.ts` と `cli.ts` を使って、前者から後者へ移る 3 つの方法を示します。コンパイルした実行ファイル、実行可能なランチャー、npm パッケージの `bin` エントリーです。

`ChoCommand.create` には、実行ファイルに付ける名前を渡してください。ヘルプの usage 行と `--version` の出力には、ファイル名ではなく `name` オプションが出力されます。

## 1 つの実行ファイルにコンパイルする {#compile-one-executable}

Deno と Bun はどちらも、アプリケーションとランタイムを含む単一のファイルを書き出せます。ユーザーにはランタイムもプロジェクトも必要ありません。

::: code-group

```sh [Deno]
deno compile --allow-env --output library cli.ts
```

```sh [Bun]
bun build --compile cli.ts --outfile library
```

:::

```console
$ ./library label "The Odyssey" -s classics
[classics] The Odyssey
$ ./library label
Supply a book title.
$ echo $?
2
$ ./library --version
library version 1.0.0
```

このファイルはどのディレクトリからでも実行できます。`PATH` に含まれるディレクトリに移動すれば、`library` とだけ入力して実行できます。

Deno では、`deno compile` に与えた権限が実行ファイルの権限になります。`--allow-env` により、chō は 2 つのデバッグ変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取れます。ファイルを読むツールなら `--allow-read` というように、コマンドに必要なものを追加してください。

## ランチャーを実行可能にする {#make-the-launcher-executable}

ランタイムとプロジェクトがあるマシンでは、`cli.ts` の最初の行で、ファイルの実行方法をシェルに伝えます。

::: code-group

```ts [Deno]
#!/usr/bin/env -S deno run --allow-env
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Node.js]
#!/usr/bin/env -S npx tsx
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Bun]
#!/usr/bin/env bun
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

:::

`-S` を付けると、`env` は行の残りをコマンドとその引数に分割します。ファイルに実行権限を付けて実行します。

```console
$ chmod +x cli.ts
$ ./cli.ts label "The Odyssey" -s classics
[classics] The Odyssey
```

ファイルはプロジェクトの中に置いたままにします。そこでならインポートが解決されます。

- Deno と Bun では、どのディレクトリからでもフルパスでファイルを実行できます。
- Bun では、`PATH` に含まれるディレクトリに `library` という名前のシンボリックリンクを置けば動作します。Deno では動作しません。`./app.ts` のインポートがリンクの隣で解決され、`Module not found` で失敗します。フルパス、シェルのエイリアス、またはコンパイルした実行ファイルを使ってください。
- Node.js では、プロジェクトディレクトリからファイルを実行してください。そこでなら `npx` がプロジェクトの `tsx` を見つけます。どこからでも使えるようにツールをインストールするには、次のセクションのようにバンドルします。

## `bin` エントリー経由でインストールする {#install-through-a-bin-entry}

npm と、npm のパッケージを読むツールは、`package.json` の `bin` エントリーからコマンドをインストールします。そこで指定するファイルは、`node` が実行できる JavaScript で、`#!/usr/bin/env node` で始まっていなければなりません。アプリケーションはデコレーターを使う TypeScript なので、先にバンドルします。ランチャー、アプリケーション、フレームワークが、依存関係のない 1 つの JavaScript ファイルになります。

::: code-group

```sh [Deno]
deno bundle --platform=node --output=dist/library.js cli.ts
printf '#!/usr/bin/env node\n' | cat - dist/library.js > dist/tmp && mv dist/tmp dist/library.js
chmod +x dist/library.js
```

```sh [Bun]
bun build cli.ts --target=node --outfile dist/library.js --banner '#!/usr/bin/env node'
chmod +x dist/library.js
```

:::

`deno bundle` は実験的な機能で、実行時にその旨を表示します。2 行目は、バンドルの前にシバンを置きます。`node:process` のインポートはそのまま残ります。Node.js にあるからです。

`package.json` でファイルを指定します。

```json
{
  "name": "library",
  "version": "1.0.0",
  "type": "module",
  "bin": { "library": "dist/library.js" },
  "files": ["dist/library.js"]
}
```

`"type": "module"` は、バンドルが ES モジュールであることを示します。これがないと、Node.js はファイルを実行する前に警告を出力します。Node.js だけでバンドルを確認し、その後パッケージのディレクトリからインストールします。

```console
$ node dist/library.js label "The Odyssey" -s classics
[classics] The Odyssey
$ npm install --global .
$ library label "The Odyssey" -s classics
[classics] The Odyssey
$ library
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

`npm pack --dry-run` は、パッケージが公開する内容を一覧表示します。`dist/library.js` と `package.json` です。chō 自身の `cho` コマンドも、この方法で、`bin` エントリーの背後にある 1 つのバンドル済みファイルとして npm に公開されています。

## 終了コードは保たれる {#the-exit-code-survives}

どの形式でも、ランチャーの最後の行は `process.exit(code)` のままなので、`library` を呼び出すスクリプトはコマンドのステータスを読み取れます。

```console
$ library shelve; echo $?
Error: Action 'shelve' not found. Use --help for usage information.
1
```

すべてのステータスは [失敗と終了コードを報告する](/ja/command/errors) に列挙されています。
