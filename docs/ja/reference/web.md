---
description: "@chojs/web の API を 1 画面にまとめた一覧です。各項目から、対応するガイドページと API の項目へリンクしています。"
---

# HTTP API リファレンス

`@chojs/web` を 1 画面にまとめた一覧です。各行は、存在する API の名前と、それを説明するページへのリンクを示します。シグネチャ、オプション、型は API ページにあります。

| エントリーポイントとその API ページ | 含まれるもの |
| --- | --- |
| [`@chojs/web`](/api/web) | アプリケーション、デコレーター、引数リーダー、エラー |
| [`@chojs/web/serve`](/api/web-serve) | `serve`、`bunOptions`、`nodeUpgrade` |
| [`@chojs/web/linker`](/api/web-linker) | `Linker`、`Linked`、`Route`: ルーターアダプターのコントラクト |
| [`@chojs/web/graph`](/api/web-graph) | `app.graph` のノード |

## アプリケーション {#application}

| API | 動作 | 詳細 |
| --- | --- | --- |
| [`await ChoWeb.create(Root, options?)`](/api/web#symbol-ChoWeb) | 依存関係を作成し、ルートをリンクします。オプション: `prefix`、`linker`、`onError`、`overrides` | [HTTPアプリケーションを作成して配信する](/ja/web/application) |
| `app.handler(request)` | Fetch の `Request` に、`Response` の Promise で応答します | [HTTP アプリケーションをメモリ内でテストする](/ja/web/testing) |
| `app.upgrade(request)` | WebSocket を要求するリクエストのルートを実行します。独自のサーバー統合のためのものです | [WebSocket エンドポイントを追加する](/ja/web/websockets) |
| [`app.mount(method, route, handler, options?)`](/api/web#symbol-ChoWebMountOptions) | 作成済みのアプリケーションにルートを追加します。オプション: `name`、`middlewares` | [`@chojs/dev`でルートを調べる](/ja/web/mounted-routes) |
| `app.routes`、`app.graph` | コンパイル済みのルートと、モジュール、コントローラー、メソッドのツリー | [アプリケーションを調べる](/ja/advanced/inspect-application) |
| `app.linked.instance`、`app.injector` | ネイティブのルーター (デフォルトは [`ChoRouter`](/api/web#symbol-ChoRouter)) と、インジェクター | [HTTP アダプターを選ぶ](/ja/adapters/) |
| `await app.close()` | 開いているソケットを閉じ、依存関係を破棄します。以降のリクエストには `503` で応答します | [HTTPアプリケーションを作成して配信する](/ja/web/application) |

## リスナー {#listener}

`@chojs/web/serve` からインポートします。リスナーは Deno、Node.js、Bun で動作します。

| API | 動作 |
| --- | --- |
| [`await serve(app, options?)`](/api/web-serve#symbol-serve) | リスナーを開始し、`{ runtime, hostname, port, close }` で解決します。アプリケーションを渡してください。この形式は、3 つのランタイムで WebSocket 接続のアップグレードも行います |
| `await serve(app.handler, options?)` | リクエストハンドラーだけを渡す場合の同じリスナーです。Node.js と Bun では WebSocket をアップグレードせず、`@Ws` ルートは `426` で応答します |
| [`bunOptions(app, options?)`](/api/web-serve#symbol-bunOptions) | 独自の `Bun.serve` に渡す `fetch` と `websocket` のオプション |
| [`nodeUpgrade(app, options?)`](/api/web-serve#symbol-nodeUpgrade) | 独自の `node:http` サーバーに渡す `"upgrade"` イベントのリスナー |

[`ServeOptions`](/api/web-serve#symbol-ServeOptions): `port` (デフォルトは `3000`、`0` で空いているポート)、`hostname`、`signal`、ミリ秒単位の `closeTimeout`、および WebSocket メッセージが保持できるバイト数である `maxPayload` (デフォルトは 1 MiB、Node.js と Bun の場合)。`app.close()` の前に `server.close()` を await します。Cloudflare Workers では、代わりに `app.handler` をエクスポートします。[Cloudflare Workers で HTTP アプリケーションを提供する](/ja/guide/cloudflare-workers) を参照してください。

## 宣言 {#declarations}

| API | 宣言するもの | 詳細 |
| --- | --- | --- |
| [`@Module`](/api/web#symbol-Module)、[`@Controller`](/api/web#symbol-Controller)、[`@Injectable`](/api/core#symbol-Injectable)、[`token`](/api/core#symbol-token)、[`provider`](/api/core#symbol-provider)、[`configure`](/api/core#symbol-configure) | モジュール、コントローラー、プロバイダー、設定済みモジュール。モジュールまたはコントローラーの `route` は、パスのセグメントを追加します | [コントローラーにサービスを注入する](/ja/di/overview) |
| [`@Get`](/api/web#symbol-Get)、`@Post`、`@Put`、`@Patch`、`@Delete`、`@Head`、`@Options` | ハンドラーの HTTP メソッド 1 つと相対ルート | [メソッドを URL に対応付ける](/ja/web/routing) |
| [`@Args(...readers)`](/api/web#symbol-Args) と `Param`、`Query`、`Header`、`Body`、`Form` | ハンドラーの引数を順に並べたもの。その後ろに任意のコンテキストが続きます | [リクエストデータをメソッドの引数にバインドする](/ja/web/arguments) |
| [`validate({ onInvalid? })`](/api/web#symbol-validate) | リーダーのバリデーターを実行するミドルウェア | [入力のバリデーションと変換を行う](/ja/web/validation) |
| [`@Middlewares(...items)`](/api/web#symbol-Middlewares) | モジュール、コントローラー、メソッドのミドルウェア | [ルートの前後でミドルウェアを実行する](/ja/web/middlewares) |
| [`@Catch(handler)`](/api/web#symbol-Catch)、[`HttpError`](/api/web#symbol-HttpError)、`isHttpError` | スコープのエラーハンドラーと、ステータスを指定して応答するエラー | [ルートの失敗をHTTPレスポンスに変換する](/ja/web/error-handling) |
| [`@Sse(route, options?)`](/api/web#symbol-Sse) | サーバー送信イベントのストリーム。オプション: `method`、`keepAlive` | [サーバー送信イベントを送る](/ja/web/sse) |
| [`@Doc(options)`](/api/web#symbol-Doc) | OpenAPI 向けのオペレーションの説明 | [ツール向けにHTTP APIを記述する](/ja/web/api-docs) |

## WebSocket {#websocket}

コントローラーが持つソケットは 1 つです。`@Ws` メソッドが 1 つと、イベントごとに最大 1 つのメソッドを持ちます。[WebSocket エンドポイントを追加する](/ja/web/websockets)

| API | メソッドのシグネチャ | 動作 |
| --- | --- | --- |
| [`@Ws(route)`](/api/web#symbol-Ws) | 通常の `GET` ハンドラー。`@Args`、`@Middlewares`、`@Catch` を使えます | アップグレードを受け入れます。戻り値が最初のメッセージになります。接続を拒否するには `HttpError` をスローします |
| [`@WsOpen()`](/api/web#symbol-WsOpen) | `(socket)` | ソケットが開いたときに実行されます |
| [`@WsMessage()`](/api/web#symbol-WsMessage) | `(data, socket)`。`data` は文字列または `Uint8Array` です | メッセージごとに実行されます。戻り値は送り返されます |
| [`@WsClose()`](/api/web#symbol-WsClose) | `(code, reason, socket)` | ソケットが閉じるときに 1 回実行されます |
| [`ChoWebSocket`](/api/web#symbol-ChoWebSocket) | `send(data)`、`close(code?, reason?)`、`open`、`ctx`、`native` | 1 つの接続のソケット。`ctx` はアップグレードされたリクエストのコンテキストです |

文字列はテキストとして、バイト列はバイナリメッセージとして、それ以外の値は JSON として送信されます。Fastify アダプターは接続をアップグレードしません。

## コンテキスト、結果、型 {#context-results-and-types}

| 対象 | 名前 | 詳細 |
| --- | --- | --- |
| リクエストコンテキスト | [`ChoWebContext`](/api/web#symbol-ChoWebContext): `req`、`url`、`params`、`state`、`native` | [リクエストコンテキストを読む](/ja/web/context) |
| 結果 | `Response` はそのまま送信されます。何も返さなければ `204`、文字列はテキスト、オブジェクト、配列、数値は JSON になります。`@Sse` メソッドは非同期イテラブルまたは `Response` を返します | [レスポンスのステータス、ボディ、ヘッダーを設定する](/ja/web/responses) |
| ミドルウェアとエラーハンドラーの型 | `ChoWebMiddlewareFn`、`ChoWebMiddleware`、`ChoWebNext`、`ChoWebErrorHandlerFn`、`ChoWebErrorHandler` | [ルートの前後でミドルウェアを実行する](/ja/web/middlewares) |
| バリデーター | Standard Schema、または `parse` メソッドを持つオブジェクト | [アプリケーションの境界で 1 つのスキーマを使う](/ja/guide/standard-schema) |
| フレームワークのエラー | `ChoError`、`isChoError`、`ChoWebErrorCode`、`ChoCoreErrorCode` | [エラーコード](/ja/reference/error-codes#chojs-web) |
| 環境 | `env`、`envNum`、`envBool`、`setEnv`、`engine` | [ランタイムをまたいで設定を読み取る](/ja/guide/environment) |
| ルーター | `notFound` と `middlewares` を持つ [`ChoLinker`](/api/web#symbol-ChoLinker) と、その `ChoRouter` | [HTTP アダプターを選ぶ](/ja/adapters/) · [HTTP リンカーを実装する](/ja/adapters/custom) |

## OpenAPI {#openapi}

`@chojs/openapi` から `openApi(app, options)` をインポートすると、ドキュメントと任意の UI を配信できます。`openApiDocument(app, options)` はプレーンなドキュメントを返し、`docsPage(options)` はスタンドアロンページの HTML を返します。[OpenAPI ドキュメントを公開する](/ja/web/openapi) · [`@chojs/openapi`](/api/openapi)
