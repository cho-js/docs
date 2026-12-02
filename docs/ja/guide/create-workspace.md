---
description: "cho コマンドをインストールし、cho new でワークスペースを作成して最初のアプリケーションを実行し、ジェネレーターが書き出した内容を確認します。"
---

# chō CLI でワークスペースを作成する

`cho new` を使って、ワークスペースとその最初のアプリケーションを作成します。HTTP サービスには `web`、コマンドラインツールには `cli`、[Kafka コンシューマー](/ja/message/kafka#start-with-the-cli-template)には `message` を選びます。Cloudflare Workers にデプロイする場合は、[Cloudflare Workers で HTTP アプリケーションを提供する](/ja/guide/cloudflare-workers) に従ってください。

`cho` 実行ファイルには、`new`、`add`、`serve`、[`generate`](/ja/guide/generate)、`help` の 5 つのコマンドがあります。Deno、Node.js 24 以降、Bun 1.3.4 以降で動作します。

## コマンドをインストールする {#install-the-command}

開発に使うランタイムで `cho` 実行ファイルをインストールします。コマンドを 1 つ選んでください。

::: code-group

```sh [Deno]
deno install --global --allow-env --allow-read --allow-write --allow-run --name cho jsr:@chojs/cli
```

```sh [Node.js]
npm install --global @chojs/cli
```

```sh [Bun]
bun add --global @chojs/cli
```

:::

Deno では、4 つのフラグがコマンドに必要な権限です。コマンドはワークスペースを読み書きし、`git` とインストーラーを実行します。`cho --version` は、インストールされているバージョンを `cho version 3.9.1` のように出力します。

ツールをインストールせずにコマンドを実行するには、使用するランタイムのランナーをコマンドの前に置きます。パッケージ名より後ろはすべて `cho` のコマンドラインです。

::: code-group

```sh [Deno]
deno run --allow-env jsr:@chojs/cli --help
```

```sh [Node.js]
npx @chojs/cli --help
```

```sh [Bun]
bunx @chojs/cli --help
```

:::

## Web プロジェクトを作成して起動する {#create-and-start-a-web-project}

新しいワークスペースの親ディレクトリで、`cho new library` を実行します。6 つの質問が表示されます。それぞれ Enter を押して、ここに示す回答を受け入れます。

```console
$ cho new library
✔ What are you building? · A web application
✔ Runtime · Deno
✔ Project name · api
✔ Folder of the projects · apps
✔ Initialize a git repository? · Yes
✔ Install the dependencies? · Yes
Created library (10 files)
Running git init --quiet
Running deno install

  cd library
  cho serve api
```

提案されるランタイムは `cho` 自体が動作しているランタイムで、インストーラーはそのランタイムのもの、つまり `deno install`、`npm install`、`bun install` のいずれかです。インストーラーの出力はその行の下に表示されます。既存の Git リポジトリの中では、Git に関する質問は表示されません。最後の数行が、次に実行するコマンドです。

```console
$ cd library
$ cho serve api
Running deno run --allow-net --allow-env --watch main.ts
api is listening on http://localhost:3000
```

1 行目は、`cho serve` がワークスペースのランタイムに合わせて実行するコマンドです。Node.js では `npx tsx watch main.ts`、Bun では `bun --watch main.ts` になります。2 つ目のターミナルで、生成されたルートにリクエストを送ります。

```console
$ curl http://localhost:3000/
{"message":"Hello from api"}
```

JSON レスポンスを変更するには、`apps/api/app.ts` のハンドラーを編集します。保存するとサーバーが再起動します。停止するには Ctrl+C を押します。

## コマンドラインプロジェクトを始める {#start-a-command-line-project}

CLI のスターターを作るには、最初の質問で **A command-line tool** を選ぶか、`--kind cli` を渡します。デフォルトのプロジェクト名は `cli` で、最初のコマンドは `hello` です。`cho serve` は `--` より後ろの語をツールに渡して 1 回実行し、その終了コードで終了します。

```console
$ cho serve cli -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada!
```

## ジェネレーターが書き出したもの {#what-the-generator-wrote}

```text
library/
  cho.json           the settings of the workspace, read by cho
  package.json       the workspace: its name, and the folders of its projects
  .npmrc             the JSR registry, for the @chojs packages
  .gitignore
  README.md          the commands of each runtime, for running without cho
  apps/
    api/
      package.json   the project: its name and its dependencies
      tsconfig.json  the TypeScript settings, for the editor and a type check
      main.ts        the entry point: creates the application and serves it
      app.ts         the application: a controller and the root module, AppModule
      app_test.ts    its tests
```

- **ワークスペースは Deno、Node.js、Bun で同じです。** 3 つとも `package.json` とその `workspaces` を読み取り、chō のパッケージは JSR の npm レジストリ経由で取得されます。`deno.json` はありません。
- **プロジェクトにスクリプトはありません。** 3 つのランタイムでプロジェクトを実行できる単一のコマンドは存在しないため、`npm start` はありません。その役割を果たすのが `cho serve` です。生成された `README.md` には、`cho` なしでプロジェクトを実行するための各ランタイムのコマンドが載っています。
- **すべてのプロジェクトが `tsx` と `@types/node` をインストールします。** Node.js は TypeScript のデコレーターを実行できないため、Node.js では `tsx` がプロジェクトとそのテストを実行します。テストは `node:test` をインポートし、型定義はそのインポートのためのものです。
- **リンターやフォーマッターはインストールされません。**

1 回の実行だけ別のランタイムを使うには、`cho serve api --runtime bun` のように `--runtime` を渡します。そのランタイムで先にワークスペースをインストールしておく必要があります。インストーラーごとに `node_modules` の配置が異なるため、Bun で最初に実行する前にルートで `bun install` を実行します。

### cho なしでアプリケーションとテストを実行する {#run-the-application-and-its-tests-without-cho}

次のコマンドを `apps/api` で実行します。これらは `cho serve` が使うコマンドで、生成された `README.md` に載っているものと同じです。

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
deno test --allow-env
```

```sh [Node.js]
npx tsx main.ts
npx tsx --test
```

```sh [Bun]
bun main.ts
bun test
```

:::

Deno では、`--allow-env` によって chō がデバッグ用の変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取れます。このフラグがないと、Deno は停止して権限を尋ねます。生成されたテストは `Request` を渡してアプリケーションのハンドラーを呼び出すため、ポートを開きません。テストは、3 つのランタイムで動作する `node:test` を使います。

## すべての設定をコマンドラインで指定する {#choose-all-settings-on-the-command-line}

たとえば次のコマンドは、`library-tools/tools/catalog` に Bun のコマンドラインプロジェクトを作成し、インストールと Git の初期化をスキップします。

```console
$ cho new library-tools --kind cli --runtime bun --apps-dir tools --project catalog --no-install --no-git --yes
Created library-tools (10 files)

  cd library-tools
  bun install
  cho serve catalog -- hello
```

| 引数またはフラグ | 意味 | デフォルト |
| --- | --- | --- |
| `[name]` | 新しいワークスペースのフォルダー | 対話形式で質問 |
| `--kind` | 最初のプロジェクトのテンプレート。`web`、`cli`、`message` のいずれか | `web` |
| `--runtime` | ワークスペースのランタイム。`deno`、`node`、`bun` のいずれか | CLI を実行しているランタイム |
| `--project` | 最初のプロジェクトの名前 | Web は `api`、コマンドは `cli`、メッセージは `worker` |
| `--apps-dir` | プロジェクトを格納するディレクトリ | `apps` |
| `--no-git` | Git の初期化をスキップ | 既存のリポジトリの外であれば初期化する |
| `--no-install` | 依存関係のインストールをスキップ | 依存関係をインストールする |
| `--dry-run` | 書き込みもインストールもせずに、ファイルと手順をプレビュー | 変更を適用する |
| `--yes`, `-y` | 未回答の質問にデフォルトを採用 | 足りない回答を質問する |

ワークスペース名、プロジェクト名、プロジェクトのフォルダー名は、同じ規則に従います。小文字の英字 1 文字で始まり、その後に小文字の英字、数字、ハイフンが続き、最大 64 文字です。Windows がデバイス用に予約している名前、つまり `con`、`prn`、`aux`、`nul`、`com1` から `com9`、`lpt1` から `lpt9` は拒否されます。既存のフォルダーが空であっても、新しいフォルダー名を選んでください。ワークスペース名にはデフォルトがないため、無人で実行する場合は `--yes` と一緒に名前を渡します。ターミナルがない場合、未回答の質問はエラーになり、デフォルトが暗黙に採用されることはありません。質問中に Ctrl+C を押すと、ファイルを書き込む前にステータス 130 で終了します。その後でインストールまたは Git の初期化に失敗した場合、CLI は生成したワークスペースを残し、ステータス 1 で終了して、再試行するためのコマンドを出力します。

オプションを確認するには `cho help new` を、インストールされている実行ファイルを確認するには `cho --version` を使います。

## ワークスペースのマニフェストを読む {#read-the-workspace-manifest}

ワークスペースのルートにある `cho.json` は、ランタイム、アプリケーションとライブラリのディレクトリ、各プロジェクトの場所を記録します。`root` のプロジェクトパスは、ワークスペースからの相対パスです。エントリーとモジュールのパスは、そのプロジェクトからの相対パスです。

```json
{
  "$schema": "https://chojs.io/schema/cho.v1.json",
  "version": 1,
  "runtime": "node",
  "appsDir": "apps",
  "libsDir": "libs",
  "projects": {
    "api": { "type": "application", "kind": "web", "root": "apps/api", "entry": "main.ts", "module": "app.ts" }
  }
}
```

既存のアプリケーションのエントリーでは `type` を省略できます。ライブラリのエントリーは `type: "library"` を使い、エントリーのデフォルトは `mod.ts` です。共有ライブラリを追加して別のアプリケーションから利用するには、[ワークスペースのプロジェクトを追加して実行する](/ja/guide/workspace-projects) に従ってください。

エディターは、補完とバリデーションに[ワークスペースのスキーマ](/schema/cho.v1.json)を利用できます。生成されたアプリケーションにルートやコマンドを追加するには、[本を JSON として配信する](/ja/web/quick-start) または [棚ラベルの CLI を作る](/ja/command/quick-start) に従ってください。
