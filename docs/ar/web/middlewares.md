---
description: "أحِط مسارًا ببرمجية وسيطة على هيئة دالة أو صنف، على وحدة أو متحكّم أو تابع، وتعرّف على ترتيب تشغيل الطبقات."
---

# تشغيل برمجية وسيطة حول مسار

تتلقى البرمجية الوسيطة (middleware) للويب سياق الطلب ودالة `next`. استدعاء `next()` يشغّل البرمجيات الوسيطة المتبقية ثم المعالج في النهاية، ويعطي `Response` الناتج عنها. انتظر نتيجته لقياس الزمن المنقضي أو لتغيير الاستجابة النهائية.

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

export const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};
```

## نطاقان: المسار والموجّه {#two-scopes-the-route-and-the-router}

| النطاق | يُصرَّح به بواسطة | يعمل لـ |
| --- | --- | --- |
| **المسار** | [`@Middlewares`](/api/web#symbol-Middlewares) على تابع أو متحكّم أو وحدة ميزة (وحدة تصرّح بمتحكّمات) | الطلبات التي تطابق مسارًا تحته. ولا يعمل أبدًا لطلب لا يطابق شيئًا |
| **الموجّه** | `new ChoLinker({ middlewares: [...] })`، وهو خيار الموجّه المضمّن نفسه | كل طلب، بما في ذلك طلب CORS preflight والطلب الذي لا يطابق شيئًا |

تتناول هذه الصفحة نطاق المسار. أما نطاق الموجّه، والدوال الجاهزة للنطاقين (`cors` و`bodyLimit` و`requestId` و`bearerAuth` وغيرها)، ففي [البرمجيات الوسيطة المدمجة (`@chojs/vendor-cho`)](/ar/adapters/middlewares).

## معاينة الترتيب {#see-the-order}

في المسار المطابق، يجري العمل الوارد بهذا الترتيب:

1. برمجية وحدة الميزة الوسيطة.
2. برمجية المتحكّم الوسيطة.
3. برمجية التابع الوسيطة.
4. قارئات الوسائط والتابع.

بعد `await next()`، يتراجع التنفيذ بالترتيب المعكوس. تعمل البرمجيات الوسيطة المتعددة في `@Middlewares` واحد من اليسار إلى اليمين. الوحدة الجذر التي تكتفي باستيراد وحدات ميزة لا تضيف أي برمجية وسيطة إلى مساراتها.

المثال ملف كامل فيه دالة برمجية وسيطة في كل مستوى وبرمجية وسيطة على هيئة صنف. لا يحتاج إلا إلى مشروع فيه `@chojs/web`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا يغيّر ملف `app.ts` فيه. احفظه باسم `middlewares.ts`.

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, type ChoWebNext, Controller, Get,
  Injectable, Middlewares, Module,
} from "@chojs/web";

const order: string[] = [];
const label = (name: string): ChoWebMiddlewareFn => async (_ctx, next) => {
  order.push(name + " enter");
  const response = await next();
  order.push(name + " leave");
  return response;
};

const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};

@Injectable()
class Desks {
  readonly open = new Set(["desk-1"]);
}

@Injectable([Desks])
class DeskOnly {
  constructor(readonly desks: Desks) {}

  handle(ctx: ChoWebContext, next: ChoWebNext) {
    const desk = ctx.req.headers.get("x-desk") ?? "";
    if (!this.desks.open.has(desk)) {
      return new Response("Unknown desk", { status: 403 }); // answers early
    }
    ctx.state.set("desk", desk); // for the handler
    return next();
  }
}

@Middlewares(label("controller"))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(label("method"))
  @Get("")
  list() {
    order.push("handler");
    return [];
  }

  @Middlewares(DeskOnly)
  @Get("mine")
  mine(ctx: ChoWebContext) {
    return { desk: ctx.state.get("desk") };
  }
}

@Middlewares(timing, label("module"))
@Module({ providers: [Desks, DeskOnly], controllers: [Loans] })
class Library {}

const app = await ChoWeb.create(Library);
await app.handler(new Request("http://library/loans"));
console.log(order.join(" > "));

const refused = await app.handler(new Request("http://library/loans/mine"));
console.log(await refused.text());
const allowed = await app.handler(
  new Request("http://library/loans/mine", { headers: { "x-desk": "desk-1" } }),
);
console.log(await allowed.text(), allowed.headers.has("x-time"));
await app.handler(new Request("http://library/missing"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts
```

```sh [Node.js]
npx tsx middlewares.ts
```

```sh [Bun]
bun run middlewares.ts
```

:::

```text
GET /loans 200
module enter > controller enter > method enter > handler > method leave > controller leave > module leave
GET /loans/mine 403
Unknown desk
GET /loans/mine 200
{"desk":"desk-1"} true
```

الطلب الأخير، إلى `/missing`، لا يطبع شيئًا: لم يطابق أي مسار، فلم تعمل `timing`.

## القطع المبكر أو المتابعة {#short-circuit-or-continue}

يمكن لبرمجية وسيطة أن تعيد `Response` خاصًا بها قبل استدعاء `next()`، كما تفعل `DeskOnly` مع مكتب غير معروف: تُتخطّى الطبقات الداخلية وقارئات الوسائط والمعالج، ولا تُستأنف إلا البرمجية الوسيطة الخارجية التي سبق أن استدعت `next()`. إعادة `Response` بعد `next()` تستبدل الاستجابة الآتية من الطبقات الداخلية. وعدم إعادة شيء بعد `next()` يمرّر تلك الاستجابة كما هي، فيكفي `await next();` وحده.

ثلاثة أخطاء تُفشل الطلب وتذهب إلى [معالج الأخطاء](/ar/web/error-handling) الخاص بالمسار:

| الخطأ | الرمز |
| --- | --- |
| استدعاء `next()` مرتين | `CHO_CORE_NEXT_CALLED_TWICE` |
| عدم إعادة شيء دون استدعاء `next()` | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` |
| إعادة شيء ليس `Response` | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` |

## حقن مزوّد في برمجية وسيطة {#inject-a-provider-into-a-middleware}

البرمجية الوسيطة التي تحتاج إلى مزوّد هي صنف له تابع `handle(ctx, next)`، مثل `DeskOnly` أعلاه. ينشئها الحاقن مرة واحدة، في نطاق وحدة الميزة، مع تبعياتها. يلزم أمران:

- علّم الصنف بـ `@Injectable`، مع تبعياته، وأدرجه في `providers` الوحدة المصرِّحة، أو وحدة تصدّره إليها.
- مرّر الصنف نفسه، لا نسخة منه، إلى `@Middlewares`.

الصنف الذي يتعذّر إنشاؤه يوقف `ChoWeb.create` بالرمز `CHO_WEB_CREATE_FAILED`؛ والصنف الذي ليس له `handle` يوقفه بالرمز `CHO_CORE_INVALID_MIDDLEWARE`. شارك بيانات كل طلب عبر [`ctx.state`](/ar/web/context)، لا عبر حقل في الصنف أبدًا: نسخة واحدة تخدم كل الطلبات.

## استخدام برمجية وسيطة مكتوبة لـ Hono أو Fastify {#use-a-middleware-written-for-hono-or-fastify}

البرمجية الوسيطة المكتوبة لمكتبة HTTP لها توقيع تلك المكتبة، لا توقيع chō. في كل حزمة محوّل دالة تغلّف واحدة منها لتُستخدم مع `@Middlewares`: [`fromHono`](/ar/adapters/hono#using-hono-middlewares) و[`fromFastify`](/ar/adapters/fastify#adapt-a-request-hook). لا تعمل برمجية وسيطة كهذه إلا إذا أُنشئ التطبيق برابط (linker) ذلك المحوّل.
