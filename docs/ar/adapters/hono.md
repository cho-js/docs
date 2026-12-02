---
description: "سجّل مسارات تطبيق ويب chō على Hono عبر HonoLinker، واستخدم البرمجيات الوسيطة لـ Hono، وصِل إلى سياق Hono من معالج."
---

# تخديم مسارات chō عبر Hono

[`HonoLinker`](/api/vendor-hono#symbol-HonoLinker) يسجّل المسارات المصرَّفة لتطبيق chō على تطبيق [Hono](https://hono.dev). `@chojs/vendor-hono` هو **المحوّل**: الحزمة التي توفّر هذا الرابط (linker). بعدها يتولّى Hono المطابقة، وتكسب المتحكّمات البرمجيات الوسيطة (middleware) لـ Hono وسياقه الأصلي. أما المعالجات والبرمجيات الوسيطة ومعالجات الأخطاء وتحويل الاستجابة فتبقى تابعة لـ chō، ولذلك تعمل متحكّمات [تقديم كتاب بصيغة JSON](/ar/web/quick-start) دون تغيير.

## التثبيت والتشغيل {#install-and-run}

يعتمد هذا القسم على ملف `app.ts` من [تقديم كتاب بصيغة JSON](/ar/web/quick-start). أضف المحوّل:

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-hono
```

```sh [Node.js]
npx jsr add @chojs/vendor-hono
```

```sh [Bun]
bunx jsr add @chojs/vendor-hono
```

:::

المحوّل يجلب Hono معه. الملف الذي يستورد من `hono` نفسه، كما تفعل الأمثلة اللاحقة في هذه الصفحة، يحتاج إلى Hono ضمن تبعيات المشروع نفسه:

::: code-group

```sh [Deno]
deno add npm:hono
```

```sh [Node.js]
npm install hono
```

```sh [Bun]
bun add hono
```

:::

استبدل بمحتوى `main.ts` ما يلي:

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library on Hono, http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

يستلم المتحكّم معامل المسار كما كان. `app.linked.instance` هو تطبيق Hono. الرابط يخدم تطبيقًا واحدًا: أنشئ `HonoLinker` جديدًا لكل `ChoWeb.create`.

## استخدام البرمجيات الوسيطة لـ Hono {#using-hono-middlewares}

البرمجيات الوسيطة لـ Hono (`cors()` و`basicAuth()` و`etag()` وغيرها) مكتوبة لسياق Hono. ولها موضعان.

- **على كل طلب، بما في ذلك غير المطابق.** أضف البرمجية الوسيطة إلى تطبيق Hono وأعطِ ذلك التطبيق للرابط. تُسجَّل المسارات بعدها، فتغلّف كلًّا منها، وتجيب أيضًا عمّا لا يطابقه أي مسار، مثل طلب CORS التمهيدي (preflight). وتطبيق Hono نفسه يأخذ معالج `notFound` الخاص بك.
- **على وحدة ميزة أو متحكّم أو دالة واحدة.** غلّف البرمجية الوسيطة بـ [`fromHono`](/api/vendor-hono#symbol-fromHono) ومرّر النتيجة إلى [`@Middlewares`](/api/web#symbol-Middlewares). تعمل في ذلك الموضع بين البرمجيات الوسيطة لـ chō وتستلم سياق Hono نفسه.

يستخدم المثال الموضعين. وهو ملف كامل يحتاج إلى `@chojs/web` و`@chojs/vendor-hono` و`hono`، ولا يستخدم `app.ts`. احفظه باسم `hono-middleware.ts`.

```ts
import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { cors } from "hono/cors";
import { etag } from "hono/etag";
import { ChoWeb, Controller, Get, Middlewares, Module } from "@chojs/web";
import { fromHono, HonoLinker } from "@chojs/vendor-hono";

@Middlewares(fromHono(basicAuth({ username: "desk", password: "s3cret" })))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(fromHono(etag()))
  @Get("report")
  report() { return { open: 3 }; }
}

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }
}

@Module({ controllers: [Loans, Books] })
class Library {}

const hono = new Hono();
hono.use(cors({ origin: "https://catalog.example" })); // every request, matched or not
hono.notFound((c) => c.json({ error: "Unknown route" }, 404));

const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });

const show = async (label: string, request: Request, ...headers: string[]) => {
  const response = await app.handler(request);
  const seen = headers.map((name) => name + "=" + response.headers.get(name));
  console.log(label, "->", response.status, await response.text(), seen.join(" "));
};
const origin = { origin: "https://catalog.example" };
const desk = { authorization: "Basic " + btoa("desk:s3cret") };

await show("books", new Request("http://library/books/featured", { headers: origin }), "access-control-allow-origin");
await show("missing", new Request("http://library/nowhere", { headers: origin }), "access-control-allow-origin");
await show("preflight", new Request("http://library/loans/report", {
  method: "OPTIONS",
  headers: { ...origin, "access-control-request-method": "GET" },
}), "access-control-allow-origin");
await show("no password", new Request("http://library/loans/report"), "www-authenticate");
await show("desk", new Request("http://library/loans/report", { headers: desk }), "etag");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-middleware.ts
```

```sh [Node.js]
npx tsx hono-middleware.ts
```

```sh [Bun]
bun run hono-middleware.ts
```

:::

```text
books -> 200 ["42"] access-control-allow-origin=https://catalog.example
missing -> 404 {"error":"Unknown route"} access-control-allow-origin=https://catalog.example
preflight -> 204  access-control-allow-origin=https://catalog.example
no password -> 401 Unauthorized www-authenticate=Basic realm="Secure Area"
desk -> 200 {"open":3} etag="bf527e2eff1c874d6a34cb96dedb6632a025ce4f"
```

`cors` على تطبيق Hono غطّى المسار المطابق ومسار URL غير المعروف والطلب التمهيدي. اقتصرت حماية `basicAuth` على `Loans`، واقتصر `etag` على `report`.

داخل برمجية وسيطة مغلَّفة بـ `fromHono`:

| في برمجية Hono الوسيطة | ما يحدث |
| --- | --- |
| `await next()` | تعمل بقية سلسلة chō، ويكون `c.res` استجابتها |
| تغيير `c.res`، أو `c.header()` | يغيّر الاستجابة، كما في Hono |
| إعادة `Response` | تجيب عن الطلب |
| رمي `HTTPException` | يجيب باستجابة الاستثناء، كما يفعل Hono |
| رمي أي شيء آخر | يذهب الخطأ إلى معالجات أخطاء chō (`@Catch`، `onError`) |

البرمجيات الوسيطة في `@chojs/vendor-cho`، مثل `bodyLimit` و`timeout`، برمجيات وسيطة عادية لـ chō وتعمل على هذا المحوّل عبر `@Middlewares` دون مغلِّف. [البرمجيات الوسيطة المدمجة (`@chojs/vendor-cho`)](/ar/adapters/middlewares)

## استخدام الارتباطات (bindings) الأصلية {#use-native-bindings}

يحتوي `ctx.native` على `Context` الخاص بـ Hono، ومنه خاصيته `env` حين يوفّرها المضيف. المعالج الذي يستخدمه يعمل على هذا المحوّل فقط؛ والمتحكّم الذي لا يحتاج إلا إلى الطلب القياسي يستخدم `ctx.req` ويبقى قابلًا للنقل. اضبط الطلبات غير المطابقة على Hono، ومرّر إخفاقات المسارات عبر [معالجات أخطاء chō](/ar/web/error-handling).

### تمرير ارتباطات الـ Worker {#forward-worker-bindings}

على Cloudflare Worker تصل الارتباطات وسيطًا ثانيًا لـ `fetch`. نقطة الدخول هذه تقبل ارتباطًا اسمه `BRANCH`، وتمرّر ارتباطات كل طلب إلى Hono وتُبقي المسارات المصرَّفة في نسخة الـ Worker. احفظها باسم `worker.ts`.

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Bindings = { BRANCH: string };

@Controller()
class Branch {
  @Get("branch")
  current(ctx: ChoWebContext) {
    const native = ctx.native as Context<{ Bindings: Bindings }>;
    return { branch: native.env.BRANCH };
  }
}

@Module({ controllers: [Branch] })
class Library {}

const router = new Hono();
const ready = ChoWeb.create(Library, { linker: new HonoLinker(router) });

export default {
  async fetch(request: Request, env: Bindings) {
    await ready;
    return router.fetch(request, env);
  },
};
```

مع `BRANCH=central` على الـ Worker، يعيد `GET /branch` القيمة `{"branch":"central"}`. إذا احتاجت برمجية وسيطة إلى `waitUntil`، فمرّر أيضًا سياق التنفيذ الخاص بالـ Worker وسيطًا ثالثًا لـ `router.fetch`.

مع أي من الموجّهين، يمكن للشيفرة في دالة مصنع أو في متحكّم أن تستورد أيضًا `env` و`waitUntil` من `cloudflare:workers`. استخدم ذلك حين تحتاج خدمة إلى ارتباط بمعزل عن سياق Hono. [تقديم تطبيق HTTP على Cloudflare Workers](/ar/guide/cloudflare-workers#connect-a-binding-to-a-provider)

## تمرير متغيّر Hono إلى معالج chō {#pass-a-hono-variable-to-a-cho-handler}

إذا كانت برمجية وسيطة لـ Hono قد عيّنت معرّف طلب، فاقرأه من سياق Hono داخل المتحكّم. `HonoLinker` يأخذ تطبيق `Hono` عاديًا، فصرّح بالمتغيّرات على نوع السياق واستخدم ذلك النوع في الموضعين: على معامل السياق في البرمجية الوسيطة وفي تحويل النوع داخل المتحكّم. احفظ هذا الملف الكامل باسم `hono-variable.ts`.

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Env = { Variables: { requestId: string } };

@Controller()
class Diagnostics {
  @Get("trace")
  trace(ctx: ChoWebContext) {
    const native = ctx.native as Context<Env>;
    return { id: native.get("requestId") };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const hono = new Hono();
hono.use(async (c: Context<Env>, next) => {
  c.set("requestId", crypto.randomUUID());
  await next();
});
const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });
const first = await app.handler(new Request("http://library/trace"));
const second = await app.handler(new Request("http://library/trace"));
const a = await first.json(), b = await second.json();
console.log(first.status, typeof a.id, a.id.length, a.id !== b.id ? "distinct" : "same");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-variable.ts
```

```sh [Node.js]
npx tsx hono-variable.ts
```

```sh [Bun]
bun run hono-variable.ts
```

:::

```text
200 string 36 distinct
```

تلقّى الطلبان معرّفين مختلفين، لأن البرمجية الوسيطة تعيّن المتغيّر لكل سياق Hono. لقيمة تتشاركها برمجيات chō الوسيطة عبر الموجّهات، استخدم `ctx.state`. [اقرأ سياق الطلب](/ar/web/context)

## سلوك يختلف عن الموجّه المدمج {#behavior-that-differs-from-the-built-in-router}

| الموضوع | على Hono |
| --- | --- |
| ترتيب المطابقة | ترتيب التصريح، كما في الموجّه المدمج: صرّح بـ `@Get("featured")` قبل `@Get(":id")` |
| معاملات المسار | يفكّ Hono ترميزها. الترميز المشوَّه يُمرَّر كما أُرسل: `GET /books/%` يعطي المعالج `"%"`، بينما يجيب الموجّه المدمج وFastify بـ `400`. [معاملات مسار العنوان المرمّزة بالنسبة المئوية](/ar/web/routing#percent-encoded-path-parameters) |
| الطلبات غير المطابقة | يجيب عنها `notFound` في Hono |
| خطأ بلا `@Catch` وبلا `onError` | يذهب إلى معالج الأخطاء في Hono، الذي يسجّله ويجيب بـ `500` |
| `app.mount`، `openApi`، `devRoutes` | مقبولة إلى أن يجيب تطبيق Hono عن أول طلب. بعده يرمي Hono خطأه الخاص: ركّب المسارات قبل التخديم |
| WebSockets | مسار `@Ws` هو مسار `GET` في Hono، ويرقّي chō الاتصال: خدّم بـ `serve(app)` كما مع أي رابط |
| بيئات التشغيل | Deno وNode.js وBun وبيئات التشغيل الطرفية (edge). اختره على مضيف بلا `URLPattern`، الذي يحتاج إليه الموجّه المدمج |

## الأخطاء {#errors}

كل منها `ChoError` له `code` ثابت؛ طابقه بـ [`isChoError`](/api/core#symbol-isChoError).

| الرمز | متى يُرمى |
| --- | --- |
| `CHO_HONO_ALREADY_LINKED` | يُعطى `HonoLinker` واحد لاستدعاء `ChoWeb.create` ثانٍ: تطبيق Hono التابع له يحمل مسبقًا مسارات الأول. يُرمى عند الإنشاء |
| `CHO_HONO_WRONG_ADAPTER` | برمجية وسيطة أُنشئت بـ `fromHono` تعمل في تطبيق أُنشئ برابط آخر. يُفشل الطلب، ويذهب إلى معالجات أخطاء المسار |

تجد في [مواصفة محوّل Hono](https://github.com/cho-js/cho/blob/main/vendor/hono/specs.md) كل قواعد المطابقة والبرمجيات الوسيطة والسياق الأصلي.
