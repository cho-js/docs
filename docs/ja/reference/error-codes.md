---
description: "chō の各パッケージのすべてのエラーコードを、パッケージごとの表にまとめ、何が問題だったのか、いつスローされるのかを示します。"
---

# エラーコード

chō が見つける誤りは、すべて [`ChoError`](/api/core#symbol-ChoError) です。これは文字列の `code` を持つ `Error` です。コードは API の一部です。名前が変わることはなく、別の誤りに再利用されることもありません。メッセージは人が読むためのもので、どのリリースでも文言が変わる可能性があります。そのため、テキストではなく必ずコードで照合してください。

このページでは、chō 3.9.1 の 137 個のコードを、パッケージごとの表にまとめています。コードではなく症状から調べるには、[アプリケーションの失敗を診断する](/ja/reference/errors) を参照してください。

## コードを照合する {#match-a-code}

[`isChoError(error, code)`](/api/core#symbol-isChoError) は、そのコードを持つ `ChoError` に対して `true` を返し、`error.code` の型を絞り込みます。`isChoError(error)` は任意のコードを受け入れます。`instanceof` の代わりにこれを使ってください。同じプロセス内にあるパッケージの別のコピーが作ったエラーも認識します。`@chojs/web`、`@chojs/command`、`@chojs/message` は `ChoError` と `isChoError` をエクスポートしているので、アプリケーションはすでに使っているパッケージからインポートできます。

このファイルを `codes.ts` として保存します。2 つのメソッドは同じ動詞と同じパスを持つため、`ChoWeb.create` は拒否されます。

```ts
import { ChoWeb, Controller, Get, isChoError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  find() {
    return { title: "The Odyssey" };
  }

  @Get(":isbn")
  byIsbn() {
    return { title: "The Iliad" };
  }
}

@Module({ controllers: [Books] })
class Library {}

try {
  await ChoWeb.create(Library);
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.error(error.code);
  console.error(error.message);
}
```

::: code-group

```sh [Deno]
deno run --allow-env codes.ts
```

```sh [Node.js]
npx tsx codes.ts
```

```sh [Bun]
bun run codes.ts
```

:::

```text
CHO_WEB_DUPLICATE_ROUTE
Duplicate route "GET /books/:id": declared by Books.find and Books.byIsbn
```

Deno では、`--allow-env` を付けると、chō は権限のプロンプトなしで `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取れます。[ルーティング、注入、配信をトレースする](/ja/reference/debugging)

次の 3 つは `ChoError` ではなく、コードを持ちません。

- あなた自身のコードがスローするもの。ファクトリー、ハンドラー、ミドルウェア、バリデーターからのエラーは、そのまま渡されるか、`ChoError` の `cause` として保持されます。
- [`HttpError`](/ja/web/error-handling)。これはハンドラーがリクエストに応答するためにスローするもので、ステータスを持ちます。[`ReplyError`](/ja/message/contracts) は、メッセージの返信についての同じものです。
- `dispose()` と `app.close()` の拒否。これはネイティブの `AggregateError` で、その `errors` はコード [`CHO_CORE_DISPOSE_FAILED`](#CHO_CORE_DISPOSE_FAILED) を持つ `ChoError` です。

## 各一覧の型 {#the-type-of-each-list}

各パッケージは、自身のコードのユニオンを型としてエクスポートしています。`error.code` に対する `switch` や、メッセージの表に型を付けるために使います。

| パッケージ | 型 | コード数 |
| --- | --- | ---: |
| `@chojs/core` | [`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode)。`@chojs/web`、`@chojs/command`、`@chojs/message` からもエクスポートされます | [30](#chojs-core) |
| `@chojs/web` | [`ChoWebErrorCode`](/api/web#symbol-ChoWebErrorCode) | [19](#chojs-web) |
| `@chojs/command` | [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode) | [12](#chojs-command) |
| `@chojs/message` | [`ChoMessageErrorCode`](/api/message#symbol-ChoMessageErrorCode) | [21](#chojs-message) |
| `@chojs/openapi` | [`ChoOpenApiErrorCode`](/api/openapi#symbol-ChoOpenApiErrorCode) | [4](#chojs-openapi) |
| `@chojs/asyncapi` | [`ChoAsyncApiErrorCode`](/api/asyncapi#symbol-ChoAsyncApiErrorCode) | [2](#chojs-asyncapi) |
| `@chojs/dev` | [`ChoDevErrorCode`](/api/dev#symbol-ChoDevErrorCode) | [3](#chojs-dev) |
| `@chojs/prompt` | [`ChoPromptErrorCode`](/api/prompt#symbol-ChoPromptErrorCode) | [4](#chojs-prompt) |
| `@chojs/vendor-cho` | [`ChoVendorErrorCode`](/api/vendor-cho#symbol-ChoVendorErrorCode) | [2](#chojs-vendor-cho) |
| `@chojs/vendor-hono` | [`ChoHonoErrorCode`](/api/vendor-hono#symbol-ChoHonoErrorCode) | [2](#chojs-vendor-hono) |
| `@chojs/vendor-fastify` | [`ChoFastifyErrorCode`](/api/vendor-fastify#symbol-ChoFastifyErrorCode) | [5](#chojs-vendor-fastify) |
| `@chojs/vendor-kafka` | [`ChoKafkaErrorCode`](/api/vendor-kafka#symbol-ChoKafkaErrorCode) | [8](#chojs-vendor-kafka) |
| `@chojs/vendor-nats` | [`ChoNatsErrorCode`](/api/vendor-nats#symbol-ChoNatsErrorCode) | [13](#chojs-vendor-nats) |
| `@chojs/cli` | `ChoCliErrorCode`。ツールの内部用で、エクスポートされません | [12](#chojs-cli) |

コードは、それをスローするパッケージの名前で始まります。コアが別のパッケージのために見つけた誤りは、コアのコードのままです。`@Controller()` の未知のオプションは、web、command、message のどのアプリケーションでも `CHO_CORE_UNKNOWN_OPTION` です。

## エラーがスローされるタイミング {#when-an-error-is-thrown}

各表の 3 列目は、誤りが見つかる段階を示します。

| 段階 | 意味 |
| --- | --- |
| デコレーション | クラスが定義されるとき、つまりそのファイルがインポートされるとき。デコレーター、または `configure()`、`contract()`、`cors()` のように宣言の中で呼び出される関数がスローします |
| 作成 | `ChoWeb.create`、`ChoMessage.create`、`ChoMessage.from` が拒否されます。`ChoCommand.create` と `new Injector()` はスローします |
| 起動 | `serve()` と `app.start()` が拒否されます |
| 呼び出し | アプリケーションの作成後に、名前を挙げた関数が呼び出されたときにスローします |
| 実行時 | リクエスト、コマンド、メッセージの処理中。行に別の記載がない限り、エラーはルート、コマンド、サブスクリプションのエラーハンドラーに渡されます |
| クローズ | `app.close()` と `injector.dispose()` が拒否されます |

## @chojs/core {#chojs-core}

依存性注入のエンジンです。すべてのアプリケーションパッケージはこの上に構築されているため、これらのコードは web、command、message のアプリケーションに現れます。[コントローラーにサービスを注入する](/ja/di/overview)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_CORE_ALREADY_DECORATED">`CHO_CORE_ALREADY_DECORATED`</span> | クラスに、`@Injectable`、`@Module`、`@Controller` のうち 2 つ目のデコレーターが付いています | デコレーション |
| <span id="CHO_CORE_AMBIGUOUS_TOKEN">`CHO_CORE_AMBIGUOUS_TOKEN`</span> | モジュールが、インポートした 2 つのモジュールが異なるインスタンスとしてエクスポートしているトークンを使っています | 作成。そのようなトークンに対する `injector.resolve()` も拒否されます |
| <span id="CHO_CORE_CIRCULAR_DEPENDENCY">`CHO_CORE_CIRCULAR_DEPENDENCY`</span> | モジュールが互いを循環してインポートしているか、1 つのモジュールのプロバイダーが互いに循環して依存しています。メッセージに連鎖が示されます | 作成 |
| <span id="CHO_CORE_CREATE_FAILED">`CHO_CORE_CREATE_FAILED`</span> | ファクトリーまたはコンストラクターがスローしました。元のエラーは `cause` です | 値が作成されるとき。すべてを作成する web または message のアプリケーションでは作成。選択されたコマンドに必要なものを作成する command では実行時。`injector.init()` と `injector.resolve()` が拒否されます |
| <span id="CHO_CORE_DISPOSED">`CHO_CORE_DISPOSED`</span> | インジェクターが破棄された後に、値を求められました | `dispose()` の後の `injector.init()` と `injector.resolve()` が拒否されます。解決するコントローラーを持つ破棄済みのインジェクターに対する `ChoMessage.from` が拒否されます |
| <span id="CHO_CORE_DISPOSE_FAILED">`CHO_CORE_DISPOSE_FAILED`</span> | 値を破棄できませんでした。元のエラーは `cause` です | クローズ。拒否は `AggregateError` で、その `errors` の各項目がこのコードを持ちます。ほかの値は引き続き破棄されます |
| <span id="CHO_CORE_DUPLICATE_CATCH">`CHO_CORE_DUPLICATE_CATCH`</span> | クラスまたはメソッドに 2 つ目の `@Catch` が付いています | デコレーション |
| <span id="CHO_CORE_DUPLICATE_OVERRIDE">`CHO_CORE_DUPLICATE_OVERRIDE`</span> | `overrides` の 2 つの項目が同じトークンを置き換えています | 作成 |
| <span id="CHO_CORE_DUPLICATE_TOKEN">`CHO_CORE_DUPLICATE_TOKEN`</span> | 1 つのモジュール内でトークンが複数回宣言されています | 作成 |
| <span id="CHO_CORE_INVALID_ERROR_HANDLER">`CHO_CORE_INVALID_ERROR_HANDLER`</span> | エラーハンドラーが、関数でも `handle` メソッドを持つクラスでもありません | `@Catch` の引数についてはデコレーション。`onError` オプションと、`handle` のないクラスについては作成 |
| <span id="CHO_CORE_INVALID_EXPORT">`CHO_CORE_INVALID_EXPORT`</span> | モジュールが、提供もインポートもしていないトークンをエクスポートしているか、インポートしたモジュールをエクスポートしています | 作成 |
| <span id="CHO_CORE_INVALID_MIDDLEWARE">`CHO_CORE_INVALID_MIDDLEWARE`</span> | ミドルウェアが、関数でも `handle` メソッドを持つクラスでもありません | `@Middlewares` の引数についてはデコレーション。`handle` のないクラスについては作成 |
| <span id="CHO_CORE_INVALID_MIDDLEWARE_RESULT">`CHO_CORE_INVALID_MIDDLEWARE_RESULT`</span> | ミドルウェアが、そのアプリケーションの結果ではない値を返しました。結果とは、HTTP では `Response`、コマンドでは終了コードです | 実行時 |
| <span id="CHO_CORE_INVALID_OPTION">`CHO_CORE_INVALID_OPTION`</span> | デコレーターまたは `configure()` のオプションの型が誤っています。配列ではないリストオプション、クラスでもシンボルでもトークンでもない依存関係やエクスポート、クラスではないインポートやコントローラー、空でない文字列ではない `configure()` の `name` です | デコレーション |
| <span id="CHO_CORE_INVALID_OVERRIDE">`CHO_CORE_INVALID_OVERRIDE`</span> | `overrides` の項目が、`provider()` で作られたプロバイダーオブジェクトではありません | 作成 |
| <span id="CHO_CORE_INVALID_PROVIDER">`CHO_CORE_INVALID_PROVIDER`</span> | プロバイダーオブジェクトの形式が正しくありません。オブジェクトではない、`provide` または `factory` がない、あるいは `deps` がトークンのリストではありません | デコレーション。`@Module` と `configure()` がスローします |
| <span id="CHO_CORE_INVALID_TARGET">`CHO_CORE_INVALID_TARGET`</span> | デコレーターが、デコレートできないものに付いています。静的メソッド、プライベートメソッド、シンボル名のメソッドに付いた `@Middlewares` や `@Catch`、あるいはクラスでもメソッドでもないものに付いたデコレーターです | デコレーション |
| <span id="CHO_CORE_METADATA_FORMAT">`CHO_CORE_METADATA_FORMAT`</span> | クラスのメタデータが、別のメタデータ形式を持つ `@chojs/core` のコピーによって書き込まれました。1 つのプロセスにコアの 2 つのバージョンが読み込まれています | デコレーションまたは作成。レコードが読み書きされる場所です |
| <span id="CHO_CORE_MISPLACED_PROVIDER">`CHO_CORE_MISPLACED_PROVIDER`</span> | コントローラーまたはモジュールが `providers` に列挙されています | 作成 |
| <span id="CHO_CORE_MISSING_MIDDLEWARE_RESULT">`CHO_CORE_MISSING_MIDDLEWARE_RESULT`</span> | HTTP ルートまたはコマンドのミドルウェアが、何も返さず、`next()` も呼び出しませんでした | 実行時 |
| <span id="CHO_CORE_NEXT_CALLED_TWICE">`CHO_CORE_NEXT_CALLED_TWICE`</span> | ミドルウェアが `next()` を複数回呼び出しました | 実行時 |
| <span id="CHO_CORE_NOT_A_CLASS">`CHO_CORE_NOT_A_CLASS`</span> | `create` または `new Injector()` に渡されたルートモジュールがクラスではありません。グラフの読み取り時に `controllers` の項目がクラスではない場合にも、同じコードが使われます | 作成 |
| <span id="CHO_CORE_NOT_A_CONTROLLER">`CHO_CORE_NOT_A_CONTROLLER`</span> | `controllers` 内のクラスに `@Controller` がありません | 作成 |
| <span id="CHO_CORE_NOT_A_MODULE">`CHO_CORE_NOT_A_MODULE`</span> | ルートまたはインポートされたクラスに `@Module` がないか、`configure()` にモジュールではないクラスが渡されました | 作成。`configure()` についてはデコレーション |
| <span id="CHO_CORE_NOT_INJECTABLE">`CHO_CORE_NOT_INJECTABLE`</span> | `providers` 内のクラスに `@Injectable` がありません | 作成 |
| <span id="CHO_CORE_NOT_VISIBLE">`CHO_CORE_NOT_VISIBLE`</span> | `injector.resolve(token, module)` が、そのモジュールのスコープにないトークンを求めています | `injector.resolve()` が拒否されます |
| <span id="CHO_CORE_UNKNOWN_MODULE">`CHO_CORE_UNKNOWN_MODULE`</span> | `injector.resolve(token, module)` が、アプリケーションに含まれないモジュールを指定しています | `injector.resolve()` が拒否されます |
| <span id="CHO_CORE_UNKNOWN_OPTION">`CHO_CORE_UNKNOWN_OPTION`</span> | オプションを検査するデコレーターまたは関数に、存在しないオプションが渡されました。たとえば `dependencies` の代わりに `deps` を渡した場合です。メッセージに既知のオプションが列挙されます | デコレーターについてはデコレーション。それ以外は関数が呼び出されたとき: `configure()`、`validate()`、`ChoMessage.create`、`app.mount`、`new HttpError()`、`openApi()`、リンカーのコンストラクターなど |
| <span id="CHO_CORE_UNKNOWN_OVERRIDE">`CHO_CORE_UNKNOWN_OVERRIDE`</span> | `overrides` の項目が、アプリケーションのどのモジュールも提供していないトークンを置き換えています | 作成 |
| <span id="CHO_CORE_UNRESOLVED_DEPENDENCY">`CHO_CORE_UNRESOLVED_DEPENDENCY`</span> | プロバイダーまたはコントローラーの依存関係が、そのモジュールで提供されておらず、インポートされたどのモジュールもエクスポートしていません。メッセージに、引数、それを使う側、モジュールの名前が示されます | 作成 |

## @chojs/web {#chojs-web}

HTTP アプリケーション、組み込みのルーター、`serve` です。[ルートの失敗をHTTPレスポンスに変換する](/ja/web/error-handling)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_WEB_CLOSED">`CHO_WEB_CLOSED`</span> | クローズされたアプリケーションに対して `app.mount` が呼び出されました | 呼び出し: `app.mount`。クローズされたアプリケーションへのリクエストには、エラーなしで `503` が返されます |
| <span id="CHO_WEB_CREATE_FAILED">`CHO_WEB_CREATE_FAILED`</span> | ミドルウェアクラスまたはエラーハンドラークラスを作成できませんでした。インジェクターのエラーは `cause` です | 作成 |
| <span id="CHO_WEB_DUPLICATE_DECORATOR">`CHO_WEB_DUPLICATE_DECORATOR`</span> | メソッドに、2 つ目の HTTP メソッドデコレーター、2 つ目の `@Args`、2 つ目の `@Doc` が付いているか、リクエストデコレーターとソケットイベントデコレーターの両方が付いています。あるいは、クラスに 2 つ目の `@Doc` が付いています | デコレーション |
| <span id="CHO_WEB_DUPLICATE_ROUTE">`CHO_WEB_DUPLICATE_ROUTE`</span> | 2 つのハンドラーが同じメソッドとパスを持つか、1 つのコントローラーが 2 つのモジュールで宣言されているか、`app.mount` が既存のルートを追加しています。パラメーター名だけが異なる 2 つのパスは、同じパスです | 作成。呼び出し: `app.mount` |
| <span id="CHO_WEB_INVALID_ARGUMENT">`CHO_WEB_INVALID_ARGUMENT`</span> | `@Args` の引数が関数ではありません。または、`Param`、`Query`、`Header`、`Body`、`Form` に、文字列ではないキー、バリデーターではないもの、あるいはバリデーターの後ろに余分なものが渡されました | デコレーション |
| <span id="CHO_WEB_INVALID_EVENT">`CHO_WEB_INVALID_EVENT`</span> | `@Sse` ハンドラーがイベントではないものを yield しました。文字列でも `data` を持つオブジェクトでもない、`event` または `id` に改行が含まれる、`retry` がミリ秒単位の整数ではない、あるいは `data` を JSON としてシリアライズできません | 実行時。ストリームは切断されます。レスポンスがすでに始まっているため、エラーハンドラーは呼び出されません |
| <span id="CHO_WEB_INVALID_HANDLER">`CHO_WEB_INVALID_HANDLER`</span> | `app.mount` に関数ではないハンドラーが渡されました。または、`serve`、`bunOptions`、`nodeUpgrade` に、アプリケーションでもリクエストハンドラーでもないものが渡されました | 呼び出し: `app.mount`、`bunOptions`、`nodeUpgrade`。起動: `serve` |
| <span id="CHO_WEB_INVALID_METHOD">`CHO_WEB_INVALID_METHOD`</span> | `app.mount` に、`GET`、`POST`、`PUT`、`PATCH`、`DELETE`、`HEAD`、`OPTIONS` のいずれでもないメソッドが渡されました | 呼び出し: `app.mount` |
| <span id="CHO_WEB_INVALID_MIDDLEWARE">`CHO_WEB_INVALID_MIDDLEWARE`</span> | `app.mount` または `ChoLinker` のオプションに含まれるミドルウェアが関数ではありません | 呼び出し: `app.mount`。`ChoLinker` については作成 |
| <span id="CHO_WEB_INVALID_OPTION">`CHO_WEB_INVALID_OPTION`</span> | オプションに、取ることのできない値が指定されています。`@Doc`: クラスに付けたハンドラー用オプション、`operationId`、`security`、`contentType`。`@Sse`: `method`、`keepAlive`。`new HttpError()`: メッセージ、オプション、ヘッダー。`serve`: `closeTimeout`、`maxPayload` | `@Doc` と `@Sse` についてはデコレーション。`new HttpError()` については実行時で、コンストラクターがスローします。`serve` については起動 |
| <span id="CHO_WEB_INVALID_ROUTE">`CHO_WEB_INVALID_ROUTE`</span> | ルートが文字列ではないか、ルート構文の規則に違反しています。先頭または末尾の `/`、空のセグメントや `.`、`..` のセグメント、URL のパスセグメントに含められない文字、ワイルドカード、形式の正しくないパラメーター、2 回使われたパラメーター名です | ハンドラーのルートについてはデコレーション。プレフィックス、モジュールやコントローラーのルート、完全なパスについては作成。呼び出し: `app.mount` |
| <span id="CHO_WEB_INVALID_SOCKET">`CHO_WEB_INVALID_SOCKET`</span> | コントローラーのソケットの宣言が誤っています。1 つのソケットデコレーターに 2 つのメソッドがある、`@Ws` メソッドがないのにイベントメソッドがある、あるいはイベントメソッドに `@Middlewares`、`@Catch`、`@Args`、`@Doc` が付いています。アップグレードの `accept()` が 2 回呼び出された場合も同じです | 作成。`accept()` については呼び出し。これを呼び出すのは独自のサーバー統合だけです |
| <span id="CHO_WEB_INVALID_SOCKET_RESULT">`CHO_WEB_INVALID_SOCKET_RESULT`</span> | `@Ws` ハンドラーまたはイベントメソッドが、ソケットで送信できない値を返したか、`socket.send` にそのような値が渡されました。文字列、バイト列、JSON で表せる値は受け入れられます | 実行時。`@Ws` ハンドラーからの場合は、リクエストが失敗し、エラーハンドラーに渡されます。イベントメソッドまたは `socket.send` からの場合は、ソケットが `1011` でクローズされます |
| <span id="CHO_WEB_INVALID_SSE_RESULT">`CHO_WEB_INVALID_SSE_RESULT`</span> | `@Sse` ハンドラーが、非同期イテラブルでも `Response` でもないものを返しました | 実行時 |
| <span id="CHO_WEB_INVALID_STATUS">`CHO_WEB_INVALID_STATUS`</span> | `new HttpError(status)` に、400 から 599 までの整数ではないステータスが渡されました | 実行時。コンストラクターがスローします |
| <span id="CHO_WEB_INVALID_TARGET">`CHO_WEB_INVALID_TARGET`</span> | HTTP メソッドデコレーターまたはソケットデコレーターが、静的メソッド、プライベートメソッド、シンボル名のメソッドに付いています | デコレーション |
| <span id="CHO_WEB_NO_SERVER">`CHO_WEB_NO_SERVER`</span> | `serve` が、対応するサーバーのないランタイムで呼び出されました。`serve` は Deno、Node.js、Bun で動作します | 起動。ほかのランタイムでは、`app.handler` をそのランタイムのエントリーポイントに渡してください |
| <span id="CHO_WEB_NO_URL_PATTERN">`CHO_WEB_NO_URL_PATTERN`</span> | 組み込みのルーターには URL Pattern API (`URLPattern`) が必要ですが、ランタイムにそれがありません | 作成。デフォルトのリンカーを使う場合です。`HonoLinker` などの別のリンカーには必要ありません |
| <span id="CHO_WEB_UNKNOWN_PARAM">`CHO_WEB_UNKNOWN_PARAM`</span> | `@Args` 内の `Param("x")` が、そのルートのパスにないパラメーターを指定しています | 作成 |

## @chojs/command {#chojs-command}

コマンドラインアプリケーションです。`ChoCommand.create` は同期的なので、スローします。[失敗と終了コードを報告する](/ja/command/errors)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_COMMAND_AMBIGUOUS_CLASS">`CHO_COMMAND_AMBIGUOUS_CLASS`</span> | ミドルウェアクラスまたはエラーハンドラークラスが、それを使うモジュールの複数のインポートからエクスポートされています | 作成 |
| <span id="CHO_COMMAND_DUPLICATE_ACTION">`CHO_COMMAND_DUPLICATE_ACTION`</span> | 2 つの `@Action` メソッドが同じ名前を持つか、アクションを持つ 1 つのコントローラーが 2 つのモジュールで宣言されています | 作成 |
| <span id="CHO_COMMAND_DUPLICATE_DECORATOR">`CHO_COMMAND_DUPLICATE_DECORATOR`</span> | メソッドに 2 つ目の `@Main` または `@Action` が付いています | デコレーション |
| <span id="CHO_COMMAND_DUPLICATE_MAIN">`CHO_COMMAND_DUPLICATE_MAIN`</span> | アプリケーションに複数の `@Main` メソッドがあります | 作成 |
| <span id="CHO_COMMAND_INVALID_ARGUMENT">`CHO_COMMAND_INVALID_ARGUMENT`</span> | `@Action` の名前が、空である、文字列ではない、空白を含む、あるいは `-` で始まっています。または、`@Help` のテキストが空であるか、文字列ではありません | デコレーション |
| <span id="CHO_COMMAND_INVALID_FLAGS">`CHO_COMMAND_INVALID_FLAGS`</span> | `@Main` または `@Action` のフラグがオブジェクトではない、`boolean`、`string`、`collect`、`negatable` がフラグ名の配列ではない、あるいは `alias`、`default`、`describe` がオブジェクトではありません | デコレーション |
| <span id="CHO_COMMAND_INVALID_METHOD">`CHO_COMMAND_INVALID_METHOD`</span> | コントローラーのインスタンスに、コマンドメソッドの名前の関数がありません。何かがそれを置き換えました | 実行時。エラーハンドラーがない場合、`run()` は `Error:` とメッセージを出力し、`1` で解決されます |
| <span id="CHO_COMMAND_INVALID_TARGET">`CHO_COMMAND_INVALID_TARGET`</span> | `@Main` または `@Action` が、静的メソッド、プライベートメソッド、シンボル名のメソッドに付いています | デコレーション |
| <span id="CHO_COMMAND_MIXED_COMMANDS">`CHO_COMMAND_MIXED_COMMANDS`</span> | アプリケーションに、`@Main` メソッドと `@Action` メソッドの両方があります | 作成 |
| <span id="CHO_COMMAND_NOT_VISIBLE">`CHO_COMMAND_NOT_VISIBLE`</span> | ミドルウェアクラスまたはエラーハンドラークラスが、それを使うモジュールで提供されておらず、そのモジュールのどのインポートもエクスポートしていません。`onError` オプションの場合、モジュールはルートです | 作成 |
| <span id="CHO_COMMAND_NO_COMMANDS">`CHO_COMMAND_NO_COMMANDS`</span> | アプリケーションのどのコントローラーにも、`@Main` メソッドや `@Action` メソッドがありません | 作成 |
| <span id="CHO_COMMAND_RESERVED_FLAG">`CHO_COMMAND_RESERVED_FLAG`</span> | コマンドが、アプリケーションが自身のために予約しているフラグ `help` または `version` を宣言しています | デコレーション |

未知のアクションはエラーではありません。`run()` はメッセージを出力し、`1` で解決されます。何もスローされず、コードもありません。

## @chojs/message {#chojs-message}

メッセージのコンシューマー、コントラクト、型付きクライアントです。[失敗した配信を確定するかどうかを決める](/ja/message/error-handling)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_MESSAGE_CLOSED">`CHO_MESSAGE_CLOSED`</span> | `app.close()` の後に `app.start()` または `app.handle()` が呼び出されました | `app.start()` と `app.handle()` が拒否されます |
| <span id="CHO_MESSAGE_CREATE_FAILED">`CHO_MESSAGE_CREATE_FAILED`</span> | ミドルウェアクラスまたはエラーハンドラークラスを作成できませんでした。インジェクターのエラーは `cause` です | 作成 |
| <span id="CHO_MESSAGE_DUPLICATE_DECORATOR">`CHO_MESSAGE_DUPLICATE_DECORATOR`</span> | メソッドに、2 つ目の `@Subscribe`、2 つ目の `@Args`、2 つ目の `@Doc` が付いているか、コントラクトのハンドラーに `@Args` が付いています。あるいは、クラスに 2 つ目の `@Doc` が付いています | デコレーション |
| <span id="CHO_MESSAGE_DUPLICATE_TOPIC">`CHO_MESSAGE_DUPLICATE_TOPIC`</span> | 2 つのハンドラーが同じ完全なトピックを持っています | 作成 |
| <span id="CHO_MESSAGE_INVALID_ARGUMENT">`CHO_MESSAGE_INVALID_ARGUMENT`</span> | `@Args` の引数が関数ではありません。または、`Value`、`Key`、`Header` に、受け付けないキーやバリデーターが渡されました。または、`validate()` に、オブジェクトではないオプションか、関数ではない `onInvalid` が渡されました | デコレーション |
| <span id="CHO_MESSAGE_INVALID_CLIENT">`CHO_MESSAGE_INVALID_CLIENT`</span> | `new ChoMessageClient()` に、センダーではないもの、または有効でないオプションが渡されました。または、`timeout` が 0 より大きいミリ秒数ではありません。または、`localSender()` にアプリケーションではないものが渡されました | 呼び出し: コンストラクターと `localSender()` がスローします。1 つのリクエストの `timeout` が誤っている場合は、`client.request()` が拒否されます |
| <span id="CHO_MESSAGE_INVALID_CONTRACT">`CHO_MESSAGE_INVALID_CONTRACT`</span> | `contract()` に、オブジェクトではないオプションか、バリデーターではない `request` または `reply` が渡されました。または、クライアントにコントラクトではないものが渡されました | `contract()` についてはデコレーション。クライアントについては実行時: `client.publish()` と `client.request()` が拒否されます |
| <span id="CHO_MESSAGE_INVALID_INJECTOR">`CHO_MESSAGE_INVALID_INJECTOR`</span> | `ChoMessage.from` にインジェクターではないものが渡されました | 作成 |
| <span id="CHO_MESSAGE_INVALID_MESSAGE">`CHO_MESSAGE_INVALID_MESSAGE`</span> | バリデーション付きのハンドラーの引数が有効でないか、その値が JSON ではなく、`onInvalid` がメッセージを確定しませんでした。`parse` メソッドがスローしたものは `cause` です | 実行時。Kafka と JetStream のアダプターは、そのようなメッセージを再配信しません |
| <span id="CHO_MESSAGE_INVALID_OPTION">`CHO_MESSAGE_INVALID_OPTION`</span> | メッセージの `@Doc` のオプションに、取ることのできない値が指定されています。クラスに付けたハンドラー用オプション、文字列ではない `operationId`、オブジェクトではない `reply`、バリデーターではない `schema` です。または、返信スキーマをすでに持つコントラクトのハンドラーに、`@Doc` が返信スキーマを指定しています | デコレーション。コントラクトのハンドラーの返信スキーマについては作成 |
| <span id="CHO_MESSAGE_INVALID_REPLY">`CHO_MESSAGE_INVALID_REPLY`</span> | ハンドラーが返したものを返信にできません。バイト列でも、文字列でも、JSON で表せる値でもありません。または、`new ChoMessageReply()` に、文字列ではないヘッダー、名前のないヘッダー、あるいは値として別の返信が渡されました | 実行時 |
| <span id="CHO_MESSAGE_INVALID_REPLY_ERROR">`CHO_MESSAGE_INVALID_REPLY_ERROR`</span> | `new ReplyError()` に、1 以上の整数ではないコード、または型の誤った説明やオプションが渡されました | 実行時。コンストラクターがスローします |
| <span id="CHO_MESSAGE_INVALID_TARGET">`CHO_MESSAGE_INVALID_TARGET`</span> | `@Subscribe` が、静的メソッド、プライベートメソッド、シンボル名のメソッドに付いています | デコレーション |
| <span id="CHO_MESSAGE_INVALID_TOPIC">`CHO_MESSAGE_INVALID_TOPIC`</span> | トピックが文字列ではないか、トピック構文の規則に違反しています。ワイルドカード、セグメント内の英字、数字、`_`、`-` 以外の文字、先頭または末尾の `.`、空のセグメントです。または、ハンドラーがどのレベルにもトピックを持たないか、コントラクトのトピックがありません | `@Subscribe` と `contract()` についてはデコレーション。プレフィックス、モジュールやコントローラーのトピック、完全なトピックについては作成 |
| <span id="CHO_MESSAGE_INVALID_VALUE">`CHO_MESSAGE_INVALID_VALUE`</span> | 配信の値が、バイト列でも文字列でもありません。または、クライアントに JSON で表せない値が渡されました | 実行時。`app.handle()`、`client.publish()`、`client.request()` が拒否されます |
| <span id="CHO_MESSAGE_NO_LINKER">`CHO_MESSAGE_NO_LINKER`</span> | リンカーなしで作成されたアプリケーションに対して `app.start()` が呼び出されました | 起動 |
| <span id="CHO_MESSAGE_NO_REPLIES">`CHO_MESSAGE_NO_REPLIES`</span> | Kafka のセンダーのように、ブローカーが返信を持たないセンダーに対して `client.request()` が呼び出されました | 実行時。`client.request()` が拒否されます |
| <span id="CHO_MESSAGE_NO_RESPONDERS">`CHO_MESSAGE_NO_RESPONDERS`</span> | リクエストのトピックを誰も待ち受けていません。クライアントライブラリのエラーは `cause` です | 実行時。`client.request()` が拒否されます。このエラーはアダプターのセンダーが作ります |
| <span id="CHO_MESSAGE_REQUEST_TIMEOUT">`CHO_MESSAGE_REQUEST_TIMEOUT`</span> | リクエストへの応答が時間内に届きませんでした | 実行時。`client.request()` が拒否されます。このエラーはアダプターのセンダーが作ります |
| <span id="CHO_MESSAGE_UNEXPECTED_REPLY">`CHO_MESSAGE_UNEXPECTED_REPLY`</span> | リクエストへの返信が JSON ではないか、コントラクトの返信バリデーターがそれを拒否しました | 実行時。`client.request()` が拒否されます |
| <span id="CHO_MESSAGE_UNKNOWN_TOPIC">`CHO_MESSAGE_UNKNOWN_TOPIC`</span> | ハンドラーのないトピックに対して `app.handle()` が呼び出されました | `app.handle()` が拒否されます |

## @chojs/openapi {#chojs-openapi}

`openApi` は呼び出されたときにドキュメントを作るため、`openApiDocument` がスローするものをスローします。有効でないルートや使用済みのルートには、`app.mount` のコードが付きます。[`CHO_WEB_INVALID_ROUTE`](#CHO_WEB_INVALID_ROUTE) または [`CHO_WEB_DUPLICATE_ROUTE`](#CHO_WEB_DUPLICATE_ROUTE) です。[OpenAPI ドキュメントを公開する](/ja/web/openapi)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_OPENAPI_DUPLICATE_OPERATION_ID">`CHO_OPENAPI_DUPLICATE_OPERATION_ID`</span> | 2 つのオペレーションが同じ `operationId` を持っています | 呼び出し: `openApiDocument`、`openApi` |
| <span id="CHO_OPENAPI_INVALID_OPTION">`CHO_OPENAPI_INVALID_OPTION`</span> | オプションがないか、`info` にタイトルまたはバージョンがありません。`docsPage` の場合は、`url` がありません | 呼び出し: `openApiDocument`、`openApi`、`docsPage` |
| <span id="CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME">`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`</span> | `@Doc` の `security`、または `security` オプションが、`securitySchemes` にないスキームを指定しています | 呼び出し: `openApiDocument`、`openApi` |
| <span id="CHO_OPENAPI_UNKNOWN_UI">`CHO_OPENAPI_UNKNOWN_UI`</span> | `ui` が、`"redoc"`、`"scalar"`、`"swagger"`、HTML を返す関数のいずれでもありません。`openApi` は `false` も受け入れます | 呼び出し: `openApi`、`docsPage` |

## @chojs/asyncapi {#chojs-asyncapi}

`asyncApi` は呼び出されたときにドキュメントを作るため、`asyncApiDocument` がスローするものをスローします。メッセージの `@Doc` の誤りは [`CHO_MESSAGE_INVALID_OPTION`](#CHO_MESSAGE_INVALID_OPTION) です。[メッセージコンシューマー向けの AsyncAPI ドキュメントを公開する](/ja/message/asyncapi)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_ASYNCAPI_DUPLICATE_OPERATION_ID">`CHO_ASYNCAPI_DUPLICATE_OPERATION_ID`</span> | 2 つのオペレーションが同じ id を持っています | 呼び出し: `asyncApiDocument`、`asyncApi` |
| <span id="CHO_ASYNCAPI_INVALID_OPTION">`CHO_ASYNCAPI_INVALID_OPTION`</span> | 引数またはオプションが、あるべきものではありません。`asyncApiDocument`: 最初の引数がメッセージアプリケーションではない、オプションがない、`info` にタイトルまたはバージョンがない、`servers` が `host` と `protocol` を持つサーバーのオブジェクトではない、`sends` がコントラクトのオブジェクトではない。`asyncApi`: 最初の引数が web アプリケーションではない、または `ui` が関数でも `false` でもない。`docsPage`: 最初の引数が AsyncAPI ドキュメントではない、または `title` か `url` が文字列ではない | 呼び出し: `asyncApiDocument`、`asyncApi`、`docsPage` |

## @chojs/dev {#chojs-dev}

開発ツールは、呼び出されたときにスローします。依存関係をリンクできないアプリケーションは、何もスローしません。そのエラーは `graph.error` に入ります。無効なメタデータにはコアのコードが付き、有効でない、または使用済みの `devRoutes` のルートには `app.mount` のコードが付きます。[アプリケーションを調べる](/ja/advanced/inspect-application)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_DEV_INVALID_OPTION">`CHO_DEV_INVALID_OPTION`</span> | オプションまたはフィルターの規則が、あるべきものではありません。`title` または `assets` が文字列ではない、`types` または `kinds` が配列ではないか存在しない値を指定している、`search` が文字列ではない、`around` がノードの id ではない、`depth` が 0 以上の整数ではありません | 呼び出し: オプションまたはフィルターを受け取るすべての関数 |
| <span id="CHO_DEV_INVALID_TARGET">`CHO_DEV_INVALID_TARGET`</span> | 対象が、ルートモジュールのクラス、インジェクター、アプリケーション、`inspect` が作ったグラフのいずれでもありません | 呼び出し: このパッケージのすべての関数 |
| <span id="CHO_DEV_UNKNOWN_NODE">`CHO_DEV_UNKNOWN_NODE`</span> | `around` が、グラフにないノードを指定しています | 呼び出し: `filterGraph`、およびフィルター付きの `toMermaid`、`toDot` |

## @chojs/prompt {#chojs-prompt}

ターミナルでの質問です。[ターミナルで質問する](/ja/command/prompts)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_PROMPT_BUSY">`CHO_PROMPT_BUSY`</span> | 別の質問が開いている間に、質問が行われました | 実行時。質問が拒否されます |
| <span id="CHO_PROMPT_CANCELLED">`CHO_PROMPT_CANCELLED`</span> | 質問が、Ctrl+C で、または空のテキストに対する Ctrl+D でキャンセルされました | 実行時。質問が拒否されます |
| <span id="CHO_PROMPT_INVALID_OPTION">`CHO_PROMPT_INVALID_OPTION`</span> | 質問のオプションが、あるべきものではありません。オプションがオブジェクトではない、`message` が空であるかテキストではない、`choices` が空であるかリストではない、選択肢が `value` を持つオブジェクトではない、2 つの選択肢が同じ値を持つ、あるいは `select` の `default` が選択肢の値ではありません | 実行時。質問が行われたとき、何かが描画される前に、拒否ではなくスローされます |
| <span id="CHO_PROMPT_NO_TERMINAL">`CHO_PROMPT_NO_TERMINAL`</span> | ターミナルが対話型ではないため、誰も答えられません | 実行時。質問が拒否されます |

## @chojs/vendor-cho {#chojs-vendor-cho}

組み込みの HTTP ミドルウェアです。ミドルウェアが拒否したリクエストは `Response` であり、エラーではありません。[組み込みミドルウェア（`@chojs/vendor-cho`）](/ja/adapters/middlewares)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_VENDOR_BODY_TOO_LARGE">`CHO_VENDOR_BODY_TOO_LARGE`</span> | `bodyLimit` が読み取り中に数えているボディが `maxSize` を超えました | 実行時。ハンドラー内でのボディの読み取りが、このエラーで失敗します。これがリクエストの結果になることはありません。`bodyLimit` は自身の拒否で応答し、デフォルトでは `413` です |
| <span id="CHO_VENDOR_INVALID_OPTION">`CHO_VENDOR_INVALID_OPTION`</span> | `cors`、`bodyLimit`、`secureHeaders`、`timeout`、`basicAuth`、`bearerAuth`、`compress` のいずれかのオプションが検査に失敗しました | デコレーション: アプリケーションが宣言される場所で、ミドルウェアが作られるとき |

## @chojs/vendor-hono {#chojs-vendor-hono}

Hono アダプターです。マウントが遅すぎたルートに対する Hono のエラーと、Hono のミドルウェアがスローするものは、そのままです。[Hono で chō のルートを配信する](/ja/adapters/hono)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_HONO_ALREADY_LINKED">`CHO_HONO_ALREADY_LINKED`</span> | 1 つの `HonoLinker` が 2 つ目のアプリケーションに渡されました | 作成 |
| <span id="CHO_HONO_WRONG_ADAPTER">`CHO_HONO_WRONG_ADAPTER`</span> | `fromHono()` で作られたミドルウェアが、`HonoLinker` を使わずに作成されたアプリケーションで実行されています | 実行時 |

## @chojs/vendor-fastify {#chojs-vendor-fastify}

Fastify アダプターです。[Fastify で chō のルートを配信する](/ja/adapters/fastify)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_FASTIFY_ALREADY_LINKED">`CHO_FASTIFY_ALREADY_LINKED`</span> | 1 つの `FastifyLinker` が 2 つ目のアプリケーションに渡されました | 作成 |
| <span id="CHO_FASTIFY_HOOK_FAILED">`CHO_FASTIFY_HOOK_FAILED`</span> | `fromFastify()` でラップされたフックが、エラー値なしでスローまたは拒否しました | 実行時 |
| <span id="CHO_FASTIFY_MOUNT_TOO_LATE">`CHO_FASTIFY_MOUNT_TOO_LATE`</span> | Fastify アプリケーションの準備が完了した後、つまり `listen()`、`ready()`、または最初のリクエストの後に、`app.mount` が呼び出されました | 呼び出し: `app.mount` |
| <span id="CHO_FASTIFY_NO_SOCKET">`CHO_FASTIFY_NO_SOCKET`</span> | ルートがリクエストを WebSocket にアップグレードします (`@Ws`) が、このアダプターは接続をアップグレードしません | 作成。呼び出し: `app.mount` |
| <span id="CHO_FASTIFY_WRONG_ADAPTER">`CHO_FASTIFY_WRONG_ADAPTER`</span> | `fromFastify()` で作られたミドルウェアが、`FastifyLinker` を使わずに作成されたアプリケーションで実行されています | 実行時 |

## @chojs/vendor-kafka {#chojs-vendor-kafka}

Kafka アダプターです。クライアントライブラリのエラーのうち、ここに挙げたもの以外は、コードなしでそのまま `onFatal` に届きます。[Kafka から在庫イベントを消費する](/ja/message/kafka)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_KAFKA_ALREADY_LINKED">`CHO_KAFKA_ALREADY_LINKED`</span> | 1 つの `KafkaLinker` が 2 つ目のアプリケーションに渡されました | 作成 |
| <span id="CHO_KAFKA_CONSUME_FAILED">`CHO_KAFKA_CONSUME_FAILED`</span> | メッセージのストリームが終了し、コンシューマーがトピックを再びサブスクライブできませんでした。元のエラーは `cause` です | 実行時。コンシューマーは停止し、エラーは `onFatal` に届きます |
| <span id="CHO_KAFKA_DEAD_LETTER_FAILED">`CHO_KAFKA_DEAD_LETTER_FAILED`</span> | 処理できなかったメッセージを、デッドレタートピックに送信できませんでした。オフセットはコミットされません | 実行時。コンシューマーは停止し、エラーは `onFatal` に届きます |
| <span id="CHO_KAFKA_INVALID_DEAD_LETTER">`CHO_KAFKA_INVALID_DEAD_LETTER`</span> | トピックのデッドレタートピックが、そのトピック自身です | 作成 |
| <span id="CHO_KAFKA_INVALID_OPTION">`CHO_KAFKA_INVALID_OPTION`</span> | `KafkaLinker` のオプションが、ないか誤っています。たとえば `brokers` がありません | 呼び出し: `new KafkaLinker()` |
| <span id="CHO_KAFKA_INVALID_TOPIC">`CHO_KAFKA_INVALID_TOPIC`</span> | トピックが、Kafka が受け入れる 249 文字より長くなっています | 作成 |
| <span id="CHO_KAFKA_NO_DEAD_LETTER">`CHO_KAFKA_NO_DEAD_LETTER`</span> | メッセージがすべての試行で失敗し、`deadLetter` オプションがありません。オフセットはコミットされません。ハンドラーのエラーは `cause` です | 実行時。コンシューマーは停止し、エラーは `onFatal` に届きます |
| <span id="CHO_KAFKA_NOT_LINKED">`CHO_KAFKA_NOT_LINKED`</span> | アプリケーションが作成される前に `linker.sender` が使われました。プロデューサーがまだありません | 実行時。パブリッシュが拒否されます |

## @chojs/vendor-nats {#chojs-vendor-nats}

Core NATS と JetStream のための NATS アダプターです。`connect` オプションのエラーは、コードなしでそのまま `app.start()` を拒否します。[NATS 経由でサービスに返信を求める](/ja/message/nats) · [NATS JetStream で在庫イベントを配信する](/ja/message/jetstream)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_NATS_ALREADY_LINKED">`CHO_NATS_ALREADY_LINKED`</span> | 1 つの `NatsLinker` が 2 つ目のアプリケーションに渡されました | 作成 |
| <span id="CHO_NATS_CONNECTION_CLOSED">`CHO_NATS_CONNECTION_CLOSED`</span> | NATS への接続がクローズされ、クライアントは再接続しません。アプリケーションはそれ以降メッセージを受信しません | 実行時。エラーは `onFatal` に届きます |
| <span id="CHO_NATS_CONSUMER_FAILED">`CHO_NATS_CONSUMER_FAILED`</span> | JetStream のコンシューマーを作れませんでした。クライアントのエラーは `cause` です | 起動 |
| <span id="CHO_NATS_DEAD_LETTER_FAILED">`CHO_NATS_DEAD_LETTER_FAILED`</span> | 処理できなかったメッセージを、デッドレターのサブジェクトにパブリッシュできませんでした。メッセージは再配信されます | 実行時。`cho:nats` にログ出力され、何も停止しません |
| <span id="CHO_NATS_DUPLICATE_CONSUMER">`CHO_NATS_DUPLICATE_CONSUMER`</span> | 2 つのトピックから、同じ永続コンシューマー名が生成されます。トピックの `.` は名前では `_` になるため、`a.b_c` と `a_b.c` は衝突します | 起動 |
| <span id="CHO_NATS_INVALID_CONNECTION">`CHO_NATS_INVALID_CONNECTION`</span> | `connect` オプションが NATS の接続に解決されませんでした | 起動 |
| <span id="CHO_NATS_INVALID_DEAD_LETTER">`CHO_NATS_INVALID_DEAD_LETTER`</span> | トピックのデッドレターのサブジェクトが、そのトピック自身です | 作成 |
| <span id="CHO_NATS_INVALID_JETSTREAM">`CHO_NATS_INVALID_JETSTREAM`</span> | `jetstream` の `client` オプションが JetStream のクライアントを返しませんでした | 起動 |
| <span id="CHO_NATS_INVALID_OPTION">`CHO_NATS_INVALID_OPTION`</span> | `NatsLinker` のオプションが、ないか誤っています。たとえば `queue` がありません | 呼び出し: `new NatsLinker()` |
| <span id="CHO_NATS_NOT_STARTED">`CHO_NATS_NOT_STARTED`</span> | `app.start()` が解決される前に `app.linked.instance` が読み取られたか、`app.start()` が呼び出される前に `linker.sender` が使われました | 実行時。`instance` の読み取りはスローします。センダーは拒否します |
| <span id="CHO_NATS_REPLY_FAILED">`CHO_NATS_REPLY_FAILED`</span> | 返信をリクエスト元に送信できませんでした。たとえば、サーバーが受け入れるサイズより大きい場合です。クライアントのエラーは `cause` です | 実行時。ログ出力され、`errorReply` に渡されるため、リクエスト元はエラーの返信を受け取ります |
| <span id="CHO_NATS_STREAM_NOT_FOUND">`CHO_NATS_STREAM_NOT_FOUND`</span> | `jetstream.streams` で指定されたストリームを読み取れないか、JetStream に到達できません。アダプターはストリームを作成しません | 起動 |
| <span id="CHO_NATS_SUBSCRIPTION_FAILED">`CHO_NATS_SUBSCRIPTION_FAILED`</span> | サブスクリプションまたは JetStream のコンシューマーが失敗したか、自ら終了しました | 実行時。アプリケーションは受信を停止し、エラーは `onFatal` に届きます |

## @chojs/cli {#chojs-cli}

`cho` ツールは、エラーを `Error:` とそれに続くメッセージとして出力し、`1` で終了します。コードは出力しません。コードは、ツールが内部で照合するものであり、その仕様が名前を挙げるものです。キャンセルされた質問 ([`CHO_PROMPT_CANCELLED`](#CHO_PROMPT_CANCELLED)) は、`Cancelled.` を出力し、`130` で終了します。[chō CLI でワークスペースを作成する](/ja/guide/create-workspace) · [ワークスペースのプロジェクトを追加して実行する](/ja/guide/workspace-projects)

| コード | 問題の内容 | スローされるタイミング |
| --- | --- | --- |
| <span id="CHO_CLI_INVALID_CONFIG">`CHO_CLI_INVALID_CONFIG`</span> | `cho.json` が、JSON ではない、未知のフィールドや誤ったフィールドを持つ、あるいはファイルではないエントリーを指定しています。メッセージにフィールドの名前が示されます | `cho add`、`cho serve`、`cho generate` |
| <span id="CHO_CLI_INVALID_MANIFEST">`CHO_CLI_INVALID_MANIFEST`</span> | ワークスペースのルートの `package.json` が、ない、JSON ではない、あるいはツールが使える `name` または `workspaces` を持ちません | `cho add` |
| <span id="CHO_CLI_INVALID_NAME">`CHO_CLI_INVALID_NAME`</span> | ワークスペース、プロジェクト、または生成されるパーツの名前が、その規則に従っていません | `cho new`、`cho add`、`cho generate` |
| <span id="CHO_CLI_INVALID_OPTION">`CHO_CLI_INVALID_OPTION`</span> | コマンドにないフラグ、フラグの選択肢にない値、余分な 1 語、あるいはプロジェクトのフォルダーではない `--path` です | すべてのコマンド。引数を読み取るとき |
| <span id="CHO_CLI_NO_WORKSPACE">`CHO_CLI_NO_WORKSPACE`</span> | 現在のフォルダーにも、その上位のフォルダーにも `cho.json` がありません | `cho add`、`cho serve`、`cho generate` |
| <span id="CHO_CLI_NOT_AN_APPLICATION">`CHO_CLI_NOT_AN_APPLICATION`</span> | プロジェクトがライブラリです。実行されず、その中にパーツは生成されません | `cho serve`、`cho generate` |
| <span id="CHO_CLI_NOT_INSTALLED">`CHO_CLI_NOT_INSTALLED`</span> | ワークスペースに `package.json` があり、`node_modules` がありません。パッケージがインストールされていません | `cho serve` |
| <span id="CHO_CLI_NOT_STARTED">`CHO_CLI_NOT_STARTED`</span> | ランタイムのプログラムを起動できませんでした。たいていは、インストールされていないためです | `cho serve` |
| <span id="CHO_CLI_PROJECT_EXISTS">`CHO_CLI_PROJECT_EXISTS`</span> | ワークスペースに、その名前のプロジェクトがすでにあります | `cho add` |
| <span id="CHO_CLI_TARGET_EXISTS">`CHO_CLI_TARGET_EXISTS`</span> | 作成するフォルダーまたはファイルがすでに存在します。ワークスペースやプロジェクトのフォルダー、パーツのファイルです。何も書き込まれません | `cho new`、`cho add`、`cho generate` |
| <span id="CHO_CLI_UNKNOWN_PROJECT">`CHO_CLI_UNKNOWN_PROJECT`</span> | ワークスペースにその名前のプロジェクトがないか、名前が指定されず、どのプロジェクトを指すのかを示すものがありません | `cho serve`、`cho generate` |
| <span id="CHO_CLI_WRITE_FAILED">`CHO_CLI_WRITE_FAILED`</span> | ファイルを書き込めませんでした。`cause` が理由を示します。それより前に書き込まれたものは元に戻されます | `cho new`、`cho add`、`cho generate` |
