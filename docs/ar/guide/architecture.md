---
description: "كيف تحدّد الوحدات التبعيات التي يستطيع المتحكّم حقنها، وما الذي يجهّزه chō عند بدء التشغيل ولكل طلب أو أمر أو رسالة."
---

# الوحدات والتبعيات والإرسال

تحدّد تصريحات الوحدات التبعيات التي يستطيع المتحكّم استخدامها. يحلّ الحاقن تلك التبعيات عندما ينشئ المتحكّم. عند الإرسال (dispatch)، يحدّد أسلوب HTTP والمسار، أو اسم الأمر، أو موضوع الرسالة، أيّ تابع من توابع المتحكّم يُنفَّذ.

## تحديد مالك التبعية {#decide-who-owns-a-dependency}

![تستورد Library الوحدة CatalogModule وتصرّح بالمتحكّم Books. تزوّد CatalogModule الرمز Catalog وتصدّره. يجعل الاستيراد ذلك الرمز متاحًا لـ Books كي يحقنه.](/diagrams/module-scope.svg)

تستورد `Library` الوحدة `CatalogModule`، التي تصدّر الرمز (token) `Catalog`. هذا يجعل الفهرس متاحًا للمتحكّم `Books` المصرّح به في `Library`. في [مشروع ثُبّت فيه `@chojs/web`](/ar/guide/getting-started)، احفظ هذا الملف باسم `library.ts`.

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
class Catalog {
  titles() { return ["The Odyssey"]; }
}

@Module({ providers: [Catalog], exports: [Catalog] })
class CatalogModule {}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get("")
  list() { return this.catalog.titles(); }
}

@Module({ imports: [CatalogModule], controllers: [Books] })
export class Library {}
```

1. `@Injectable()` يصرّح بأن `Catalog` ليست لدالته البانية تبعيات. ينفّذ تابعه `titles()` عملية الفهرس.
2. `providers: [Catalog]` اختصار لاستخدام الصنف رمزًا ودالةً بانيةً معًا. `exports: [Catalog]` يجعل الرمز مرئيًا للوحدات التي تستورد `CatalogModule`.
3. `dependencies: [Catalog]` يخبر الحاقن بأن يمرّر مثيل الفهرس المحلول وسيطًا أول إلى الدالة البانية لـ `Books`. يستدعي المعالج `this.catalog.titles()` على ذلك المثيل.
4. `@Get("")` يربط `list` بالمسار الأساسي للمتحكّم. يعيد الطلب `GET /books` القائمة بصيغة JSON.
5. `imports: [CatalogModule]` يمنح `Library` الوصول إلى الفهرس المصدَّر. يحلّ الحاقن `Books` في `Library` لأن تلك الوحدة هي التي تصرّح بالمتحكّم.

لترى استجابة المسار، احفظ هذا الملف بجانبه باسم `main.ts`. ينشئ التطبيق ويمرّر طلبًا واحدًا إلى معالجه، دون فتح منفذ.

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./library.ts";

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/books"));
  console.log(response.status, await response.text());
} finally {
  await app.close();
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

يطبع `200 ["The Odyssey"]`. على Deno، يسمح الخيار (flag) `--allow-env` لـ chō بقراءة متغيّرَي التصحيح `CHO_DEBUG` و`CHO_DEBUGLOG`. من دون هذا الخيار، يتوقف Deno ويطلب الإذن.

`Library` وحدة ميزة: وحدة تصرّح بمتحكّمات. تستطيع ميزة ثانية تستورد `CatalogModule` أن تستخدم مثيل الفهرس نفسه في الحاقن نفسه. تسجيل الصنف مرة أخرى في الميزة الثانية ينشئ تصريحًا مستقلًا. لواجهة، أو رقم، أو اتصال يُبنى بشكل غير متزامن، سجّل رمزًا ذا نوع مع مصنع (factory). [شارك المزوّدات بين الوحدات](/ar/di/modules) · [تزويد القيم بالرموز والمصانع](/ar/di/providers)

## استخراج الرسم البياني للتبعيات من هذه الأصناف {#draw-the-dependency-graph-from-these-classes}

تقرأ أدوات التطوير المزخرفات (decorators) في `library.ts` وتطبع رسمها البياني على هيئة شيفرة مصدرية لرسم Mermaid. ثبّت `@chojs/dev`:

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

احفظ هذا باسم `graph.ts`، بجانب `library.ts`:

```ts
import { toMermaid } from "@chojs/dev";
import { Library } from "./library.ts";

console.log(toMermaid(Library));
```

::: code-group

```sh [Deno]
deno run --allow-env graph.ts
```

```sh [Node.js]
npx tsx graph.ts
```

```sh [Bun]
bun run graph.ts
```

:::

```text
flowchart LR
  subgraph n0["Library"]
    n1(["Books"])
    n2[/"GET /books"/]
  end
  subgraph n3["CatalogModule"]
    n4["Catalog"]
  end
  n0 ==> n3
  n1 --> n4
  n1 --- n2
  classDef exported stroke-width:3px
  class n4 exported
```

تتبّع الاستيراد من `Library` إلى `CatalogModule` (`n0 ==> n3`)، ثم الحقن من `Books` إلى `Catalog` (`n1 --> n4`). لا تنشئ الأداة أي مثيل ولا تشغّل أي تطبيق. تغيير التصريحات يغيّر الرسم في التشغيل التالي. [فحص تطبيق](/ar/advanced/inspect-application)

## فصل عمل بدء التشغيل عن عمل الاستدعاء {#separate-startup-work-from-invocation-work}

في هذا الجدول يرمز `App` إلى الوحدة الجذر لكل تطبيق. `Library` أعلاه جذر لتطبيق ويب. يحتاج تطبيق الأوامر إلى جذر فيه متحكّم أوامر: يرمي `ChoCommand.create(Library)` الخطأ `No @Main or @Action methods found in the application`.

| الحدّ | ما الذي يجهّزه chō | ما الذي يحدث لكل مُدخل |
| --- | --- | --- |
| HTTP | `await ChoWeb.create(App)` يحلّ التبعيات ويجمّع المسارات | يطابق الموجّه الأسلوب والمسار، وينشئ سياقًا، وينفّذ سلسلة المعالجة (pipeline) المطابقة |
| الأوامر | `ChoCommand.create(App)` يتحقق من التصريحات ويبني المحلّل | `run(argv)` يختار إجراءً ويحلّ تبعياته عند أول استخدام. المساعدة والإصدار يسلكان طريقًا أقصر |
| الرسائل | `await ChoMessage.create(App)` يحلّ التبعيات ويجمّع المواضيع. `start()` يوصل الرابط (linker)، وهو الكائن الذي يزوّده المحوّل للوصول إلى وسيط الرسائل | الموضوع المطابق تمامًا يختار سلسلة معالجة. يفسّر المحوّل الاكتمال أو الردّ أو الفشل بحسب وسيط الرسائل |

يستطيع المتحكّم أن يخدم مدخلات متزامنة. تبعياته تخصّ الحاقن. أما هوية صاحب الطلب الحالي (principal)، وخيارات الأمر، وترويسات التسليم، فتخصّ ذلك الاستدعاء. تستطيع البرمجيات الوسيطة (middleware) والمعالجات تبادل القيم المشتقة عبر خريطة الحالة في السياق. [مشاركة مثيل أو إنشاء مثيل لكل عملية](/ar/di/recipes/lifetimes)

## تعيين مالك للموارد {#give-resources-an-owner}

لواجهة HTTP API ومستهلك رسائل في عملية واحدة، أنشئ تطبيق الويب ومرّر حاقنه إلى `ChoMessage.from(web.injector)`. يستطيع المتحكّمان الآن استدعاء الفهرس نفسه. استدعاءان مستقلان لـ `create` يعطيان كل تطبيق حاقنه الخاص. بين العمليات، تتطلب الحالة المشتركة مخزنًا خارجيًا.

عند الإيقاف، توقّف عن قبول المدخلات، وأنهِ العمل الجاري الذي يستخدم الفهرس، وأغلق مالك الحاقن أخيرًا. يحرّر الحاقن القيم القابلة للتحرير بعكس ترتيب إنشائها، فتستطيع الخدمة أن تنهي استخدام اتصال قبل أن يُغلق الاتصال. [شارك مخزنًا بين HTTP والرسائل](/ar/message/with-web) · [تهيئة التبعيات وتحريرها](/ar/di/lifecycle)
