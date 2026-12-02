---
description: "NestJS のフィーチャーをルート 1 つずつ chō に移行します。コントローラー、プロバイダー、モジュール、リクエストパイプライン、トランスポートを扱います。"
---

# NestJS から chō へ移行する

公開している操作 1 つから始めます。実装を移す間、その URL、入力、成功時のレスポンス、失敗時の動作は固定しておきます。すでに通常の値を受け取り、通常の値を返しているドメインサービスは、最初の候補に適しています。書き換えの大部分は、コントローラー、依存関係の宣言、プロセスのエントリーポイントで発生します。

## 最初の移植の前にフィーチャーを棚卸しする {#inventory-the-feature-before-the-first-port}

独立してルーティングできる単位に分けて作業します。図書館の例なら、最初の単位は読み取りエンドポイント 1 つで構いません。`BooksModule` 全体を一度に移すと、書き込み、権限、そしてそのプロバイダーに依存するすべての利用側も一緒に移すことになります。

- <label><input type="checkbox"> 最初の操作、その担当者、そして操作を Nest アプリケーションに戻せるルーティングの切り替え手段を決めます。</label>
- <label><input type="checkbox"> 実際の成功例と、公開されている失敗をそれぞれ記録します。HTTP では、メソッド、パス、プレフィックス、バージョン、ステータス、ヘッダー、ボディを記録します。メッセージでは、サブジェクト、正確なバイト列、ヘッダー、キー、返信のエンベロープ、タイムアウトを記録します。</label>
- <label><input type="checkbox"> ハンドラーのコンストラクター依存関係を、それを宣言しているモジュールまでたどります。共有が必要なリソース、リクエストごとのデータ、動的な設定、初期化フックに印を付けます。</label>
- <label><input type="checkbox"> フィーチャーの外側で付与されている動作を列挙します。グローバルなパイプ、フィルター、ガード、インターセプター、シリアライズ、ミドルウェア、ホストのプラグインを含めます。</label>
- <label><input type="checkbox"> この単位のランタイムとアダプターを選びます。切り替えの間、既存のストアと上流のコントラクトに両方のデプロイからアクセスできるようにしておきます。</label> [chō プロジェクトをセットアップする](/ja/guide/getting-started) · [HTTP アダプターを選ぶ](/ja/adapters/)

## 呼び出し側を変えずに検索を移植する {#port-a-lookup-without-changing-the-caller}

既存の NestJS エンドポイントは、`GET /books/42` に対して `{"id":"42","shelf":"B2"}` を返します。未知の ID に対しては、HTTP 404 と `{"error":"Unknown book"}` を返します。どちらのレスポンスも、クライアントとのコントラクトの一部です。

```ts
import { Controller, Get, Injectable, Module, NotFoundException, Param } from "@nestjs/common";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller("books")
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  find(@Param("id") id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) throw new NotFoundException({ error: "Unknown book" });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}
```

chō では、ルートは引数リーダーをメソッドに宣言します。コントローラーは、依存関係をコンストラクターの引数順に宣言します。これは標準の TypeScript デコレーターで動作し、起動時に実際の検索キーをインジェクターに渡します。カタログのメソッド自体は変わりません。[NestJS のコントローラー](https://docs.nestjs.com/controllers) · [デコレーターを設定する](/ja/guide/decorators)

```ts
import {
  Args, ChoWeb, Controller, Get, Injectable, Module, Param,
} from "@chojs/web";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) return Response.json({ error: "Unknown book" }, { status: 404 });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

変更された宣言を、検索で使われる順に読んでいきます。

1. `providers: [Catalog]` はカタログのクラスを登録します。コントローラーが `dependencies: [Catalog]` を宣言することで、インジェクターはカタログのインスタンスをコンストラクターに渡します。TypeScript は、実行時には引数の型を消去します。
2. `route: "books"` と `@Get(":id")` は、公開パスを維持します。`@Args(Param("id"))` は、パラメーターのリーダーをメソッドに移します。リーダーが複数ある場合は、引数の順に並べます。
3. `shelf(id)` はドメインサービスに残ります。`find` からオブジェクトを返すと、成功時の JSON レスポンスになります。明示的な `Response.json` が、従来の失敗時のボディとステータスの両方を指定します。
4. `createApp` はファクトリーをエクスポートします。これにより、ランチャーとローカルのコントラクトチェックが、それぞれ自分のインスタンスを作成して閉じることができます。

`ChoWeb.create` は、Fetch ハンドラーを持つアプリケーションを準備します。`Request` を `app.handler` に直接渡すことも、サーバープロセスでアプリケーションを `serve` に渡すことも、ハンドラーを Worker の fetch エントリーポイントとしてエクスポートすることもできます。以前のブートストラップがグローバルプレフィックスを設定している場合は、作成時に `{ prefix: "api" }` を指定します。書き込みエンドポイントで `201` が必要な場合は、`Response.json(value, { status: 201 })` で明示的に設定します。Nest の既定の POST ステータスと、chō の通常の JSON 結果は異なります。[レスポンスのステータス、ボディ、ヘッダーを設定する](/ja/web/responses) · [各プラットフォームで chō を実行する](/ja/guide/runtimes)

## 依存関係のバインディングとライフタイムを移す {#move-dependency-bindings-and-lifetimes}

どちらのフレームワークも、インポート、プロバイダー、エクスポートを持つモジュールでフィーチャーを整理します。サービスを**所有する**モジュールを移し、そのトークンを、利用する側のモジュールにエクスポートします。chō は、クラス、または明示的に共有したトークンを検索キーとして使います。両側で同じトークンオブジェクトをインポートしてください。[NestJS のモジュール](https://docs.nestjs.com/modules) · [モジュール間でプロバイダーを共有する](/ja/di/modules)

| 既存の NestJS のバインディング | chō での宣言 |
| --- | --- |
| クラスプロバイダー | クラスを `providers` に挙げます。コンストラクターの入力は `@Injectable([A, B])` で宣言します |
| `{ provide: T, useValue: value }` | `provider({ provide: T, factory: () => value })` |
| `inject: [Config]` を伴う `useFactory` | `provider({ provide: T, deps: [Config], factory: config => makeClient(config) })` |
| `useExisting: Client` | `Client` を登録し、`provider({ provide: T, deps: [Client], factory: client => client })` でエイリアスにします |
| `useClass: Client` | トークンのファクトリーで実装を構築し、その入力を `deps` に宣言します。両方のトークンを同じインスタンスに解決させたい場合は、エイリアスを使います |
| `forRoot(options)` のような動的モジュール | `configure(Module, { providers: [...] })` で設定トークンをバインドし、返されたモジュール定数をインポートします |
| `exports: [SharedModule]`（インポートしたモジュール全体の再エクスポート） | サポートされません。起動時に `CHO_CORE_INVALID_EXPORT` で失敗します。代わりに `exports: [Catalog]` のようにトークンを列挙します。モジュールは、インポートした任意のトークンを再エクスポートできます |
| 文字列トークン、`@Inject("CONFIG")` | 文字列はトークンではありません。`token<Config>("config")` でトークンを作成してエクスポートし、両側でそのオブジェクトをインポートします |
| `@Optional()` | すべての依存関係は必須です。代わりに、トークンに既定値を提供します |
| `@Global()` モジュール | グローバルスコープはありません。エクスポートを注入する場所ごとに、モジュールをインポートします |

chō の各インジェクターは、プロバイダーの宣言ごとに結果を 1 つキャッシュします。現在のユーザーのような Nest のリクエストスコープのデータは、呼び出しの `ctx.state` に移し、サービスのメソッドに渡します。操作ごとに新しいオブジェクトが必要な場合は、ファクトリー関数を注入し、その境界で呼び出します。プールや共有クライアントは、インジェクターの所有のままにします。[NestJS のカスタムプロバイダー](https://docs.nestjs.com/fundamentals/custom-providers) · [値、クラス、別名、ファクトリーを提供する](/ja/di/recipes/bindings) · [インスタンスを共有する、または操作ごとに作成する](/ja/di/recipes/lifetimes) · [ライブラリモジュールをアプリケーション向けに構成する](/ja/di/configured-modules)

### 設定と起動フックを移植する {#port-configuration-and-startup-hooks}

データベースのファクトリーで解決している Nest の `ConfigService` については、接続を所有するモジュールに設定トークンを導入します。環境の読み取りと検証は、設定のファクトリーで行います。そのトークンを、接続プロバイダーの `deps` に挙げます。接続プロバイダーの非同期ファクトリーは、接続を await してから返すことができます。これで、利用側は準備のできた接続を受け取ります。複数の呼び出し側が設定するライブラリでは、設定済みモジュールを一度だけ作成し、インスタンスを共有する必要がある場所すべてで、同じモジュール定数をインポートします。[ランタイムをまたいで設定を読み取る](/ja/guide/environment) · [ライブラリモジュールをアプリケーション向けに構成する](/ja/di/configured-modules)

`onModuleInit` や `onApplicationBootstrap` の処理は、それが依存する境界に移します。リソースの取得は、所有するプロバイダーのファクトリーに置きます。初期化済みのアプリケーション全体を必要とするタスクは、作成後のランチャーに置きます。メッセージコンシューマーは、`start()` が解決した後に準備完了になります。インジェクターが所有するリソースについては、ファクトリーが返す値に破棄を実装します。ランチャーがリソースを所有する場合は、ランチャーで閉じます。[Nest のライフサイクルイベント](https://docs.nestjs.com/fundamentals/lifecycle-events) · [依存関係の初期化と破棄](/ja/di/lifecycle)

- <label><input type="checkbox"> インターフェースと設定値には、安定した共有のトークンオブジェクトを与えます。`deps` とコンストラクター依存関係の順序を確認します。</label>
- <label><input type="checkbox"> 暗黙的またはグローバルなプロバイダーの可視性を、明示的なインポートとエクスポートに置き換えます。2 つのモジュールが互いに依存している場合は、共有する依存関係を、所有者が 1 つの第 3 のモジュールに切り出します。</label>
- <label><input type="checkbox"> リクエストスコープのフィールドを、コンテキストまたは明示的な引数に移します。意図的な transient の動作は、呼び出し箇所で新しい値を作成するファクトリーで維持します。</label> [Nest のインジェクションスコープ](https://docs.nestjs.com/fundamentals/injection-scopes) · [インスタンスを共有する、または操作ごとに作成する](/ja/di/recipes/lifetimes)
- <label><input type="checkbox"> 起動の失敗時とシャットダウン時に、誰が受け付けをドレインし、誰が各プール、クライアント、バックグラウンドジョブを解放するのかを特定します。</label>

## リクエストパイプラインを動作ごとに置き換える {#translate-the-request-pipeline-by-behavior}

| 既存のルートで使っている NestJS の機能 | chō でその動作を置く場所 |
| --- | --- |
| `@Body()`、`@Query()`、`@Param()` | リーダーを、メソッドの引数順に `@Args(...)` に並べます。生の Fetch 入力は `ctx.req` から読み取ります |
| DTO と、バリデーションまたは変換のパイプ | リーダーにスキーマを付け、`@Middlewares(validate())` を適用します。ハンドラーはスキーマの出力を受け取ります。ホワイトリスト、型の強制変換、未知のフィールドの規則は、スキーマで表現します |
| ガード | ミドルウェアは、`next()` を呼び出す前にリクエストを調べ、`401` または `403` のレスポンスを返すことができます。認証済みのプリンシパルは、リクエストの state に入れます |
| インターセプター | ミドルウェアで `next()` を await し、所要時間、ヘッダー、後続のレスポンスを観察します。JSON を返すときの特定の公開表現への変換は、ハンドラーで行います |
| 例外フィルター | 所有するスコープに `@Catch` を適用するか、アプリケーションの `onError` を設定します。クライアントが期待するステータス、ヘッダー、ボディを返します |
| Express／Fastify のリクエストやリプライの拡張 | 移植性のあるハンドラーには Fetch API を使います。機能がネイティブのプラグインに依存する箇所では、特定のアダプターを選び、`ctx.native` を読み取ります |

たとえば、数値のクエリパイプは、`Query("page", schema)` のスキーマに置き換えます。フィールドがない場合の意味、`"02"` が有効かどうか、呼び出し側が受け取るエラーボディを決めてください。chō の既定のバリデーションレスポンスには、引数のソースと正規化された問題が含まれます。既存のレスポンスエンベロープを維持するには、`onInvalid` を使います。[入力のバリデーションと変換を行う](/ja/web/validation) · [ルートの前後でミドルウェアを実行する](/ja/web/middlewares) · [ルートの失敗をHTTPレスポンスに変換する](/ja/web/error-handling)

### バリデーションの失敗を新しいパイプラインに引き継ぐ {#carry-a-validation-failure-through-the-new-pipeline}

この例の NestJS パイプは、正の整数の冊数を受け付け、不正な入力を HTTP 422 と固定の JSON ボディで拒否します。次の chō エンドポイントは、その動作と、作成時のステータス 201 を維持します。コントローラーは、フィーチャーを所有するモジュールの `controllers` リストに追加してください。

```ts
import { Args, Body, Controller, Middlewares, Post, validate } from "@chojs/web";

const copies = {
  parse(value: unknown): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
      throw new Error("Expected a positive copy count");
    }
    return value;
  },
};

@Controller({ route: "shipments" })
class Shipments {
  @Post("")
  @Middlewares(validate({
    onInvalid: () => Response.json({ error: "Invalid copies" }, { status: 422 }),
  }))
  @Args(Body("copies", copies))
  receive(count: number) {
    return Response.json({ accepted: count }, { status: 201 });
  }
}
```

`@Args` は、JSON ボディの `copies` プロパティを選びます。`validate()` は、`receive` を呼び出す前にパーサーを適用します。`"2"` のような文字列は、数値のチェックで失敗します。`onInvalid` のレスポンスが、従来のエラーエンベロープを維持します。`{"copies":2}` の場合、メソッドは数値を受け取り、成功ステータスを明示的に設定します。ボディが `{"copies":2}` の `POST /shipments` は `201 {"accepted":2}` を返し、`{"copies":"2"}` の場合は `422 {"error":"Invalid copies"}` を返します。以前の DTO が未知のプロパティも拒否していた場合は、バリデーターを `Body(schema)` に付けて、オブジェクト全体を検査できるようにします。[入力のバリデーションと変換を行う](/ja/web/validation)

- <label><input type="checkbox"> 認証、認可、入力のパースの順序を再現します。リクエストが未認証かつ不正な形式である場合に、どちらのレスポンスが優先されるかを確認します。</label>
- <label><input type="checkbox"> ルートごとに、自動シリアライズ、リダイレクト、Cookie、ステータスコード、ヘッダーを見直します。以前のクライアントが依存しているものは、明示的に設定します。</label>
- <label><input type="checkbox"> 一致しないリクエストやプリフライトに必要なミドルウェアは、ルーターのレベルに置きます。フィーチャーをインポートするだけのルートモジュールは、それらのルートをラップしません。</label> [組み込みミドルウェア（`@chojs/vendor-cho`）](/ja/adapters/middlewares)

## ホストとトランスポートは最後に移す {#move-the-host-and-transport-last}

Nest の HTTP アプリケーションは、通常、Node.js 上で `NestFactory` を通じて起動します。chō は、共通のモジュールと DI のモデルを持つ Web、Command、Message のエントリーポイントを提供します。公式のランタイムは、Node.js、Deno、Bun、Cloudflare Workers の 4 つです。エントリーポイントごとに、互換性のあるホストを選んでください。Fastify は Node.js を使い、Fetch ベースの組み込みルーターと Hono ルーターは Workers でも動作します。シャットダウン時には、リスナーをドレインしてから chō アプリケーションを閉じ、インジェクターが自分で初期化したリソースを破棄できるようにします。[HTTP アダプターを選ぶ](/ja/adapters/) · [リソースを解放する前に HTTP リクエストをドレインする](/ja/recipes/shutdown)

Nest のイベントハンドラーでは、まずドメインの処理を移植し、新しいサブスクリプションを `@Subscribe` で宣言します。リクエスト／返信では、共有のコントラクトを定義し、Core NATS のように返信をサポートするトランスポートを選びます。プロデューサーが実際に使っているサブジェクト、エンコーディング、ヘッダー、確認応答のポリシー、リトライの前提を維持してください。chō の型付きコントラクトは JSON を使い、既存の Nest のトランスポートエンベロープとの互換性を意味しません。Kafka は Node.js を対象とし、Deno と Bun ではブローカーでテストした互換性があります。[メッセージコントラクト](/ja/message/contracts) · [NATS](/ja/message/nats) · [Kafka](/ja/message/kafka)

### Nest のマイクロサービスパターンを置き換える {#translate-nest-microservice-patterns}

| 既存の境界 | chō での対応 | 互換性に関する判断 |
| --- | --- | --- |
| `@EventPattern` と `ClientProxy.emit` | `@Subscribe` とパブリッシャー | リテラルのトピックを選びます。Nest のパターンがオブジェクトだった場合は、既存のプロデューサーがそれをどう宛先指定するかを定義します。イベント ID、キー、ペイロードの形式は維持します |
| `@MessagePattern` と `ClientProxy.send` | 共有の `contract`、`@Subscribe(contract)`、Core NATS 上の `client.request` | 単一の JSON 返信と公開エラーコードについて合意します。以前のハンドラーが複数の Observable 値をストリームしていた場合は、呼び出し側が別のプロトコルを採用するまで、以前のエンドポイントを残します |
| ネイティブコンテキストまたはカスタムシリアライザー | アダプター固有の境界で `ctx.native` を読み取るか、カスタムアダプターで変換します | 以前の実際のリクエストと返信を記録します。ヘッダー、ペイロード、相関 ID、ステータスを明示的に対応付けます |
| Kafka のリクエスト／返信、または chō に同梱のアダプターがないトランスポート | ブリッジを残すか、[アダプターを書く](/ja/message/adapters)か、呼び出し側とサービスを一緒に移します | chō の Kafka センダーはイベントを発行します。直接の応答が必要なサービスは、Core NATS を使えます |

Nest は、イベントの発行とリクエスト／レスポンスを、異なるクライアント API に対応させています。chō のイベントハンドラーは、値を破棄するトランスポート上でも値を返すことができます。どちらの側を移植する前にも、呼び出し側が何を期待しているかを明確にしてください。[Nest のマイクロサービス](https://docs.nestjs.com/microservices/basics) · [配信と返信のサポートを比較する](/ja/message/transports)

- <label><input type="checkbox"> 両端で、トピックとデプロイのプレフィックスを設定します。コントラクトのサブスクリプションでは、リクエストスキーマを実行する必要がある場所で `validate()` を有効にします。</label>
- <label><input type="checkbox"> グループまたは永続名、リプレイの位置、並行数、リトライ先を決めます。グループを再利用すると、新旧のコンシューマーの間で処理が分かれることがあります。新しいグループは、保持されている履歴から副作用を繰り返すことがあります。</label>
- <label><input type="checkbox"> 以前のプロデューサーを新しいコンシューマーに対して動かし、リクエストについては、以前の呼び出し側を、成功した返信と失敗した返信の両方に対して動かします。トランスポートがサポートしている場合は、応答者なし、タイムアウト、重複、再配信のケースも含めます。</label>
- <label><input type="checkbox"> 切り替えの間、副作用ごとに所有者を 1 つ割り当てます。HTTP とメッセージのハイブリッドなアプリケーションでは、`ChoMessage.from(web.injector)` でインジェクターを共有し、Web 側の所有者を閉じる前にコンシューマーをドレインします。</label> [HTTP とメッセージでストアを共有する](/ja/message/with-web)

### スケジュールされた処理、CLI ジョブ、生成ドキュメントを移す {#move-scheduled-work-cli-jobs-and-generated-documentation}

バッチ処理に Nest のスタンドアロンコンテキストを使っていたアプリケーションでは、引数のパースと終了ステータスを chō のコマンドコントローラーに置きます。ドメインサービスは、HTTP やメッセージからも呼び出せるようにしておきます。タイマー、cron、キューのコンシューマーは、実際のスケジューラーに登録し、シャットダウンはそのリソースの所有者に任せます。既存の Swagger クライアントがある場合は、置き換えのドキュメントを公開する前に、OpenAPI のパス、オペレーション ID、リクエストスキーマ、レスポンススキーマを比較します。メッセージ側のコントラクトには AsyncAPI を使います。[コマンドが実行される仕組み](/ja/command/) · [OpenAPI ドキュメントを公開する](/ja/web/openapi) · [メッセージコンシューマー向けの AsyncAPI ドキュメントを公開する](/ja/message/asyncapi)

## ルートを 1 つずつ引き渡す {#hand-off-one-route-at-a-time}

カタログの例では、`/books/42` と存在しない ID の両方について、ステータス、コンテントタイプ、JSON ボディを比較します。元のルートが処理している場合は、未認証のリクエストと不正な入力も含めます。書き込みでは、副作用と、`Location` などのヘッダーも比較します。観測できる動作が一致したら、移行したフィーチャーにトラフィックを向け、次に、カタログをインポートしているフィーチャーを移します。[HTTP アプリケーションをメモリ内でテストする](/ja/web/testing)

`@chojs/web` をインストールしたプロジェクトで、上記の chō の検索を `library.ts` として保存し、次のスクリプトをその隣に `check.ts` として保存します。このスクリプトは、ポートを開かずに公開される結果を確認します。同じ 2 つの期待値を、稼働中の Nest エンドポイントのレスポンスにも適用できます。

```ts
import assert from "node:assert/strict";
import { createApp } from "./library.ts";

const app = await createApp();
try {
  for (const [id, status, body] of [
    ["42", 200, { id: "42", shelf: "B2" }],
    ["99", 404, { error: "Unknown book" }],
  ] as const) {
    const res = await app.handler(new Request("http://library/books/" + id));
    assert.equal(res.status, status);
    assert.match(res.headers.get("content-type") ?? "", /^application\/json\b/);
    assert.deepEqual(await res.json(), body);
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

両方の行が一致すると、スクリプトは何も出力せず、ステータス 0 で終了します。不一致があると、期待値と実際の値を示す `AssertionError` で終了します。Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取れるようになります。このフラグがないと、Deno は停止して権限を求めます。

各行は、既存の HTTP コントラクトの一部を確認します。Fetch リクエストを渡すことで、ルーティングとシリアライズが実行されます。ボディをパースする前にステータスを確認することで、存在しない本と、成功扱いの JSON エラーペイロードを区別できます。`finally` で閉じることで、チェックが失敗した場合にも、初期化済みのリソースが解放されます。

### 切り替えのチェックリスト {#cutover-checklist}

- <label><input type="checkbox"> Nest のテストモジュールのオーバーライドを、所有する chō アプリケーションの `create` の `overrides` に置き換えます。同じフィクスチャーに対する公開出力と書き込みを比較します。</label>
- <label><input type="checkbox"> この単位を、実際のリスナーまたはブローカーを通して動かします。準備完了の状態、グレースフルシャットダウン、処理中のリクエストや配信の動作を確認します。</label>
- <label><input type="checkbox"> 選んだルートまたはコンシューマーを、計画的に切り替えます。レスポンスコード、レイテンシー、リトライ回数、保存された結果を、移植前に記録したベースラインと比較します。</label>
- <label><input type="checkbox"> ロールバックに備えて、Nest のルートまたはワーカーを利用可能なままにしておきます。コンシューマーの場合は、以前のものを復帰させる前に稼働中のワーカーをドレインし、互換性のあるチェックポイントとペイロード形式を使います。</label>
- <label><input type="checkbox"> 以前の登録、グローバルフック、使われなくなった Nest パッケージは、すべての呼び出し側が移行し、ロールバック期間が終わってから削除します。残っている Nest のコードが依存している間は、デコレーターのメタデータ設定を維持します。</label>
