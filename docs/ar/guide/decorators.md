---
description: "نمط المزخرفات الذي يتوقعه chō، وما تحتاج إليه كل بيئة تشغيل لتشغيل TypeScript المزخرف، وأين توضع قارئات الوسطاء والبرمجيات الوسيطة."
---

# إعداد المزخرفات

تسجّل المزخرفات (decorators) الأصناف والتوابع والتبعيات التي سيربطها chō معًا عند بدء التشغيل. تتحقق أنواع TypeScript من توافق التصريحات مع الشيفرة. في وقت التشغيل، يستخدم chō الرموز (tokens) الفعلية الممرَّرة إلى المزخرفات.

## اختيار نمط المترجم {#select-a-compiler-mode}

للمزخرفات القياسية، استخدم TypeScript 5 أو أحدث واحذف `experimentalDecorators`. إذا كان مشروع قائم يفعّل `experimentalDecorators`، فإن chō يقبل أيضًا اصطلاح الاستدعاء القديم ذاك. تستطيع مشاريع Deno و Bun و Node أن تتشارك الأصناف المزخرفة.

يعمل حقن التبعيات من دون `emitDecoratorMetadata` ومن دون استيراد `reflect-metadata`. تختفي الواجهة أثناء الترجمة البرمجية، فأعطِ القيم التي لها شكل واجهة رمزًا ذا نوع.

```ts
import { Injectable, token } from "@chojs/web";

export const SHELF = token<string>("default shelf");

@Injectable([SHELF])
export class LabelPrinter {
  constructor(readonly shelf: string) {}
}
```

يربط المزخرف `SHELF` بالموضع صفر في الدالة البانية. ما زالت الوحدة بحاجة إلى تزويد قيمة لذلك الرمز: تكمل صفحة [تزويد القيم بالرموز والمصانع](/ar/di/providers) هذه الطابعة وتشغّلها.

## ما تحتاج إليه كل بيئة تشغيل {#what-each-runtime-needs}

| بيئة التشغيل | لتشغيل TypeScript المزخرف |
| --- | --- |
| Deno | لا شيء. يشغّل `deno run` مزخرفات TypeScript مباشرةً. |
| Bun | لا شيء. يشغّل `bun run` مزخرفات TypeScript مباشرةً. |
| Node.js | أداة تحوّلها. شغّل الملفات بـ `tsx` (`npm install --save-dev tsx`، ثم `npx tsx main.ts`)، أو ترجم التطبيق بـ TypeScript 5 أو أحدث. |
| Cloudflare Workers | Wrangler، الذي يحزّم نقطة الدخول المكتوبة بـ TypeScript. |

تثبّت المشاريع التي يولّدها `cho new` الأداة `tsx` لهذا السبب، على كل بيئة تشغيل: فهي تشغّل المشروع واختباراته على Node.js. تتضمن صفحة [تشغيل chō على منصّتك](/ar/guide/runtimes) الأوامر وملف `tsconfig.json` الخاص بـ Node.js.

## لا مزخرفات للمعاملات {#no-parameter-decorators}

ضع قارئات وسطاء الويب على التابع. ترتيبها هو ترتيب القيم المزوَّدة عند الإرسال (dispatch). يجوز أن يأخذ التابع السياق أيضًا بعد تلك القيم. في مشروع ثُبّت فيه `@chojs/web`، احفظ هذا باسم `editions.ts`:

```ts
import { Args, ChoWeb, Controller, Get, Module, Param, Query } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"), Query("edition"))
  find(id: string, edition: string | undefined) {
    return { id, edition: edition ?? "first" };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  for (const path of ["/books/42?edition=second", "/books/42"]) {
    const response = await app.handler(new Request("http://library" + path));
    console.log(await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env editions.ts
```

```sh [Node.js]
npx tsx editions.ts
```

```sh [Bun]
bun run editions.ts
```

:::

```text
{"id":"42","edition":"second"}
{"id":"42","edition":"first"}
```

يقرأ التابع `GET /books/42?edition=second` على أنه الزوج `"42"` و`"second"`. على Deno، يسمح الخيار (flag) `--allow-env` لـ chō بقراءة متغيّرَي التصحيح `CHO_DEBUG` و`CHO_DEBUGLOG`. من دون هذا الخيار، يتوقف Deno ويطلب الإذن. تتناول صفحة [اربط بيانات الطلب بوسائط التابع](/ar/web/arguments) الأجسام المحلَّلة والقارئات المخصصة.

## الترتيب والوراثة {#order-and-inheritance}

استخدم `@Middlewares(first, second)` واحدًا عندما يكون ترتيب التنفيذ مهمًا. ضع تصريحات التوجيه والإدخال معًا على توابع المثيل العامة. يستطيع متحكّم مشتق أن يعيد استخدام تابع أساسي مزخرف. ويستطيع التابع المعاد تعريفه أن يحتفظ بالمسار الموروث أو أن يزوّد مزخرف مسار جديدًا.

بعد إعادة هيكلة صنف أساسي، استخدم `printEndpoints(app)` من `@chojs/dev` لرؤية الأسلوب والمسار والمتحكّم الفعلية. ثبّت الحزمة بـ `deno add jsr:@chojs/dev` أو `npx jsr add @chojs/dev` أو `bunx jsr add @chojs/dev`، واحفظ هذا باسم `inherit.ts` وشغّله كما سبق.

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { printEndpoints } from "@chojs/dev";

class Listing {
  @Get("")
  list() { return ["The Odyssey"]; }
}

@Controller({ route: "books" })
class Books extends Listing {}

@Controller({ route: "maps" })
class Maps extends Listing {
  @Get("all")
  override list() { return ["Ithaca"]; }
}

@Module({ controllers: [Books, Maps] })
class Library {}

const app = await ChoWeb.create(Library);
printEndpoints(app);
await app.close();
```

```text
HTTP
GET  /books     Books.list  Library
GET  /maps/all  Maps.list   Library
```

يرث `Books` مسار `Listing.list`. يعيد `Maps` تعريف التابع ويصرّح بمساره الخاص. [فحص تطبيق](/ar/advanced/inspect-application)

## نقل متحكّم بين بيئات التشغيل {#move-a-controller-between-runtimes}

أبقِ المزخرفات وقائمة تبعيات الدالة البانية الصريحة في الملف المصدري المشترك. ضع واجهات API الخاصة ببيئة التشغيل، للمستمع أو للعملية، في ملف الإقلاع. عندما يتغيّر ملف الإقلاع من Deno إلى Node.js، تأكّد من أن سلسلة أدوات TypeScript فيه ما زالت تحوّل صيغة المزخرفات المختارة.
