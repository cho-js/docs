---
description: "コマンドアプリケーションを作成し、複数のコマンドラインを実行し、コマンドに必要なものを準備し、環境変数を読み取り、リソースを解放します。"
---

# コマンドアプリケーションを組み込む、または起動する

`ChoCommand.create(Root, options)` は、モジュールの配線とコマンドの宣言を検査したあと、同期的に戻ります。`run` は非同期です。1 つのアプリケーションを複数回の実行に再利用すると、それらの実行で初期化されたサービスも再利用されます。

## 実行ファイルを設定する {#configure-the-executable}

| オプション | 目的 |
| --- | --- |
| `name` | 使用法とバージョンの出力に表示されるプログラム名。デフォルトは `chojs` |
| `version` | `--version` が報告するバージョン。省略すると、chō は `<name> (no version)` を出力します |
| `parseOptions` | すべてのコマンドで共有されるパーサーのオプション |
| `onError` | コマンドにより近い `@Catch` がない場合に使われるエラーハンドラー |
| `overrides` | 宣言済みのプロバイダーの置き換え。通常はテストダブル |

どのオプションも省略できます。`parseOptions` は [フラグと位置引数を解析する](/ja/command/flags#finding-the-command) で、`onError` は [失敗と終了コードを報告する](/ja/command/errors) で、`overrides` は [CLI のコントラクトをテストする](/ja/command/testing) で説明しています。

## コマンドの前に準備する {#set-up-before-a-command}

接続を開く、設定ファイルを読むといった準備のコードをコマンドの前に実行するには、そのコードをプロバイダーに置き、コントローラーをそのプロバイダーに依存させます。ファクトリーは非同期でもかまいません。インジェクターは、その値をコントローラーより先に、アプリケーションごとに 1 回だけ、それを必要とするコマンドが実行されるときにだけ作成します。

`@chojs/command` をインストールしたプロジェクトに `loans.ts` として保存します（インストールのコマンドは [棚ラベルの CLI を作る](/ja/command/quick-start) にあります）。`LEDGER` はトークン、つまりクラスではない値に付ける名前です。そのプロバイダーは非同期のファクトリーで台帳を開き、`Desk` はそれに依存します。

<<< @/examples/command/loans.ts

`token` と `provider` については [トークンとファクトリーで値を提供する](/ja/di/providers) で説明しています。

## 引数のリストを渡す {#pass-an-argument-list}

その隣に `embed.ts` として保存します。1 つのアプリケーションで 4 つのコマンドラインを実行し、アプリケーションを閉じてから、5 つ目を試みます。

<<< @/examples/command/embed.ts

::: code-group

```sh [Deno]
deno run --allow-env embed.ts
```

```sh [Node.js]
npx tsx embed.ts
```

```sh [Bun]
bun run embed.ts
```

:::

最初の `run` が出力するグローバルヘルプのあと、出力は次のようになります。

```text
0 after help
open ledger.json
open desk
0 after lend
0 after lend
The Odyssey, The Iliad
0 after list
close desk
close ledger
Error: The injector is disposed
1 after close
```

- ヘルプの出力では何も開かれません。台帳は、それを必要とする最初のコマンドによって、`0 after help` のあとに開かれます。
- 台帳とデスクは 1 回だけ作成されました。2 回目の `lend` と `list` はそれらを再利用するので、`list` には両方の本が表示されます。
- `close()` はデスクを破棄し、次に台帳を破棄しました。作成の逆順です。
- `close()` のあと、コマンドは実行されません。`run` は `Error: The injector is disposed` を出力し、`1` で解決します。

シェルの引数 1 つにつき文字列を 1 つ渡します。引用符で囲んだタイトルは配列の 1 要素です。ランタイムとスクリプトの名前は省きます。プロセスのエントリーポイントでは、`node:process` の `process.argv.slice(2)` を渡します。これは Deno、Node.js、Bun のいずれにもあります。[棚ラベルの CLI を作る](/ja/command/quick-start#_2-connect-the-process) のランチャーを参照してください。Deno では、`--allow-env` を付けると、chō は 2 つのデバッグ用変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を、Deno が確認のために止まることなく読み取れます。

## 環境変数を読み取る {#read-the-environment}

`loans.ts` は台帳のパスを `env("LIBRARY_LEDGER")` で読み取ります。`@chojs/command` は、どのランタイムでも同じ方法で環境を読み取る 5 つのヘルパーをエクスポートしています。

| 関数 | 返すもの |
| --- | --- |
| [`env(key)`](/api/command#symbol-env) | その変数。設定されていなければ `undefined` |
| [`envNum(key)`](/api/command#symbol-envNum) | 数値としての変数。設定されていない、空である、または数値でない場合は `NaN` |
| [`envBool(key)`](/api/command#symbol-envBool) | `1`、`true`、`yes`、`on` なら、大文字と小文字を問わず `true`。それ以外は `false` |
| [`setEnv(source)`](/api/command#symbol-setEnv) | 最初に読み取る場所を指定します。変数のレコードか関数です。`process.env` はそのあとに読み取られます |
| [`engine()`](/api/command#symbol-engine) | ランタイム。`"deno"`、`"node"`、`"bun"`、`"workerd"`、`"edge"`、`"unknown"` のいずれか |

`envNum` は変数がないと `NaN` を返すので、数値を使う前に変数があるかどうかを確かめます。`env("COPIES") ? envNum("COPIES") : 1`。

```console
$ LIBRARY_LEDGER=archive.json deno run --allow-env embed.ts
…
open archive.json
```

Deno では、変数は権限があるときにだけ読み取れます。`--allow-env` はすべての変数を許可します。`--allow-env=CHO_DEBUG,CHO_DEBUGLOG` に絞る場合は、アプリケーションが読み取る変数をそれぞれ追加します。ここでは `LIBRARY_LEDGER` です。`setEnv` はプログラム全体に適用されるので、テストではアプリケーションを作成する前に変数のレコードを渡せます。[ランタイムをまたいで設定を読み取る](/ja/guide/environment)

## リソースを解放する {#release-resources}

最後の実行が終わったら、アプリケーションを閉じます。`run` がそれを行うことはありません。インスタンスは実行と実行の間で保持されます。

- `close()` は、作成された値のうち `[Symbol.asyncDispose]()` メソッドを持つもの、それがなければ `[Symbol.dispose]()` メソッドを持つものをすべて破棄します。対象はプロバイダー、プロバイダーのファクトリーが返すもの、コントローラー、モジュールです。これらは明示的なリソース管理の標準メソッドなので、実装すべき chō のインターフェースはありません。`Ledger` は前者を、`Desk` は後者を持っています。
- 値は作成の逆順で破棄されます。ある値は、それが依存するものより先に破棄されます。
- 一度も作成されなかった値は破棄されません。ヘルプの出力では、アクションだけがファクトリーを必要とする接続は開かれないので、閉じるものもありません。
- `close()` のあと、`run` は `Error: The injector is disposed` を出力し、`1` で解決します。`--help` と `--version` は引き続き応答します。
- アプリケーション自体も `[Symbol.asyncDispose]()` を持っており、これが `close()` を呼び出します。

ランタイムと TypeScript のツールチェーンが明示的なリソース管理に対応していれば、`await using` がブロックの終わりでアプリケーションを閉じます。`loans.ts` の隣に `using.ts` として保存します。

<<< @/examples/command/using.ts

```text
open ledger.json
open desk
close desk
close ledger
done
```

1 つの失敗によってほかの破棄が止まることはありません。その場合 `close()` は `AggregateError` で拒否されます。これは失敗 1 件につき 1 つのエラーを保持し、それぞれが元のエラーを `cause` として持ちます。`close.ts` として保存します。

<<< @/examples/command/close.ts

```text
Failed to dispose Printer in module Library: The printer is jammed
```

それぞれの失敗は、コード `CHO_CORE_DISPOSE_FAILED` を持つ `ChoError` です。`close()` をもう一度呼び出しても、何も二重には破棄されません。同じ破棄処理が返され、最初の呼び出しが拒否されていれば、再び拒否されます。

コマンドの選択と終了コードを見るには `CHO_DEBUGLOG=cho:command` を使い、各インスタンスの作成と破棄も加えるには `CHO_DEBUGLOG=cho:*` を使います。[ルーティング、注入、配信をトレースする](/ja/reference/debugging) · [依存関係の初期化と破棄](/ja/di/lifecycle)

## 試してみる: 複数回の実行をまたいで残るものを選ぶ {#try-it-choose-what-survives-multiple-runs}

`embed.ts` で、`list` のために 2 つ目のアプリケーションを作成します。

```ts
const other = createApp();
console.log(await other.run(["list"]) + " after list, in another application");
await other.close();
```

この 3 行を `try` ブロックの最後に追加し、ファイルを実行します。`0 after list` のあと、2 つ目のアプリケーションは自分の台帳を開き、その一覧は空行になります。

```text
open ledger.json
open desk

0 after list, in another application
close desk
close ledger
```

プロバイダーはアプリケーションごとに 1 つのインスタンスを持ち、そのアプリケーションのすべてのコマンドとすべての実行で共有されます。verbose フラグのような実行ごとの値は、その実行の引数か `ctx.state` に置きます。
