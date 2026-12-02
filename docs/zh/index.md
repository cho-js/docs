---
layout: home
markdownStyles: false
pageClass: cho-home
title: chō
titleTemplate: 模块化应用，适用于每个运行时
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
    copyStatus.value = "已复制！";
  } catch {
    copyStatus.value = "请选中命令后复制。";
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
<a class="cho-badge" :href="withBase('/zh/guide/cloudflare-workers')"><b>新</b> 支持 Cloudflare Workers <span aria-hidden="true">↗</span></a>
<h1 id="hero-title">一个框架。<br><span class="cho-grad">每个运行时。</span></h1>
<p class="cho-lead">用 TypeScript 构建企业级应用。在 HTTP API、命令行工具和消息 worker 之间共享业务逻辑，模块边界清晰明确，依赖在启动时检查。</p>
<div class="cho-actions">
<a class="cho-btn primary" :href="withBase('/zh/guide/create-workspace')">开始使用 <span aria-hidden="true">→</span></a>
<a class="cho-btn" href="https://github.com/cho-js/cho" target="_blank" rel="noreferrer">在 GitHub 上查看 <span aria-hidden="true">↗</span></a>
</div>
<div class="cho-install-runtimes" role="group" aria-label="安装命令的运行时">
<button v-for="(item, index) in installs" :key="item.runtime" type="button" :aria-pressed="selected === index" @click="selected = index">{{ item.runtime }}</button>
</div>
<div class="cho-install">
<span aria-hidden="true">$</span><code>{{ installs[selected].command }}</code>
<button v-if="canCopy" type="button" class="cho-copy-install" aria-label="复制安装命令" @click="copyInstall">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>
</button>
<span class="cho-copy-status" role="status">{{ copyStatus }}</span>
</div>
<ul class="cho-principles"><li>标准装饰器</li><li>无反射</li><li>带类型检查的 DI</li></ul>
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
<p class="cho-preview-note"><span aria-hidden="true">↳</span> 一个文件。一个真正的应用。运行时由你选择。</p>
</div>
</div>
</section>

<section class="cho-runs" aria-label="支持的运行时">
<div class="cho-wrap">
<p>在<strong>你的运行时</strong>上<br>运行自如。</p>
<ul>
<li><span class="cho-logo"><img :src="withBase('/runtimes/deno.svg')" alt=""></span>Deno</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/node.svg')" alt=""></span>Node.js</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/bun.svg')" alt=""></span>Bun</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/cloudflare-workers.svg')" alt=""></span>Cloudflare Workers</li>
</ul>
</div>
</section>
</div>

<nav class="cho-section-nav" aria-label="探索 chō">
<div class="cho-wrap"><span>框架概览</span><a href="#one-shape">一种结构</a><a href="#portable">可移植</a><a href="#type-safe">类型安全</a><a href="#batteries-included">开箱即用 <span aria-hidden="true">↓</span></a></div>
</nav>

<section id="one-shape" class="cho-sec tint">
<div class="cho-wrap cho-split">
<div class="cho-copy" data-r="left">
<span class="cho-eyebrow">01 · 一种结构</span>
<h2>学会这个模式。<br><span class="cho-grad">构建你的应用。</span></h2>
<p>HTTP、命令和消息应用使用相同的模块和依赖注入模型。每个入口有自己的处理函数装饰器和输入类型。</p>
<div class="cho-packages">
<a :href="withBase('/zh/web/')"><span class="cho-package-icon" aria-hidden="true">↗</span><span><b>HTTP 应用</b><code>@chojs/web</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
<a :href="withBase('/zh/command/')"><span class="cho-package-icon" aria-hidden="true">&gt;_</span><span><b>命令行工具</b><code>@chojs/command</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
<a :href="withBase('/zh/message/')"><span class="cho-package-icon" aria-hidden="true">⇄</span><span><b>消息消费者</b><code>@chojs/message</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
</div>
<a class="cho-more" :href="withBase('/zh/guide/introduction')">chō 的组织方式 <span>→</span></a>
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
<span class="cho-eyebrow">02 · 可移植</span>
<h2>你的应用。<br><span class="cho-grad">你的技术栈。</span></h2>
<p>chō 在四个运行时上测试 HTTP 应用：Deno、Node.js、Bun 和 Cloudflare Workers。一个专门的 CI 任务在 <code>workerd</code> 中运行 Workers 测试，包括使用绑定和后台任务的请求。</p>
<ul class="cho-ticks">
<li>内置路由器，基于标准的 <code>URLPattern</code>。</li>
<li>在全部四个运行时上使用 Hono，或在 Node.js 上使用 Fastify。</li>
<li>在服务器进程中调用 <code>serve(app)</code>，或在 Workers 上导出 <code>fetch: app.handler</code>。</li>
</ul>
<a class="cho-more" :href="withBase('/zh/guide/runtimes')">运行时与适配器 <span>→</span></a>
</div>
<div class="cho-home-diagram" data-r="left">
<img :src="withBase('/diagrams/web-hosts.svg')" alt="ChoWeb 编译带装饰器的路由。内置路由器和 Hono 服务于 Deno、Node.js、Bun 和 Workers。Fastify 面向 Node.js 服务器。">
</div>
</div>
</section>

<section id="type-safe" class="cho-sec tint">
<div class="cho-wrap cho-split">
<div class="cho-copy" data-r="left">
<span class="cho-eyebrow">03 · 标准装饰器</span>
<h2>更少魔法。<br><span class="cho-grad">更多把握。</span></h2>
<p>chō 可以使用 TC39 装饰器，也可以使用 TypeScript 和 Bun 的旧版装饰器。依赖是声明出来的，而不是从生成的类型中猜出来的，编译器会对照构造函数检查它们。</p>
<ul class="cho-ticks">
<li>不需要 <code>reflect-metadata</code>，也不需要 <code>emitDecoratorMetadata</code>。</li>
<li>同一个应用，两种形式的装饰器都能用。</li>
<li>错误的依赖是编译错误，而不是启动时的意外。</li>
</ul>
<a class="cho-more" :href="withBase('/zh/guide/decorators')">装饰器 <span>→</span></a>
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
<p class="cho-note"><b>编译错误：</b><code>Broken</code> 的构造函数需要 <code>(Logger, number)</code>。</p>
</div>
</div>
</section>

<section class="cho-sec">
<div class="cho-wrap cho-split flip">
<div class="cho-copy" data-r="right">
<span class="cho-eyebrow">04 · 依赖注入</span>
<h2>发现装配错误。<br><span class="cho-grad">在第一个请求之前。</span></h2>
<p>整个模块图在创建应用时一次性校验并链接。缺失的提供者、循环导入或重复的路由，都不会等到第一个请求才暴露。</p>
<ul class="cho-ticks">
<li>工厂可以异步打开连接。注入器会等连接就绪，再把它传给使用方。</li>
<li>所有依赖它的内容都会等待，不需要编写 <code>onInit</code> 钩子。</li>
<li><code>close()</code> 按相反的顺序释放实例。</li>
</ul>
<a class="cho-more" :href="withBase('/zh/di/overview')">依赖注入 <span>→</span></a>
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
<img :src="withBase('/diagrams/provider-lifecycle.svg')" alt="注入器按依赖顺序创建 Config、Database、UserStore 和 UsersController。关闭时，它按相反的顺序访问已创建的值，并调用它们的释放函数。">
</div>
</div>
</div>
</section>

<section id="batteries-included" class="cho-sec tint">
<div class="cho-wrap">
<div class="cho-head" data-r>
<h2>测试并运行<br><span class="cho-grad">生产服务。</span></h2>
<p>在内存中测试处理函数，校验传入的数据，并用持久消费者在停机之后恢复事件处理。</p>
</div>
<div class="cho-bento">
<a class="wide" :href="withBase('/zh/web/middlewares')" data-r style="--d: 0"><small>@Middlewares · @Catch</small><h3>中间件和错误处理函数，每一层都可用</h3><p>可以放在模块、控制器或单个方法上。可以是函数，也可以是由注入器创建、带有自己依赖的类。</p></a>
<a class="wide" :href="withBase('/zh/web/testing')" data-r style="--d: 1"><small>app.handler(new Request(…))</small><h3>测试不需要服务器，也不需要消息代理</h3><p>一个请求就是一次函数调用，一条消息也是。用 <code>overrides</code> 注册一个工厂，让它为某个依赖令牌返回测试替身。</p></a>
<a :href="withBase('/zh/web/arguments')" data-r style="--d: 0"><small>@Args · validate()</small><h3>带类型的参数，经过校验</h3><p>声明处理函数从请求中读取什么。用 Zod、Valibot 或 ArkType 等 Standard Schema 库校验并转换输入。</p></a>
<a :href="withBase('/zh/web/sse')" data-r style="--d: 1"><small>@Sse</small><h3>服务器发送事件</h3><p>处理函数是一个异步生成器。每个 <code>yield</code> 是一个事件，客户端离开时循环结束。</p></a>
<a :href="withBase('/zh/command/')" data-r style="--d: 2"><small>@Main · @Action</small><h3>自带说明的命令行</h3><p><code>--help</code> 根据每个命令声明的标志生成。<code>run()</code> 返回退出码。</p></a>
<a :href="withBase('/zh/message/jetstream')" data-r style="--d: 0"><small>NATS JetStream</small><h3>停机之后恢复事件处理</h3><p>持久消费者接着处理已存储的事件，重试失败的投递，并可以把重试耗尽的消息发送到死信流。</p></a>
<a :href="withBase('/zh/message/with-web')" data-r style="--d: 1"><small>ChoMessage.from(web.injector)</small><h3>HTTP 和消息，共用一组实例</h3><p>同一个进程的请求和消息，共用一个数据库连接池、一个缓存。</p></a>
<a :href="withBase('/zh/message/kafka')" data-r style="--d: 2"><small>Apache Kafka</small><h3>在三个运行时上消费 Kafka 事件</h3><p>在 Node.js、Deno 或 Bun 上运行同一个消费者。针对消息代理的测试覆盖偏移量提交、重试和分区顺序。</p></a>
</div>
</div>
</section>

<section class="cho-end">
<div class="cho-wrap">
<img :src="withBase('/cho.svg')" alt="" width="64" height="64" data-r="zoom">
<span class="cho-eyebrow" data-r>更少配置。更多构建。</span>
<h2 data-r style="--d: 1">你的下一个应用<br>从<span class="cho-grad">一个包</span>开始。</h2>
<p data-r style="--d: 2">从单个文件开始。逐步扩展为模块。把它带到适合你的运行时上。</p>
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
<a class="cho-btn primary" :href="withBase('/zh/guide/getting-started')">开始使用 <span>→</span></a>
<a class="cho-btn" :href="withBase('/zh/web/')">Web</a>
<a class="cho-btn" :href="withBase('/zh/command/')">命令</a>
<a class="cho-btn" :href="withBase('/zh/message/')">消息</a>
</div>
</div>
</section>

</div>
