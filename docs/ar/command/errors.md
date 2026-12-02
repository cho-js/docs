---
description: "رمز الخروج لكل نتيجة ممكنة لأمر، وما يطبعه الفشل، وكيف يحوّل @Catch و onError الخطأ إلى حالة خروج."
---

# الإبلاغ عن الإخفاقات ورموز الخروج

القيمة التي يعيدها الأمر هي الحالة التي يراها `await app.run(argv)`. تمرّر نقطة دخول العملية ذلك العدد إلى نظام التشغيل. اكتب خرج الأمر في stdout والتشخيصات في stderr ليستطيع المستدعي توجيه كلٍّ منهما على حدة.

## رموز الخروج {#exit-codes}

| النتيجة | الرمز |
| --- | --- |
| الأمر لا يعيد شيئًا، أو يعيد قيمة أخرى ليست رمزًا | `0` |
| الأمر أو برمجية وسيطة (middleware) يعيد عددًا صحيحًا غير سالب | العدد نفسه، بحدّ أقصى `255` |
| المساعدة، أو الإصدار، أو دخل فارغ في وضع الإجراءات | `0` |
| إجراء غير معروف، أو استثناء غير معالَج في أمر | `1` |
| معالج الأخطاء يعيد عددًا صحيحًا غير سالب | العدد نفسه، بحدّ أقصى `255` |
| معالج الأخطاء لا يعيد رمزًا صالحًا للاستخدام | `1` |
| معالج الأخطاء المختار نفسه يفشل | `2` |

تبلّغ العملية عن رموز الخروج بباقي القسمة على 256، فالقيمة `256` تُقرأ نجاحًا: لهذا يُحدّ الرمز الأكبر.

## ما يطبعه فشل غير معالَج {#what-an-unhandled-failure-prints}

احفظ الملف باسم `errors.ts` في مشروع ثُبّتت فيه `@chojs/command` (أمر التثبيت في [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start)). ليس فيه معالج أخطاء. يرمي `label` خطأ عند غياب العنوان، ويعتمد `overdue` على مزوّد ترمي دالته المصنعية خطأ.

<<< @/examples/command/errors.ts

::: code-group

```sh [Deno]
deno run --allow-env errors.ts label
```

```sh [Node.js]
npx tsx errors.ts label
```

```sh [Bun]
bun run errors.ts label
```

:::

على Deno، يسمح `--allow-env` بأن يقرأ chō متغيرَي التنقيح `CHO_DEBUG` و `CHO_DEBUGLOG` دون أن يتوقف Deno ليسأل. الجلسات التالية تكتب `errors.ts` اختصارًا لأمر التشغيل ذاك حتى اسم الملف. وهي تعرض ما يُطبع في stderr، والحالة.

```console
$ errors.ts label
Error: label needs a title
$ echo $?
1
```

دون معالج على أي مستوى، تطبع `run` النص `Error: <message>` وتنتهي بالقيمة `1`. الخطأ الذي له `cause` يتبعه سطر واحد لكل سبب، خمسة على الأكثر:

```console
$ errors.ts overdue
Error: Failed to create InjectionToken(loans) in module Library
  Caused by: loans.json is missing
$ echo $?
1
```

السطر الأول من chō: خطأ `ChoError` برمز الخطأ `CHO_CORE_CREATE_FAILED`، لتبعية من تبعيات الأمر تعذّر إنشاؤها. والسبب هو الخطأ الذي رمته الدالة المصنعية. يبقى `errors.ts --help` يطبع المساعدة بالحالة `0`: المساعدة لا تنشئ شيئًا، فلا تُستدعى الدالة المصنعية المعطوبة أبدًا.

الإجراء غير المعروف ليس خطأ من أمر. يبلّغ عنه التطبيق، ولا يعمل أي معالج أخطاء، ولا يُرمى شيء:

```console
$ errors.ts shelve
Error: Action 'shelve' not found. Use --help for usage information.
$ echo $?
1
```

## تعيين رمز لخطأ يمكن التعافي منه {#assign-a-code-to-a-recoverable-error}

`onError` هو معالج التطبيق: الملاذ الأخير لكل أمر لا يغطيه أي `@Catch`. في `errors.ts`، غيّر الاستدعاء الذي ينشئ التطبيق:

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  onError(error, ctx) {
    if (error instanceof MissingTitle) {
      console.error(ctx.command + ": supply a title");
      return 2;
    }
    console.error(ctx.command + ": " + error);
    return 1;
  },
});
```

```console
$ errors.ts label
label: supply a title
$ echo $?
2
$ errors.ts overdue
overdue: ChoError: Failed to create InjectionToken(loans) in module Library
$ echo $?
1
```

يُستدعى المعالج بالخطأ كما رُمي، وبسياق التشغيل. العدد الصحيح غير السالب الذي يعيده هو رمز الخروج، وأي شيء آخر يعطي `1`. صار الخرج الآن مسؤولية المعالج: لا يطبع chō شيئًا لخطأ استلمه معالج.

## معالجة الخطأ قرب أمره {#handle-an-error-near-its-command}

لسياسة محلية، ألحق [`@Catch`](/api/command#symbol-Catch) بتابع أو متحكّم أو وحدة. يختار chō أقرب معالج بهذا الترتيب، ثم `onError`. يرى المعالج المختار أيضًا الإخفاقات في البرمجيات الوسيطة للأمر وفي إنشاء ما يحتاج إليه الأمر. للصنف أو التابع `@Catch` واحد على الأكثر.

المعالج دالة `(error, ctx)`، أو صنف له تابع `handle(error, ctx)`. ينشئ الحاقن الصنف عند أول خطأ عليه معالجته، فيجوز أن تكون له تبعيات. يجب أن يكون مزوّدًا مرئيًّا في الوحدة التي تصرّح بالمتحكّم. يقبل `onError` صنفًا أيضًا، ويجب أن يكون مرئيًّا في الوحدة الجذر.

احفظ الملف باسم `handlers.ts`:

<<< @/examples/command/handlers.ts

شغّله مثل `errors.ts` أعلاه، مع `handlers.ts` اسمًا للملف. كل صف في الجدول سطر أوامر واحد:

| الوسائط | من يعالجه | ما يُطبع في stderr | الحالة |
| --- | --- | --- | --- |
| `label` | الدالة الملحقة بالتابع | `label: supply a title` | `2` |
| `overdue` | `ReportError`، الصنف الملحق بالمتحكّم | `journal: overdue failed: Failed to create InjectionToken(loans) in module Library` | `3` |
| `shelve` | `onError`: ليس للإجراء `shelve` أي `@Catch` على أي مستوى | `shelve: Error: Shelf C is full` | `70` |
| `label` مع عنوان أطول من 40 محرفًا | الدالة الملحقة بالتابع، وهي ترمي خطأ | `Error: The title does not fit on a label` | `2` |

الصف الأخير معالج يفشل. عندما يرمي المعالج المختار خطأ، أو يتعذّر إنشاء صنفه، تطبع `run` الخطأ الأصلي كما تطبع خطأ غير معالَج، وتنتهي بالقيمة `2`. لا يُجرَّب أي معالج آخر: فشل معالج التابع، ولم يعمل `onError`.

## الفشل عند بدء التشغيل {#fail-at-startup}

مخطط الوحدات المعيب يفشل أثناء `ChoCommand.create`، قبل قراءة أي سطر أوامر. رموز أخطاء الـ framework سلاسل نصية، وتختبر `isChoError(error, code)` من `@chojs/command` وجود أحدها. أما رموز الخروج العددية أعلاه فتسري عند تشغيل أمر.

احفظ الملف باسم `startup.ts`:

<<< @/examples/command/startup.ts

شغّله مثل الملفات أعلاه (`deno run --allow-env startup.ts` أو `npx tsx startup.ts` أو `bun run startup.ts`). يطبع:

```text
CHO_COMMAND_DUPLICATE_ACTION: Duplicate @Action("label"): declared on Catalog.label and Labels.print
```

تُفحص المعالجات والبرمجيات الوسيطة في اللحظة نفسها، دون إنشاء أي شيء:

| الخطأ | الرمز |
| --- | --- |
| صنف معالج أو برمجية وسيطة لا توفّره وحدة المتحكّم ولا تستورده | `CHO_COMMAND_NOT_VISIBLE` |
| صنف معالج أو برمجية وسيطة تصدّره وحدتان تستوردهما الوحدة | `CHO_COMMAND_AMBIGUOUS_CLASS` |
| صنف معالج أخطاء بلا تابع `handle`، أو `onError` ليس دالة ولا صنفًا | `CHO_CORE_INVALID_ERROR_HANDLER` |
| صنف برمجية وسيطة بلا تابع `handle` | `CHO_CORE_INVALID_MIDDLEWARE` |
| `@Catch` ثانٍ على الصنف نفسه أو التابع نفسه | `CHO_CORE_DUPLICATE_CATCH` |

تذكر الرسالة ما يجب فعله: `Error handler class ReportError is not visible in module Library. Provide it there or import a module that exports it.` طابِق على الرمز لا على نص الرسالة، فالنص قد يتغير في أي إصدار. تسرد صفحة [اختيار تخطيط الأوامر](/ar/command/commands#named-actions) رموز الأوامر، وتسرد [تشخيص إخفاق في التطبيق](/ar/reference/errors) رموز الـ framework. لا الفشل عند بدء التشغيل ولا الإجراء غير المعروف يستدعي `@Catch` الخاص بأمر.

## بعد `close()` {#after-close}

بعد إغلاق التطبيق لا يعمل أي أمر. تطبع `run` النص `Error: The injector is disposed` وتنتهي بالقيمة `1`، سواء كان الأمر قد عمل قبل `close()` أم لم يعمل. تشرح صفحة [تضمين تطبيق أوامر أو تشغيله](/ar/command/application#release-resources) التحرير. للتحقق من عقد هذه الصفحة في اختبار، انظر [اختبر عقد واجهة CLI](/ar/command/testing).

## جرّب: اقرأ الحالة في الصدفة {#try-it-read-the-status-in-the-shell}

باستخدام `handlers.ts`، شغّل حالة نجاح وكل حالة فشل، واطبع الحالة بعد كلٍّ منها. يمرّر ملف التشغيل نتيجة `await app.run(argv)` إلى `process.exit`، فترى الصدفة العدد الذي أعاده المعالج.

```console
$ deno run --allow-env handlers.ts label "The Odyssey"; echo $?
[general] The Odyssey
0
$ deno run --allow-env handlers.ts label; echo $?
label: supply a title
2
$ deno run --allow-env handlers.ts shelve; echo $?
shelve: Error: Shelf C is full
70
```

مع Node.js اكتب `npx tsx handlers.ts`، ومع Bun اكتب `bun run handlers.ts`. في مستدعٍ مضمَّن، افحص العدد الذي تنتهي به `run` ودع العملية المحيطة تواصل عملها.
