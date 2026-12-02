---
description: "コマンドの各結果に対応する終了コード、失敗時に出力される内容、そして @Catch と onError がエラーをステータスに変える仕組みを説明します。"
---

# 失敗と終了コードを報告する

コマンドの戻り値は、`await app.run(argv)` で得られるステータスです。プロセスのエントリーポイントは、その数値をオペレーティングシステムに渡します。呼び出し側が別々にパイプできるよう、コマンドの出力は stdout に、診断は stderr に書き込みます。

## 終了コード {#exit-codes}

| 結果 | コード |
| --- | --- |
| コマンドが何も返さない、またはコードではない値を返す | `0` |
| コマンドまたはミドルウェアが非負の整数を返す | その整数。上限は `255` |
| ヘルプ、バージョン、またはアクションモードでの空の入力 | `0` |
| 不明なアクション、または処理されなかったコマンドの例外 | `1` |
| エラーハンドラーが非負の整数を返す | その整数。上限は `255` |
| エラーハンドラーが使えるコードを返さない | `1` |
| 選ばれたエラーハンドラー自体が失敗する | `2` |

プロセスは終了コードを 256 を法として報告するので、`256` は成功と読まれてしまいます。大きなコードに上限があるのはそのためです。

## 処理されなかった失敗が出力するもの {#what-an-unhandled-failure-prints}

`@chojs/command` をインストールしたプロジェクトに `errors.ts` として保存します（インストールのコマンドは [棚ラベルの CLI を作る](/ja/command/quick-start) にあります）。エラーハンドラーはありません。`label` はタイトルがないとスローし、`overdue` はファクトリーがスローするプロバイダーに依存しています。

<<< @/examples/command/errors.ts

::: code-group

```sh [Deno]
deno run --allow-env errors.ts label
```

```sh [Node.js]
npx tsx errors.ts label
```

```sh [Bun]
bun run errors.ts label
```

:::

Deno では、`--allow-env` を付けると、chō は 2 つのデバッグ用変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を、Deno が確認のために止まることなく読み取れます。以下のセッションでは、この実行コマンドのファイル名までの部分を `errors.ts` と書いています。stderr に出力される内容とステータスを示します。

```console
$ errors.ts label
Error: label needs a title
$ echo $?
1
```

どのレベルにもハンドラーがなければ、`run` は `Error: <message>` を出力し、`1` で解決します。`cause` を持つエラーの場合は、原因 1 つにつき 1 行が、最大 5 行まで続きます。

```console
$ errors.ts overdue
Error: Failed to create InjectionToken(loans) in module Library
  Caused by: loans.json is missing
$ echo $?
1
```

最初の行は chō のものです。コード `CHO_CORE_CREATE_FAILED` を持つ `ChoError` で、コマンドの依存関係を作成できなかったことを表します。原因は、ファクトリーがスローしたエラーです。`errors.ts --help` は引き続きヘルプをステータス `0` で出力します。ヘルプは何も作成しないので、壊れたファクトリーは呼び出されません。

不明なアクションは、コマンドのエラーではありません。アプリケーションがそれを報告し、エラーハンドラーは実行されず、何もスローされません。

```console
$ errors.ts shelve
Error: Action 'shelve' not found. Use --help for usage information.
$ echo $?
1
```

## 回復可能なエラーにコードを割り当てる {#assign-a-code-to-a-recoverable-error}

`onError` はアプリケーションのハンドラーです。どの `@Catch` にも対象とされないすべてのコマンドのフォールバックになります。`errors.ts` で、アプリケーションを作成する呼び出しを変更します。

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  onError(error, ctx) {
    if (error instanceof MissingTitle) {
      console.error(ctx.command + ": supply a title");
      return 2;
    }
    console.error(ctx.command + ": " + error);
    return 1;
  },
});
```

```console
$ errors.ts label
label: supply a title
$ echo $?
2
$ errors.ts overdue
overdue: ChoError: Failed to create InjectionToken(loans) in module Library
$ echo $?
1
```

ハンドラーは、スローされたままのエラーと、その実行のコンテキストを受け取ります。ハンドラーが返す非負の整数が終了コードになり、それ以外は `1` になります。これで出力はハンドラーの責任になります。ハンドラーが受け取ったエラーについて、chō は何も出力しません。

## コマンドの近くでエラーを処理する {#handle-an-error-near-its-command}

局所的な方針には、メソッド、コントローラー、またはモジュールに [`@Catch`](/api/command#symbol-Catch) を付けます。chō はこの順で最も近いハンドラーを選び、その次に `onError` を選びます。選ばれたハンドラーは、コマンドのミドルウェアでの失敗と、コマンドに必要なものの作成での失敗も受け取ります。1 つのクラスまたはメソッドが持てる `@Catch` は 1 つまでです。

ハンドラーは、関数 `(error, ctx)` か、`handle(error, ctx)` メソッドを持つクラスです。インジェクターは、処理すべきエラーが最初に生じたときにそのクラスを作成するので、クラスは依存関係を持てます。クラスは、コントローラーを宣言するモジュールから見えるプロバイダーでなければなりません。`onError` もクラスを受け取れます。その場合、クラスはルートモジュールから見えなければなりません。

`handlers.ts` として保存します。

<<< @/examples/command/handlers.ts

上の `errors.ts` と同じように、ファイルを `handlers.ts` にして実行します。表の各行が 1 つのコマンドラインです。

| 引数 | 処理するもの | stderr への出力 | ステータス |
| --- | --- | --- | --- |
| `label` | メソッドに付けた関数 | `label: supply a title` | `2` |
| `overdue` | コントローラーに付けたクラス `ReportError` | `journal: overdue failed: Failed to create InjectionToken(loans) in module Library` | `3` |
| `shelve` | `onError`。`shelve` にはどのレベルにも `@Catch` がありません | `shelve: Error: Shelf C is full` | `70` |
| 40 文字を超えるタイトルを付けた `label` | メソッドに付けた関数。これがスローします | `Error: The title does not fit on a label` | `2` |

最後の行は、失敗するハンドラーです。選ばれたハンドラーがスローするか、そのクラスを作成できない場合、`run` は処理されなかったエラーと同じ形で元のエラーを出力し、`2` で解決します。ほかのハンドラーは試されません。メソッドのハンドラーが失敗しても、`onError` は実行されませんでした。

## 起動時に失敗する {#fail-at-startup}

不正なモジュールグラフは、コマンドラインが読まれる前に、`ChoCommand.create` の中で失敗します。フレームワークのエラーコードは文字列で、`@chojs/command` の `isChoError(error, code)` で判定できます。上の数値の終了コードは、コマンドを実行するときに適用されます。

`startup.ts` として保存します。

<<< @/examples/command/startup.ts

上のファイルと同じように実行します（`deno run --allow-env startup.ts`、`npx tsx startup.ts`、または `bun run startup.ts`）。次のように出力されます。

```text
CHO_COMMAND_DUPLICATE_ACTION: Duplicate @Action("label"): declared on Catalog.label and Labels.print
```

ハンドラーとミドルウェアも同じ時点で、何も作成せずに検査されます。

| 誤り | コード |
| --- | --- |
| コントローラーのモジュールが提供もインポートもしていないハンドラーまたはミドルウェアのクラス | `CHO_COMMAND_NOT_VISIBLE` |
| モジュールの 2 つのインポートがエクスポートしているハンドラーまたはミドルウェアのクラス | `CHO_COMMAND_AMBIGUOUS_CLASS` |
| `handle` メソッドのないエラーハンドラーのクラス、または関数でもクラスでもない `onError` | `CHO_CORE_INVALID_ERROR_HANDLER` |
| `handle` メソッドのないミドルウェアのクラス | `CHO_CORE_INVALID_MIDDLEWARE` |
| 1 つのクラスまたはメソッドに付けた 2 つ目の `@Catch` | `CHO_CORE_DUPLICATE_CATCH` |

メッセージには対処方法が書かれています。`Error handler class ReportError is not visible in module Library. Provide it there or import a module that exports it.` 照合にはコードを使い、メッセージの文面は使わないでください。文面はどのリリースでも変わる可能性があります。コマンドのコードは [コマンドのレイアウトを選ぶ](/ja/command/commands#named-actions) に、フレームワークのコードは [アプリケーションの失敗を診断する](/ja/reference/errors) に一覧があります。起動時の失敗も不明なアクションも、コマンドの `@Catch` を呼び出しません。

## `close()` のあと {#after-close}

アプリケーションを閉じると、コマンドは実行されなくなります。`run` は `Error: The injector is disposed` を出力し、`1` で解決します。これは `close()` の前に実行したことのあるコマンドでも、そうでないコマンドでも同じです。破棄については [コマンドアプリケーションを組み込む、または起動する](/ja/command/application#release-resources) で説明しています。このページのコントラクトをテストで検証するには、[CLI のコントラクトをテストする](/ja/command/testing) を参照してください。

## 試してみる: シェルでステータスを読む {#try-it-read-the-status-in-the-shell}

`handlers.ts` で、成功する場合とそれぞれの失敗を実行し、そのたびにステータスを出力します。ランチャーは `await app.run(argv)` の結果を `process.exit` に渡すので、シェルにはハンドラーが返した数値が見えます。

```console
$ deno run --allow-env handlers.ts label "The Odyssey"; echo $?
[general] The Odyssey
0
$ deno run --allow-env handlers.ts label; echo $?
label: supply a title
2
$ deno run --allow-env handlers.ts shelve; echo $?
shelve: Error: Shelf C is full
70
```

Node.js では `npx tsx handlers.ts`、Bun では `bun run handlers.ts` と書きます。組み込みの呼び出し側では、`run` が解決する数値を調べ、周囲のプロセスを続行させます。
