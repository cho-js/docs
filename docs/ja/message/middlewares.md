---
description: "関数とクラスのミドルウェアでメッセージハンドラーを包み、配信を意図的にスキップし、ミドルウェアが失敗した配信を確定できない理由を確認します。"
---

# メッセージ処理を包む

ミドルウェアを使うと、処理時間の計測、配信メタデータの付加、コンシューマーを呼び出す前のメッセージのフィルタリングができます。受信したメッセージに対して、chō はフィーチャーモジュール、コントローラー、メソッドの順にミドルウェアを呼び出し、それぞれの中では宣言順に呼び出します。

## 関数とクラスを実行する {#run-a-function-and-a-class}

ミドルウェアは、関数 `(ctx, next)`、または `handle(ctx, next)` メソッドを持つクラスです。[クイックスタート](/ja/message/quick-start)のプロジェクトのように `@chojs/message` があるプロジェクトで、このファイルを `middlewares.ts` として保存します。1 件の入荷を 2 回配信し、その後で不正な形式の入荷を配信します。

<<< @/examples/message/middlewares.ts

1. `audit` はチェーンの残りを包みます。`await next()` は、ハンドラーが完了すると解決し、ハンドラーのエラーで拒否されます。
2. `Once` はクラスです。chō はインジェクターを通じてこれを作成するため、`providers` に列挙され、自身の依存関係を `@Injectable([Seen])` で指定します。1 つのインスタンスが、同時実行のものを含むすべての配信を処理します。配信ごとのデータは `ctx.state` に保持してください。これは配信ごとに新しく作られるマップです。
3. `@Middlewares(audit, Once)` は、コントローラーのすべてのサブスクリプションに両方を適用します。メソッドに付けた場合、このデコレーターはそのサブスクリプションだけに適用されます。

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts
```

```sh [Node.js]
npx tsx middlewares.ts
```

```sh [Bun]
bun run middlewares.ts
```

:::

```text
received 9780140268867
handled books.received copy-17
handled books.received copy-17
failed books.received copy-18
rejected: Expected a string isbn
```

2 回目の配信では `handled` が出力され、`received` は出力されません。`Once` が `next()` の前にリターンしたため、ハンドラーは実行されず、それでも配信は処理済みとして確定されました。Deno では、`--allow-env` によって、chō は権限のプロンプトなしで 2 つのデバッグ変数を読み取れます。

## ミドルウェアは失敗を確定できない {#a-middleware-cannot-settle-a-failure}

出力の最後の 2 行がそのルールを示しています。`audit` はハンドラーのエラーをキャッチして正常にリターンしましたが、それでも `app.handle` は拒否されました。`next()` が拒否された場合、ミドルウェアがエラーをキャッチしても、配信は失敗です。ミドルウェアは、エラーを調べること、ログに記録すること、代わりに別のエラーをスローすることができます。配信を処理済みに変えることはできません。

失敗した配信を確定するのはエラーハンドラーだけです。メソッド、コントローラー、フィーチャーモジュールに付けた [`@Catch`](/api/message#symbol-Catch)、またはアプリケーションの `onError` が、`true` または返信を返すことで確定します。ルールは [失敗した配信を確定するかどうかを決める](/ja/message/error-handling) にあります。`next()` を囲む `finally` ブロックは、失敗した配信でも実行されるため、時間の計測やクリーンアップに適した場所です。

## 意図的にフィルタリングする {#filter-deliberately}

フィルターは `next()` の前にリターンします。`audit` の隣で宣言し、`@Middlewares(audit, currentEdition, Once)` のように列挙します。

```ts
const currentEdition: ChoMessageMiddlewareFn = async (ctx, next) => {
  if (ctx.headers.edition === "retired") return;
  await next();
};
```

`next()` の前にリターンすると、チェーンの残りがスキップされ、**配信は成功として確定されます**。これは、破棄するつもりのレコードに使います。ブローカーアダプターはそれらに確認応答を返します。配信を失敗のままにするには、スローします。ミドルウェアの戻り値は無視されるため、`false` を返してもリトライは要求されません。

`next()` の呼び出しは 1 回までです。2 回目の呼び出しは、[`CHO_CORE_NEXT_CALLED_TWICE`](/ja/reference/error-codes#CHO_CORE_NEXT_CALLED_TWICE) で配信を失敗させます。その Promise は `void` に解決します。ミドルウェアはサブスクリプションの返信を見ることも、置き換えることもできません。`next()` を呼び出すミドルウェアは、返信をそのまま残します。呼び出さなければ、配信は返信なしで完了します。

## 依存関係と状態を共有する {#share-dependencies-and-state}

ミドルウェアクラスは、それを使うフィーチャーモジュールのスコープで作成されるため、そこから見えるプロバイダーでなければなりません。`handle` メソッドのないクラスは `CHO_CORE_INVALID_MIDDLEWARE` で、依存関係を解決できないクラスは `CHO_MESSAGE_CREATE_FAILED` で、`ChoMessage.create` を停止させます。

引数リーダーとバリデーションは、すべてのミドルウェアの後、ハンドラーの直前に実行されます。したがって、ハンドラーをスキップするミドルウェアは値をパースしません。また、ミドルウェアで設定した `ctx.state` は、[独自のリーダー](/ja/message/arguments#write-a-reader-of-your-own)で読み取れます。
