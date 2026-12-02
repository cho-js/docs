---
description: "cho add で chō ワークスペースにライブラリと 2 つ目のアプリケーションを追加し、cho serve で各アプリケーションを実行します。"
---

# ワークスペースのプロジェクトを追加して実行する

[`cho new library`](/ja/guide/create-workspace) で作成したワークスペースから始めます。以下の例では、最初のアプリケーションの名前を `api` と仮定します。このページでは、`cho add` と `cho serve` の 2 つのコマンドを使います。ワークスペースのルートまたはサブディレクトリから実行してください。どちらのコマンドも、ディレクトリツリーをさかのぼって `cho.json` を探すことでワークスペースを見つけます。

## アプリケーション間でライブラリを共有する {#share-a-library-between-applications}

ファイルとマニフェストの変更をプレビューしてから、ライブラリと 2 つ目のアプリケーションを追加します。

```console
$ cho add shared --type library --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  libs/shared/package.json
  create  libs/shared/tsconfig.json
  create  libs/shared/mod.ts
  create  libs/shared/mod_test.ts
  update  cho.json

$ cho add shared --type library --yes
$ cho add labels --kind cli --yes
```

ジェネレーターは、ライブラリを `libs/shared` に、CLI アプリケーションを `apps/labels` に配置します。`cho.json` を更新し、必要に応じてルートの `package.json` にワークスペースのディレクトリを追加します。プロジェクトを追加するたびに、ワークスペースのランタイムのインストーラーを実行し、次に実行するコマンドを表示します。ライブラリならテストコマンド、CLI アプリケーションなら `cho serve labels -- hello` です。

ライブラリは、`mod.ts` から素の TypeScript をエクスポートします。`greet` という 1 つの関数です。これを CLI で使うには、`apps/labels/package.json` の既存の `dependencies` に次のエントリーを追加します。

```json
"@library/shared": "*"
```

パッケージのスコープは、ルートパッケージの名前から決まります。`library` は自分のワークスペース名に置き換えてください。ルートで、ワークスペースのインストーラーをもう一度実行します。

::: code-group

```sh [Deno]
deno install
```

```sh [Node.js]
npm install
```

```sh [Bun]
bun install
```

:::

`apps/labels/app.ts` で関数をインポートし、生成された `hello` アクションから呼び出します。

```ts
import { greet } from "@library/shared";

// in HelloCommands
hello(ctx: ChoCommandContext) {
  const name = typeof ctx.args.name === "string" ? ctx.args.name : "world";
  console.log(greet(name));
}
```

コマンドは `cho serve` を通じて実行します。最初の行は、`cho serve` が実行するコマンドです。ここでは Deno の場合です。

```console
$ cho serve labels -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada, from shared
```

| `cho add [name]` のオプション | 効果 |
| --- | --- |
| `--type application\|library` | 実行可能なプロジェクトか、共有パッケージかを選びます。既定はアプリケーションです。 |
| `--kind web\|cli\|message` | アプリケーションのテンプレートを選びます。既定は web です。ライブラリに kind はありません。 |
| `--no-install` | ファイルとマニフェストを書き出し、パッケージのインストールは後回しにします。 |
| `--yes`、`-y` | 残りの既定値を受け入れます。無人で実行する場合は、名前を指定してください。 |
| `--dry-run` | ファイルの書き込みもインストーラーの実行もせずに、予定しているファイルとマニフェストの変更を表示します。 |

ワークスペースの設定と対象ディレクトリの両方で使われていない名前を選んでください。CLI はマニフェストを厳密な JSON として読み取り、書き込みに失敗するとファイルの編集をロールバックします。ワークスペースには、名前付きのルート `package.json` が必要です。3.7 の CLI で作成した Deno ワークスペースにはこれがなく、その扱いは[アップグレードノート](/ja/guide/upgrade-notes)で説明しています。

## 目的のアプリケーションを実行する {#run-the-right-application}

```sh
cho serve api                       # restart the web app on file changes
cho serve api --no-watch            # start it once
cho serve api --runtime bun         # use Bun for this invocation
cho serve labels -- hello --name Ada
```

CLI は、設定されたエントリーファイルを、プロジェクト自身のディレクトリで実行します。Web アプリケーションとメッセージアプリケーションは、既定でファイルを監視します。[生成されたメッセージアプリ](/ja/message/kafka#start-with-the-cli-template)には、到達可能な Kafka ブローカーが必要です。CLI アプリケーションは 1 回だけ実行され、`--` の後ろの引数を、`--name` のようなフラグも含めて受け取ります。`--` の前のフラグは `cho serve` のものであり、`cho serve` にないフラグはエラーになります。ランチャーは、実行するコマンドを `Running <command>` の形式で標準エラーに出力し、標準出力はアプリケーションのために残します。

### cho serve が実行するもの {#what-cho-serve-runs}

| プロジェクトの種類 | Deno | Node.js | Bun |
| --- | --- | --- | --- |
| `web` | `deno run --allow-net --allow-env --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `message` | `deno run --allow-net --allow-env --allow-read --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `cli` | `deno run --allow-env main.ts` | `npx tsx main.ts` | `bun main.ts` |

Deno では、どの種類にも `--allow-env` が付きます。chō がデバッグ用の変数を環境から読み取るためです。ネットワークを使う種類には `--allow-net` が付きます。メッセージコンシューマーには `--allow-read` も付きます。Kafka クライアントライブラリが、読み込み時にファイルを読み取るためです。ほかの権限が必要なアプリケーションは、Deno がターミナルでその権限を求めます。`--no-watch` を付けると、監視のフラグは省かれます。CLI アプリケーションが監視されることはありません。

`--runtime` は、1 回の実行のために別のランタイムを選びます。そのランタイムで、あらかじめワークスペースをインストールしておく必要があります。ルートで、そのランタイムのインストーラーを実行してください。

### 終了コード {#exit-codes}

`cho serve` は、実行したプロジェクトの終了コードで終了します。`cho serve labels -- hello` は `0` で終了し、アクションが `1` を返すと `cho serve` も `1` で終了します。シグナルで終了したプロジェクトの場合、コードは 128 にシグナル番号を足した値です。ワークスペースがない、該当するプロジェクトがない、プロジェクトがライブラリである、エントリーファイルがない、パッケージがインストールされていない、ランタイムがインストールされていない、のいずれかの場合、`cho serve` 自身が何も実行せずに `1` で終了します。

プロジェクト名を指定しない場合、`cho serve` は現在のディレクトリを含むプロジェクトを選びます。ルートから実行すると、アプリケーションが 1 つだけならそれを選び、複数ある場合は名前を指定するよう求めます。ライブラリは serve できません。ワークスペースの依存関係がない場合は、表示されたインストールコマンドをワークスペースのルートで実行してください。

```console
$ cho serve api
Error: The packages of the workspace are not installed. Run deno install at its root, then cho serve again.
```

`cho help add` と `cho help serve` で、利用できるオプションを確認できます。アプリケーション内にクラスの雛形を生成するには、[コントローラー、サービス、モジュールを生成する](/ja/guide/generate) を参照してください。
