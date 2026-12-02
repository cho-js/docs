---
description: "@Args でメッセージハンドラーが受け取るものを宣言し、スキーマでバリデーションし、無効なメッセージの扱いを決める方法を説明します。"
---

# メッセージの引数を読み取り、バリデーションする

ハンドラーが配信の特定のフィールドを必要とするときは、[`@Args`](/api/message#symbol-Args) を使います。入荷通知では、ボディに ISBN を入れ、キーで蔵書を識別し、ヘッダーで分館を示すことができます。次のサブスクライバーは、ISBN の前後の空白を取り除き、無効な入荷を在庫のメソッドが実行される前に拒否します。

[クイックスタート](/ja/message/quick-start)のプロジェクトのように、`@chojs/message` があるプロジェクトに、このファイルを `arguments.ts` として保存します。ファイルはこれで完結しています。サブスクライバーを宣言し、そこへ 2 件の入荷を配信します。

<<< @/examples/message/arguments.ts

1. `Value("isbn", isbn)` は JSON のプロパティを選択します。最初の `isbn` はフィールド名で、2 番目は有効な文字列の空白を取り除くパーサーです。
2. `Key()` と `Header("branch")` は、2 番目と 3 番目のパラメーターを埋めます。プロデューサーが省略した場合は、どちらも `undefined` になることがあります。
3. `@Middlewares(validate())` は、このコントローラーでパーサーを有効にします。2 回目の呼び出しの数値の ISBN は、`receive` が実行される前に失敗します。
4. `isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` は、その拒否の理由を確認します。その他の失敗は呼び出し側に伝播します。

::: code-group

```sh [Deno]
deno run --allow-env arguments.ts
```

```sh [Node.js]
npx tsx arguments.ts
```

```sh [Bun]
bun run arguments.ts
```

:::

有効な配信は 1 行目を出力し、2 件目の配信は拒否のコードを出力します。Deno では、`--allow-env` を付けると、chō は権限プロンプトなしで 2 つのデバッグ用変数を読み取れます。

```text
9780140268867 copy-17 central
CHO_MESSAGE_INVALID_MESSAGE
```

| `@chojs/message` のリーダー | メソッドに渡される値 |
| --- | --- |
| `Value()` または `Value("isbn")` | デコードされた JSON ボディ、またはその 1 つのプロパティ。空のボディは `undefined` になります |
| `Key()` | 文字列のキー、または `undefined` |
| `Header()` または `Header("branch")` | すべてのヘッダー、または名前が完全に一致するヘッダー。指定した名前のヘッダーがなければ `undefined` になります |
| `ctx => ctx.text()` のようなカスタムリーダー | 返された値。非同期の場合は await されます。バイナリデータには `ctx.value` を使います |

リーダーはパラメーターの順に並べます。メソッドは、最後のパラメーターとして [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) を受け取ることもできます。`@Args` のない文字列トピックのサブスクリプションは、コンテキストだけを受け取ります。リーダーは、ミドルウェアの後、メソッドの直前に実行されます。コンパイラーは各パラメーターをそのリーダーと照合します。別の型や別の順序を期待するメソッドはコンパイルできません。

## 独自のリーダーを書く {#write-a-reader-of-your-own}

リーダーは、コンテキストを受け取る任意の関数です。`arguments.ts` で、`@chojs/message` から型 `ChoMessageContext` をインポートし、コントローラーの上で `Branch` を宣言して、`Header("branch")` の代わりに使います。3 番目のパラメーターは単なる `string` になります。

```ts
const Branch = (ctx: ChoMessageContext) => ctx.headers.branch ?? "central";

// in Inventory:
@Args(Value("isbn", isbn), Key(), Branch)
receive(isbn: string, copy: string | undefined, branch: string) {
  console.log(isbn, copy, branch);
}
```

実行結果の出力は変わりません。ただし `branch` ヘッダーのない配信は、これまで `undefined` を出力していたところで `central` を出力するようになります。独自のリーダーはバリデーターを受け取らず、[AsyncAPI ドキュメント](/ja/message/asyncapi)にも記述されません。ミドルウェアが `ctx.state` に保存したものを渡すには、この方法を使います。

## 無効な入力の扱いを決める {#decide-what-invalid-input-does}

[Standard Schema またはパースベースのバリデーター](/ja/guide/standard-schema)を使います。無効な入力のフックは、正規化された issue を受け取ります。Standard Schema のバリデーション関数がスローした例外は、通常の配信エラーポリシーに従います。

バリデーターは、組み込みリーダーの最後の引数として渡します。バリデーターは、値をパースしたり、変換したり、非同期に検査したりできます。[`validate()`](/api/message#symbol-validate) は、メソッド、コントローラー、または宣言元のフィーチャーモジュールでバリデーターを有効にします。複数が該当する場合は、最も近いものがポリシーを決めます。

ルートに `validate()` がある場合、[`Value`](/api/message#symbol-Value) が読み取ったフィールドが無効であるか JSON が不正であると、配信は [`CHO_MESSAGE_INVALID_MESSAGE`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) で失敗します。選択された [`@Catch`](/api/message#symbol-Catch) は、このエラーを処理できます。失敗のまま残った場合、Kafka と JetStream は通常のリトライを行わず、デッドレターのポリシーを適用します。Core NATS のリクエストは、既定の `400 Bad Request` のサービス返信を受け取ります。

ルートに `validate()` がない場合、これらは一切適用されません。バリデーターは実行されず、ハンドラーはリーダーの生の結果を受け取ります。不正な JSON は `JSON.parse` の単なる `SyntaxError` になり、ブローカーは他の失敗と同じようにリトライします。`cho:message` のデバッグログは、アプリケーションの作成時に、バリデーターがあるのに `validate()` がないハンドラーをそれぞれ示します。

不正なイベントを意図的にスキップするには、バリデーションミドルウェアに `onInvalid` 関数を渡します。`arguments.ts` では、`@Middlewares(...)` の中の `validate()` をこれに置き換えます。

```ts
validate({
  onInvalid: ({ source, key, issues }, ctx) => {
    console.warn(ctx.topic, source, key, issues);
    return true;
  },
});
```

`true` を返すと、返信なしで確定します。`false` または `undefined` を返すと、失敗のままになります。それ以外のエンコード可能な値は、フォールバックの返信になります。[失敗した配信を確定するかどうかを決める](/ja/message/error-handling) では、`@Catch` について同じ 3 つの結果を説明しています。

## 試してみる: バリデーションを外す {#try-it-remove-the-validation}

`arguments.ts` から `@Middlewares(validate())` の行を削除して、もう一度実行します。どちらの配信も、プロデューサーが送ったままの内容で `receive` に届くようになります。ISBN には空白が残り、メソッドが `string` と宣言している場所に数値の `17` が届き、どの配信も拒否されません。

```text
 9780140268867  copy-17 central
17 undefined undefined
```

パラメーターの型は引き続きバリデーターから決まります。そのため型が正しいのは、`validate()` の対象になっているハンドラーだけです。
