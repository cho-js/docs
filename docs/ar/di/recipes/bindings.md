---
description: "وصفات مزوّدات لقيمة ثابتة، وتنفيذ لواجهة، واسم بديل، ومصنع، ومجموعة، في ملف واحد قابل للتشغيل."
---

# تزويد قيمة أو صنف أو اسم بديل أو مصنع

يقبل chō صنفًا مزخرفًا بـ [`@Injectable`](/api/core#symbol-Injectable) مباشرةً في `providers` عندما يبحث عنه المستهلكون بالصنف. للربط الصريح، في chō شكل واحد لكائن المزوّد. `provide` هو الرمز (token) الذي يطلبه المستهلكون، و`deps` يسرد المدخلات بالترتيب، و`factory` يعيد القيمة التي يتلقونها.

يستخدم العمود الأول الأسماء التي يطلقها NestJS و Angular على أنماط الربط هذه. لا توجد في chō خيارات كهذه: كل واحد منها مصنع (factory).

| نمط الربط | في chō |
| --- | --- |
| `useValue` | أعد قيمة الإعداد أو الكائن الموجود من مصنع بلا وسطاء |
| `useClass` | أنشئ التنفيذ المختار في مصنع الرمز العام |
| `useExisting` | اعتمد على الرمز الأصلي وأعد الكائن المحلول |
| `useFactory` | أدرج رموز المدخلات واحسب النتيجة أو حمّلها بشكل غير متزامن |
| مزوّد متعدد (multi-provider)، أي عدة مزوّدات تحت رمز واحد | أعطِ كل مساهمة رمزها الخاص واجمعها بمصنع يعيد مصفوفة |

تبني الوصفات الأربع الأولى طابعة ملصقات لمكتبة. كل مقتطف جزء من المثال القابل للتشغيل نفسه، `labels.ts`، الذي يشغّله قسم [ربط الوصفات معًا](#wire-the-recipes-together).

## حقن قيمة ثابتة {#inject-a-fixed-value}

<<< @/examples/di/labels.ts#value

يستطيع المستهلك الآن أن يطلب `BRANCH` بوصفه سلسلة نصية. لتزويد كائن موجود، التقطه في المصنع، مثل `factory: () => settings`. يتلقى كل مستهلك لذلك التصريح الكائن الذي زوّدته.

## اختيار تنفيذ لواجهة {#select-an-implementation-for-an-interface}

<<< @/examples/di/labels.ts#class

يطلب المستهلكون `PRINTER` ويعتمدون على `LabelPrinter` فقط. المصنع هو المسؤول عن الإنشاء، ولذلك يمكن أن يكون `ShelfPrinter` صنف TypeScript عاديًا. لاستخدام تنفيذ مختلف، غيّر المصنع. لوضع طابعة تسجّل الاستدعاءات مكانها في اختبار، تجاوز `PRINTER` بـ `provider({ provide: PRINTER, factory: () => recordingPrinter })`. [الاستبدالات للاختبارات](/ar/di/lifecycle#overrides-for-tests)

## إعطاء مثيل موجود رمزًا ثانيًا {#give-an-existing-instance-a-second-token}

<<< @/examples/di/labels.ts#alias

يتلقى المكتبان الكائن نفسه. إنشاء `ShelfPrinter` آخر في مصنع الاسم البديل يعطي مكتب الإرجاع مثيلًا ثانيًا. إذا كان الأصل مسجّلًا من قبل بوصفه صنف `@Injectable`، فضع ذلك الصنف في `deps` وأعد مثيله بالطريقة نفسها.

## بناء قيمة من مزوّدات أخرى {#build-a-value-from-other-providers}

<<< @/examples/di/labels.ts#factory

يحلّ chō الطابعة قبل استدعاء الدالة الخارجية. ويخزّن مؤقتًا دالة الدفعة الناتجة، التي يستطيع المكتب استدعاءها بعناوين مختلفة في كل مرة. للتهيئة غير المتزامنة، يمكن للمصنع أن يعيد وعدًا (promise). ينتظر الحاقن النتيجة قبل تمريرها إلى دالة بانية أو مصنع يعتمدان عليها.

## ربط الوصفات معًا {#wire-the-recipes-together}

<<< @/examples/di/labels.ts#consumer

يسرد المتحكّم ثلاثة رموز في `dependencies` ويتلقى قيمها بالترتيب نفسه. لتشغيله، انسخ المثال الكامل أدناه إلى `labels.ts`، في [مشروع ثُبّت فيه `@chojs/web`](/ar/guide/getting-started).

::: details ملف labels.ts الكامل
<<< @/examples/di/labels.ts
:::

::: code-group

```sh [Deno]
deno run --allow-env labels.ts
```

```sh [Node.js]
npx tsx labels.ts
```

```sh [Bun]
bun run labels.ts
```

:::

```text
Central | The Odyssey
true
```

السطر الأول هو الملصق. والثاني يؤكد أن رمزَي الطابعة يُحلّان إلى المثيل نفسه. على Deno، يسمح الخيار (flag) `--allow-env` لـ chō بقراءة متغيّرَي التصحيح `CHO_DEBUG` و`CHO_DEBUGLOG`. من دون هذا الخيار، يتوقف Deno ويطلب الإذن.

## جمع عدة تنفيذات {#collect-several-implementations}

لمكتب يطبع على جهازين **مختلفين**، أعطِ كل واحد منهما ربطه الخاص. اطلبهما معًا في مصنع مجموعة ذات نوع. في `labels.ts`، ضع هذه التصريحات قبل المتحكّم وأضف المزوّدين إلى `providers` في `Library`.

```ts
const ARCHIVE_PRINTER = token<LabelPrinter>("archive printer");
const ALL_PRINTERS = token<readonly LabelPrinter[]>("all printers");

const archivePrinterProvider = provider({
  provide: ARCHIVE_PRINTER,
  deps: [BRANCH],
  factory: (branch) => new ShelfPrinter(branch + " archive"),
});
const allPrintersProvider = provider({
  provide: ALL_PRINTERS,
  deps: [PRINTER, ARCHIVE_PRINTER],
  factory: (desk, archive) => [desk, archive],
});
```

احقن `ALL_PRINTERS` للمرور على الأجهزة بالترتيب المصرّح به. تسجيل الرمز نفسه مرتين في وحدة واحدة تصريح مكرّر، يرفضه chō عند بدء التشغيل بالخطأ `CHO_CORE_DUPLICATE_TOKEN`. عندما تكون المساهمات في وحدات منفصلة، صدّر كل رمز واستورد تلك الوحدات حيث تصرّح بالمجموعة. [شارك المزوّدات بين الوحدات](/ar/di/modules)

## جرّب: اسم بديل أم مثيل ثانٍ {#try-it-an-alias-or-a-second-instance}

في `labels.ts`، اجعل الاسم البديل ينشئ طابعته الخاصة. ضع مكان سطرَي `deps` و`factory` في `returnsPrinterProvider` ما يلي:

```ts
  factory: () => new ShelfPrinter("Returns"),
```

شغّل الملف مرة أخرى بالأمر نفسه. يصبح الناتج:

```text
Central | The Odyssey
false
```

يحمل الرمزان الآن طابعتين. استخدم اسمًا بديلًا، كما كان قبل التغيير، عندما يجب أن يصل الاسمان إلى كائن واحد، واستخدم رمزًا ثانيًا له مصنعه الخاص عندما يجب ألا يصلا إليه.
