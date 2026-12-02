---
description: "أنشئ تطبيق HTTP في chō بـ ChoWeb.create، وركّب مسارًا إضافيًا، وقدّمه بـ serve(app) وخياراته، ثم أوقفه."
---

# أنشئ تطبيق HTTP وقدّمه

يهيّئ `ChoWeb.create` رسم التبعيات، ويصرّف مسارات HTTP ويمرّرها إلى **رابط (linker)**: الكائن الذي يسجّل المسارات على موجّه. من دون الخيار `linker`، يكون ذلك `ChoLinker` الذي يستخدم الموجّه المضمّن في chō. التطبيق المُعاد جاهز لاستقبال `Request`. أما بدء مستمع شبكي فعملية منفصلة.

تبني أمثلة هذه الصفحة على ملف `app.ts` من [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، الذي يصدّر `Library` و`createApp`. وملف `main.ts` فيه أقصر نقطة دخول كاملة:

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp(); // ChoWeb.create(Library, { prefix: "api" })
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

احفظ المثال بالاسم المذكور، بجانب `app.ts`، وشغّله مثل `main.ts`:

::: code-group

```sh [Deno]
deno run --allow-net --allow-env mount.ts
```

```sh [Node.js]
npx tsx mount.ts
```

```sh [Bun]
bun run mount.ts
```

:::

## الخيارات {#options}

`ChoWeb.create(Library, options)`:

| الخيار | الافتراضي | الأثر |
| --- | --- | --- |
| `prefix` | `""` | يضيف مقاطع نسبية قبل مسار كل متحكّم |
| `linker` | `new ChoLinker()` | يسجّل المسارات المصرَّفة لدى موجّه. [اختيار محوّل HTTP](/ar/adapters/) |
| `onError` | لا شيء | يوفّر معالج الأخطاء الاحتياطي للمسارات التي لا يغطّيها أي `@Catch`. [حوّل إخفاقات المسار إلى استجابات HTTP](/ar/web/error-handling) |
| `overrides` | لا شيء | يستبدل تصريحات المزوّدات المطابقة قبل التهيئة، للاختبارات |

إذا فشلت التهيئة أو الربط، يُرفض الإنشاء ويحاول chō تحرير النسخ التي أُنشئت. ابدأ المستمع بعد نجاح الإنشاء فقط.

## ما يتيحه التطبيق {#what-the-application-exposes}

| العضو | ما هو |
| --- | --- |
| `app.handler` | `(request: Request) => Promise<Response>`. أعطه لمستمع، أو صدّره بوصفه `fetch` في Worker، أو استدعه في [اختبار](/ar/web/testing) |
| `app.upgrade(request)` | يشغّل مسار طلب يطلب الترقية إلى WebSocket. يستدعيه `serve(app)`، ويمكن لاختبار أن يستدعيه أيضًا. [إضافة نقطة نهاية WebSocket](/ar/web/websockets#test-a-socket-without-a-connection) |
| `app.routes` | كل مسار، مصرَّحًا به كان أو مركّبًا، مع `method` و`path` و`name`: المصرَّح بها بترتيب التصريح، ثم المركّبة |
| `app.mount(…)` | يضيف مسارًا آخر إلى التطبيق المنشأ. انظر أدناه |
| `app.graph` | المسارات المصرَّح بها في شجرة من وحدات الميزات والمتحكّمات والتوابع، مع وسائطها و`@Doc`. تقرؤه أدوات التوثيق. المسار المركّب ليس فيه |
| `app.linked.instance` | الموجّه الذي سجّل الرابط المسارات عليه: `ChoRouter` أو تطبيق Hono أو تطبيق Fastify |
| `app.injector` | الحاقن الذي يحمل نسخ التطبيق. يمكن أن يشاركه [مستهلك رسائل](/ar/message/with-web) |
| `app.close()` | يغلق المقابس المفتوحة ويحرّر النسخ. انظر [الإيقاف](#shut-down-the-listener) |

أثناء التطوير، يطبع `printEndpoints(app)` من `@chojs/dev` مسارات العناوين الفعلية ويحدّد توابع المتحكّمات الخاصة بها. [فحص المسارات بواسطة `@chojs/dev`](/ar/web/mounted-routes)

## ركّب مسارًا {#mount-a-route}

مسارات التطبيق تصرّح بها متحكّماته. يضيف `app.mount` مسارًا آخر إلى تطبيق منشأ: **مسار مركّب**. وُجد للمسارات التي لا يمكن التصريح بها لأنها مصنوعة من التطبيق نفسه، مثل توثيق مساراته. يستخدمه `openApi(app, …)` و`devRoutes(app)` لصفحاتهما. أما نقاط النهاية العادية، ومنها فحص السلامة (health check)، فصرّح بها على متحكّم.

احفظ هذا باسم `mount.ts` بجانب `app.ts` الخاص بالبداية السريعة.

```ts
import { ChoWeb, type ChoWebMiddlewareFn, HttpError, isChoError } from "@chojs/web";
import { Library } from "./app.ts";

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });

app.mount("GET", "health", () => ({ status: "ok" }), { name: "health" });
app.mount("GET", "internal/routes", () => app.routes.map((route) => route.method + " " + route.path), {
  middlewares: [staffOnly],
  name: "listRoutes",
});

const show = async (path: string, headers: Record<string, string> = {}) => {
  const response = await app.handler(new Request("http://library" + path, { headers }));
  console.log(path, "->", response.status, await response.text());
};
await show("/health");
await show("/api/health");
await show("/internal/routes");
await show("/internal/routes", { "x-staff": "yes" });

try {
  app.mount("GET", "health", () => "again");
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.log(error.code + ": " + error.message);
}
await app.close();
```

```text
/health -> 200 {"status":"ok"}
/api/health -> 404 Not Found
/internal/routes -> 403 {"error":"Staff only"}
/internal/routes -> 200 ["GET /api/books/:id","GET /health","GET /internal/routes"]
CHO_WEB_DUPLICATE_ROUTE: Duplicate route "GET /health": mounted as health and mounted as mounted
```

`app.mount(method, route, handler, options?)`:

| الوسيط | ما هو |
| --- | --- |
| `method` | `"GET"` أو `"POST"` أو `"PUT"` أو `"PATCH"` أو `"DELETE"` أو `"HEAD"` أو `"OPTIONS"` |
| `route` | المسار كاملًا، مكتوبًا مثل مسار المزخرف (decorator): `"internal/docs"`، `"books/:id"`، `""` |
| `handler` | دالة تأخذ السياق. ما تعيده يُحوَّل مثل نتيجة معالج مصرَّح به |
| `options.middlewares` | دوال برمجيات وسيطة (middleware) بالشكل `(ctx, next)`، بالترتيب، حول المعالج |
| `options.name` | اسم المسار، للسجلات والأخطاء. الافتراضي: اسم دالة المعالج، أو `mounted` |

ما يميّز المسار المركّب عن المسار المصرَّح به:

- **ليس تحت بادئة التطبيق.** المسار يذكر مسار عنوانه كاملًا: `health` أعلاه يجيب عن `/health`، و`/api/health` غير موجود.
- **هو المسار الأخير.** يضاف إلى `app.routes` بعد غيره. حيث يفوز أول مسار مصرَّح به (الموجّه المضمّن وHono)، يجيب أولًا المسار المصرَّح به الذي يطابق مسار العنوان نفسه: `@Get(":slug")` في الجذر كان سيجيب عن `/health`.
- **لا شيء من التطبيق يعمل له.** لا برمجية وسيطة لوحدة ميزة أو متحكّم، ولا `@Catch`. له `middlewares` التي أُعطيت له، ودوال فقط: لا أصناف ولا `@Args` ولا `@Sse` ولا `@Doc`.
- **أخطاؤه تذهب إلى `onError` وحده.** من دونه، يجيب `HttpError` عن نفسه، كما تفعل `403` أعلاه، ويجيب الموجّه بـ `500` عن أي شيء آخر.
- **المسار الموجود مسبقًا يرمي** `CHO_WEB_DUPLICATE_ROUTE`: الطريقة ومسار العنوان نفساهما لمسار مصرَّح به أو مركّب.
- **ركّب قبل التقديم.** استدعه بين `ChoWeb.create` و`serve`. بعد ذلك، القرار للموجّه: الموجّه المضمّن يقبل المسار، وHono يرمي خطأ بعد أن يجيب عن طلب، وFastify بعد أن يصبح جاهزًا. بعد `app.close()`، يرمي `mount` الخطأ `CHO_WEB_CLOSED`.

## قدّم التطبيق {#serve-the-application}

`serve(app, options?)`، المستورد من `@chojs/web/serve`، يشغّل التطبيق على خادم بيئة التشغيل الحالية: `Deno.serve` على Deno، و`Bun.serve` على Bun، وخادم `node:http` على Node.js. لذلك تعمل نقطة الدخول نفسها على الثلاث.

| الخيار | الافتراضي | الاستخدام |
| --- | --- | --- |
| `port` | `3000` | المنفذ. `0` يختار منفذًا حرًّا |
| `hostname` | افتراضي بيئة التشغيل، الذي يستمع على كل واجهات الشبكة | اسم المضيف أو العنوان الذي يُستمع عليه |
| `signal` | لا شيء | `AbortSignal` يغلق الخادم عند إلغائه |
| `closeTimeout` | لا شيء | المدة التي ينتظرها الإغلاق للطلبات الجارية، بالميلي ثانية، قبل أن يقطع اتصالاتها. `0` يقطعها فورًا |
| `maxPayload` | 1 MiB | عدد البايتات التي يمكن أن تحملها رسالة [WebSocket](/ar/web/websockets) واحدة، على Node.js وBun. الرسالة الأكبر تغلق المقبس بالرمز `1009` |

بعد أن يبدأ الخادم الاستماع، يُحلّ الوعد إلى كائن له أربعة أعضاء:

| العضو | ما هو |
| --- | --- |
| `runtime` | `"deno"` أو `"node"` أو `"bun"` |
| `port` | المنفذ الذي يستمع عليه الخادم: المنفذ الفعلي، حين طُلب `0` |
| `hostname` | اسم المضيف أو العنوان الذي يستمع عليه |
| `close()` | يوقف قبول الطلبات، ويغلق المقابس المفتوحة بالرمز `1001`، وينتظر الطلبات الجارية |

احفظ هذا باسم `serve.ts` بجانب `app.ts` وشغّله بالطريقة نفسها.

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
const stop = new AbortController();
const server = await serve(app, {
  hostname: "127.0.0.1",
  port: 0, // a free port
  signal: stop.signal,
  closeTimeout: 5_000,
});
console.log(server.runtime, server.hostname, server.port > 0);

const response = await fetch(`http://${server.hostname}:${server.port}/api/books/42`);
console.log(response.status, await response.text());

await server.close(); // or stop.abort()
await app.close();
const late = await app.handler(new Request("http://library/api/books/42"));
console.log(late.status, await late.text());
```

```text
deno 127.0.0.1 true
200 {"id":"42","title":"The Odyssey"}
503 Service Unavailable
```

الكلمة الأولى هي `node` أو `bun` على هاتين البيئتين.

**`serve(app)` أو `serve(app.handler)`.** يقبل `serve` أيضًا معالج طلبات وحده. مع المعالج وحده، لا يرقّي الخادم أي اتصال إلى WebSocket: على Node.js وBun يجيب مسار `@Ws` عندئذ بـ `426`. مرّر التطبيق، كما يفعل كل مثال في هذا الموقع، إلا إذا كان ما تقدّمه ليس تطبيق chō.

معلومات إضافية:

- سجّل مسارات التطوير والتوثيق (`devRoutes` و`openApi`) قبل استدعاء `serve`، وأعلن قيمة `port` التي يعيدها، وهي تختلف عن المطلوبة حين تطلب `0`.
- على Deno، يحتاج `serve` إلى `--allow-net`.
- على Node.js، يُبنى عنوان URL الخاص بـ `Request` من الترويسة `Host`. قيمة `Host` التي ليست مضيفًا مع منفذ اختياري، مثل `localhost/admin?`، يُجاب عنها بـ `400 Bad Request` قبل أن يرى التطبيق الطلب.
- قيمة `closeTimeout` التي ليست عددًا صحيحًا من الميلي ثانية، أو قيمة `maxPayload` التي ليست عددًا صحيحًا موجبًا، تُرفض بالخطأ `CHO_WEB_INVALID_OPTION`. على بيئة تشغيل غير الثلاث، يُرفض `serve` بالخطأ `CHO_WEB_NO_SERVER`.
- `serve` نقطة دخول منفصلة كي لا يحمّل التطبيق الذي لا يستدعيه شيئًا منه. على Cloudflare Workers لا يوجد مستمع يُفتح: وحدة الدخول هي `export default { fetch: app.handler }`. [تقديم تطبيق HTTP على Cloudflare Workers](/ar/guide/cloudflare-workers)
- ما زال بإمكانك استدعاء خادم بيئة التشغيل نفسه: `Deno.serve(app.handler)` أو `Bun.serve({ fetch: app.handler })`. لمسارات WebSocket على خادم Bun أو Node.js تديره بنفسك، تصدّر `@chojs/web/serve` الدالتين `bunOptions(app)` و`nodeUpgrade(app)`. [`@chojs/web/serve`](/api/web-serve)

## أوقف المستمع {#shut-down-the-listener}

انتظر اكتمال `server.close()` لإيقاف قبول الطلبات وتصريف الاتصالات النشطة. ثم انتظر اكتمال `app.close()` لتحرير الموارد التي يحملها الحاقن، بعكس ترتيب الإنشاء. أوقف المستمع أولًا، كي يتمكن طلب ما زال يستخدم مزوّدًا من الانتهاء. الطلبات التي تُمرَّر إلى `app.handler` بعد `app.close()` تتلقى `503`، كما يُظهر السطر الأخير من خرج `serve.ts`.

الطلب الذي لا ينتهي أبدًا، مثل دفق (stream) أحداث مفتوح، يعلّق `server.close()` إلى الأبد. استخدم `closeTimeout` لقطع ما بقي جاريًا بعد تلك المدة. [تصريف طلبات HTTP قبل تحرير الموارد](/ar/recipes/shutdown)
