---
layout: home
markdownStyles: false
pageClass: cho-home
title: chō
titleTemplate: تطبيقات معيارية، على كل بيئة تشغيل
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
    copyStatus.value = "تم النسخ!";
  } catch {
    copyStatus.value = "حدّد الأمر لنسخه.";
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
<a class="cho-badge" :href="withBase('/ar/guide/cloudflare-workers')"><b>جديد</b> دعم Cloudflare Workers <span aria-hidden="true">↗</span></a>
<h1 id="hero-title">إطار عمل واحد. <br><span class="cho-grad">كل بيئة تشغيل.</span></h1>
<p class="cho-lead">ابنِ تطبيقات المؤسسات بلغة TypeScript. شارك منطق الأعمال بين واجهات HTTP API وأدوات سطر الأوامر وعمّال الرسائل، مع حدود صريحة بين الوحدات وفحص للتبعيات عند بدء التشغيل.</p>
<div class="cho-actions">
<a class="cho-btn primary" :href="withBase('/ar/guide/create-workspace')">ابدأ <span aria-hidden="true">→</span></a>
<a class="cho-btn" href="https://github.com/cho-js/cho" target="_blank" rel="noreferrer">اعرضه على GitHub <span aria-hidden="true">↗</span></a>
</div>
<div class="cho-install-runtimes" role="group" aria-label="بيئة تشغيل أمر التثبيت">
<button v-for="(item, index) in installs" :key="item.runtime" type="button" :aria-pressed="selected === index" @click="selected = index">{{ item.runtime }}</button>
</div>
<div class="cho-install">
<span aria-hidden="true">$</span><code>{{ installs[selected].command }}</code>
<button v-if="canCopy" type="button" class="cho-copy-install" aria-label="انسخ أمر التثبيت" @click="copyInstall">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/></svg>
</button>
<span class="cho-copy-status" role="status">{{ copyStatus }}</span>
</div>
<ul class="cho-principles"><li>مزخرفات (decorators) قياسية</li><li>دون انعكاس (reflection)</li><li>حقن تبعيات مفحوص الأنواع</li></ul>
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
<p class="cho-preview-note"><span aria-hidden="true">↳</span> ملف واحد. تطبيق حقيقي. وبيئة التشغيل التي تختارها.</p>
</div>
</div>
</section>

<section class="cho-runs" aria-label="بيئات التشغيل المدعومة">
<div class="cho-wrap">
<p>في موطنه على <br> <strong>بيئة تشغيلك.</strong></p>
<ul>
<li><span class="cho-logo"><img :src="withBase('/runtimes/deno.svg')" alt=""></span>Deno</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/node.svg')" alt=""></span>Node.js</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/bun.svg')" alt=""></span>Bun</li>
<li><span class="cho-logo"><img :src="withBase('/runtimes/cloudflare-workers.svg')" alt=""></span>Cloudflare Workers</li>
</ul>
</div>
</section>
</div>

<nav class="cho-section-nav" aria-label="استكشف chō">
<div class="cho-wrap"><span>نظرة عامة على إطار العمل</span><a href="#one-shape">شكل واحد</a><a href="#portable">محمول</a><a href="#type-safe">آمن الأنواع</a><a href="#batteries-included">ما في العلبة <span aria-hidden="true">↓</span></a></div>
</nav>

<section id="one-shape" class="cho-sec tint">
<div class="cho-wrap cho-split">
<div class="cho-copy" data-r="left">
<span class="cho-eyebrow">01 · شكل واحد</span>
<h2>تعلّم النمط. <br><span class="cho-grad">وابنِ ما تريد.</span></h2>
<p>تطبيقات HTTP والأوامر والرسائل تستخدم النموذج نفسه للوحدات وحقن التبعيات. لكل نقطة دخول مزخرفات المعالجات وأنواع المُدخلات الخاصة بها.</p>
<div class="cho-packages">
<a :href="withBase('/ar/web/')"><span class="cho-package-icon" aria-hidden="true">↗</span><span><b>تطبيقات HTTP</b><code>@chojs/web</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
<a :href="withBase('/ar/command/')"><span class="cho-package-icon" aria-hidden="true">&gt;_</span><span><b>أدوات سطر الأوامر</b><code>@chojs/command</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
<a :href="withBase('/ar/message/')"><span class="cho-package-icon" aria-hidden="true">⇄</span><span><b>مستهلكو الرسائل</b><code>@chojs/message</code></span><span class="cho-package-arrow" aria-hidden="true">→</span></a>
</div>
<a class="cho-more" :href="withBase('/ar/guide/introduction')">كيف يُنظَّم chō <span>→</span></a>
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
<span class="cho-eyebrow">02 · محمول</span>
<h2>تطبيقك. <br><span class="cho-grad">وتقنياتك.</span></h2>
<p>يختبر chō تطبيقات HTTP على أربع بيئات تشغيل: Deno وNode.js وBun وCloudflare Workers. مهمة CI مخصصة تشغّل اختبارات Workers في <code>workerd</code>، ومنها طلبات تستخدم الارتباطات (bindings) ومهام الخلفية.</p>
<ul class="cho-ticks">
<li>فيه موجّه مدمج، مبني على <code>URLPattern</code> القياسي.</li>
<li>استخدم Hono على بيئات التشغيل الأربع أو Fastify على Node.js.</li>
<li>استدعِ <code>serve(app)</code> في عملية خادم أو صدّر <code>fetch: app.handler</code> على Workers.</li>
</ul>
<a class="cho-more" :href="withBase('/ar/guide/runtimes')">بيئات التشغيل والمحوّلات <span>→</span></a>
</div>
<div class="cho-home-diagram" data-r="left">
<img :src="withBase('/diagrams/web-hosts.svg')" alt="يصرّف ChoWeb المسارات المزخرفة. الموجّه المدمج وHono يخدمان Deno وNode.js وBun وWorkers. Fastify يستهدف خادم Node.js.">
</div>
</div>
</section>

<section id="type-safe" class="cho-sec tint">
<div class="cho-wrap cho-split">
<div class="cho-copy" data-r="left">
<span class="cho-eyebrow">03 · مزخرفات قياسية</span>
<h2>سحر أقل. <br><span class="cho-grad">ثقة أكبر.</span></h2>
<p>يعمل chō بمزخرفات TC39، وبالمزخرفات القديمة في TypeScript وBun. التبعيات يُصرَّح بها، ولا تُخمَّن من الأنواع المُصدَرة، والمصرّف يفحصها مقابل المُنشئ.</p>
<ul class="cho-ticks">
<li>لا <code>reflect-metadata</code> ولا <code>emitDecoratorMetadata</code>.</li>
<li>التطبيق نفسه بشكلَي المزخرفات كليهما.</li>
<li>التبعية الخاطئة خطأ تصريف، لا مفاجأة عند بدء التشغيل.</li>
</ul>
<a class="cho-more" :href="withBase('/ar/guide/decorators')">المزخرفات <span>→</span></a>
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
<p class="cho-note"><b>خطأ تصريف:</b> مُنشئ <code>Broken</code> ينتظر <code>(Logger, number)</code>.</p>
</div>
</div>
</section>

<section class="cho-sec">
<div class="cho-wrap cho-split flip">
<div class="cho-copy" data-r="right">
<span class="cho-eyebrow">04 · حقن التبعيات</span>
<h2>اكتشف أخطاء الربط. <br><span class="cho-grad">قبل أول طلب.</span></h2>
<p>يُتحقَّق من مخطط الوحدات كله ويُربط مرة واحدة، عند إنشاء التطبيق. المزوّد المفقود أو الاستيراد الدائري أو المسار المكرر لا ينتظر أول طلب أبدًا.</p>
<ul class="cho-ticks">
<li>يمكن لدالة مصنع أن تفتح اتصالًا بشكل غير متزامن. ينتظر الحاقن الاتصال قبل تمريره إلى من يستخدمه.</li>
<li>كل ما يعتمد عليه ينتظر، دون خطّاف <code>onInit</code> تكتبه.</li>
<li><code>close()</code> يحرّر النسخ بالترتيب العكسي.</li>
</ul>
<a class="cho-more" :href="withBase('/ar/di/overview')">حقن التبعيات <span>→</span></a>
</div>
<div>
<div class="cho-term" data-r="left" style="--d: 1">
<header><i></i><i></i><i></i><span>deno run main.ts</span></header>
<pre v-pre><span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="e">Error: Cannot resolve Database (argument #0) of UserStore
in module UsersModule. Provide it there or import a module
that exports it.</span>
<span class="d gap"># أُصلح الخطأ، ثم أُعيد التشغيل</span>
<span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="e">Error: Duplicate route "GET /users/:id": declared by
UsersController.get and AdminController.find</span>
<span class="d gap"># أُصلح الخطأ</span>
<span class="p">$</span> deno run --allow-net --allow-env main.ts
<span class="ok">listening on http://localhost:3000</span></pre>
</div>
<div class="cho-home-diagram" data-r="left" style="--d: 2">
<img :src="withBase('/diagrams/provider-lifecycle.svg')" alt="ينشئ الحاقن Config وDatabase وUserStore وUsersController بترتيب التبعيات. عند الإغلاق يمرّ على القيم المنشأة بالترتيب العكسي ويستدعي دوال تحريرها.">
</div>
</div>
</div>
</section>

<section id="batteries-included" class="cho-sec tint">
<div class="cho-wrap">
<div class="cho-head" data-r>
<h2>اختبار وتشغيل <br><span class="cho-grad">خدمات الإنتاج.</span></h2>
<p>اختبر المعالجات في الذاكرة، وتحقق من البيانات الواردة واستأنف معالجة الأحداث بعد التوقف بمستهلك دائم.</p>
</div>
<div class="cho-bento">
<a class="wide" :href="withBase('/ar/web/middlewares')" data-r style="--d: 0"><small>@Middlewares · @Catch</small><h3>برمجيات وسيطة (middleware) ومعالجات أخطاء، على كل مستوى</h3><p>على وحدة أو متحكّم أو تابع واحد. على شكل دالة، أو صنف ينشئه الحاقن، بتبعياته الخاصة.</p></a>
<a class="wide" :href="withBase('/ar/web/testing')" data-r style="--d: 1"><small>app.handler(new Request(…))</small><h3>اختبارات دون خادم ودون وسيط رسائل</h3><p>الطلب استدعاء دالة، والرسالة كذلك. استخدم <code>overrides</code> لتسجيل دالة مصنع تعيد بديلًا اختباريًا لرمز (token) تبعية.</p></a>
<a :href="withBase('/ar/web/arguments')" data-r style="--d: 0"><small>@Args · validate()</small><h3>وسائط مضبوطة الأنواع ومتحقَّق منها</h3><p>صرّح بما يقرؤه المعالج من الطلب. تحقق من المُدخلات وحوّلها بمكتبات Standard Schema مثل Zod أو Valibot أو ArkType.</p></a>
<a :href="withBase('/ar/web/sse')" data-r style="--d: 1"><small>@Sse</small><h3>أحداث يرسلها الخادم</h3><p>المعالج مولّد غير متزامن. كل <code>yield</code> حدث، والعميل الذي يغادر ينهي الحلقة.</p></a>
<a :href="withBase('/ar/command/')" data-r style="--d: 2"><small>@Main · @Action</small><h3>أسطر أوامر تشرح نفسها</h3><p><code>--help</code> يُولَّد من الخيارات (flags) التي يصرّح بها كل أمر. <code>run()</code> يعيد رمز الخروج.</p></a>
<a :href="withBase('/ar/message/jetstream')" data-r style="--d: 0"><small>NATS JetStream</small><h3>استئناف معالجة الأحداث بعد التوقف</h3><p>المستهلك الدائم يلتقط الأحداث المخزَّنة، ويعيد محاولة عمليات التسليم الفاشلة ويمكنه إرسال الرسائل التي استنفدت محاولاتها إلى دفق (stream) للرسائل الميتة (dead letter).</p></a>
<a :href="withBase('/ar/message/with-web')" data-r style="--d: 1"><small>ChoMessage.from(web.injector)</small><h3>HTTP والرسائل، بمجموعة نسخ واحدة</h3><p>مجمّع واحد لاتصالات قاعدة البيانات، وذاكرة مؤقتة واحدة، لطلبات العملية نفسها ورسائلها.</p></a>
<a :href="withBase('/ar/message/kafka')" data-r style="--d: 2"><small>Apache Kafka</small><h3>استهلاك أحداث Kafka على ثلاث بيئات تشغيل</h3><p>شغّل المستهلك نفسه على Node.js أو Deno أو Bun. اختبارات وسيط الرسائل تغطي تثبيت الإزاحات (offsets) وإعادة المحاولة وترتيب الأقسام (partitions).</p></a>
</div>
</div>
</section>

<section class="cho-end">
<div class="cho-wrap">
<img :src="withBase('/cho.svg')" alt="" width="64" height="64" data-r="zoom">
<span class="cho-eyebrow" data-r>إعداد أقل. بناء أكثر.</span>
<h2 data-r style="--d: 1">تطبيقك القادم <br>يبدأ <span class="cho-grad">بحزمة واحدة.</span></h2>
<p data-r style="--d: 2">ابدأ بملف واحد. ثم توسّع إلى وحدات. وانقله إلى بيئة التشغيل التي تناسبك.</p>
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
<a class="cho-btn primary" :href="withBase('/ar/guide/getting-started')">ابدأ <span>→</span></a>
<a class="cho-btn" :href="withBase('/ar/web/')">الويب</a>
<a class="cho-btn" :href="withBase('/ar/command/')">الأوامر</a>
<a class="cho-btn" :href="withBase('/ar/message/')">الرسائل</a>
</div>
</div>
</section>

</div>
