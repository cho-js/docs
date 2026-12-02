---
layout: home
markdownStyles: false
pageClass: cho-home
title: chō
titleTemplate: あらゆるランタイムで動くモジュラーアプリケーション
---

<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { withBase } from "vitepress";

// The same package, with the command of each runtime.
const installs = [
  { runtime: "Deno", command: "deno add jsr:@chojs/web" },
  { runtime: "Node.js", command: "npx jsr add @chojs/web" },
  { runtime: "Bun", command: "bunx jsr add @chojs/web" },
];
const selected = ref(0);
const copyStatus = ref("");
const canCopy = ref(false);
let observer;
let copyTimer;

async function copyInstall() {
  clearTimeout(copyTimer);
  try {
    await navigator.clipboard.writeText(installs[selected.value].command);
    copyStatus.value = "コピーしました";
  } catch {
    copyStatus.value = "コマンドを選択してコピーしてください。";
  }
  copyTimer = setTimeout(() => { copyStatus.value = ""; }, 3000);
}

onMounted(() => {
  canCopy.value = !!navigator.clipboard?.writeText;
  const page = document.querySelector(".cho-page");
  if (!page || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  // Content stays visible without JavaScript or when reduced motion is requested.
  if ("IntersectionObserver" in window) {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.08 });
    page.classList.add("cho-reveal");
    page.querySelectorAll("[data-r]").forEach((el) => observer.observe(el));
  }
});

onUnmounted(() => {
  observer?.disconnect();
  clearTimeout(copyTimer);
});
</script>

<div class="cho-page">
<div class="cho-progress" aria-hidden="true"></div>

<div class="cho-first">
<section class="cho-hero" aria-labelledby="hero-title">
<div class="cho-wrap cho-hero-grid">
<div class="cho-hero-copy">
<a class="cho-badge" :href="withBase('/ja/guide/cloudflare-workers')"><b>新着</b> Cloudflare Workers に対応 <span aria-hidden="true">↗</span></a>
<h1 id="hero-title">1 つのフレームワーク。<br><span class="cho-grad">あらゆるランタイム。</span></h1>
<p class="cho-lead">TypeScript でエンタープライズアプリケーションを構築できます。明示的なモジュール境界と起動時の依存関係チェックにより、HTTP API、コマンドラインツール、メッセージワーカーの間でビジネスロジックを共有できます。</p>
<div class="cho-actions">
<a class="cho-btn primary" :href="withBase('/ja/guide/create-workspace')">はじめる <span aria-hidden="true">→</span></a>
<a class="cho-btn" href="https://github.com/cho-js/cho" target="_blank" rel="noreferrer">GitHub で見る <span aria-hidden="true">↗</span></a>
</div>
<div class="cho-install-runtimes" role="group" aria-label="インストールコマンドのランタイム">
<button v-for="(item, index) in installs" :key="item.runtime" type="button" :aria-pressed="selected === index" @click="selected = index">{{ item.runtime }}</button>
</div>
<div class="cho-install">
<span aria-hidden="true">$</span><code>{{ installs[selected].command }}</code>
<button v-if="canCopy" type="button" class="cho-copy-install" aria-label="インストールコマンドをコピー" @click="copyInstall">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>
</button>
<span class="cho-copy-status" role="status">{{ copyStatus }}</span>
</div>
<ul class="cho-principles"><li>標準デコレーター</li><li>リフレクションなし</li><li>型チェックされる DI</li></ul>
</div>
<div class="cho-preview">
<div class="cho-preview-mark" aria-hidden="true"><img :src="withBase('/cho.svg')" alt="" width="72" height="72"></div>
<div class="cho-editor">
<div class="cho-editor-bar"><span><i aria-hidden="true"></i> main.ts</span><span>TypeScript</span></div>
<div class="cho-code vp-doc">

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Controller()
class HelloController {
  @Get("")
  hello() {
    return { message: "Hello, world!" };
  }
}

@Module({ controllers: [HelloController] })
class App {}

const app = await ChoWeb.create(App);
await serve(app, { port: 3000 });
```

</div>
<div class="cho-response"><div><span class="cho-response-method">GET</span><code>localhost:3000/</code><span class="cho-response-status">200 OK</span></div><code>{ "message": "Hello, world!" }</code></div>
</div>
<p class="cho-preview-note"><span aria-hidden="true">↳</span> 1 つのファイル。本物のアプリケーション。ランタイムは自由に選べます。</p>
</div>
</div>
</section>

<section class="cho-runs" aria-label="対応ランタイム">
<div class="cho-wrap">
<p>お使いの<br> <strong>ランタイムで動きます。</strong></p>
<ul>
<li><span class="cho-logo"><img :src="withBase('/runtimes/deno.svg')" alt=""></span>Deno</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/node.svg')" alt=""></span>Node.js</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/bun.svg')" alt=""></span>Bun</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/cloudflare-workers.svg')" alt=""></span>Cloudflare Workers</li>
</ul>
</div>
</section>
</div>

<nav class="cho-section-nav" aria-label="chō を見てまわる">
<div class="cho-wrap"><span>フレームワークの概要</span><a href="#one-shape">1 つの形</a><a href="#portable">ポータブル</a><a href="#type-safe">型安全</a><a href="#batteries-included">標準で付属 <span aria-hidden="true">↓</span></a></div>
</nav>

<section id="one-shape" class="cho-sec tint">
<div class="cho-wrap cho-split">
<div class="cho-copy" data-r="left">
<span class="cho-eyebrow">01 · 1 つの形</span>
<h2>パターンを学ぶ。<br><span class="cho-grad">作りたいものを作る。</span></h2>
<p>HTTP、コマンド、メッセージの各アプリケーションは、同じモジュールと依存性注入のモデルを使います。各エントリーポイントには、それぞれのハンドラーデコレーターと入力の型があります。</p>
<div class="cho-packages">
<a :href="withBase('/ja/web/')"><span class="cho-package-icon" aria-hidden="true">↗</span><span><b>HTTP アプリケーション</b><code>@chojs/web</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
<a :href="withBase('/ja/command/')"><span class="cho-package-icon" aria-hidden="true">&gt;_</span><span><b>コマンドラインツール</b><code>@chojs/command</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
<a :href="withBase('/ja/message/')"><span class="cho-package-icon" aria-hidden="true">⇄</span><span><b>メッセージコンシューマー</b><code>@chojs/message</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
</div>
<a class="cho-more" :href="withBase('/ja/guide/introduction')">chō の構成 <span>→</span></a>
</div>
<div class="cho-code vp-doc" data-r="right" style="--d: 1">

::: code-group

```ts [HTTP]
import {
  ChoWeb,
  type ChoWebContext,
  Controller,
  Get,
  Injectable,
  Module,
} from "@chojs/web";

@Injectable()
class UserStore {
  find(id: string) {
    return { id, name: "Ada" };
  }
}

@Controller({ route: "users", dependencies: [UserStore] })
class UsersController {
  constructor(readonly store: UserStore) {}

  @Get(":id") // GET /users/42
  get(ctx: ChoWebContext) {
    return this.store.find(ctx.params.id!); // sent as JSON
  }
}

@Module({ providers: [UserStore], controllers: [UsersController] })
class App {}

const app = await ChoWeb.create(App);
```

```ts [Command line]
import process from "node:process";
import {
  Action,
  ChoCommand,
  type ChoCommandContext,
  Controller,
  Help,
  Module,
} from "@chojs/command";

@Controller()
class Greeter {
  @Help("Say hello")
  @Action("hello", { string: ["name"] })
  hello(ctx: ChoCommandContext) {
    console.log(`Hello, ${ctx.args.name ?? "world"}!`);
  }
}

@Module({ controllers: [Greeter] })
class App {}

const app = ChoCommand.create(App, { name: "greet" });
const code = await app.run(process.argv.slice(2)); // the exit code
```

```ts [Messages]
import {
  ChoMessage,
  Args, Value,
  Controller,
  Module,
  Subscribe,
} from "@chojs/message";

@Controller({ topic: "orders" })
class OrdersController {
  @Subscribe("created") // the topic orders.created
  @Args(Value<string>("id"))
  created(id: string) {
    console.log("Received order", id);
  }
}

@Module({ controllers: [OrdersController] })
class App {}

const app = await ChoMessage.create(App);
await app.handle("orders.created", { key: "42", value: '{"id":"42"}' });
await app.close();
```

:::

</div>
</div>
</section>

<section id="portable" class="cho-sec">
<div class="cho-wrap cho-split flip">
<div class="cho-copy" data-r="right">
<span class="cho-eyebrow">02 · ポータブル</span>
<h2>あなたのアプリケーション。<br><span class="cho-grad">あなたのスタック。</span></h2>
<p>chō は、Deno、Node.js、Bun、Cloudflare Workers の 4 つのランタイムで HTTP アプリケーションをテストしています。専用の CI ジョブが Workers のテストを <code>workerd</code> で実行し、バインディングやバックグラウンドタスクを使うリクエストも対象にしています。</p>
<ul class="cho-ticks">
<li>標準の <code>URLPattern</code> に基づくルーターが組み込まれています。</li>
<li>4 つのランタイムすべてで Hono を、Node.js では Fastify を使えます。</li>
<li>サーバープロセスでは <code>serve(app)</code> を呼び出し、Workers では <code>fetch: app.handler</code> をエクスポートします。</li>
</ul>
<a class="cho-more" :href="withBase('/ja/guide/runtimes')">ランタイムとアダプター <span>→</span></a>
</div>
<div class="cho-home-diagram" data-r="left">
<img :src="withBase('/diagrams/web-hosts.svg')" alt="ChoWeb はデコレーターで宣言されたルートをコンパイルします。組み込みのルーターと Hono は、Deno、Node.js、Bun、Workers に対応します。Fastify は Node.js サーバーを対象とします。">
</div>
</div>
</section>

<section id="type-safe" class="cho-sec tint">
<div class="cho-wrap cho-split">
<div class="cho-copy" data-r="left">
<span class="cho-eyebrow">03 · 標準デコレーター</span>
<h2>魔法は少なく。<br><span class="cho-grad">確信は大きく。</span></h2>
<p>chō は TC39 デコレーターでも、TypeScript と Bun のレガシーデコレーターでも動作します。依存関係は、出力された型から推測されるのではなく宣言され、コンパイラーがコンストラクターと照らし合わせてチェックします。</p>
<ul class="cho-ticks">
<li><code>reflect-metadata</code> も <code>emitDecoratorMetadata</code> も不要です。</li>
<li>どちらの形式のデコレーターでも、同じアプリケーションが動きます。</li>
<li>誤った依存関係はコンパイルエラーになり、起動時に驚かされることはありません。</li>
</ul>
<a class="cho-more" :href="withBase('/ja/guide/decorators')">デコレーター <span>→</span></a>
</div>
<div data-r="right" style="--d: 1">
<div class="cho-code vp-doc">

```ts
const PORT = token<number>("PORT");

@Injectable([Logger, PORT]) // in constructor order
class Server {
  constructor(logger: Logger, port: number) {}
}

@Injectable([PORT, Logger]) // [!code error]
class Broken {
  constructor(logger: Logger, port: number) {}
}
```

</div>
<p class="cho-note"><b>コンパイルエラー:</b> <code>Broken</code> のコンストラクターは <code>(Logger, number)</code> を要求します。</p>
</div>
</div>
</section>

<section class="cho-sec">
<div class="cho-wrap cho-split flip">
<div class="cho-copy" data-r="right">
<span class="cho-eyebrow">04 · 依存性注入</span>
<h2>配線の誤りを検出する。<br><span class="cho-grad">最初のリクエストの前に。</span></h2>
<p>モジュールグラフ全体は、アプリケーションの作成時に一度だけ検証され、リンクされます。プロバイダーの不足、循環インポート、ルートの重複が、最初のリクエストまで見過ごされることはありません。</p>
<ul class="cho-ticks">
<li>ファクトリーは接続を非同期に開くことができます。インジェクターは接続を待ってから、それを利用する側に渡します。</li>
<li>それに依存するものはすべて待機します。<code>onInit</code> フックを書く必要はありません。</li>
<li><code>close()</code> は、インスタンスを逆順に解放します。</li>
</ul>
<a class="cho-more" :href="withBase('/ja/di/overview')">依存性注入 <span>→</span></a>
</div>
<div>
<div class="cho-term" data-r="left" style="--d: 1">
<header><i></i><i></i><i></i><span>deno run main.ts</span></header>
<pre v-pre><span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="e">Error: Cannot resolve Database (argument #0) of UserStore
in module UsersModule. Provide it there or import a module
that exports it.</span>
<span class="d gap"># fixed, and run again</span>
<span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="e">Error: Duplicate route "GET /users/:id": declared by
UsersController.get and AdminController.find</span>
<span class="d gap"># fixed</span>
<span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="ok">listening on http://localhost:3000</span></pre>
</div>
<div class="cho-home-diagram" data-r="left" style="--d: 2">
<img :src="withBase('/diagrams/provider-lifecycle.svg')" alt="インジェクターは、Config、Database、UserStore、UsersController を依存関係の順に作成します。閉じるときは、作成された値を逆順にたどり、それぞれのディスポーザーを呼び出します。">
</div>
</div>
</div>
</section>

<section id="batteries-included" class="cho-sec tint">
<div class="cho-wrap">
<div class="cho-head" data-r>
<h2>本番サービスの<br><span class="cho-grad">テストと運用。</span></h2>
<p>ハンドラーをメモリ内でテストし、受信データをバリデーションし、永続コンシューマーで停止後のイベント処理を再開できます。</p>
</div>
<div class="cho-bento">
<a class="wide" :href="withBase('/ja/web/middlewares')" data-r style="--d: 0"><small>@Middlewares · @Catch</small><h3>あらゆるレベルで使えるミドルウェアとエラーハンドラー</h3><p>モジュール、コントローラー、または 1 つのメソッドに指定できます。関数として、あるいは独自の依存関係を持ち、インジェクターが作成するクラスとして書けます。</p></a>
<a class="wide" :href="withBase('/ja/web/testing')" data-r style="--d: 1"><small>app.handler(new Request(…))</small><h3>サーバーもブローカーも不要なテスト</h3><p>リクエストは関数呼び出しであり、メッセージも同じです。<code>overrides</code> を使うと、依存関係のトークンに対してテストダブルを返すファクトリーを登録できます。</p></a>
<a :href="withBase('/ja/web/arguments')" data-r style="--d: 0"><small>@Args · validate()</small><h3>型付きでバリデーション済みの引数</h3><p>ハンドラーがリクエストから読み取るものを宣言します。Zod、Valibot、ArkType などの Standard Schema ライブラリで、入力をバリデーションし、変換します。</p></a>
<a :href="withBase('/ja/web/sse')" data-r style="--d: 1"><small>@Sse</small><h3>サーバー送信イベント</h3><p>ハンドラーは非同期ジェネレーターです。<code>yield</code> のたびにイベントが 1 つ送られ、クライアントが切断するとループが終了します。</p></a>
<a :href="withBase('/ja/command/')" data-r style="--d: 2"><small>@Main · @Action</small><h3>自らを説明するコマンドライン</h3><p><code>--help</code> は、各コマンドが宣言するフラグから生成されます。<code>run()</code> は終了コードを返します。</p></a>
<a :href="withBase('/ja/message/jetstream')" data-r style="--d: 0"><small>NATS JetStream</small><h3>停止後にイベント処理を再開する</h3><p>永続コンシューマーは、保存されたイベントを受け取り、失敗した配信をリトライし、リトライを使い切ったメッセージをデッドレターストリームに送ることができます。</p></a>
<a :href="withBase('/ja/message/with-web')" data-r style="--d: 1"><small>ChoMessage.from(web.injector)</small><h3>HTTP とメッセージで、1 組のインスタンス</h3><p>同じプロセスのリクエストとメッセージのために、データベースプールは 1 つ、キャッシュも 1 つです。</p></a>
<a :href="withBase('/ja/message/kafka')" data-r style="--d: 2"><small>Apache Kafka</small><h3>3 つのランタイムで Kafka のイベントを消費する</h3><p>同じコンシューマーを Node.js、Deno、Bun で実行できます。ブローカーを使ったテストが、オフセットのコミット、リトライ、パーティション内の順序を検証しています。</p></a>
</div>
</div>
</section>

<section class="cho-end">
<div class="cho-wrap">
<img :src="withBase('/cho.svg')" alt="" width="64" height="64" data-r="zoom">
<span class="cho-eyebrow" data-r>セットアップは少なく。作る時間は多く。</span>
<h2 data-r style="--d: 1">次のアプリケーションは<br><span class="cho-grad">1 つのパッケージ</span>から始まります。</h2>
<p data-r style="--d: 2">1 つのファイルから始めます。モジュールへと育てます。自分に合ったランタイムへ持っていけます。</p>
<div class="cho-code vp-doc" data-r style="--d: 3">

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
```

```sh [Node.js]
npx jsr add @chojs/web
```

```sh [Bun]
bunx jsr add @chojs/web
```

:::

</div>
<div class="cho-actions" data-r style="--d: 4">
<a class="cho-btn primary" :href="withBase('/ja/guide/getting-started')">はじめる <span>→</span></a>
<a class="cho-btn" :href="withBase('/ja/web/')">Web</a>
<a class="cho-btn" :href="withBase('/ja/command/')">Command</a>
<a class="cho-btn" :href="withBase('/ja/message/')">Message</a>
</div>
</div>
</section>

</div>
