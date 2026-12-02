---
description: "استخدم حاقن chō دون موزّع HTTP أو CLI أو رسائل. صفحة لمؤلفي المشغّلات والإضافات."
---

# استخدام الحاقن مباشرة

::: warning لمؤلفي المشغّلات والإضافات
هذه الصفحة موجّهة لمن يبني نوعًا جديدًا من نقاط الدخول أو إضافة على مخطط التبعيات في chō. التطبيق لا يحتاج إليها: تصدّر `@chojs/web` و `@chojs/command` و `@chojs/message` كل مزخرف (decorator) وكل دالة مساعدة للمزوّدات يستخدمها التطبيق. الحزمة `@chojs/core` داخلية. واجهتها البرمجية، وقبل كل شيء دوالها المكتوبة بصيغة `snake_case`، قد تتغير في أي إصدار دون إصدار رئيسي جديد. ثبّت الإصدار الذي تبني عليه، وافحص إضافتك عند الترقية.
:::

استخدم `@chojs/core` عندما يحتاج مشغّل إلى مخطط التبعيات في chō دون موزّع HTTP أو CLI أو رسائل.

## حلّ خدمة {#resolve-a-service}

ثبّت `@chojs/core`.

::: code-group

```sh [Deno]
deno add jsr:@chojs/core
```

```sh [Node.js]
npx jsr add @chojs/core
```

```sh [Bun]
bunx jsr add @chojs/core
```

:::

احفظ هذا الملف باسم `main.ts`.

```ts
import { Injectable, Injector, Module, provider, token } from "@chojs/core";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Stamp {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Stamp],
})
class Library {}

const injector = new Injector(Library);
try {
  const stamp = await injector.resolve(Stamp);
  console.log(stamp.branch); // central
} finally {
  await injector.dispose();
}
```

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

يطبع `central`. على Deno، يسمح `--allow-env` للحاقن بقراءة `CHO_DEBUG` و `CHO_DEBUGLOG` دون طلب إذن.

يتحقق المُنشئ من التصريحات ومن روابط التبعيات بشكل متزامن. يهيّئ `resolve(token, owner?)` التبعيات المطلوبة. المالك الافتراضي هو الوحدة الجذر. استدعِ `await injector.init()` لتهيئة المخطط كله مسبقًا. يحرّر التحرير القيم بعكس ترتيب إنشائها.

## فحص المخطط أو توسيعه {#inspect-or-extend-the-graph}

| نقطة الدخول | الاستخدام |
| --- | --- |
| [`@chojs/core`](/api/core) | `Injector`، والمزخرفات، والدوال المساعدة للمزوّدات والرموز (tokens) |
| [`@chojs/core/di`](/api/core-di) | أنواع المخطط، وتوحيد المزخرفات، وسجلات البيانات الوصفية، والدوال المساعدة للمعالجات القابلة للحقن |
| [`@chojs/core/utils`](/api/core-utils) | تركيب البرمجيات الوسيطة (middleware)، واكتشاف بيئة التشغيل، والوصول إلى متغيرات البيئة، وسجلات التنقيح |
| [`@chojs/core/utils/test_utils`](/api/core-utils-test_utils) | دوال مساعدة لاختبار اصطلاحات استدعاء المزخرفات والتقاط خرج الطرفية |

يصف `injector.meta` التصريحات، ويصف `injector.graph` روابطها بعد الحلّ. يعطي `injector.modules()` الوحدات المستورَدة قبل الوحدات التي تستوردها. يعدّد `injector.controllers()` المتحكّمات في النطاقات التي صرّحت بها. استخدم `node.owner` عند حلّ متحكّم حصلت عليه من هذا المكرِّر.

## الحلّ في نطاق وحدة {#resolve-in-the-scope-of-a-module}

يبحث `resolve(token, owner)` عن الرمز في نطاق `owner`: ما توفّره تلك الوحدة، وما تصدّره الوحدات التي تستوردها. احفظ هذا الملف باسم `scope.ts` وشغّله مثل `main.ts`. توفّر `Accounts` الصنف `Ledger` ولا تصدّره، فلا تستطيع الوحدة الجذر رؤيته.

```ts
import { Injectable, Injector, isChoError, Module } from "@chojs/core";

@Injectable()
class Ledger {}

@Module({ providers: [Ledger] })
class Accounts {}

@Module({ imports: [Accounts] })
class Library {}

const injector = new Injector(Library);
try {
  const ledger = await injector.resolve(Ledger, Accounts);
  console.log(ledger instanceof Ledger);
  await injector.resolve(Ledger);
} catch (error) {
  if (!isChoError(error, "CHO_CORE_NOT_VISIBLE")) throw error;
  console.log(error.message);
} finally {
  await injector.dispose();
}
```

```text
true
Ledger is not visible in module Library
```

أضف `exports: [Ledger]` إلى `Accounts` فينجح الاستدعاء الثاني للدالة `resolve`. يحلّ الموزّع المخصّص متحكّمًا في النطاق الذي صرّح به باستخدام `injector.resolve(controller.token, controller.owner)`. [`CHO_CORE_NOT_VISIBLE`](/ar/reference/error-codes#CHO_CORE_NOT_VISIBLE)

## معرفة الوحدة المالكة لمزوّد {#see-which-module-owns-a-provider}

تقرأ أدوات التطوير التصريحات نفسها دون إنشاء أي شيء. ثبّت `@chojs/dev` بالطريقة نفسها التي ثبّتّ بها `@chojs/core`، وأضف الاستيراد في أعلى `main.ts`، وأضف السطرين الآخرين في آخره.

```ts
import { inspect, toMermaid } from "@chojs/dev";

const graph = inspect(Library);
console.log(toMermaid(graph));
```

بعد `central`، يطبع التشغيل المخطط بصيغة Mermaid المصدرية:

```text
flowchart LR
  subgraph n0["Library"]
    n1["InjectionToken(branch)"]
    n2["Stamp"]
  end
  n2 --> n1
```

يقرأ `inspect(Library)` تصريحات المزوّدات وروابط التبعيات دون تشغيل الدالة المصنعية للرمز `BRANCH`. يتجه السهم من `Stamp` إلى رمز الفرع الذي يحقنه، داخل `Library`. [فحص تطبيق](/ar/advanced/inspect-application) · [`ModuleScope`](/api/core#symbol-ModuleScope)

## تركيب البرمجيات الوسيطة {#compose-middleware}

يبني `compose(middlewares, endpoint)` سلسلة تكتمل دون نتيجة، كما في مستهلك الرسائل. أما الصيغة التي تقبل واصف نتيجة فتتحقق أيضًا من القيم التي يجوز لبرمجية وسيطة أن تعيدها بدل نتيجة ما بعدها في السلسلة. يستخدم HTTP ذلك للاستجابات، ويستخدمه CLI لرموز الخروج. الاستدعاء الثاني للدالة `next()` من البرمجية الوسيطة نفسها يُرفض.

يستطيع مشغّل المهام أن يستخدم نتيجة رقمية للتمييز بين مهمة مكتملة ومهمة متخطّاة. أعطِ `compose` نوع السياق، ونقطة النهاية، ودالة شرطية تتعرّف على النتائج الصالحة. احفظ هذا الملف باسم `skip.ts` وشغّله مثل `main.ts`. تكتمل المهمة المعطّلة بالحالة 2 قبل تشغيل نقطة النهاية، فيطبع الملف `2`.

```ts
import { compose, type MiddlewareFn, type ResultKind } from "@chojs/core/utils";

type Job = { name: string; enabled: boolean };
const exitStatus: ResultKind<number> = {
  is: (value): value is number => typeof value === "number" && Number.isInteger(value),
  noun: "exit status",
  name: "an exit status",
};
const skipDisabled: MiddlewareFn<Job, number> = (job, next) =>
  job.enabled ? next() : 2;

const run = compose([skipDisabled], async (job: Job) => {
  console.log(job.name);
  return 0;
}, exitStatus);

console.log(await run({ name: "inventory", enabled: false })); // 2
```

في تسليم ينجح أو يرمي خطأ فقط، احذف واصف النتيجة واستخدم الصيغة التي لا تعيد قيمة. عندئذ تستطيع برمجية وسيطة إنهاء التسليم بأن تعود قبل استدعاء `next`. استدعِ `next` مرة واحدة في كل استدعاء. [`compose`](/api/core-utils#symbol-compose)

للاطلاع على مثال عملي لاكتشاف مخصّص للتوابع، انظر [بناء مشغّل للتوابع المزخرفة](/ar/advanced/cho-module).
