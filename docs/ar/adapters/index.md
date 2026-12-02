---
description: "قارن بين الموجّه المدمج وHono وFastify لتطبيق ويب chō، واختر الرابط (linker) الذي تمرّره إلى ChoWeb.create."
---

# اختيار محوّل HTTP

يصرّف تطبيق ويب chō كل مسار إلى دالة واحدة تشغّل برمجياته الوسيطة (middleware) ومعالجه ومعالج أخطائه. ثلاث كلمات تسمّي ما يصل تلك الدوال بالطلبات الواردة:

- **الموجّه** يطابق فعل الطلب ومسار URL فيه مع مسار. في `@chojs/web` موجّه مدمج، `ChoRouter`. ويمكن أن يحلّ Hono أو Fastify محلّه.
- **الرابط (linker)** هو الكائن الذي تعطيه للخيار `linker` في `ChoWeb.create`. يسجّل المسارات المصرَّفة على موجّه: `ChoLinker` على المدمج، و`HonoLinker` على Hono، و`FastifyLinker` على Fastify.
- **المحوّل** حزمة توفّر رابطًا لمكتبة HTTP: `@chojs/vendor-hono` و`@chojs/vendor-fastify`. الموجّه المدمج لا يحتاج إلى محوّل.

اختر الرابط بحسب البيئة التي ستستقبل الطلبات والتكاملات الأصلية التي يحتاج إليها التطبيق.

## مقارنة المحوّلات {#compare-the-adapters}

| حالة الاستخدام | الرابط | يعمل على | أين يُخدَّم |
| --- | --- | --- | --- |
| خدمة مبنية على Fetch، بلا مكتبة HTTP | `ChoLinker` المدمج، وهو الافتراضي | بيئات التشغيل التي فيها `URLPattern`: Deno وNode.js 24 وBun 1.3.4 وCloudflare Workers | `serve(app)`، أو نقطة الدخول `fetch` في Worker |
| برمجيات Hono الوسيطة، أو سياق Hono، أو مضيف بلا `URLPattern` | `HonoLinker` | Deno وNode.js وBun وبيئات التشغيل الطرفية (edge) | `serve(app)`، أو نقطة الدخول `fetch` في Worker |
| خدمة Node.js تستخدم إضافات Fastify وخطافاته (hooks) | `FastifyLinker` | Node.js فقط | `app.linked.instance.listen(...)` |

## السلوك {#behavior}

يستلم الرابط كل مسار مع مسار URL الكامل والطريقة. يتولّى chō مسبقًا حقن التبعيات وتقييم الوسائط والتحقق وتحويل الاستجابة والأخطاء على مستوى المسار، فهذه واحدة في الثلاثة. والموجّه يقرّر أي مسار يطابق وما يُرسَل حين لا يطابق أي مسار.

| السلوك | المدمج | Hono | Fastify |
| --- | --- | --- | --- |
| مسار URL ثابت ومسار ذو معامل متنافسان | المصرَّح به أولًا | المصرَّح به أولًا | الثابت أولًا |
| `ctx.native` | `undefined` | `Context` الخاص بـ Hono | كائنا الطلب والردّ في Fastify |
| تخصيص عدم التطابق | الخيار `notFound` | `hono.notFound` | `setNotFoundHandler` |
| معامل مسار يتعذّر فكّ ترميزه (`/books/%`) | `400` | يُمرَّر كما أُرسل | `400` |
| خطأ بلا `@Catch` وبلا `onError` | يُسجَّل بـ `console.error`، `500` | معالج الأخطاء في Hono: يُسجَّل، `500` | معالج الأخطاء في Fastify: `500` |
| برمجية وسيطة لكل طلب، بما في ذلك غير المطابق | الخيار `middlewares` في `ChoLinker` | `hono.use(...)` | إضافات وخطافات على النسخة |
| اختبار الطلبات في الذاكرة | `app.handler` | `app.handler` | `app.handler` أو `inject` |
| الدفق (stream) عبر الشبكة | معالج Fetch | معالج Fetch | مستمع Fastify الأصلي |
| مسارات `@Ws` | نعم | نعم | تُرفَض عند الإنشاء |
| متى يمكن تركيب مسار (`app.mount`، `openApi`، `devRoutes`) | في أي وقت، حتى بعد طلب | قبل أول طلب | قبل `ready()` أو `listen()` أو أول طلب محقون |

في الثلاثة، ضع المسارات الحرفية قبل المسارات ذات المعاملات، واستخدم واجهات Web API في المتحكّمات حين تريد أن تُبقي اختيار المضيف مفتوحًا. على Cloudflare Workers، يعمل الموجّه المدمج وHono كلاهما ضمن مجموعة اختبارات `workerd` الخاصة بـ chō. [تقديم تطبيق HTTP على Cloudflare Workers](/ar/guide/cloudflare-workers) · [التوافق مع بيئات التشغيل](/ar/reference/compatibility)

## اقرأ بعد ذلك {#read-next}

- [ضبط الموجّه المدمج](/ar/adapters/cho): إجابة عدم العثور والبرمجيات الوسيطة للموجّه.
- [البرمجيات الوسيطة المدمجة (`@chojs/vendor-cho`)](/ar/adapters/middlewares): CORS وحدّ حجم الجسم والاستيثاق وغيرها، للموجّه المدمج وللمسارات على أي رابط.
- [تخديم مسارات chō عبر Hono](/ar/adapters/hono)
- [تخديم مسارات chō عبر Fastify](/ar/adapters/fastify)
- [تنفيذ رابط HTTP](/ar/adapters/custom): سجّل المسارات على موجّه آخر.

## جرّب: طلب واحد، وموجّهان {#try-it-one-request-two-routers}

بعد تثبيت `@chojs/vendor-hono` (الأوامر في [تخديم مسارات chō عبر Hono](/ar/adapters/hono))، احفظ هذا باسم `compare.ts` بجوار ملف `app.ts` من [تقديم كتاب بصيغة JSON](/ar/web/quick-start). ينشئ التطبيق مرتين ويرسل الطلبات الثلاثة نفسها إلى كل معالج.

```ts
import { ChoWeb } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const builtIn = await ChoWeb.create(Library, { prefix: "api" });
const onHono = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });

for (const path of ["/api/books/42", "/api/books/%", "/nowhere"]) {
  const line = [path];
  for (const app of [builtIn, onHono]) {
    const response = await app.handler(new Request("http://library" + path));
    line.push(response.status + " " + await response.text());
  }
  console.log(line.join(" | "));
}
await builtIn.close();
await onHono.close();
```

::: code-group

```sh [Deno]
deno run --allow-env compare.ts
```

```sh [Node.js]
npx tsx compare.ts
```

```sh [Bun]
bun run compare.ts
```

:::

```text
/api/books/42 | 200 {"id":"42","title":"The Odyssey"} | 200 {"id":"42","title":"The Odyssey"}
/api/books/% | 400 {"error":"The path parameter \"id\" cannot be decoded"} | 200 {"id":"%","title":"The Odyssey"}
/nowhere | 404 Not Found | 404 404 Not Found
```

المسار المطابق يجيب بالإجابة نفسها على الاثنين. وصفّا الجدول الخاصّان بالموجّه يظهران في السطرين الآخرين: المعامل المشوَّه، وإجابة عدم التطابق.
