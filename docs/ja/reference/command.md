---
description: "@chojs/command の API を 1 画面にまとめた一覧です。各項目から、対応するガイドページと API の項目へリンクしています。"
---

# コマンド API リファレンス

`@chojs/command` を 1 画面にまとめた一覧です。各行は、存在する API の名前と、それを説明するページへのリンクを示します。このパッケージのエントリーポイントは 1 つで、以下のものはすべてそこからインポートします。シグネチャ、オプション、型は [`@chojs/command`](/api/command) の API ページにあります。

## アプリケーション {#application}

| API | 動作 | 詳細 |
| --- | --- | --- |
| [`ChoCommand.create(Root, options?)`](/api/command#symbol-ChoCommand) | モジュールグラフを検証し、アプリケーションを返します。同期的に動作します。[オプション](/api/command#symbol-ChoCommandOptions): `name` (デフォルトは `"chojs"`)、`version`、`parseOptions`、`overrides`、`onError` | [コマンドアプリケーションを組み込む、または起動する](/ja/command/application) |
| `await app.run(argv)` | コマンドラインを 1 つ実行し、終了コードで解決します。実行ファイルとスクリプトより後ろの単語を渡します。プロセスを終了させることはありません | [コマンドのレイアウトを選ぶ](/ja/command/commands) |
| `await app.close()`、`app[Symbol.asyncDispose]()` | コマンドが作成したものを破棄します | [コマンドアプリケーションを組み込む、または起動する](/ja/command/application) |

`--help` と `--version` には、アプリケーション自身が応答します。

## 宣言 {#declarations}

| API | 宣言するもの | 詳細 |
| --- | --- | --- |
| [`@Main(flags?)`](/api/command#symbol-Main) | アプリケーションにただ 1 つの暗黙のコマンド | [コマンドのレイアウトを選ぶ](/ja/command/commands) |
| [`@Action(name, flags?)`](/api/command#symbol-Action) | 名前付きのコマンド。名前は一意で、空白を含まず、`-` で始まりません | [コマンドのレイアウトを選ぶ](/ja/command/commands) |
| [`@Help(text)`](/api/command#symbol-Help) | コントローラーまたはメソッドのヘルプ。最初の行がその要約になります | [CLI と一致するヘルプを書く](/ja/command/help) |
| [`@Middlewares(...items)`](/api/command#symbol-Middlewares) | モジュール、コントローラー、メソッドのミドルウェア | [コマンドの呼び出しを包む](/ja/command/middlewares) |
| [`@Catch(handler)`](/api/command#symbol-Catch) | モジュール、コントローラー、メソッドのエラーハンドラー | [失敗と終了コードを報告する](/ja/command/errors) |
| [`@Module`](/api/command#symbol-Module)、[`@Controller`](/api/command#symbol-Controller)、[`@Injectable`](/api/core#symbol-Injectable)、[`token`](/api/core#symbol-token)、[`provider`](/api/core#symbol-provider)、[`configure`](/api/core#symbol-configure) | モジュール、コントローラー、プロバイダー、設定済みモジュール | [コントローラーにサービスを注入する](/ja/di/overview) · [ライブラリモジュールをアプリケーション向けに構成する](/ja/di/configured-modules) |

## フラグとコンテキスト {#flags-and-context}

| API | 保持するもの | 詳細 |
| --- | --- | --- |
| [`CommandFlags`](/api/command#symbol-CommandFlags) | 1 つのコマンドのフラグ: `boolean`、`string`、`collect`、`negatable`、`alias`、`default`、および各フラグのヘルプテキストである [`describe`](/api/command#symbol-CommandFlags) | [フラグと位置引数を解析する](/ja/command/flags) |
| [`ParserOptions`](/api/command#symbol-ParserOptions) | アプリケーション全体のフラグ。`parseOptions` として渡し、`stopEarly` や `"--"` などのパーサー設定を含みます | [フラグと位置引数を解析する](/ja/command/flags) |
| [`ChoCommandContext`](/api/command#symbol-ChoCommandContext) | `args` ([`ChoArgs`](/api/command#symbol-ChoArgs): 位置引数の単語を持つ `_` と、フラグごとのフィールド)、`argv`、`command` (`"main"` またはアクション名)、`state` (1 回の実行のための `Map`) | [コマンドのレイアウトを選ぶ](/ja/command/commands) |
| [`ChoCommandMiddlewareFn`](/api/command#symbol-ChoCommandMiddlewareFn)、[`ChoCommandMiddleware`](/api/command#symbol-ChoCommandMiddleware)、[`ChoCommandNext`](/api/command#symbol-ChoCommandNext) | ミドルウェア関数、関数または `handle` を持つクラス、および下流の呼び出し | [コマンドの呼び出しを包む](/ja/command/middlewares) |
| [`ChoCommandErrorHandlerFn`](/api/command#symbol-ChoCommandErrorHandlerFn)、[`ChoCommandErrorHandler`](/api/command#symbol-ChoCommandErrorHandler) | エラーハンドラー関数、および関数または `handle` を持つクラス | [失敗と終了コードを報告する](/ja/command/errors) |

## エラーと環境 {#errors-and-environment}

| API | 内容 | 詳細 |
| --- | --- | --- |
| [`ChoError`](/api/core#symbol-ChoError)、[`isChoError`](/api/core#symbol-isChoError) | フレームワークのエラーと、そのコードを照合するガード | [エラーコード](/ja/reference/error-codes#match-a-code) |
| [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode)、[`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode) | このパッケージとコアのコード | [エラーコード](/ja/reference/error-codes#chojs-command) |
| [`env`](/api/command#symbol-env)、[`envNum`](/api/command#symbol-envNum)、[`envBool`](/api/command#symbol-envBool)、[`setEnv`](/api/command#symbol-setEnv)、[`engine`](/api/command#symbol-engine) | 環境変数とランタイムの名前。どのランタイムでも同じです | [ランタイムをまたいで設定を読み取る](/ja/guide/environment) |

## 終了コード {#exit-codes}

`run` は、コマンドが成功すると `0` で、コマンドが失敗した場合と不明なアクションの場合は `1` で、エラーハンドラーも失敗した場合は `2` で解決します。コマンド、ミドルウェア、エラーハンドラーは、負でない整数を返すことで別のコードを選べます。上限は `255` です。完全な表は [失敗と終了コードを報告する](/ja/command/errors) にあります。

ターミナルで質問するには、[ターミナルで質問する](/ja/command/prompts) と `@chojs/prompt` を参照してください。
