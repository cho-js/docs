---
description: "شغّل تطبيق HTTP مبنيًا بـ chō على هيئة Cloudflare Worker، مع مشروع Wrangler، وارتباط (binding) يقرؤه مزوّد، ونقطة دخول مؤجّلة."
---

# تقديم تطبيق HTTP على Cloudflare Workers

Cloudflare Workers هي بيئة التشغيل الرابعة المدعومة رسميًا في chō إلى جانب Node.js و Deno و Bun. يتلقى الـ Worker كائن `Request` من Fetch من المنصة. صدّر `app.handler` باسم `fetch` وتتكفّل Cloudflare بالمستمع. لا يوجد `serve()` في Worker. يدعم هذا النموذجَ كلٌّ من الموجّه المدمج و Hono.

## إنشاء مشروع Worker {#create-a-worker-project}

مشروع Worker هو مشروع npm فيه Wrangler، أداة سطر الأوامر من Cloudflare، بوصفه تبعية تطوير. يحزّم Wrangler نقطة الدخول المكتوبة بـ TypeScript ويشغّلها محليًا في `workerd`، بيئة تشغيل Workers.

```sh
mkdir library-api
cd library-api
npm init -y
npm pkg set type=module
npm install --save-dev wrangler
npx jsr add @chojs/web
```

لا حاجة إلى `tsconfig.json` لتشغيل الـ Worker.

## توصيل ارتباط (binding) بمزوّد {#connect-a-binding-to-a-provider}

احفظ نقطة الدخول هذه باسم `src/index.ts`.

<<< @/examples/web/worker.ts

احفظ هذا باسم `wrangler.toml` في جذر المشروع. يسمّي نقطة الدخول ويزوّد الارتباط.

```toml
name = "library-api"
main = "src/index.ts"
compatibility_date = "2025-09-01"
keep_names = true

[vars]
BRANCH = "central"
```

شغّل الـ Worker محليًا:

```sh
npx wrangler dev
```

في طرفية ثانية، اطلب المسار:

```console
$ curl http://localhost:8787/branch
{"branch":"central"}
```

أثناء `ChoWeb.create(Library)`، ينشئ الحاقن `BranchConfig`. يقرأ حقله `name` الارتباط `BRANCH`، ويستخدم المتحكّم تلك القيمة لكل استجابة. للعمل الذي يجب أن يستمر بعد إعادة الاستجابة، استورد `waitUntil` من `cloudflare:workers` ومرّر إليه الوعد (promise) أثناء معالجة الطلب. مع Hono، يستطيع [السياق الأصلي](/ar/adapters/hono#forward-worker-bindings) أيضًا أن يكشف الارتباطات وسياق التنفيذ.

يحافظ `keep_names` على أسماء الأصناف والدوال أثناء التحزيم، ما يُبقي أسماء المتحكّمات في السجلات والتشخيصات ووسوم OpenAPI المولّدة. لإعدادات تصحيح chō، مرّر قيم البيئة المعنية إلى [`setEnv`](/ar/guide/environment#supply-worker-bindings-before-startup) من `@chojs/web` قبل إنشاء التطبيق. [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging)

## إنشاء التطبيق عند أول طلب {#create-the-application-on-the-first-request}

لا ينفّذ الـ Worker عمليات إدخال وإخراج (I/O) خارج الطلب. تنشئ نقطة الدخول أعلاه التطبيق في نطاق الوحدة، وهذا صحيح عندما تكتفي كل دالة بانية وكل مصنع (factory) بحساب قيم أو قراءة ارتباطات. إذا فتح أحدها اتصالًا أو نفّذ عملية إدخال وإخراج أخرى، فأنشئ التطبيق داخل معالج fetch واحتفظ بوعده.

تفعل نقطة الدخول هذه ذلك لملف `app.ts` من صفحة [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، المحفوظ باسم `src/app.ts`. احفظها باسم `src/index.ts`.

```ts
import { createApp } from "./app.ts";

let ready: ReturnType<typeof createApp> | undefined;
export default {
  async fetch(request: Request) {
    ready ??= createApp().catch((error) => {
      ready = undefined;
      throw error;
    });
    return (await ready).handler(request);
  },
};
```

ينشئ الطلب الأول التطبيق. تتشارك الطلبات المتزامنة وعد التهيئة، وتعيد الطلبات اللاحقة في العازل (isolate) نفسه استخدام التطبيق. إذا فشل الإنشاء، يُمسح الوعد لكي يحاول الطلب التالي من جديد. أثناء تشغيل `npx wrangler dev`، يعيد `curl http://localhost:8787/api/books/42` القيمة `{"id":"42","title":"The Odyssey"}`.

قد يُتخلَّص من العازل في أي وقت. الحالة الدائمة التي يجب أن تبقى بعده مكانها ارتباط خارجي أو خدمة خارجية.

## تشغيل مثال المستودع {#run-the-example-of-the-repository}

يتضمن مستودع إطار العمل Worker أكبر، وإعدادات Wrangler الخاصة به، ومسارات TypeScript تشير إلى حزم chō المحلية. من نسخة من [مستودع chō](https://github.com/cho-js/cho)، شغّل:

```sh
cd examples/worker
npx wrangler dev
```

في طرفية ثانية، اطلب التحية. يقرأ المتحكّم معامل الاستعلام `name` ويستخدم التحية من مثيل `Config` المحقون فيه.

```console
$ curl 'http://localhost:8787/hello?name=Ada'
{"message":"Hello, Ada"}
```

جرّب `/hello?name=` لتحصل على استجابة `400`. يجدول المثال أيضًا تحديثًا لعدّاد الزيارات باستخدام `waitUntil`. بعد انتهاء العمل، يعرض `GET /visits` العدد في العازل الحالي. استخدم ارتباطًا دائمًا لعدّاد مشترك بين العوازل. [مصدر المثال وإعدادات Wrangler](https://github.com/cho-js/cho/tree/main/examples/worker)

## ما الذي يعمل في workerd {#what-runs-in-workerd}

تشغّل مهمة CI المخصصة في chō اختبارات النواة والويب والرسائل والبرمجيات الوسيطة (middleware) المدمجة لـ HTTP و Hono و OpenAPI داخل بيئة التشغيل `workerd` من Cloudflare. تستخدم المجموعة تاريخ التوافق `2025-09-01`. تفعّل عدّة الاختبار `nodejs_compat` من أجل تأكيدات Node. تعمل اختبارات التطبيق والارتباطات المنفصلة من دون هذا الخيار (flag)، وكذلك الـ Worker أعلاه.

على Workers، سلّم الرسائل محليًا باستخدام `app.handle`. شغّل اتصالات وسيط الرسائل لـ Kafka و NATS في عملية Node.js أو Deno أو Bun. واجهة CLI و Fastify ومستمعات العملية مثل [`serve()`](/api/web-serve#symbol-serve) خارج مجموعة اختبارات Workers. لإعادة إنتاج فحوص بيئة التشغيل من نسخة chō المحلية، شغّل `tools/workerd/run.sh`. [عدّة اختبار إطار العمل](https://github.com/cho-js/cho/tree/main/tools/workerd)
