---
description: "chō 3.4 から 3.9 の間の変更点のうち、以前の 3.x バージョンに固定したプロジェクトがこのサイトを読む前に知っておくべきことをまとめます。"
---

# アップグレードノート

このサイトは chō 3.9 について説明しています。フレームワークのパッケージは 1 つのバージョン番号を共有し、`cho --version` は CLI のバージョンを表示します。以前の 3.x リリースに固定したプロジェクトは、以下の点でこのサイトのページと異なります。各行には、ページで使っている機能を導入したリリースを示します。

| 導入バージョン | ページで使っているもの | 以前のプロジェクトでは |
| --- | --- | --- |
| 3.9.0 | `@chojs/asyncapi` による [AsyncAPI ドキュメント](/ja/message/asyncapi) | 利用できません。 |
| 3.8.0 | `@chojs/web`、`@chojs/command`、`@chojs/message` がエクスポートする `env`、`envBool`、`envNum`、`setEnv`、`engine`（[ランタイムをまたいで設定を読み取る](/ja/guide/environment)） | 3.7.1 では、`engine`、`env`、`env_bool`、`env_num`、`set_env` を `@chojs/core/utils` からインポートします。 |
| 3.8.0 | `cho add`、`cho serve`、`cho generate` | 3.7 の CLI にあるのは `cho new` だけです。 |
| 3.6.0 | [Standard Schema バリデーター](/ja/guide/standard-schema)、[モジュール設定](/ja/di/configured-modules)、[WebSocket](/ja/web/websockets) | 利用できません。 |
| 3.5.0 | [`HttpError`](/ja/web/error-handling) と [`ChoError`](/ja/reference/errors) のエラーコード | 3.4.0 では利用できません。 |

## 3.6.0 より前のバリデーター型 {#validator-types-from-before-3-6-0}

`ChoWebValidator<T>` と `ChoMessageValidator<T>` のインポートを、`@chojs/web` または `@chojs/message` の `ChoValidator<T>` に置き換えてください。自分のコードが `parse` を明示的に呼び出す必要がある場合は、`ChoParseValidator<T>` を使います。既存の parse ベースのオブジェクトにラッパーは不要です。`parse(value)` メソッドを持つオブジェクトは、今でもバリデーターです。

## 3.7 の CLI で作成したワークスペース {#workspaces-created-by-the-3-7-cli}

- `cho new` 3.7 で作成した **Deno ワークスペース**には、ルートに `deno.json` があり、`package.json` がありません。`cho serve` は、そのアプリケーションを今でも実行できます。`cho add` は、その旨のメッセージを出して拒否します。現在のワークスペースは、`workspaces` を持つ名前付きのルート `package.json` で記述され、Deno、Node.js、Bun のすべてがこれを読み取ります。`cho add` を使う前に、このファイルを追加してください。
- 3.7 で作成した **Node.js または Bun のワークスペース**は、そのまま動作します。`workspaces` のリストには `apps/*` だけがあり、最初にライブラリを追加するときに `cho add` が `libs/*` を追加します。
- `cho.json` で **`type` のないプロジェクトエントリー**は、アプリケーションです。何も変更する必要はありません。
