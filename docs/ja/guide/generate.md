---
description: "cho generate でコントローラー、サービス、モジュールのひな形を作成し、コマンドの出力を読んで、新しいクラスを自分で登録します。"
---

# コントローラー、サービス、モジュールを生成する

[`cho new` で作成したワークスペース](/ja/guide/create-workspace)では、`cho generate` を使って、Web、CLI、メッセージの各アプリケーション用のパーツのひな形を作成できます。使われるデコレーターとインポートは、プロジェクトの種類によって決まります。このコマンドは新しいファイルを書き込むだけで、既存のファイルは変更しません。モジュールに追加する内容を出力するので、新しいクラスをどのモジュールが所有するかは自分で決めます。

## スターターに HTTP エンドポイントを追加する {#add-an-http-endpoint-to-the-starter}

`api` という名前の Web アプリケーションがあるワークスペースで、コントローラーをプレビューしてから作成します。

```console
$ cho generate controller books --project api --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  apps/api/books.ts
  create  apps/api/books_test.ts

$ cho generate controller books --project api --yes
Created apps/api/books.ts, apps/api/books_test.ts

Nothing uses it yet. Add it to a module, as the one of apps/api/app.ts:

  import { Books } from "./books.ts";

  @Module({ controllers: [Books] })

Its test runs with the tests of the project, in apps/api:

  deno test --allow-env
```

`Created` より後のテキストが手順です。プロジェクトのモジュールファイル、そこに追加するインポート、クラスを受け取るオプションが示されます。最後の行は、ワークスペースのランタイム用のテストコマンドです。Node.js では `npx tsx --test`、Bun では `bun test` になります。`apps/api/app.ts` にインポートを追加し、既存のコントローラーのリストにクラスを追加します。

```ts
import { Books } from "./books.ts";

// Keep the starter's HelloController declaration here.
@Module({ controllers: [HelloController, Books] })
export class AppModule {}
```

`cho serve api` でアプリケーションを起動します。元のコントローラーは引き続き `GET /` を処理し、`curl http://localhost:3000/books` は `{"message":"Hello from books"}` を返すようになります。CLI プロジェクトでは、同じジェネレーターが `books` アクションを作成します。メッセージプロジェクトでは、`books.hello` へのサブスクリプションを作成します。

## パーツとその所有者を選ぶ {#choose-the-part-and-its-owner}

| パーツ | CLI が書き込むもの | 追加するよう指示されるもの |
| --- | --- | --- |
| `controller` | コントローラーと 1 つのエンドポイントを含む `<name>.ts` と、`<name>_test.ts` | モジュールの `controllers: [Name]` |
| `service` | 注入可能なクラスと 1 つのメソッドを含む `<name>.ts` と、`<name>_test.ts` | モジュールの `providers: [Name]` と、それを使う各クラスの `dependencies: [Name]` |
| `module` | `@Module({})` でデコレートされたクラスを含む `<name>.ts` | 利用する側のモジュールの `imports: [Name]` |

たとえば、サービスとそのモジュールを同じフィーチャーのディレクトリにまとめます。

```sh
cho generate service bookStore --project api --path apps/api/catalog --yes
cho generate module catalogModule --project api --path apps/api/catalog --yes
```

1 つ目のコマンドは、クラス `BookStore` を `apps/api/catalog/book-store.ts` に、そのテストとともに書き込みます。2 つ目のコマンドは、`CatalogModule` を `apps/api/catalog/catalog-module.ts` に書き込みます。`BookStore` を `CatalogModule` の `providers` に登録します。ほかのモジュールがそれを注入する必要がある場合は `exports` にも含め、コマンドが `apps/api/app.ts` について提案するとおりに、それらのモジュールで `CatalogModule` をインポートします。

```text
  import { CatalogModule } from "./catalog/catalog-module.ts";

  @Module({ imports: [CatalogModule] })
```

[モジュール間でプロバイダーを共有する](/ja/di/modules)

## 名前、フォルダー、無人での実行 {#names-folders-and-unattended-use}

質問に対話形式で答えるには `cho generate` を実行し、コマンドの構文を確認するには `cho help generate` を実行します。`--yes` (または `-y`) を付ける場合は、パーツとその名前の両方を指定します。アプリケーションが 1 つだけのワークスペースでは、そのアプリケーションが自動的に選ばれます。アプリケーションが複数ある場合は、目的のアプリケーションの中で実行するか、`--project` を渡します。ライブラリは生成の対象になりません。

名前は英字で始まり、英字、数字、ハイフンで区切った語を含めることができ、最大 64 文字です。たとえば、`userProfile`、`UserProfile`、`user-profile` はいずれも、`user-profile.ts` にクラス `UserProfile` を生成します。controller や service といった接尾辞が自動的に付くことはありません。デフォルトの出力先は、アプリケーションのルートです。`--path` は、ワークスペースのルートからの相対パスで、選択したアプリケーションの中を指定します。CLI は存在しないディレクトリを作成し、既存のファイルの上書きは拒否します。

## コマンドが拒否するもの {#what-the-command-refuses}

拒否するときは、`Error:` で始まる 1 行を出力し、何も書き込まず、ステータス 1 で終了します。

| 入力した内容 | 拒否される理由 |
| --- | --- |
| `cho generate module module` | クラスが `Module` になり、生成されるファイルがフレームワークからインポートする名前と重なります。`Action`、`Controller`、`Get`、`Help`、`Injectable`、`Subscribe` も同様です。`catalogModule` のような、より長い名前を選んでください。 |
| 同じフォルダーで `cho generate controller books` の後に `cho generate service books` | どちらのパーツも `books.ts` になります。1 つのフィーチャーのコントローラーとサービスには、2 つの名前か 2 つのフォルダーが必要です。 |
| `cho generate controller 9lives` | 名前は英字で始まる必要があります。 |
| `api` のパーツに対する `--path libs` | フォルダーは、プロジェクトのフォルダーかその配下でなければなりません。 |
| `shared` がライブラリである場合の `--project shared` | ライブラリには chō のパッケージがないため、インポートするデコレーターがありません。 |
| 未回答の質問があり、ターミナルがない状態でのコマンド | すべての回答をコマンドラインで指定するか、`--yes` でデフォルトを採用します。パーツと名前にはデフォルトがありません。 |

例:

```console
$ cho generate module module --yes
Error: The name "module": The class would be Module, a name its file imports from the framework: another name, such as usersModule

$ cho generate service books --project api --yes
Error: apps/api/books.ts exists already. Nothing was written.
```
