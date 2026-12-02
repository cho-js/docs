---
description: "كيف تصدّر وحدة رمزًا، وما الذي تستطيع وحدة مستوردة حقنه، وما يبلّغ عنه chō لرمز خاص أو ملتبس أو معاد تصديره."
---

# شارك المزوّدات بين الوحدات

تتحكم الوحدة في رموز (tokens) التبعيات التي تستطيع الوحدات الأخرى حلّها. في هذا المثال، تصدّر وحدة الفهرس الرمز `Catalog` وتُبقي إعداد فرعها خاصًّا. تستورد وحدة التقارير وحدة الفهرس لتستخدم المخزن.

## قواعد النطاق {#scope-rules}

في [مشروع ثُبِّت فيه `@chojs/web`](/ar/guide/getting-started)، احفظ هذا الملف باسم `reports.ts`.

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Catalog {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Catalog],
  exports: [Catalog],
})
class CatalogModule {}

@Injectable([Catalog])
class Reports {
  constructor(readonly catalog: Catalog) {}
}

@Controller({ route: "reports", dependencies: [Reports] })
class ReportsDesk {
  constructor(readonly reports: Reports) {}

  @Get("branch")
  branch() {
    return this.reports.catalog.branch;
  }
}

@Module({ imports: [CatalogModule], providers: [Reports], controllers: [ReportsDesk] })
export class ReportsModule {}

const app = await ChoWeb.create(ReportsModule);
try {
  const response = await app.handler(new Request("http://library/reports/branch"));
  console.log(await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env reports.ts
```

```sh [Node.js]
npx tsx reports.ts
```

```sh [Bun]
bun run reports.ts
```

:::

يطبع `central`. في Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG`. دون هذا الخيار (flag)، يتوقف Deno ويطلب الإذن.

يستطيع `Reports` حقن `Catalog` لأن وحدته تستورد `CatalogModule` مباشرة وتلك الوحدة تصدّر الرمز. يبقى `BRANCH` خاصًّا. يبقى الفهرس يتلقى إعداد وحدته هو، حتى لو صرّحت وحدة التقارير بمزوّد آخر لـ `BRANCH`.

لترى الحدّ، اطلب الرمز الخاص من الخارج. غيّر `Reports` إلى `@Injectable([Catalog, BRANCH])` مع معامل ثانٍ للباني، `readonly branch: string`، وشغّل الملف مرة أخرى. لا يبدأ التطبيق:

```text
ChoError: Cannot resolve InjectionToken(branch) (argument #1) of Reports in module ReportsModule. Provide it there or import a module that exports it.
```

يشرح [قراءة خطأ في التوصيل](/ar/di/overview#read-a-wiring-error) كل جزء من تلك الرسالة.

## تتبّع عملية بحث {#follow-a-lookup}

1. ابدأ من الوحدة التي تصرّح بالمستهلك. التصريح المحلي له الأولوية.
2. افحص تصديرات استيراداتها المباشرة. تستطيع وحدة أن تعيد تصدير رمز مرئي لتجعله متاحًا مستوى واحدًا أبعد.
3. إذا صدّر استيرادان تصريحين مختلفين للرمز المطلوب، كان الحلّ ملتبسًا. استخدم رموزًا مختلفة لقيم مختلفة أو صرّح بمزوّد محلي لاختيار القيمة المقصودة.

استيراد الوحدة نفسها عبر مسارين يشارك تصريحاتها. تسجيل صنف المزوّد نفسه في وحدتين ينشئ نسختين. هذا الفرق مهم لمجمّعات الاتصالات وللمخازن في الذاكرة.

ينتج عن هذه القواعد حدّان، ولكل منهما خطؤه عند بدء التشغيل.

| التصريح | الرمز | الرسالة |
| --- | --- | --- |
| `exports: [CatalogModule]` في وحدة تستورد `CatalogModule` | `CHO_CORE_INVALID_EXPORT` | `Module Shared exports the imported module CatalogModule. Re-exporting a module is not supported; export the tokens you need instead.` |
| استيرادان، `CatalogModule` و`Archive`، يوفّر كل منهما `Catalog` ويصدّره | `CHO_CORE_AMBIGUOUS_TOKEN` | `Catalog is ambiguous in module Library: CatalogModule, Archive export different instances of it. Provide Catalog in Library to choose which one to use.` |

تعيد الوحدة تصدير الرموز، لا الوحدات: اكتب `exports: [Catalog]` في الوحدة التي تستورد `CatalogModule`. الرمز الملتبس خطأ فقط عندما يحقنه شيء أو يصدّره.

## أضف متحكّمًا {#add-a-controller}

سجّل المتحكّم في القائمة `controllers` للوحدة التي تملك نقاط دخوله. سجّل خدماته في `providers` أو استوردها من وحدة أخرى. تستطيع وحدة أن تذكر رموزًا مرئية في `dependencies` لتتلقى قيمها المحلولة في بانيها هي.

استيرادات الوحدات تتحكم في الرؤية، لا في عناوين URL. لوضع مسارات وحدة واحدة تحت مقطع مسار مشترك، أعطِ الوحدة مسارًا: مع `@Module({ route: "v1", controllers: [Books] })`، المتحكّم الذي مساره `books` يجيب عند `/v1/books`. وحدة الرسائل تأخذ الخيار `topic` بالطريقة نفسها. لمقطع تشترك فيه كل وحدات التطبيق، استخدم `prefix` الخاص بتطبيق الويب، ولمساحة أسماء مشتركة للمواضيع استخدم `prefix` الخاص بتطبيق الرسائل. [ربط التوابع بعناوين URL](/ar/web/routing) · [سمِّ موضوعًا](/ar/message/topics)

## أعدّ نسختين من عميل واحد {#configure-two-instances-of-one-client}

رمز الصنف يحدّد تصريحًا مرئيًّا واحدًا. عندما تحتاج وحدة إلى عميلين بإعدادين مختلفين، أعطِ كلًّا منهما رمزًا مختلفًا ووفّر الاثنين من وحدة واحدة. تبقى الأنواع نفسها بينما تميّز الهويات بين عمليات البحث. يمكن أن تحلّ هذه الوحدة محلّ `CatalogModule` في ملف كالملف أعلاه.

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

class CatalogClient {
  constructor(readonly base: URL) {}
}

const ARCHIVE = token<CatalogClient>("archive catalog");
const CURRENT = token<CatalogClient>("current catalog");

@Injectable([ARCHIVE, CURRENT])
class CompareEditions {
  constructor(readonly archive: CatalogClient, readonly current: CatalogClient) {}
}

@Module({
  providers: [
    provider({ provide: ARCHIVE, factory: () => new CatalogClient(new URL("https://archive.example")) }),
    provider({ provide: CURRENT, factory: () => new CatalogClient(new URL("https://catalog.example")) }),
    CompareEditions,
  ],
  exports: [CompareEditions],
})
class EditionsModule {}
```

تستطيع وحدة مستهلكة أن تستورد `EditionsModule` وتحقن `CompareEditions`. متحكّم هناك يعيد `[compare.archive.base.host, compare.current.base.host]` يجيب بـ `["archive.example","catalog.example"]`. إبقاء رموز العملاء خاصة يسمح للوحدة المالكة بتغيير تفاصيل الاتصال دون تغيير كل مستورِد. إذا احتاج مستورِد إلى إعداد مختلف، فصرّح له بمزوّد مستقل واستخدم رمز ذلك المزوّد صراحة.

عندما تملك وحدة مكتبة مزوّدًا افتراضيًّا، استخدم [إعداد الوحدات](/ar/di/configured-modules) لتوفير إعدادات النشر ومشاركة النسخة المُعدّة بين المستهلكين.
