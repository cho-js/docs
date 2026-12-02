---
description: "chō の失敗の原因を、エラーコードまたは症状から突き止め、その対処方法を確認します。"
---

# アプリケーションの失敗を診断する

目に見えているものから始めます。chō が報告する失敗は、`code` を持つ [`ChoError`](/api/core#symbol-ChoError) です。以下の表の最初の列でそのコードを探してください。何もスローされていない場合は、代わりに症状を探します。表には、最もよく遭遇する失敗を載せています。[エラーコード](/ja/reference/error-codes) には、すべてのパッケージのすべてのコードが載っています。

## コードを見つける {#find-the-code}

キャッチされなかった `ChoError` はプロセスを終了させ、ランタイムがそれを出力します。Node.js と Bun は、メッセージの下に `code` を出力します。Deno はメッセージだけを出力します。どのランタイムでもコードを読み取るには、[コードを照合する](/ja/reference/error-codes#match-a-code)のように、エラーをキャッチして `error.code` を出力します。

テストや回復処理では、[`isChoError(error, code)`](/api/core#symbol-isChoError) でコードを照合します。メッセージは、問題を修正する人のためにログに記録します。メッセージの文言は、どのリリースでも変わる可能性があります。

自分のコードからの例外にはコードがありません。例外はそのまま届くか、フレームワークのエラーの `cause` として届きます。スローされた [`HttpError`](/ja/web/error-handling) は、クライアントへのレスポンスを表します。[コマンドの終了コード](/ja/command/errors)は、プロセスに返される数値のステータスです。

## 失敗したステップを見つける {#find-the-step-that-failed}

拒否された `create` の呼び出し、一致しなかった HTTP リクエスト、失敗したメッセージ配信は、それぞれ責任の所在が異なります。失敗をどこで処理するかを決める前に、どのステップかを特定します。

| 失敗が起きるタイミング | 最初に調べるもの | 回復方法 |
| --- | --- | --- |
| ソースファイルのインポート中 | デコレーターの対象とオプション | 宣言またはコンパイラーの設定を修正します |
| アプリケーションの作成中 | モジュールスコープ、重複した名前、リンカー、先行して実行されるファクトリー | グラフまたは設定を修正し、新しいアプリケーションを作成します |
| ルート、コマンド、サブスクリプションの実行中 | 入力、ミドルウェア、選択されたエラーポリシー | 該当するエントリーポイントで失敗を処理します |
| リソースを閉じている間 | ディスポーザーとネストされたエラー | クリーンアップのエラーに含まれる各原因を調べます |

想定される失敗は、それに対処できる境界でキャッチし、想定外のエラーは伝播させます。レスポンスが公開用のメッセージしか返さない場合は、元の `cause` をサーバーのログに残します。

## 依存性注入 {#dependency-injection}

| コードまたは症状 | 原因 | 対処 |
| --- | --- | --- |
| [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/ja/reference/error-codes#CHO_CORE_UNRESOLVED_DEPENDENCY) | 依存関係が、それを利用する側のモジュールで提供されておらず、インポートしたモジュールのどれもエクスポートしていません | メッセージが示すモジュールから始めます。そのプロバイダーと、直接インポートしているモジュールのエクスポートを確認します。トークンの同一性を比較します。同じ説明を持つ 2 つの `token()` 呼び出しは、2 つの別のトークンです |
| [`CHO_CORE_AMBIGUOUS_TOKEN`](/ja/reference/error-codes#CHO_CORE_AMBIGUOUS_TOKEN) | 2 つのインポートが、同じトークンの異なる宣言をエクスポートしています | 元の宣言を共有するか、別々のトークンを使うか、利用する側のモジュールでトークンを提供してどちらかを選びます |
| [`CHO_CORE_NOT_INJECTABLE`](/ja/reference/error-codes#CHO_CORE_NOT_INJECTABLE)、[`CHO_CORE_NOT_A_CONTROLLER`](/ja/reference/error-codes#CHO_CORE_NOT_A_CONTROLLER)、[`CHO_CORE_NOT_A_MODULE`](/ja/reference/error-codes#CHO_CORE_NOT_A_MODULE) | クラスが、デコレーターなしでモジュールに列挙されています | `providers` のクラスには `@Injectable()` を、`controllers` のクラスには `@Controller()` を、`imports` のクラスには `@Module()` を付けます |
| [`CHO_CORE_MISPLACED_PROVIDER`](/ja/reference/error-codes#CHO_CORE_MISPLACED_PROVIDER) | コントローラーまたはモジュールが `providers` に列挙されています | コントローラーは `controllers` に、モジュールは `imports` に移します |
| [`CHO_CORE_CIRCULAR_DEPENDENCY`](/ja/reference/error-codes#CHO_CORE_CIRCULAR_DEPENDENCY) | モジュールが循環して互いをインポートしているか、プロバイダーが循環して互いに依存しています | メッセージにある連鎖をたどります。共有する値を、両方の利用側が互いに依存せずにインポートできるモジュールに移します |
| [`CHO_CORE_UNKNOWN_OPTION`](/ja/reference/error-codes#CHO_CORE_UNKNOWN_OPTION) | デコレーターまたは関数に、存在しないオプションが渡されています。多くはつづりの誤りです | メッセージに列挙されている既知のオプションのいずれかを使います |
| [`CHO_CORE_CREATE_FAILED`](/ja/reference/error-codes#CHO_CORE_CREATE_FAILED) | ファクトリーまたはコンストラクターがスローしました | `error.cause` で元の例外を確認します。失敗した宣言はそのインジェクター内でキャッシュされるため、修正後に新しいアプリケーションを作成します |
| [`CHO_CORE_UNKNOWN_OVERRIDE`](/ja/reference/error-codes#CHO_CORE_UNKNOWN_OVERRIDE) | オーバーライドが、どのモジュールも提供していないトークンを置き換えようとしています | 既存のプロバイダーを置き換え、その宣言で使われているトークンそのものをインポートします |
| [`CHO_CORE_DISPOSED`](/ja/reference/error-codes#CHO_CORE_DISPOSED) | インジェクターが破棄された後に、何かがインジェクターに値を要求しています | 所有者がすべての利用側より長く存続することを確認します。次のテストでは新しいアプリケーションを作成します |
| 閉じるときの `AggregateError`。[`CHO_CORE_DISPOSE_FAILED`](/ja/reference/error-codes#CHO_CORE_DISPOSE_FAILED) のエントリーを含みます | 1 つ以上の値が、破棄の途中でスローしました | `error.errors` の各エントリーでコードを照合し、その `cause` を確認します。ほかのリソースは破棄されます |

[モジュール間でプロバイダーを共有する](/ja/di/modules) · [依存関係の初期化と破棄](/ja/di/lifecycle)

## HTTP {#http}

| コードまたは症状 | 原因 | 対処 |
| --- | --- | --- |
| [`CHO_WEB_INVALID_ROUTE`](/ja/reference/error-codes#CHO_WEB_INVALID_ROUTE) | ルートがルートの構文に違反しています | ルートパスには `""` を、それ以外には `"books/:id"` のような相対セグメントを使います。先頭と末尾のスラッシュ、およびワイルドカードを取り除きます |
| [`CHO_WEB_DUPLICATE_ROUTE`](/ja/reference/error-codes#CHO_WEB_DUPLICATE_ROUTE) | 2 つのハンドラー、またはハンドラーとマウントされたルートが、同じ HTTP 動詞と完全なパスを持っています | 完全なパスと HTTP 動詞を調べます。パラメーター名は無視されます。`books/:id` と `books/:isbn` は同じルートです |
| [`CHO_WEB_UNKNOWN_PARAM`](/ja/reference/error-codes#CHO_WEB_UNKNOWN_PARAM) | `Param("x")` が、そのルートのパスにないパラメーターを指しています | ハンドラー、そのコントローラー、またはそのモジュールのルートで `:` の後ろに書かれた名前を使います |
| [`CHO_WEB_NO_URL_PATTERN`](/ja/reference/error-codes#CHO_WEB_NO_URL_PATTERN) | 組み込みのルーターは `URLPattern` を必要としますが、ランタイムにそれがありません | 配信するランタイムで `typeof URLPattern` を確認するか、`ChoWeb.create` に [Hono](/ja/adapters/hono) アダプターのリンカーを渡します |
| [`CHO_CORE_MISSING_MIDDLEWARE_RESULT`](/ja/reference/error-codes#CHO_CORE_MISSING_MIDDLEWARE_RESULT)、[`CHO_CORE_NEXT_CALLED_TWICE`](/ja/reference/error-codes#CHO_CORE_NEXT_CALLED_TWICE) | ミドルウェアが `next()` を呼ばずに何も返さなかったか、`next()` を 2 回呼びました | `Response` を返すか、`next()` をちょうど 1 回だけ返します |
| [`CHO_FASTIFY_MOUNT_TOO_LATE`](/ja/reference/error-codes#CHO_FASTIFY_MOUNT_TOO_LATE) | Fastify アプリケーションの準備が完了した後に `app.mount` が呼ばれています | `listen()`、`ready()`、最初のリクエストより前にマウントします。Hono では、最初のリクエストより前にマウントします。その場合 Hono は、コードのない独自のエラーをスローします |
| [`CHO_OPENAPI_DUPLICATE_OPERATION_ID`](/ja/reference/error-codes#CHO_OPENAPI_DUPLICATE_OPERATION_ID)、[`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`](/ja/reference/error-codes#CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME) | 2 つのオペレーションが同じ `operationId` を持っているか、`security` が宣言されていないスキームを指しています | 公開される各オペレーションに一意の ID を付け、参照するすべてのスキームを `securitySchemes` で宣言します。[ツール向けにHTTP APIを記述する](/ja/web/api-docs) |
| バリデーション済みのはずの引数が生のテキストで届く | バリデーションのミドルウェアがそのルートを対象にしていません | ルート、そのコントローラー、またはそのモジュールに `validate()` を付けます。`app.graph` の `method.validated` を調べるか、`cho:web` を有効にします |
| `@Catch` がエラーをログに記録するが、クライアントは `500` を受け取る | エラーハンドラーが何も返さなかったため、エラーは未処理のままです | エラーを処理するには、明示的に `Response` を返します |
| `404` のボディがアダプターのデフォルトになっている | ルートが選択されませんでした | リクエストの HTTP 動詞と完全なパスを、[`@chojs/dev`](/ja/advanced/inspect-application) の `printEndpoints(app, { types: ["http"] })` が出力する表と比較します |
| プロデューサーのエラーの後、イベントストリームがステータス `200` で終了する | プロデューサーが失敗する前にヘッダーが送信されていました | 想定される失敗はイテレーターを返す前に処理し、プロデューサーの失敗は別途トレースします |

### WebSocket {#websocket}

| コードまたは症状 | 原因 | 対処 |
| --- | --- | --- |
| [`CHO_WEB_INVALID_SOCKET`](/ja/reference/error-codes#CHO_WEB_INVALID_SOCKET) | コントローラーのソケットの宣言が誤っています | ソケットイベントを持つ各コントローラーには、`@Ws` ルートを 1 つと、イベントごとに最大 1 つのメソッドを持たせます。`@Middlewares`、`@Catch`、`@Args` は `@Ws` メソッドに付けます |
| [`CHO_WEB_INVALID_SOCKET_RESULT`](/ja/reference/error-codes#CHO_WEB_INVALID_SOCKET_RESULT) | ソケットのメソッドが送信できない値を返したか、`socket.send` に送信できない値が渡されました | 文字列、バイト列、または JSON で表せる値を送信します |
| [`CHO_FASTIFY_NO_SOCKET`](/ja/reference/error-codes#CHO_FASTIFY_NO_SOCKET) | Fastify アダプターは接続をアップグレードしません | `@Ws` ルートを持つアプリケーションには、組み込みのリンカーまたは Hono のリンカーを選択します |
| Node.js または Bun で、WebSocket クライアントが `426` で拒否される | サーバーに `app.handler` が渡されました。これらのランタイムでは、`app.handler` は接続をアップグレードできません | アプリケーションを渡して `serve(app)` を呼び出します。[WebSocket エンドポイントを追加する](/ja/web/websockets) |

[メソッドを URL に対応付ける](/ja/web/routing) · [入力のバリデーションと変換を行う](/ja/web/validation) · [ルートの失敗をHTTPレスポンスに変換する](/ja/web/error-handling)

## メッセージコンシューマーとブローカー {#message-consumers-and-brokers}

| コードまたは症状 | 原因 | 対処 |
| --- | --- | --- |
| [`CHO_MESSAGE_INVALID_TOPIC`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC)、[`CHO_MESSAGE_DUPLICATE_TOPIC`](/ja/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC) | トピックが空であるかトピックの構文に違反している、または 2 つのハンドラーが同じ完全なトピックを持っています | 組み立てられたトピックと、それを宣言しているモジュールを調べます。各サブスクリプションは 1 回だけ登録します |
| [`CHO_MESSAGE_NO_LINKER`](/ja/reference/error-codes#CHO_MESSAGE_NO_LINKER) | リンカーのないアプリケーションで `app.start()` が呼ばれています | 手動で配信する場合は、`app.handle` を直接呼び出します。ブローカーを使う場合は、`ChoMessage.create` にリンカーを渡します |
| [`CHO_MESSAGE_UNKNOWN_TOPIC`](/ja/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) | ハンドラーのないトピックに対して `app.handle` が呼ばれています | `@chojs/dev` の `printEndpoints(app, { types: ["message"] })` を使い、デプロイのプレフィックスを含む完全なトピックを比較します |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) | バリデーション付きのハンドラーの引数が有効ではありません | `error.cause` と、引数リーダーまたはコントラクトのリクエストバリデーターを調べます。未処理のバリデーションの失敗は、ブローカーの無効メッセージポリシーに直接渡されます |
| [`CHO_MESSAGE_INVALID_REPLY`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) | ハンドラーが返したものは返信にできません | ペイロードのエンコードを確認します。`ChoMessageReply` を返した場合は、ネストされた返信、空のヘッダー名、文字列でないヘッダー値がないかを確認します。[サブスクリプションから返信を返す](/ja/message/replies) |
| [`CHO_MESSAGE_UNEXPECTED_REPLY`](/ja/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) | リクエストへの返信が JSON ではないか、返信バリデーターがそれを拒否しました | 応答するサービスの JSON エンコードと、共有コントラクトの返信バリデーターを確認します |
| [`CHO_MESSAGE_NO_RESPONDERS`](/ja/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS)、[`CHO_MESSAGE_REQUEST_TIMEOUT`](/ja/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) | リクエストのトピックを誰もリッスンしていないか、時間内に応答が届きませんでした | 応答するサービスが起動していること、クライアントとサービスが同じプレフィックスを使っていることを確認します。ハンドラーが遅い場合は `timeout` を大きくします |
| [`CHO_MESSAGE_NO_REPLIES`](/ja/reference/error-codes#CHO_MESSAGE_NO_REPLIES) | Kafka のように、ブローカーに返信の仕組みがないセンダーで `client.request()` が呼ばれています | メッセージをパブリッシュするか、NATS のように、ブローカーに返信の仕組みがあるアダプターを使います |
| `onFatal` での [`CHO_KAFKA_NO_DEAD_LETTER`](/ja/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER)、[`CHO_KAFKA_DEAD_LETTER_FAILED`](/ja/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED) | メッセージがすべての試行で失敗し、退避もできませんでした。コンシューマーは停止し、オフセットはコミットされていません | `deadLetter` オプションを設定し、そのトピックに書き込めることを確認し、プロセスを終了させるかどうかを `onFatal` で決めます。[Kafka から在庫イベントを消費する](/ja/message/kafka) |
| [`CHO_KAFKA_NOT_LINKED`](/ja/reference/error-codes#CHO_KAFKA_NOT_LINKED) | アプリケーションが作成される前に `linker.sender` が使われています | `ChoMessage.create` が解決した後にパブリッシュします |
| [`CHO_NATS_NOT_STARTED`](/ja/reference/error-codes#CHO_NATS_NOT_STARTED) | アプリケーションが開始する前に接続が使われています | `app.linked.instance` から NATS の接続を読み取る前、または `linker.sender` で送信する前に、`app.start()` を await します |
| [`CHO_NATS_STREAM_NOT_FOUND`](/ja/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) | 名前を指定したストリームを読み取れないか、JetStream に到達できません | サーバーで JetStream を有効にし、アプリケーションを開始する前に、名前を指定したすべてのストリームを作成します。アダプターはストリームを作成しません |
| [`CHO_NATS_DUPLICATE_CONSUMER`](/ja/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) | 2 つのトピックから、同じ永続コンシューマー名が生成されています | キューとトピックから導出された名前を調べます。ドットはアンダースコアになるため、異なるトピックから同じ名前が生成されることがあります。どちらかのトピックの名前を変更します |
| [`CHO_NATS_REPLY_FAILED`](/ja/reference/error-codes#CHO_NATS_REPLY_FAILED) | 返信をリクエスト元に送信できませんでした | サーバーのペイロード上限と返信のヘッダーを確認します。ヘッダー名には空白とコロンを含まない印字可能な ASCII を、値には 1 行の文字列を使います |
| リトライされるはずのレコードを、コンシューマーが確認応答してしまう | 配信が失敗したことが、アダプターに伝わっていません | 正常に戻るハンドラー、`next()` をスキップするミドルウェア、`true` またはフォールバックの返信を返す `@Catch` がないかを探します |
| 既存の Kafka コンシューマーグループが `from: "earliest"` を無視する | アダプターは、コミット済みのオフセットから再開します | `from` は、そのグループが一度も読んでいないトピックにだけ適用されます。最初から読むには、新しい `groupId` を使います |

[失敗した配信を確定するかどうかを決める](/ja/message/error-handling) · [NATS 経由でサービスに返信を求める](/ja/message/nats) · [Kafka から在庫イベントを消費する](/ja/message/kafka)

## コマンドライン {#command-line}

| コードまたは症状 | 原因 | 対処 |
| --- | --- | --- |
| [`CHO_COMMAND_NO_COMMANDS`](/ja/reference/error-codes#CHO_COMMAND_NO_COMMANDS) | 到達可能なコントローラーのどれにも、`@Main` メソッドまたは `@Action` メソッドがありません | デコレーターを付けたメソッドのコントローラーを、ルートモジュールがインポートするモジュールの `controllers` に列挙します |
| [`CHO_COMMAND_MIXED_COMMANDS`](/ja/reference/error-codes#CHO_COMMAND_MIXED_COMMANDS)、[`CHO_COMMAND_DUPLICATE_MAIN`](/ja/reference/error-codes#CHO_COMMAND_DUPLICATE_MAIN)、[`CHO_COMMAND_DUPLICATE_ACTION`](/ja/reference/error-codes#CHO_COMMAND_DUPLICATE_ACTION) | アプリケーションが `@Main` と `@Action` を混在させているか、`@Main` メソッドが 2 つあるか、同じ名前のアクションが 2 つあります | モジュールグラフ全体で 1 つのモードを選びます。各アクションに一意の名前を付けます |
| [`CHO_COMMAND_RESERVED_FLAG`](/ja/reference/error-codes#CHO_COMMAND_RESERVED_FLAG) | コマンドが `help` または `version` というフラグを宣言しています | フラグの名前を変更します。`--help` と `--version` には、アプリケーション自身が応答します |
| [`CHO_COMMAND_NOT_VISIBLE`](/ja/reference/error-codes#CHO_COMMAND_NOT_VISIBLE) | ミドルウェアのクラスまたはエラーハンドラーのクラスが、使われている場所で提供されていません | そのクラスを、使う側のモジュールで提供するか、それをエクスポートするモジュールをインポートします |
| ヘルプは動作するが、アクションを実行すると `Error: Failed to create …` と出力され、`1` で終了する | プロバイダーはそのコマンドの実行時に作成され、そのファクトリーまたはコンストラクターがスローしました: [`CHO_CORE_CREATE_FAILED`](/ja/reference/error-codes#CHO_CORE_CREATE_FAILED) | `Caused by:` の行を読み、そのアクションのプロバイダーまたはミドルウェアのクラスを調べます |
| 不明なアクションが `1` で終了する | 最初の単語がアクションの名前ではありません。何もスローされず、コードもありません | `run` には引数の単語だけを渡します。グローバルの `--help` と比較します |
| フラグがアクション名を消費する、または先頭のゼロが失われる | フラグが値を取ることをパーサーが知らないか、パーサーが値を数値として読み取っています | 値を取るグローバルフラグは `parseOptions` で宣言し、識別子の値は `string` として宣言します |
| コマンドの失敗が、予期せず `2` で終了する | エラーハンドラー自体がスローしたか、ハンドラーが `2` を返しました | 選択されたエラーハンドラーに、スローされた例外や `2` の明示的な返却がないかを調べます |

[コマンドのレイアウトを選ぶ](/ja/command/commands) · [フラグと位置引数を解析する](/ja/command/flags) · [ルーティング、注入、配信をトレースする](/ja/reference/debugging)

## ワークスペース CLI {#workspace-cli}

`cho` は `Error:` に続けてメッセージを出力し、`1` で終了します。コードは出力しないため、原因から該当する行を探します。

| コード | 原因 | 対処 |
| --- | --- | --- |
| [`CHO_CLI_NO_WORKSPACE`](/ja/reference/error-codes#CHO_CLI_NO_WORKSPACE) | 現在のフォルダーにも、その上位にも `cho.json` がありません | `cho add`、`cho serve`、`cho generate` は、`cho.json` を含むディレクトリの配下で実行します |
| [`CHO_CLI_INVALID_CONFIG`](/ja/reference/error-codes#CHO_CLI_INVALID_CONFIG)、[`CHO_CLI_INVALID_MANIFEST`](/ja/reference/error-codes#CHO_CLI_INVALID_MANIFEST) | `cho.json` またはルートの `package.json` を使用できません | メッセージが示すフィールドを確認します。厳密な JSON を使います。`cho add` には、`name` と `workspaces` 配列を持つルートの `package.json` が必要です |
| [`CHO_CLI_INVALID_NAME`](/ja/reference/error-codes#CHO_CLI_INVALID_NAME)、[`CHO_CLI_INVALID_OPTION`](/ja/reference/error-codes#CHO_CLI_INVALID_OPTION) | 名前が規則に違反しているか、フラグまたは値がそのコマンドにないものです | 命名規則とコマンドのヘルプを確認します。配信時にアプリケーションのフラグを渡すには、`--` の後ろに指定します |
| [`CHO_CLI_TARGET_EXISTS`](/ja/reference/error-codes#CHO_CLI_TARGET_EXISTS)、[`CHO_CLI_PROJECT_EXISTS`](/ja/reference/error-codes#CHO_CLI_PROJECT_EXISTS) | フォルダー、ファイル、またはプロジェクト名がすでに使われています | 未使用のワークスペースフォルダー、または未使用のプロジェクト名とディレクトリを選びます |
| [`CHO_CLI_UNKNOWN_PROJECT`](/ja/reference/error-codes#CHO_CLI_UNKNOWN_PROJECT)、[`CHO_CLI_NOT_AN_APPLICATION`](/ja/reference/error-codes#CHO_CLI_NOT_AN_APPLICATION) | プロジェクトが `cho.json` にないか、ライブラリです | `cho.json` にある実行可能なアプリケーションを指定します。ライブラリは、ほかのプロジェクトがインポートするためのモジュールを公開するものです |
| [`CHO_CLI_NOT_INSTALLED`](/ja/reference/error-codes#CHO_CLI_NOT_INSTALLED)、[`CHO_CLI_NOT_STARTED`](/ja/reference/error-codes#CHO_CLI_NOT_STARTED) | パッケージがインストールされていないか、ランタイムのプログラムを起動できませんでした | ワークスペースのルートで依存関係をインストールし、選択したランタイムの実行ファイルが利用できることを確認します |
| [`CHO_CLI_WRITE_FAILED`](/ja/reference/error-codes#CHO_CLI_WRITE_FAILED) | ファイルを書き込めませんでした | 報告されたファイル操作を調べ、ディレクトリまたはその権限を修正してから再試行します |

ファイルが書き込まれた後でインストーラーが失敗した場合、生成されたプロジェクトはそのまま残ります。表示されたインストールコマンドを、ワークスペースのルートで再実行してください。[ワークスペースのプロジェクトを追加して実行する](/ja/guide/workspace-projects)
