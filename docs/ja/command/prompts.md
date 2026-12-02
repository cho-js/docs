---
description: "@chojs/prompt で text、select、confirm の質問を行い、キャンセルを処理し、スクリプト化されたターミナルでコマンドをテストします。"
---

# ターミナルで質問する

コマンドを実行している人に判断を求める必要があるときは、`@chojs/prompt` を使います。ターミナル入力は Deno、Node.js、Bun で動作します。Worker はこのパッケージをインポートできますが、対話的なターミナルがありません。自動化の中でも実行されるコマンドでは、フラグを受け付け、不足している入力を尋ねる前に `isInteractive()` を使ってください。

コマンドのプロジェクトに prompt パッケージを追加します。

::: code-group

```sh [Deno]
deno add jsr:@chojs/prompt
```

```sh [Node.js]
npx jsr add @chojs/prompt
```

```sh [Bun]
bunx jsr add @chojs/prompt
```

:::

後で使うスクリプト化されたターミナルも、同じパッケージに含まれています。

## 回答を集めて検証する {#collect-and-validate-answers}

`ask.ts` として保存します。

<<< @/examples/command/ask.ts

::: code-group

```sh [Deno]
deno run ask.ts
```

```sh [Node.js]
npx tsx ask.ts
```

```sh [Bun]
bun run ask.ts
```

:::

ターミナルで実行します。`poetry` と入力して Enter、Up を押して Enter、続いて `y` と Enter を押します。回答済みの質問はそれぞれ 1 行になり、次の出力はその下から始まります。

```text
✔ Catalog name · poetry
✔ Export format · JSON
✔ Continue with export? · Yes
poetry json
```

開いている間、3 つの質問は次のように表示されます。

```text
? Catalog name › poetry
```

```text
? Export format
  JSON (For another application)
❯ CSV (For a spreadsheet)
```

```text
? Continue with export? › ○ Yes / ● No
```

入力または出力がパイプやファイルの場合、`isInteractive()` は `false` になり、スクリプトは `Not a terminal: nobody can answer.` と出力します。`deno run ask.ts < /dev/null` で試してください。このファイルは chō アプリケーションを作成しないので、ここでは Deno に `--allow-env` は不要です。キーボードの読み取りにも権限は要りません。

1 つの質問を await してから、次の質問を開いてください。

## 3 つの質問 {#the-three-questions}

### `text` {#text}

`text(options: TextOptions)` は、入力された文字列で解決されます。入力されたとおりの文字列で、空白も保たれます。

| オプション | 内容 |
| --- | --- |
| `message` | 質問。必須です |
| `default` | 空行のときの回答。括弧に入れて表示されます: `? Catalog name › (central)` |
| `placeholder` | 回答の例。薄く表示されます。回答になることはなく、色のないターミナルでは表示されません |
| `validate` | 回答をチェックします。誤りを説明するテキストを返すか、何も返しません。非同期でもかまいません |

誤りは質問の下に表示され、質問はテキストが変わるまで開いたままです。バリデーターの結果の型は `ChoPromptMistake` です。`ask.ts` で空行のまま Enter を押すと、質問の下に誤りが表示されます。ここで `central` は薄く表示されたプレースホルダーです。

```text
? Catalog name › central
✖ Enter a catalog name
```

| キー | 動作 |
| --- | --- |
| 文字 | カーソルの位置に入力されます |
| Backspace | カーソルの前の文字を消去します |
| Delete、Ctrl+D | カーソルの下の文字を消去します |
| Left、Right | カーソルを移動します |
| Home、Ctrl+A。End、Ctrl+E | 先頭へ、および末尾へ移動します |
| Ctrl+U | カーソルより前を消去します |
| Enter | 回答します |
| 空行での Ctrl+D | キャンセルします |

### `select` {#select}

`select(options: SelectOptions<T>)` は、選ばれた選択肢の `value` で解決されます。回答の型は選択肢の値の型で、`ask.ts` では `"json" | "csv"` です。

| オプション | 内容 |
| --- | --- |
| `message` | 質問。必須です |
| `choices` | 選択肢。少なくとも 1 つ必要です。各 `ChoPromptChoice<T>` は `{ value, label?, hint? }` です |
| `default` | 最初に選択されている選択肢の値。デフォルトでは最初の選択肢です |

`label` のない選択肢は、その値を表示します。`hint` はその後ろに、括弧に入れて書かれます。2 つの選択肢が同じ値を持つことはできません。

| キー | 動作 |
| --- | --- |
| Up、`k` | 上の選択肢へ。最初の選択肢からは最後へ移動します |
| Down、`j` | 下の選択肢へ。最後の選択肢からは最初へ移動します |
| Enter | ポインターのある選択肢で回答します |

### `confirm` {#confirm}

`confirm(options: ConfirmOptions)` は真偽値で解決されます。

| オプション | 内容 |
| --- | --- |
| `message` | 質問。必須です |
| `default` | 質問の開始時に選ばれている回答 |

| キー | 動作 |
| --- | --- |
| `y`、Left | はいを選びます |
| `n`、Right | いいえを選びます |
| Enter | はいかいいえが選ばれていれば、回答します |

`default` がない場合、最初はどちらも選ばれていません: `○ Yes / ○ No`。このとき Enter では回答にならず、質問は `✖ Press y for yes, or n for no` と表示します。

## キャンセルと、ターミナルがない場合 {#cancel-and-no-terminal}

Ctrl+C は質問をキャンセルします。空のテキストでの Ctrl+D も同じです。ターミナルは元の状態に戻され、質問は `✖ Catalog name` という 1 行を残し、`CHO_PROMPT_CANCELLED` でリジェクトされます。プロセスは終了しません。キャンセルが何を意味するかは、アプリケーションが決めます。`ask.ts` はこのリジェクトを捕捉しないので、そこで Ctrl+C を押すと、スクリプトは捕捉されないエラー `text(): "Catalog name" was cancelled` で終了します。次のセクションのコマンドはこれを捕捉します。

このパッケージのエラーはすべて、コードを持つ `ChoError` です。コードは `ChoPromptErrorCode` のいずれか、またはコアの `CHO_CORE_UNKNOWN_OPTION` です。`@chojs/prompt` は `isChoError` をエクスポートしていません。`@chojs/command` からインポートしてください。

| コード | 発生する状況 | 伝わり方 |
| --- | --- | --- |
| `CHO_PROMPT_CANCELLED` | 質問がキャンセルされた: Ctrl+C、または空のテキストでの Ctrl+D | リジェクト |
| `CHO_PROMPT_NO_TERMINAL` | 誰も回答できない場所で質問が行われた。デフォルト値が暗黙に採用されることはありません | リジェクト |
| `CHO_PROMPT_BUSY` | 別の質問が開いている間に質問が行われた | リジェクト |
| `CHO_PROMPT_INVALID_OPTION` | オプションが要件を満たしていない: 空の `message`、空の `choices` | スロー |
| `CHO_CORE_UNKNOWN_OPTION` | オプションが存在しない | スロー |

オプションの誤りは、質問を行った時点で、何かが描画される前にスローされます。それ以外は Promise のリジェクトです。

## コマンドの中で質問する {#ask-inside-a-command}

`createPrompts(terminal?)` は、3 つの質問を 1 つのオブジェクト `ChoPrompts` として返します。このオブジェクトは、渡された `ChoPromptTerminal` に、デフォルトではプロセスのターミナルに結び付けられます。これをトークンの背後で提供し、コマンドにはそれを通して質問させます。そうすれば、テストでトークンを置き換えられます。

`@chojs/command` と `@chojs/prompt` をインストールしたプロジェクトに、`export.ts` として保存します。

<<< @/examples/command/export.ts

1. `ASK` は `ChoPrompts` のトークンです。そのプロバイダーは `createPrompts()` を呼び出し、プロセスのターミナルを使います。
2. コマンドは、フラグが指定されていればそのフラグから各回答を取り、指定されていなければ質問します。`export --name poetry --format csv` は何も質問しません。
3. メソッドの `@Catch` が終了コードを決めます。キャンセルは `130` で、これは中断されたコマンドのステータスです。ターミナルのない状態での質問は `2` で、フラグの名前を示すメッセージが付きます。

[棚ラベルの CLI を作る](/ja/command/quick-start#_2-connect-the-process) の `cli.ts` を、インポートを `./export.ts` に変えたうえで使って起動します。

::: code-group

```sh [Deno]
deno run --allow-env cli.ts export
```

```sh [Node.js]
npx tsx cli.ts export
```

```sh [Bun]
bun run cli.ts export
```

:::

Deno では、`--allow-env` を付けると、chō が 2 つのデバッグ変数 `CHO_DEBUG` と `CHO_DEBUGLOG` を読み取る際に、Deno が停止して確認を求めることがなくなります。2 つの質問に回答するか、最初の質問で Ctrl+C を押します。

```console
$ deno run --allow-env cli.ts export
✖ Catalog name
Cancelled: nothing was exported.
$ echo $?
130
```

ターミナルがない場合、コマンドは回答を待ちません。

```console
$ deno run --allow-env cli.ts export < /dev/null
Not a terminal: pass --name and --format.
$ echo $?
2
$ deno run --allow-env cli.ts export --name poetry --format csv < /dev/null
Exported poetry.csv
```

## ターミナルをスクリプト化する {#script-a-terminal}

`@chojs/prompt/testing` の `scriptedTerminal(keys?, options?)` は `ScriptedTerminal` を返します。これは、スクリプトに書かれたキーを押すターミナルです。質問は実際のターミナルと同じように、同じキーと同じエスケープコードで動作し、ターミナルは描画された内容を保持します。このターミナルに結び付けたプロンプトで `ASK` をオーバーライドします。

`export.ts` の隣に `export_test.ts` として保存します。

<<< @/examples/command/export_test.ts

::: code-group

```sh [Deno]
deno test export_test.ts
```

```sh [Node.js]
npx tsx --test export_test.ts
```

```sh [Bun]
bun test export_test.ts
```

:::

4 つのテストが成功します。1 つ目は両方の質問に回答し、最終的な画面を比較します。2 つ目は、誤りが下に表示された状態で質問を開いたままにします。スクリプトのキーが尽きたときに質問がまだ開いていれば、その質問はキャンセルされるので、テストが来ないキーを待ち続けることはありません。3 つ目は Ctrl+C を押し、4 つ目は誰も回答できないターミナルを使います。

スクリプトの各 `ScriptedKey` は、次のいずれかです。

| スクリプトのキー | 押されるもの |
| --- | --- |
| `"return"`, `"enter"`, `"up"`, `"down"`, `"left"`, `"right"`, `"backspace"`, `"delete"`, `"home"`, `"end"`, `"tab"`, `"escape"`, `"space"` | その名前のキー |
| `"ctrl+c"` | Ctrl と組み合わせた文字 |
| その他のテキスト: `"poetry"` | その各文字。1 文字につき 1 キー |
| `{ name, text, ctrl }` | そのキー。`ChoPromptKey` です |

キーの名前と同じ単語を入力するには、その文字を個別に渡します: `[..."home"]`。

| ターミナルのメンバー | 内容 |
| --- | --- |
| `screen()` | 画面に現在表示されているもの。色のない行の配列です |
| `screens` | 質問が開いたときの画面と、質問を開いたままにした各キーの後の画面 |
| `written` | 書き込まれたすべての内容。エスケープコードを含みます |
| `cursor` | カーソルの位置と、カーソルが非表示かどうか |
| `left` | まだ押されていないキーの数 |
| `reading` | 質問が開いているかどうか |

`ScriptedTerminalOptions` には 3 つのオプションがあります。`columns`（デフォルトは `80`）、`colors`（デフォルトは `false`）、`interactive`（デフォルトは `true`。`false` は誰も回答できないターミナルです）。

## 色と制限 {#colours-and-limits}

色を表示できるターミナルでは、色が付きます。色に依存するものは何もありません。`?`、`✔`、`✖`、`❯`、`●` の記号は、色がなくても同じことを伝えます。出力がターミナルでない場合や、[`NO_COLOR`](https://no-color.org) が設定されている場合、色は書き込まれません。

このパッケージは Deno、Node.js、Bun でテストされています。Windows ではテストされていません。このバージョンにある質問は 3 つです。リストから複数の項目を選ぶ質問、秘密の入力、数値の質問、長いリストの検索はありません。画面より長いリストはスクロールしません。

## 試してみる: デフォルトで回答する {#try-it-answer-with-the-default}

`export_test.ts` に、最初の質問で Enter だけを押すテストを追加します。

```ts
test("an empty line answers the default", async () => {
  const { code, terminal } = await exportWith(["return", "return"]);
  assert.equal(code, 0);
  assert.deepEqual(terminal.screen(), [
    "✔ Catalog name · central",
    "✔ Export format · JSON",
  ]);
});
```

ファイルをもう一度実行すると、5 つのテストが成功します。空行は `default: "central"` を採用し、それを `validate` が受け入れ、2 回目の Enter が最初の選択肢を選びました。
