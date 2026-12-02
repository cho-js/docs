---
description: "HttpErrorでリクエストに応答し、その他の失敗を@CatchとonErrorで変換します。どのハンドラーがエラーを受け取るかも説明します。"
---

# ルートの失敗をHTTPレスポンスに変換する

クライアントが何を受け取るべきかをルートが知っているときは、[`HttpError`](/api/web#symbol-HttpError)をスローします。[書き込み可能な本のカタログを作る](/ja/web/example)の`app.ts`で、`@chojs/web`からのインポートに`HttpError`を追加し、`Books.find`の本体を次の3行に置き換えます。

```ts
const book = this.catalog.find(id);
if (book === undefined) throw new HttpError(404, "Book not found");
return book;
```

[本を JSON として配信する](/ja/web/quick-start)の`main.ts`と実行コマンドでサーバーを起動し、次を実行します。

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

カタログが一時的に利用できないとき、ルートやミドルウェアは、いつ再試行すべきかをクライアントに伝えられます。

```ts
throw new HttpError(503, "Catalog index rebuild in progress", {
  headers: { "Retry-After": "30" },
});
```

| リクエストの結果 | クライアントが受け取るもの |
| --- | --- |
| 本が見つからない | ステータス`404`と`{"error":"Book not found"}` |
| カタログが再構築中 | ステータス`503`、`Retry-After: 30`、`{"error":"Service Unavailable"}` |

`new HttpError(status, message?, { headers?, cause? })`は、400から599までの整数のステータスを受け付けます。4xxのメッセージは呼び出し側に向けて書いてください。5xxレスポンスでは、chōはボディにステータステキストを送り、渡されたメッセージとcauseはログ用に保持します。メッセージを省略すると、ステータステキストが使われます。クラスは1つだけで、ステータスごとのクラスはありません。エラーを処理するコードは`error.status`を見ます。

## ルートまたはアプリケーションの方針を決める {#set-a-policy-for-a-route-or-application}

![一致したルートについて、設定されている最初のハンドラーを次の順で選びます：メソッドの@Catch、コントローラーの@Catch、フィーチャーモジュールの@Catch、アプリケーションのonError。エラーを受け取るのは1つだけです。](/diagrams/http-errors.svg)

コントローラーのルートでは、chōは最も近い[`@Catch`](/api/web#symbol-Catch)を選びます。メソッドのもの、なければコントローラーのもの、なければフィーチャーモジュール（コントローラーを宣言するモジュール）のもの、なければアプリケーションの`onError`です。`HttpError`を含め、**エラーを受け取るハンドラーは1つだけです**。近い側の`@Catch`が何も返さなくても、エラーは次のレベルに渡されません。

エラーハンドラーには2つの形があります。

- **関数**`(error, ctx)`。
- `handle(error, ctx)`メソッドを持つ**クラス**。インジェクターが作成するので、依存関係を持てます。`@Injectable`を付け、宣言するモジュール、またはそのモジュールにエクスポートするモジュールの`providers`に列挙します。

ハンドラーの動作で応答が決まります。

| ハンドラー | クライアントが受け取るもの |
| --- | --- |
| `Response`、またはハンドラーの[結果](/ja/web/responses)と同じように変換される値を返す | そのレスポンス |
| 何も返さない（`undefined`） | エラーは処理されません。`HttpError`は自身のステータスで応答し、その他のエラーにはルーターが`500`で応答します |
| `HttpError`をスローする | スローしたエラーのステータス |

したがって、ログを出すだけのエラーハンドラーが失敗を隠すことはありません。空のボディで応答するには、`Response`を返します。

このサンプルは、両方の形と`onError`を含む完結したファイルです。[本を JSON として配信する](/ja/web/quick-start)のプロジェクトのように、`@chojs/web`を含むプロジェクトだけが必要です。その`app.ts`は変更しません。`errors.ts`として保存します。

```ts
import {
  Args, Catch, ChoWeb, type ChoWebContext, Controller, Get, HttpError, Injectable,
  isHttpError, Module, Param, Post,
} from "@chojs/web";

class OnLoan extends Error {}

@Injectable()
class Incidents {
  readonly paths: string[] = [];
}

@Injectable([Incidents])
class LoanErrors {
  constructor(readonly incidents: Incidents) {}

  handle(error: unknown, ctx: ChoWebContext) {
    this.incidents.paths.push(ctx.url.pathname);
    if (error instanceof OnLoan) {
      throw new HttpError(409, "The book is on loan");
    }
    // Returning nothing leaves the error as it is.
  }
}

@Catch(LoanErrors) // class form, on the controller
@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    if (id === "rebuilding") {
      throw new HttpError(503, "Catalog index rebuild in progress", {
        headers: { "Retry-After": "30" },
      });
    }
    if (id !== "42") throw new HttpError(404, "Book not found");
    return { id, title: "The Odyssey" };
  }

  @Post(":id/loans")
  lend() {
    throw new OnLoan();
  }

  @Catch((error, ctx) => // function form, on the method
    Response.json({ error: String(error), book: ctx.params.id }, { status: 502 })
  )
  @Get(":id/cover")
  cover() {
    throw new Error("cover store offline");
  }
}

@Controller({ route: "shelves" })
class Shelves {
  @Get(":id")
  find() {
    throw new Error("shelf index offline");
  }
}

@Module({ providers: [Incidents, LoanErrors], controllers: [Books, Shelves] })
class Library {}

const app = await ChoWeb.create(Library, {
  onError(error, ctx) {
    if (isHttpError(error)) return error.toResponse();
    return Response.json({ error: "Internal error", path: ctx.url.pathname }, { status: 500 });
  },
});
const show = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  const retry = response.headers.get("retry-after");
  console.log(method, path, "->", response.status, await response.text(), retry ? "retry-after: " + retry : "");
};
await show("GET", "/books/42");
await show("GET", "/books/missing");
await show("GET", "/books/rebuilding");
await show("POST", "/books/42/loans");
await show("GET", "/books/42/cover");
await show("GET", "/shelves/B7");
console.log("LoanErrors saw:", (await app.injector.resolve(Incidents)).paths.join(" "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env errors.ts
```

```sh [Node.js]
npx tsx errors.ts
```

```sh [Bun]
bun run errors.ts
```

:::

```text
GET /books/42 -> 200 {"id":"42","title":"The Odyssey"} 
GET /books/missing -> 404 {"error":"Book not found"} 
GET /books/rebuilding -> 503 {"error":"Service Unavailable"} retry-after: 30
POST /books/42/loans -> 409 {"error":"The book is on loan"} 
GET /books/42/cover -> 502 {"error":"Error: cover store offline","book":"42"} 
GET /shelves/B7 -> 500 {"error":"Internal error","path":"/shelves/B7"} 
LoanErrors saw: /books/missing /books/rebuilding /books/42/loans
```

- `LoanErrors`は`find`の2つの`HttpError`を受け取り、何も返さなかったので、それぞれが自身で応答しました。
- ドメインエラー`OnLoan`は、`HttpError`をスローすることで`409`に変換しました。
- `cover`にはメソッド自身の`@Catch`が応答しました。`LoanErrors`はそのエラーを見ていません。
- `Shelves`にはどのレベルにも`@Catch`がないので、アプリケーションの`onError`が応答しました。

[`isHttpError`](/api/web#symbol-isHttpError)は、webパッケージの別のコピーがスローした`HttpError`も認識します。`instanceof`では認識できません。`toResponse()`は、エラーのステータスとヘッダーを持つ新しいJSONレスポンスを組み立てます。独自の処理をした後で、chōと同じように応答するために呼び出します。ハンドラーがまったくなければ、chōは`HttpError`を自分で変換し、その他のエラーはルーターに渡します。ルーターは`500`で応答します。組み込みルーターでは、そのエラーは`console.error`でも出力されます。

**マウントされたルート**（OpenAPIのページのように、[`app.mount`](/ja/web/application#mount-a-route)で作成済みのアプリケーションに追加されたルート）は、どのコントローラーにも属しません。`@Catch`は適用されず、そのエラーを受け取るのはアプリケーションの`onError`だけです。

## ログに記録されるもの {#what-is-logged}

chōはルートのエラーを`cho:web`デバッグコンテキストに記録します。これは`CHO_DEBUGLOG=cho:web`を設定するまで無効です。これを設定してサンプルを実行すると、stderrに次の行が加わります（スタックトレースは省略）。

```text
cho:web GET /books/missing answered 404: Book not found
cho:web ERROR GET /books/rebuilding failed: HttpError: Catalog index rebuild in progress
cho:web ERROR GET /books/rebuilding answered 503: HttpError: Catalog index rebuild in progress
cho:web ERROR POST /books/42/loans failed: OnLoan [Error]
cho:web POST /books/42/loans answered 409: The book is on loan
cho:web ERROR GET /books/42/cover failed: Error: cover store offline
cho:web ERROR GET /shelves/B7 failed: Error: shelf index offline
```

- 自身で応答する**500未満**の`HttpError`は、アプリケーションが送ると決めたものです。メッセージ付きの通常の行が1行出力され、`ERROR`は付きません。
- **500以上**の`HttpError`は、エラーオブジェクトとその`cause`とともに`ERROR`として記録されます。クライアントが受け取ったのは`Service Unavailable`だけです。
- エラーハンドラーに渡されたエラーは、ハンドラーが実行される前に、リクエストのメソッドとパスとともに`failed`として記録されます。500未満の`HttpError`は例外です。失敗ではないので、そこでは記録されません。

デバッグコンテキストが無効のときは、これらの行は一切出力されません。必要なものは`onError`で記録してください。[ルーティング、注入、配信をトレースする](/ja/reference/debugging)

## ルートの外で失敗を処理する {#handle-failures-outside-the-route}

| 失敗 | 処理する場所 |
| --- | --- |
| 組み込みの引数リーダーが`validate()`の下で入力を拒否する | [バリデーションの`onInvalid`](/ja/web/validation#on-invalid)をカスタマイズします |
| URLとHTTPメソッドに一致するルートがない | ルーターのnot-found応答を設定します：[HTTP アダプターを選ぶ](/ja/adapters/) |
| ヘッダーの送信後にSSEのイテレーターが失敗する | [ストリームの生成側](/ja/web/sse)で失敗を処理します |
| ルートの宣言またはプロバイダーが起動を妨げる | `ChoWeb.create`からの失敗をキャッチし、そのフレームワークのエラーコードを調べます：[アプリケーションの失敗を診断する](/ja/reference/errors) |
