---
description: "chō がプレフィックス、モジュールのトピック、コントローラーのトピック、@Subscribe の引数を 1 つの厳密なトピックに結合する方法と、誤った名前で発生するエラー。"
---

# トピックに名前を付ける

トピックは、大文字と小文字を区別する厳密な名前です。プロデューサーとコンシューマーが、それぞれ独立に合意できる名前を選びます。たとえば、完全なトピック `prod.library.books.received` は、省略可能な 4 つの部分から組み立てられます。

| 部分 | 宣言する場所 | 例 |
| --- | --- | --- |
| デプロイの名前空間 | `ChoMessage.create` または `from` のオプション `prefix` | `prod` |
| フィーチャーの名前空間 | 宣言するモジュールの `topic` | `library` |
| コントローラーの名前空間 | コントローラーの `topic` | `books` |
| イベント | `@Subscribe` の引数 | `received` |

chō は、空でない部分をドットで結合します。フィーチャーをインポートするモジュールは、そのフィーチャーのサブスクリプションに名前空間を追加しません。`@Subscribe("")` は、最終的なトピックに少なくとも 1 つのセグメントがあれば、周囲の部分を引き継ぎます。

## 完全なトピックを確認する {#see-the-complete-topic}

[クイックスタート](/ja/message/quick-start)のプロジェクトのように `@chojs/message` があるプロジェクトで、このファイルを `topics.ts` として保存します。4 つの部分を宣言し、それらを合わせた結果を出力します。

<<< @/examples/message/topics.ts

::: code-group

```sh [Deno]
deno run --allow-env topics.ts
```

```sh [Node.js]
npx tsx topics.ts
```

```sh [Bun]
bun run topics.ts
```

:::

```text
prod.library.books.received -> Inventory.receive
Received 9780140268867 on prod.library.books.received
```

`app.routes` は、すべての完全なトピックを、そのハンドラーの名前とともに列挙します。`app.handle` とプロデューサーには、この完全なトピックを使います。`ctx.topic` から、ハンドラーにも同じ名前が見えていることがわかります。配信のキーは、本や入荷を識別できます。メソッドの選択には関与しません。トピックをモジュールやミドルウェアとともに示す表については、[メッセージのサブスクリプションを調べる](/ja/message/graph) を参照してください。

## プロデューサーのコントラクトを確認する {#check-the-producer-s-contract}

[メッセージコントラクト](/ja/message/contracts)は、デプロイのプレフィックスを付ける前の、アプリケーションのトピック全体を指定します。たとえば、`library.books.received` のコントラクトは、モジュール `library` とコントローラー `books` の下で処理できます。`prefix: "prod"` で構成されたクライアントとサーバーは、`prod.library.books.received` を宛先にします。モジュールまたはコントローラーのトピックがコントラクトのトピックの先頭部分でない場合、`ChoMessage.create` は `CHO_MESSAGE_INVALID_TOPIC` で拒否されます。

## 宣言のエラーを解決する {#resolve-declaration-errors}

セグメントに使えるのは、ASCII の英字、数字、アンダースコア、ハイフンです。セグメントの間にはドットを使います。空のセグメント、先頭または末尾のドット、ワイルドカード、パラメーターは無効です。ルールに反する名前は [`CHO_MESSAGE_INVALID_TOPIC`](/ja/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC) を発生させます。`@Subscribe` はクラスの定義時にこれをスローし、`ChoMessage.create` はプレフィックス、モジュール、コントローラーについてこれで拒否されます。

chō は、完全に組み立てられたトピック 1 つにつき、1 つのハンドラーを受け付けます。同じトピックに 2 つのハンドラーがあると、`ChoMessage.create` は [`CHO_MESSAGE_DUPLICATE_TOPIC`](/ja/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC) で拒否されます。多くの場合、コントローラーが 2 つのモジュールで登録されているか、2 つのフィーチャーが同じプレフィックスを指定しています。

複数の独立したシステムが同じイベントを必要とする場合は、それぞれのブローカーのサブスクリプションまたはコンシューマーグループを構成します。その場合も、1 つのアプリケーション内の chō のルートテーブルは、各トピックを 1 つのメソッドに対応付けます。

## 試してみる: 2 つのエラーを読む {#try-it-read-the-two-errors}

`topics.ts` で、`Inventory` に 2 つ目のメソッドを追加し、ファイルをもう一度実行します。

```ts
  @Subscribe("received")
  again() {}
```

作成は、配信が行われる前に、`CHO_MESSAGE_DUPLICATE_TOPIC` のメッセージで停止します。

```text
Duplicate topic "prod.library.books.received": declared by Inventory.receive and Inventory.again
```

このメソッドを削除し、プレフィックスを `"prod.*"` に変更します。`CHO_MESSAGE_INVALID_TOPIC` のメッセージは、誤っている部分を示します。

```text
Invalid topic "prod.*" of the global prefix: "*" has a "*": wildcards are not part of the topic syntax
```

メッセージの文言は、リリースの間で変わることがあります。[アプリケーションの失敗を診断する](/ja/reference/errors) が示すように、`isChoError` で `code` を照合してください。
