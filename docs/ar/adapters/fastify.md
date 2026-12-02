---
description: "سجّل مسارات تطبيق ويب chō على Fastify عبر FastifyLinker، على Node.js، واستخدم إضافات Fastify وخطافاته ومستمعه الأصلي."
---

# تخديم مسارات chō عبر Fastify

استخدم Fastify حين تعتمد الخدمة على إضافات Fastify أو خطافاته (hooks) أو خادمه الأصلي. `@chojs/vendor-fastify` هو **المحوّل**: الحزمة التي توفّر [`FastifyLinker`](/api/vendor-fastify#symbol-FastifyLinker)، وهو الرابط (linker) الذي يسجّل مسارات chō المصرَّفة على تطبيق Fastify. بعدها يتولّى Fastify المطابقة ويمسك خادم HTTP. أما المعالجات والبرمجيات الوسيطة (middleware) ومعالجات الأخطاء وتحويل الاستجابة فتبقى تابعة لـ chō.

**المحوّل يعمل على Node.js فقط.** على Deno وBun وبيئات التشغيل الطرفية (edge) استخدم [الموجّه المدمج](/ar/adapters/cho) أو [Hono](/ar/adapters/hono).

## التثبيت {#install}

تعتمد هذه الصفحة على ملف `app.ts` من [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، في مشروع Node.js الخاص به.

```sh
npx jsr add @chojs/vendor-fastify
npm install fastify
```

المحوّل يجلب Fastify معه. السطر الثاني يجعل Fastify تبعية مباشرة لمشروعك، وتحتاج إليها الأمثلة أدناه لأنها تستورد `fastify` لتنشئ النسخة بنفسها.

## تشغيل المستمع الأصلي {#start-the-native-listener}

استبدل بمحتوى `main.ts` ما يلي:

```ts
import Fastify from "fastify";
import { ChoWeb } from "@chojs/web";
import { FastifyLinker } from "@chojs/vendor-fastify";
import { Library } from "./app.ts";

const native = Fastify({ logger: true });
const app = await ChoWeb.create(Library, {
  prefix: "api",
  linker: new FastifyLinker(native),
});

try {
  await native.listen({ port: 3000, host: "127.0.0.1" });
} catch (error) {
  await native.close();
  await app.close();
  throw error;
}
```

```sh
npx tsx main.ts
```

مسجّل Fastify يكتب سطر JSON واحدًا حين يبدأ الاستماع. في طرفية ثانية:

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

بعدها تُظهر الطرفية الأولى الطلب، مختصرًا هنا:

```text
{"level":30,…,"msg":"Server listening at http://127.0.0.1:3000"}
{"level":30,…,"reqId":"req-1","req":{"method":"GET","url":"/api/books/42",…},"msg":"incoming request"}
{"level":30,…,"reqId":"req-1","res":{"statusCode":200},"responseTime":17.5,"msg":"request completed"}
```

خدّم بدالة `listen` الخاصة بـ Fastify، لا بـ `serve(app)`: فـ Fastify هو من يمسك الخادم. عند الإيقاف، أغلق `native` أولًا حتى لا يبقى طلب قيد التنفيذ، ثم `app`. يسجّل chō مساراته في إضافة Fastify لا يحلّل فيها Fastify أي جسم، فيصل جسم الطلب إلى `ctx.req` دون مساس.

## استخدام خيارات Fastify وإضافاته وخطافاته {#using-fastify-options-plugins-and-hooks}

إضافات Fastify وخطافاته مكتوبة لكائنَي الطلب والردّ في Fastify. ولها موضعان.

- **على كل مسار.** اضبط الإضافات والخطافات على `native` قبل تمريره إلى الرابط. واضبط هناك أيضًا معالج عدم العثور ومعالج الأخطاء.
- **على وحدة ميزة أو متحكّم أو دالة واحدة.** غلّف الخطاف بـ [`fromFastify`](/api/vendor-fastify#symbol-fromFastify) ومرّر النتيجة إلى [`@Middlewares`](/api/web#symbol-Middlewares). الخطاف خطوة تسبق المعالج، مثل فحص يُجرى قبل المعالجة؛ ولا يستطيع تغيير استجابة المعالج. لذلك، وللإضافات التي ليست خطافات (`@fastify/cors`، `@fastify/helmet`)، سجّل الإضافة على `native`.

تستلم المعالجات والبرمجيات الوسيطة ومعالجات الأخطاء [`ChoWebContext`](/api/web#symbol-ChoWebContext) فيه `Request` قياسي مبني من طلب Fastify. كائنا الطلب والردّ في Fastify هما خاصيته `native`: ضيّق نوع `ctx.native` إلى [`FastifyNative`](/api/vendor-fastify#symbol-FastifyNative) لما لا يستطيعه إلا Fastify، مثل `request.ip`. المعالج الذي يستخدمه يعمل على هذا المحوّل فقط. اقرأ جسم مسار chō من `ctx.req`؛ فـ `request.body` غير معيَّن.

البرمجيات الوسيطة في `@chojs/vendor-cho` برمجيات وسيطة عادية لـ chō وتعمل على هذا المحوّل عبر `@Middlewares` دون مغلِّف. [البرمجيات الوسيطة المدمجة (`@chojs/vendor-cho`)](/ar/adapters/middlewares)

## تكييف خطاف طلب {#adapt-a-request-hook}

لمسار يتطلّب نوع وسائط معيّنًا، شغّل خطافًا قبل أن يقرأ chō الجسم. يستخدم المثال ترويسات الطلب في Fastify ويجيب بكائن الردّ فيه. وفيه أيضًا معالج يقرأ `request.ip` عبر `ctx.native`، ومعالج عدم العثور على نسخة Fastify. وهو ملف كامل ولا يستخدم `app.ts`. احفظه باسم `fastify-hook.ts`.

```ts
import Fastify from "fastify";
import {
  ChoWeb, type ChoWebContext, Controller, Get, Middlewares, Module, Post,
} from "@chojs/web";
import { type FastifyNative, FastifyLinker, fromFastify } from "@chojs/vendor-fastify";

@Controller()
class Imports {
  @Middlewares(fromFastify(async (request, reply) => {
    const type = request.headers["content-type"]?.split(";")[0]?.trim();
    if (type !== "application/json") {
      return reply.code(415).send({ error: "Use application/json" });
    }
  }))
  @Post("imports")
  create() { return { accepted: true }; }

  @Get("ip")
  ip(ctx: ChoWebContext) {
    return { ip: (ctx.native as FastifyNative).request.ip };
  }
}

@Module({ controllers: [Imports] })
class Library {}

const native = Fastify();
native.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: "Unknown route" }));
const app = await ChoWeb.create(Library, { linker: new FastifyLinker(native) });

const send = async (method: "GET" | "POST", url: string, type?: string) => {
  const result = type
    ? await native.inject({ method, url, headers: { "content-type": type }, payload: "{}" })
    : await native.inject({ method, url });
  console.log(method, url, type ?? "", "->", result.statusCode, result.body);
};
await send("POST", "/imports", "text/plain");
await send("POST", "/imports", "application/json");
await send("GET", "/ip");
await send("GET", "/nowhere");

const response = await app.handler(new Request("http://library/ip"));
console.log("app.handler ->", response.status, await response.text());

await native.close();
await app.close();
```

```sh
npx tsx fastify-hook.ts
```

```text
POST /imports text/plain -> 415 {"error":"Use application/json"}
POST /imports application/json -> 200 {"accepted":true}
GET /ip  -> 200 {"ip":"127.0.0.1"}
GET /nowhere  -> 404 {"error":"Unknown route"}
app.handler -> 200 {"ip":"127.0.0.1"}
```

طلب `text/plain` تلقّى `415` دون أن تُستدعى `create`؛ وطلب JSON وصل إلى المتحكّم. الفحص الذي ينبغي أن يعمل أيضًا على موجّهات أخرى يقرأ `ctx.req.headers` في برمجية وسيطة لـ chō بدلًا من ذلك.

| في الخطاف | ما يحدث |
| --- | --- |
| يُنجَز وعده، أو يستدعي `done()` | تعمل بقية سلسلة chō |
| `reply.send()`، `reply.redirect()` | الخطاف أجاب: لا تعمل بقية السلسلة. البرمجيات الوسيطة لـ chō المحيطة به ترى الحالة والترويسات ولا تستطيع تغييرها |
| يرمي خطأ، أو يُرفَض وعده، أو يستدعي `done(error)` | يذهب الخطأ إلى معالجات أخطاء chō، ثم إلى معالج الأخطاء في Fastify |

## الاختبار دون مقبس {#test-without-a-socket}

المثال أعلاه يستخدم الطريقتين لإرسال طلب دون منفذ:

- `native.inject({ method, url })` هي واجهة Fastify نفسه، مع كائن النتيجة الخاص بـ Fastify.
- `app.handler(new Request(…))` يأخذ كائنات Fetch ويعيدها، كما في الروابط الأخرى. وعلى هذا المحوّل يمرّ عبر `inject` أيضًا.

كلتاهما تقرأ جسم الطلب وجسم الاستجابة كاملين. دفق (stream) `@Sse` يُجمَع حتى ينتهي، فلا يمكن بهذه الطريقة اختبار إلا دفق منتهٍ. استخدم المستمع الأصلي للتحقق من التنزيلات ودفوق الأحداث المفتوحة وانقطاع اتصال العملاء. أعطِ كل تطبيق رابطه ونسخة Fastify الخاصة به.

## التسجيل قبل أن تصبح النسخة جاهزة {#register-before-the-instance-becomes-ready}

يسجّل Fastify المسارات حين يصبح جاهزًا: عند `listen()` وعند `ready()` وعند `inject()` وعند أول استدعاء لـ `app.handler`. سجّل الإضافات والخطافات الأصلية، واستدعِ `openApi` أو `devRoutes` أو `app.mount`، قبل تلك اللحظة. بعدها يرمي `app.mount` الخطأ `CHO_FASTIFY_MOUNT_TOO_LATE`.

## سلوك يختلف عن الموجّه المدمج {#behavior-that-differs-from-the-built-in-router}

| الموضوع | على Fastify |
| --- | --- |
| ترتيب المطابقة | مسار URL الثابت يفوز على المعامل أينما صُرّح بهما: `featured` يفوز على `:id` |
| معاملات المسار | يفكّ Fastify ترميزها، ويجيب بـ `400` عن مسار URL يتعذّر فكّ ترميزه |
| الطلبات غير المطابقة | يجيب عنها معالج عدم العثور في Fastify |
| خطأ بلا `@Catch` وبلا `onError` | يذهب إلى معالج الأخطاء في Fastify: `500`، ويُسجَّل حين يكون المسجّل مفعَّلًا |
| انقطاع اتصال العميل | يُلغى `ctx.req.signal` حين يُغلق الاتصال قبل إرسال الاستجابة |
| WebSockets | غير مدعومة. مسار `@Ws` يُرفَض عند إنشاء التطبيق. [إضافة نقطة نهاية WebSocket](/ar/web/websockets) |

## الأخطاء {#errors}

كل منها `ChoError` له `code` ثابت؛ طابقه بـ [`isChoError`](/api/core#symbol-isChoError).

| الرمز | متى يُرمى | أين |
| --- | --- | --- |
| `CHO_FASTIFY_ALREADY_LINKED` | يُعطى `FastifyLinker` واحد لاستدعاء `ChoWeb.create` ثانٍ | عند الإنشاء |
| `CHO_FASTIFY_NO_SOCKET` | في التطبيق مسار `@Ws` | عند الإنشاء |
| `CHO_FASTIFY_MOUNT_TOO_LATE` | يُركَّب مسار بعد أن يصبح Fastify جاهزًا | من `app.mount` |
| `CHO_FASTIFY_WRONG_ADAPTER` | برمجية وسيطة أُنشئت بـ `fromFastify` تعمل في تطبيق أُنشئ برابط آخر | أثناء الطلب: يذهب إلى معالجات أخطاء المسار |
| `CHO_FASTIFY_HOOK_FAILED` | خطاف يرمي أو يُرفَض وعده دون قيمة خطأ | أثناء الطلب: يذهب إلى معالجات أخطاء المسار |

الخطأ الذي يقدّمه الخطاف بنفسه يُمرَّر كما هو. تجد كل القواعد في [مواصفة محوّل Fastify](https://github.com/cho-js/cho/blob/main/vendor/fastify/specs.md).
