---
description: "@Middlewares をコマンド、コントローラー、モジュールに適用し、実行される順序を追い、終了コードで実行を止めたり結果を変えたりします。"
---

# コマンドの呼び出しを包む

コマンドのミドルウェアは、時間の計測、プロファイルの確認、操作ごとのコンテキストの用意など、複数のアクションに共通する振る舞いに使います。アプリケーションが同じコントローラーインスタンスを再利用していても、呼び出しごとに新しい `state` マップが用意されます。

ミドルウェアは関数 `(ctx, next)` です。チェーンの残り、つまり後続のミドルウェアとその先のコマンドを包みます。

```ts
import type { ChoCommandMiddlewareFn } from "@chojs/command";

const report: ChoCommandMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const code = await next();
  console.error(ctx.command, code, Math.round(performance.now() - start) + "ms");
  return code;
};
```

## 適用する {#apply-it}

`@chojs/command` をインストールしたプロジェクトに、`middlewares.ts` として保存します（インストールコマンドは [棚ラベルの CLI を作る](/ja/command/quick-start) にあります）。このファイルは、`report` とさらに 4 つのミドルウェアを、[`@Middlewares`](/api/command#symbol-Middlewares) でモジュール、コントローラー、2 つのメソッドに適用します。

<<< @/examples/command/middlewares.ts

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts label "The Odyssey"
```

```sh [Node.js]
npx tsx middlewares.ts label "The Odyssey"
```

```sh [Bun]
bun run middlewares.ts label "The Odyssey"
```

:::

```text
> module
> controller
> method
[classics] The Odyssey
< method 0
< controller 0
< module 0
```

`>` と `<` の付いた行は stderr に、ラベルは stdout に出力されます。Deno では、`--allow-env` を付けると、chō が 2 つのデバッグ変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取る際に、Deno が停止して確認を求めることがなくなります。

## 実行される場所を選ぶ {#choose-where-it-runs}

`@Middlewares(...)` は、単一の操作に対してはコマンドに、コントローラーのアクション全体に対してはコントローラーに、モジュールのコントローラー全体に対しては宣言元のモジュールに付けます。入っていく順序はモジュール、コントローラー、メソッド、コマンドで、1 つのデコレーターに複数のミドルウェアがある場合は書かれた順に実行されます。`await next()` の後、ミドルウェアは逆の順序で再開します。上のトレースが示すとおりです。

ミドルウェアはそれぞれのコマンドに属します。`list` は同じコントローラーにあり、独自のメソッドミドルウェア `report` を持っています。

```console
$ deno run --allow-env middlewares.ts list
> module
> controller
The Odyssey
list 0 0ms
< controller 0
< module 0
```

時間は実行のたびに変わります。`label` のミドルウェアは実行されていません。`--help`、`--version`、未知のアクションに対しても、ミドルウェアは一切実行されません。これらにはアプリケーション自身が、パイプラインより前に応答します。

## 実行を終了する、または終了コードを変える {#end-a-run-or-change-its-exit-code}

ミドルウェアが何を返すかで、実行の結果が決まります。

| ミドルウェアの動作 | 効果 |
| --- | --- |
| `next()` を呼ばずに非負の整数を返す | コマンドは実行されません。その整数が終了コードになります |
| `next()` を呼び、何も返さない | チェーンの残りの終了コードがそのまま引き継がれます。`await next();` だけで十分です |
| `next()` を呼び、非負の整数を返す | その整数が終了コードを置き換えます |

`requireTitle` は 1 つ目のケースです。コマンドが実行される前に診断メッセージを出力し、`2` を返します。外側のミドルウェアは、そのコードを受け取って再開します。

```console
$ deno run --allow-env middlewares.ts label
> module
> controller
> method
label: supply a title
< method 2
< controller 2
< module 2
$ echo $?
2
```

`strict` は 3 つ目のケースです。`label` は成功し、タイトルが 20 文字を超える場合は `ctx.state` に警告を残します。`strict` はその成功を `4` に変えます。

```console
$ deno run --allow-env middlewares.ts label "The Left Hand of Darkness"
> module
> controller
> method
[classics] The Left Hand of Darkness
< method 4
< controller 4
< module 4
```

`next()` や戻り値をこれ以外の形で使うと、実行は失敗します。エラーはコマンドのエラーハンドラーに渡されるか、`Error: <message>` として出力されてステータス `1` になります。

| ミドルウェアの動作 | コード | メッセージ |
| --- | --- | --- |
| `next()` を 2 回呼ぶ | `CHO_CORE_NEXT_CALLED_TWICE` | `middleware <name>: next() called more than once` |
| `next()` を呼ばずに何も返さない | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` | `middleware <name> returned no exit code: return an exit code or call next()` |
| 終了コードではないものを返す | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` | `middleware <name> must return an exit code or nothing, got <typeof>` |

## 依存関係を注入する {#inject-a-dependency}

チェックに設定やサービスが必要な場合は、`handle(ctx, next)` メソッドを持つ注入可能なクラスを使います。上の `FindShelf` は `Shelves` に依存しています。このクラスを、コントローラーを宣言するモジュールから見えるプロバイダーとして登録し、クラスを `@Middlewares` に渡します。パイプラインは、そのクラスが適用されるコマンドが初めて実行されるときにインスタンスを作成し、以降はそれを保持します。ヘルプとバージョンの出力はパイプラインを完全に迂回するので、何も作成しません。

モジュールが注入できないクラスは配線の誤りであり、最初の実行時ではなく `ChoCommand.create` が報告します。プロバイダーもインポートもそのクラスを提供していない場合は `CHO_COMMAND_NOT_VISIBLE`、2 つのインポートがエクスポートしている場合は `CHO_COMMAND_AMBIGUOUS_CLASS`、`handle` メソッドのないクラスの場合は `CHO_CORE_INVALID_MIDDLEWARE` です。

ミドルウェア内の例外については、[失敗と終了コードを報告する](/ja/command/errors) を参照してください。ミドルウェアがスローしたエラーは、そのコマンドのエラーと同じ `@Catch` または `onError` に渡されます。

## 試してみる: 1 回の実行の状態をローカルに保つ {#try-it-keep-one-run-s-state-local}

`ctx.state` は 1 回の実行に属し、コントローラーはアプリケーションに属します。以下のテストは、1 つのアプリケーションで 1 つのコマンドを 2 回実行します。ミドルウェアは通過した回数を state に数え、コントローラーは実行回数をフィールドに数えます。`state_test.ts` として保存します。

<<< @/examples/command/state_test.ts

::: code-group

```sh [Deno]
deno test state_test.ts
```

```sh [Node.js]
npx tsx --test state_test.ts
```

```sh [Bun]
bun test state_test.ts
```

:::

テストは成功します。2 回目の実行は `22` ではなく `21` を返します。コントローラーは 1 回目の実行を覚えていて、state は覚えていませんでした。1 回の実行に属するものは `ctx.state` に、アプリケーションに属するものはプロバイダーに置いてください。
