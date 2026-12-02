---
description: "Zod などの Standard Schema バリデーターで HTTP とメッセージの入力を検証・変換する方法と、chō が不正な入力と障害をどう区別するかを説明します。"
---

# アプリケーションの境界で 1 つのスキーマを使う

Web と Message は、Standard Schema V1 のバリデーターを受け付けます。互換性のあるバージョンの Zod、Valibot、ArkType などです。スキーマは、検証、変換、またはその両方を行えます。chō は、同期または非同期の `parse(value)` メソッドを持つ既存のオブジェクトも受け付けます。バリデーターが両方のインターフェースを提供している場合、chō は `~standard.validate` を選びます。

## ハンドラーの実行前にクエリ文字列を変換する {#convert-a-query-string-before-the-handler-runs}

この例では Zod 4 を使います。chō はどのスキーマライブラリにも依存しないため、`@chojs/web` と並べてインストールしてください。

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

クライアントはクエリ文字列で数字を送り、ハンドラーは数値を受け取ります。次のコードを `books.ts` として保存します。

```ts
import { z } from "zod";
import {
  Args, type ChoInput, type ChoOutput, ChoWeb, Controller, Get, Middlewares, Module, Query, validate,
} from "@chojs/web";

const Page = z.string().regex(/^[1-9]\d*$/).transform(Number);
type PageText = ChoInput<typeof Page>;    // string
type PageNumber = ChoOutput<typeof Page>; // number

@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Get("")
  @Args(Query("page", Page))
  list(page: PageNumber) { return { page }; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  for (const page of ["2", "zero"] satisfies PageText[]) {
    const response = await app.handler(new Request("http://library/books?page=" + page));
    console.log(response.status, await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env books.ts
```

```sh [Node.js]
npx tsx books.ts
```

```sh [Bun]
bun run books.ts
```

:::

```text
200 {"page":2}
400 {"error":"Invalid request","source":"query","key":"page","issues":[{"message":"Invalid string: must match pattern /^[1-9]\\d*$/"}]}
```

`?page=2` の場合、ハンドラーは数値 `2` を受け取ります。`?page=zero` の場合、リーダーがクエリの問題を報告し、既定のバリデーションポリシーが HTTP 400 を返します。問題のテキストは Zod のものです。Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取れるようになります。このフラグがないと、Deno は停止して権限を求めます。

`validate()` は、メソッド、コントローラー、またはコントローラーを宣言するモジュールに付けます。付けない場合、リーダーは生の値を渡します。同じ規則が、メッセージの引数リーダーにも当てはまります。[入力のバリデーションと変換を行う](/ja/web/validation) · [メッセージの引数を読み取り、バリデーションする](/ja/message/arguments)

## 不正な入力とバリデーターの障害を区別する {#separate-invalid-input-from-a-validator-failure}

| バリデーターの動作 | chō の動作 |
| --- | --- |
| Standard Schema が `{ value }` を返す | 変換後の値を後続に渡します |
| Standard Schema が `{ issues }` を返す | 各問題をメッセージと任意のパスに正規化し、不正な入力のポリシーを呼び出します |
| Standard Schema が例外をスローする、またはその Promise が拒否される | 例外を通常のエラー処理に伝播させます。そのため、バリデーター内部で起きた依存先の停止を、サービスの障害として処理できます |
| レガシーな `parse` メソッドが例外をスローする | 入力を不正として扱い、問題を正規化し、元の例外を `invalid.error` として参照できるようにします |

`onInvalid` では、どのバリデーターでも `issues` を読み取ります。パスは、文字列のフィールド名と数値の配列インデックスで表されます。たとえば `["items", 0, "isbn"]` です。ルートの問題では、パスが省略されることがあります。任意の `error` は、パースが実際に例外をスローした場合の診断に使います。生の例外を公開レスポンスに含めないでください。

## バリデーターの型に名前を付ける {#name-the-types-of-a-validator}

独自のヘルパーには、`@chojs/web` と `@chojs/message` がエクスポートする `ChoValidator<T>` で型を付けます。コードが `parse` を明示的に呼び出す必要がある場合は、`ChoParseValidator<T>` を使います。parse ベースのオブジェクトにラッパーは不要です。プロトコルの型は入力を先に置き（`StandardSchemaV1<Input, Output>`）、簡易型は出力を先に置きます（`ChoValidator<Output, Input>`）。これらに置き換えられた型名は [アップグレードノート](/ja/guide/upgrade-notes) に一覧があります。

コントラクトでは、クライアントはリクエストスキーマの入力を送り、返信スキーマの出力を受け取ります。変換後のリクエストをメソッドに届けるには、サブスクライバーでバリデーションを有効にします。OpenAPI については、バリデーターが Standard JSON Schema への変換も実装するか、アプリケーションがコンバーターを指定できます。実行時のバリデーションとドキュメント生成は、別々のフックを使います。[コントラクトの例](/ja/message/contracts#use-different-types-on-the-wire-and-in-the-handler) · [OpenAPI ドキュメントを公開する](/ja/web/openapi) · [共有のバリデーター型](/api/core#symbol-ChoValidator)
