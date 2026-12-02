---
description: "Deno、Node.js、Bun で、ランタイムのバージョン確認から最初のチュートリアルまで、chō プロジェクトを手作業でセットアップします。"
---

# chō プロジェクトをセットアップする

このページでは、空のディレクトリまたは既存のプロジェクトで、プロジェクトを手作業でセットアップします。ファイルを自動で書き出したい場合は、代わりに [chō CLI でワークスペースを作成する](/ja/guide/create-workspace) を使ってください。そのまま動作する Web アプリケーション、コマンドラインツール、または Kafka コンシューマーが生成されます。

## 1. ランタイムを確認する {#_1-check-the-runtime}

| ランタイム | バージョン |
| --- | --- |
| Deno | 2 以降 |
| Node.js | 24 以降 |
| Bun | 1.3.4 以降 |

chō はこれらのバージョンでテストされています。組み込みの HTTP ルーターにはグローバルな `URLPattern` API が必要で、これらのバージョンはそれを提供します。

:::: details 自分でインストールしていないランタイムを確認する

使用するランタイムの行を実行します。結果が `function` であれば、組み込みルーターを利用できます。`URLPattern` のないランタイムでは、[Hono アダプター](/ja/adapters/hono)を使います。コマンドラインアプリケーションとインメモリのメッセージ配信は、HTTP ルーターを使いません。

::: code-group

```sh [Deno]
deno eval 'console.log(typeof URLPattern)'
```

```sh [Node.js]
node -p 'typeof URLPattern'
```

```sh [Bun]
bun -e 'console.log(typeof URLPattern)'
```

:::

::::

## 2. ディレクトリを作成する {#_2-create-a-directory}

```sh
mkdir library
cd library
```

## 3. プロジェクトを初期化する {#_3-initialize-the-project}

::: code-group

```sh [Deno]
deno init
```

```sh [Node.js]
npm init -y
npm pkg set type=module
npm install --save-dev tsx typescript @types/node
```

```sh [Bun]
bun init -y
```

:::

Node.js では、2 行目が `package.json` に `"type": "module"` を書き込みます。このサイトのエントリーポイントはトップレベルの `await` を使っており、この行がないと `tsx` は `Top-level await is currently not supported with the "cjs" output format` で停止します。`tsx` は TypeScript ファイルを実行します。Node.js 自体は TypeScript のデコレーターを実行できません。`typescript` と `@types/node` は、エディターと[型チェック](/ja/guide/runtimes#node-js)のためのものです。

## 4. アプリケーションのパッケージをインストールする {#_4-install-the-package-of-your-application}

アプリケーションの種類ごとにパッケージが 1 つあり、アプリケーションがインポートするものはすべてそこに含まれます。作るものに対応する行を実行してください。後からアプリケーションに 2 つ目のインターフェースを持たせるときは、その時点でそのパッケージを追加します。

::: code-group

```sh [Deno]
deno add jsr:@chojs/web        # an HTTP API, or a Cloudflare Worker
deno add jsr:@chojs/command    # a command-line tool
deno add jsr:@chojs/message    # a message consumer
```

```sh [Node.js]
npx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
npx jsr add @chojs/command    # a command-line tool
npx jsr add @chojs/message    # a message consumer
```

```sh [Bun]
bunx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
bunx jsr add @chojs/command    # a command-line tool
bunx jsr add @chojs/message    # a message consumer
```

:::

## 5. スターターファイルを削除する {#_5-remove-the-starter-files}

チュートリアルは、使用するすべてのファイルの名前を示します。多くの場合は `app.ts` と `main.ts` です。邪魔にならないように、ランタイムが生成したものを片付けます。

| ランタイム | 生成されるもの | 対応 |
| --- | --- | --- |
| Deno | `main.ts` と `main_test.ts` | `main_test.ts` を削除します。これは生成された `main.ts` をテストするもので、チュートリアルがそのファイルを置き換えるとコンパイルできなくなります。`main.ts` は、チュートリアルで指示されたときに置き換えます。`deno.json` は残します。 |
| Node.js | `package.json` | 削除するものはありません。 |
| Bun | `index.ts` など | `index.ts` を削除します。チュートリアルでは使いません。`package.json` と `tsconfig.json` は残します。 |

Deno では、`deno init` が `deno.json` に書き込んだ `dev` タスクではなく、チュートリアルが示すコマンドで実行してください。このサイトのコマンドは `--allow-env` を渡します。chō はアプリケーションの作成時に 2 つのデバッグ用変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取るため、このフラグがないと Deno はターミナルで停止して権限を尋ねます。

## 6. 最初のアプリケーションを実行する {#_6-run-your-first-application}

インストールしたパッケージのチュートリアルを開きます。それぞれに、完全なアプリケーション、各ランタイムでそれを実行するコマンド、期待される結果が載っています。

| 作るもの | パッケージ | 最初のチュートリアル |
| --- | --- | --- |
| HTTP API | `@chojs/web` | [本を JSON として配信する](/ja/web/quick-start) |
| Cloudflare Worker | `@chojs/web` | [Cloudflare Workers で HTTP アプリケーションを提供する](/ja/guide/cloudflare-workers) |
| コマンドラインツール | `@chojs/command` | [棚ラベルの CLI を作る](/ja/command/quick-start) |
| メッセージコンシューマー | `@chojs/message` | [在庫メッセージを受信する](/ja/message/quick-start) |

HTTP のチュートリアルでは、アプリケーションがポートを開く前にリクエストを送る方法も紹介します。
