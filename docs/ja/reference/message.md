---
description: "@chojs/message の API を 1 画面にまとめた一覧です。各項目から、対応するガイドページと API の項目へリンクしています。"
---

# メッセージ API リファレンス

`@chojs/message` を 1 画面にまとめた一覧です。各行は、存在する API の名前と、それを説明するページへのリンクを示します。シグネチャ、オプション、型は API ページにあります。

| エントリーポイントとその API ページ | 含まれるもの |
| --- | --- |
| [`@chojs/message`](/api/message) | アプリケーション、デコレーター、引数リーダー、コントラクト、クライアント、エラー |
| [`@chojs/message/linker`](/api/message-linker) | `Linker`、`Linked`、`Route`、`Delivery`、`Reply`、`Sender`: ブローカーアダプターのコントラクト |
| [`@chojs/message/graph`](/api/message-graph) | `app.graph` のノード |

## アプリケーション {#application}

| API | 動作 | 詳細 |
| --- | --- | --- |
| [`await ChoMessage.create(Root, options?)`](/api/message#symbol-ChoMessage) | 依存関係を作成し、トピックのルートを準備します。[オプション](/api/message#symbol-ChoMessageOptions): `prefix`、`linker`、`onError`、`overrides` | [コンシューマーを開始し、配信し、閉じる](/ja/message/application) |
| [`await ChoMessage.from(injector, options?)`](/api/message#symbol-ChoMessageFromOptions) | 別のアプリケーションのインジェクター上にルートを準備します。インジェクターの所有者は変わりません。オプション: `prefix`、`linker`、`onError` | [HTTP とメッセージでストアを共有する](/ja/message/with-web) |
| `await app.start()` | リンカーを通じて接続し、サブスクライブします。繰り返し呼び出しても、最初の開始処理を共有します | [コンシューマーを開始し、配信し、閉じる](/ja/message/application) |
| `await app.handle(topic, delivery?)` | ブローカーを使わずに、1 つのメッセージをローカルのルートに配信します。エンコードされた `Reply` または `undefined` で解決し、配信が失敗すると拒否されます | [ブローカーなしでサブスクリプションをテストする](/ja/message/testing) |
| `await app.close()` | 受け付けを停止し、処理中の配信を待ち、所有しているインジェクターを破棄します | [コンシューマーを開始し、配信し、閉じる](/ja/message/application) |
| `app.routes`、`app.graph` | 完全なトピックとそのハンドラー、およびモジュール、コントローラー、メソッドのツリー | [メッセージのサブスクリプションを調べる](/ja/message/graph) |
| `app.linked.instance`、`app.injector` | アダプターのクライアント (リンカーがなければ `undefined`) と、インジェクター | [配信と返信のサポートを比較する](/ja/message/transports) |

## 宣言 {#declarations}

| API | 宣言するもの | 詳細 |
| --- | --- | --- |
| [`@Subscribe(topic)`](/api/message#symbol-Subscribe)、[`@Controller`](/api/message#symbol-Controller) と [`@Module`](/api/message#symbol-Module) の `topic` | トピックのハンドラーと、そのコントローラーとモジュールが追加するトピックのセグメント | [トピックに名前を付ける](/ja/message/topics) |
| [`@Args(...readers)`](/api/message#symbol-Args) と `Value`、`Key`、`Header` | ハンドラーの引数を順に並べたもの。その後ろに任意のコンテキストが続きます | [メッセージの引数を読み取り、バリデーションする](/ja/message/arguments) |
| [`validate({ onInvalid? })`](/api/message#symbol-validate) | リーダーのバリデーターを実行するミドルウェア | [メッセージの引数を読み取り、バリデーションする](/ja/message/arguments) |
| [`contract({ topic, request?, reply? })`](/api/message#symbol-contract)、`@Subscribe(contract)` | 共有される JSON コントラクトと、そのリクエストと返信の型に結び付けられたハンドラー | [サービス間でメッセージコントラクトを共有する](/ja/message/contracts) |
| [`@Middlewares(...items)`](/api/message#symbol-Middlewares) | モジュール、コントローラー、メソッドのミドルウェア | [メッセージ処理を包む](/ja/message/middlewares) |
| [`@Catch(handler)`](/api/message#symbol-Catch) | スコープのエラーハンドラー。`true` を返すと配信を確定し、何も返さないか `false` を返すと失敗のままにし、値を返すとフォールバックの返信になります | [失敗した配信を確定するかどうかを決める](/ja/message/error-handling) |
| [`@Doc(options)`](/api/message#symbol-Doc) | AsyncAPI 向けのオペレーションの説明 | [メッセージコンシューマー向けの AsyncAPI ドキュメントを公開する](/ja/message/asyncapi) |
| [`@Injectable`](/api/core#symbol-Injectable)、[`token`](/api/core#symbol-token)、[`provider`](/api/core#symbol-provider)、[`configure`](/api/core#symbol-configure) | プロバイダーと設定済みモジュール | [コントローラーにサービスを注入する](/ja/di/overview) |

## コンテキスト、返信、クライアント {#context-replies-and-clients}

| API | 内容 | 詳細 |
| --- | --- | --- |
| [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) | `topic`、`key`、`headers`、バイト列の `value`、`text()`、`json<T>()`、1 回の配信のための `state`、`native` | [配信を読み取り、処理する](/ja/message/handlers) |
| [`ChoMessageReply`](/api/message#symbol-ChoMessageReply) | `new ChoMessageReply(value?, { headers }?)`: 文字列のヘッダーを持つ返信。何も返さないハンドラーは返信を送りません | [サブスクリプションから返信を返す](/ja/message/replies) |
| [`ReplyError`](/api/message#symbol-ReplyError)、[`isReplyError(error, code?)`](/api/message#symbol-isReplyError) | サービスがリクエストの呼び出し元に報告する失敗と、そのガード | [サービス間でメッセージコントラクトを共有する](/ja/message/contracts) |
| [`new ChoMessageClient(sender, { prefix?, timeout? })`](/api/message#symbol-ChoMessageClient) | `client.publish(contract, value, options?)` はイベントを送信します。`client.request(contract, value, options?)` は型付きの返信を待ちます | [サービス間でメッセージコントラクトを共有する](/ja/message/contracts) |
| [`localSender(app)`](/api/message#symbol-localSender) | ローカルのアプリケーションのルートに配信するセンダー。クライアントのテスト用です | [ブローカーなしでサブスクリプションをテストする](/ja/message/testing) |
| `ChoMessageMiddlewareFn`、`ChoMessageMiddleware`、`ChoMessageNext`、`ChoMessageErrorHandlerFn`、`ChoMessageErrorHandler` | ミドルウェアとエラーハンドラーの型 | [メッセージ処理を包む](/ja/message/middlewares) |
| `ChoError`、`isChoError`、`ChoMessageErrorCode`、`ChoCoreErrorCode` | フレームワークのエラーとそのコード | [エラーコード](/ja/reference/error-codes#chojs-message) |
| `env`、`envNum`、`envBool`、`setEnv`、`engine` | 環境変数とランタイムの名前 | [ランタイムをまたいで設定を読み取る](/ja/guide/environment) |

## ブローカー {#brokers}

| API | 内容 | 詳細 |
| --- | --- | --- |
| [`Linker<T>`](/api/message#symbol-Linker)、[`Linked<T>`](/api/message#symbol-Linked)、[`Route`](/api/message#symbol-Route) | `link(routes)` は、`instance`、`start()`、`stop()` を持つ `Linked` を返します。`Route` は `topic`、`name`、`handle(delivery, native?)` を持ちます | [コンパイル済みのサブスクリプションにブローカーを接続する](/ja/message/adapters) |
| [`Sender`](/api/message#symbol-Sender) | `publish(topic, delivery)` と、任意の `request(topic, delivery, options?)`。NATS には両方があり、Kafka には `publish` があります | [配信と返信のサポートを比較する](/ja/message/transports) |
| `@chojs/vendor-nats` の [`NatsLinker`](/api/vendor-nats#symbol-NatsLinker) | リクエストと返信を備えたコア NATS。`jetstream` オプションを指定すると、永続コンシューマーを使います | [NATS 経由でサービスに返信を求める](/ja/message/nats) · [NATS JetStream で在庫イベントを配信する](/ja/message/jetstream) |
| `@chojs/vendor-kafka` の [`KafkaLinker`](/api/vendor-kafka#symbol-KafkaLinker) | リトライとデッドレタートピックを備えたコンシューマーグループ | [Kafka から在庫イベントを消費する](/ja/message/kafka) |
