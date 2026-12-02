---
description: "أنشئ نوعًا جديدًا من نقاط الدخول على chō، وهو مهمة مسمّاة، باستخدام مزخرف للتوابع ومشغّل يعمل فوق الحاقن."
---

# بناء مشغّل للتوابع المزخرفة

::: warning لمؤلفي المشغّلات والإضافات
هذه الصفحة موجّهة لمن يضيف نوعًا جديدًا من نقاط الدخول إلى chō. التطبيق لا يحتاج إليها. وهي تستخدم `@chojs/core`، وهي حزمة داخلية: واجهتها البرمجية، وقبل كل شيء دوالها المكتوبة بصيغة `snake_case`، قد تتغير في أي إصدار دون إصدار رئيسي جديد. ثبّت الإصدار الذي تبني عليه، وافحص إضافتك عند الترقية.
:::

محوّل النقل يستهلك مسارات يفهمها chō مسبقًا. أما الحزمة التي تقدّم نوعًا جديدًا من نقاط الدخول فعليها أيضًا أن تصف التوابع وتكتشفها بنفسها. ينفّذ هذا المثال مهمة مسمّاة تعمل عند الطلب.

## التصريح بمهمة {#declare-a-job}

ثبّت `@chojs/core` كما في [استخدام الحاقن مباشرة](/ar/advanced/core#resolve-a-service). احفظ المزخرف (decorator) باسم `job.ts`.

<<< @/examples/jobs/job.ts

يستدعي `@Job("refresh")` الدالة [`decorated_method`](/api/core-di#symbol-decorated_method) لتوحيد وسائط المزخرفات القياسية والقديمة. ويكتب رمزًا (symbol) خاصًّا بالحزمة في البيانات الوصفية للتابع.

## اكتشاف المهام وتشغيلها {#discover-and-run-the-jobs}

احفظ المشغّل بجانبه باسم `main.ts`.

<<< @/examples/jobs/main.ts

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```text
Jobs: refresh, reindex
Catalog refreshed
```

1. يعطي `injector.controllers()` كل متحكّم مع الوحدة التي صرّحت به. يقرأ المشغّل التوابع التي تحمل رمز المهمة فقط، ويرفض الأسماء العامة المكررة.
2. تُطبع قائمة الأسماء قبل إنشاء أي متحكّم. ولذلك يبقى سرد المهام مستقلًّا عن الموارد التي تحتاج إليها المهمة.
3. استدعاء الدالة المسجّلة يحلّ المتحكّم في `node.owner` ويستدعي التابع على النسخة، مع الحفاظ على `this`.
4. يحرّر `finally` الحاقن عند النجاح وعند الفشل.

## جرّب {#try-it}

غيّر `@Job("reindex")` إلى `@Job("refresh")` وشغّل `main.ts` مرة أخرى. يفشل الاكتشاف قبل تشغيل أيٍّ من المهمتين: تنتهي العملية بالخطأ غير الملتقَط `Error: Duplicate job: refresh`، ولا تطبع القائمة ولا `Catalog refreshed`.

## توسيع العقد {#extend-the-contract}

لدعم البرمجيات الوسيطة (middleware)، حدّد ما يعيده الاستدعاء التالي في السلسلة. اجمع البرمجيات الوسيطة للوحدة المصرِّحة ثم للمتحكّم ثم للتابع، بهذا الترتيب. استخدم [`resolve_handle`](/api/core-di#symbol-resolve_handle) لأصناف البرمجيات الوسيطة القابلة للحقن، و[`compose`](/api/core-utils#symbol-compose) من `@chojs/core/utils` للتوزيع. حدّد هل تنتشر الأخطاء أم تُترجم أم تُعدّ مسوّاة. انشر هذه الدلالات مع مزخرفك وأنواع السياق.

اختبر الإضافة مع المزخرفات القياسية والقديمة، والتوابع الموروثة، والأسماء المكررة، ومهمة غير متزامنة فاشلة.

## اختبار اصطلاحَي المزخرفات {#exercise-both-decorator-conventions}

تستطيع أدوات الاختبار في الحزمة الأساسية تطبيق `Job` على تابع عادي بشكلَي الاستدعاء المدعومَين. استخدم تابعًا جديدًا أو صنفًا جديدًا لكل حالة، حتى لا تكفي البيانات الوصفية لحالة لإنجاح الأخرى. احفظ هذا الملف باسم `conventions.ts` بجانب `job.ts` وشغّله مثل `main.ts`.

```ts
import { read_method_metadata } from "@chojs/core/di";
import { legacy, tc39, tc39_record } from "@chojs/core/utils/test_utils";
import { Job } from "./job.ts";

class OlderJobs { refresh() {} }
legacy(Job("refresh"), OlderJobs, "refresh");
console.log(read_method_metadata(OlderJobs, "refresh"));

class StandardJobs { refresh() {} }
const method = StandardJobs.prototype.refresh;
tc39(Job("refresh"), method, "refresh");
console.log(tc39_record(method, "refresh"));
```

يحمل السجلّان رمز المهمة والاسم `refresh`. على Deno يكون الخرج:

```text
{ Symbol(library.jobs.name): "refresh" }
{ Symbol(library.jobs.name): "refresh" }
```

يطبع Node.js و Bun السجلّين نفسيهما، كلٌّ بتنسيقه.

## التقاط خرج تشغيل {#capture-the-output-of-a-run}

في إضافة CLI، التقط الخرج العام والنتيجة الرقمية معًا. احفظ هذا الملف باسم `capture.ts` وشغّله بالطريقة نفسها. يطبع النتيجة `0` ومصفوفة الأسطر التي سُجّلت، وهي `Catalog refreshed`.

```ts
import { capture } from "@chojs/core/utils/test_utils";

const { result, output } = await capture(async () => {
  console.log("Catalog refreshed");
  return 0;
});
console.log(result, output.log); // 0, ["Catalog refreshed"]
```

[`@chojs/core/utils/test_utils`](/api/core-utils-test_utils)
