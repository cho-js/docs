---
description: "أنشئ تطبيق أوامر، وشغّل به عدة أسطر أوامر، وجهّز ما يحتاج إليه الأمر، واقرأ متغيرات البيئة، وحرّر الموارد."
---

# تضمين تطبيق أوامر أو تشغيله

تعود `ChoCommand.create(Root, options)` بشكل متزامن بعد التحقق من ربط الوحدات ومن تصريحات الأوامر. أما `run` فغير متزامنة. إعادة استخدام التطبيق في عدة تشغيلات تعيد أيضًا استخدام الخدمات التي هيّأتها تلك التشغيلات.

## إعداد الملف التنفيذي {#configure-the-executable}

| الإعداد | الغرض |
| --- | --- |
| `name` | اسم البرنامج في خرج الاستخدام والإصدار. القيمة الافتراضية `chojs` |
| `version` | الإصدار الذي يعرضه `--version`. عند حذفه يطبع chō النص `<name> (no version)` |
| `parseOptions` | إعدادات المحلّل المشتركة بين كل الأوامر |
| `onError` | معالج الأخطاء المستخدم عندما لا يكون للأمر `@Catch` أقرب |
| `overrides` | بدائل للمزوّدات المصرَّح بها، وهي غالبًا بدائل اختبار |

كل الإعدادات اختيارية. تشرح صفحة [تحليل الخيارات والوسائط الموضعية](/ar/command/flags#finding-the-command) الإعداد `parseOptions`، وتشرح [الإبلاغ عن الإخفاقات ورموز الخروج](/ar/command/errors) الإعداد `onError`، وتشرح [اختبر عقد واجهة CLI](/ar/command/testing) الإعداد `overrides`.

## التجهيز قبل الأمر {#set-up-before-a-command}

لتشغيل شيفرة تجهيز قبل الأمر، مثل فتح اتصال أو قراءة ملف إعدادات، ضعها في مزوّد واجعل المتحكّم يعتمد عليه. يجوز أن تكون الدالة المصنعية غير متزامنة. ينشئ الحاقن القيمة قبل المتحكّم، مرة واحدة لكل تطبيق، وفقط عند تشغيل أمر يحتاج إليها.

احفظ الملف باسم `loans.ts` في مشروع ثُبّتت فيه `@chojs/command` (أمر التثبيت في [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start)). `LEDGER` رمز (token): اسم لقيمة ليست صنفًا. يفتح مزوّده السجل بدالة مصنعية غير متزامنة، ويعتمد `Desk` عليه.

<<< @/examples/command/loans.ts

تشرح صفحة [تزويد القيم بالرموز والمصانع](/ar/di/providers) الدالتين `token` و `provider`.

## تمرير قائمة وسائط {#pass-an-argument-list}

احفظ الملف باسم `embed.ts` بجانبه. يشغّل أربعة أسطر أوامر بتطبيق واحد، ثم يغلقه، ثم يجرّب سطرًا خامسًا.

<<< @/examples/command/embed.ts

::: code-group

```sh [Deno]
deno run --allow-env embed.ts
```

```sh [Node.js]
npx tsx embed.ts
```

```sh [Bun]
bun run embed.ts
```

:::

بعد المساعدة العامة التي يطبعها أول استدعاء للدالة `run`، يكون الخرج:

```text
0 after help
open ledger.json
open desk
0 after lend
0 after lend
The Odyssey, The Iliad
0 after list
close desk
close ledger
Error: The injector is disposed
1 after close
```

- طباعة المساعدة لم تفتح شيئًا. يُفتح السجل عند أول أمر يحتاج إليه، بعد `0 after help`.
- أُنشئ السجل والمكتب مرة واحدة. الأمر `lend` الثاني والأمر `list` يعيدان استخدامهما، ولذلك يرى `list` الكتابين.
- حرّرت `close()` المكتب ثم السجل: عكس ترتيب إنشائهما.
- بعد `close()` لا يعمل أي أمر: تطبع `run` النص `Error: The injector is disposed` وتنتهي بالقيمة `1`.

قدّم سلسلة نصية واحدة لكل وسيط من وسائط الصدفة. العنوان الموضوع بين علامتي اقتباس عنصر واحد في المصفوفة. احذف اسم بيئة التشغيل واسم السكربت. في نقطة دخول العملية مرّر `process.argv.slice(2)` من `node:process`، وهي متوفرة في Deno و Node.js و Bun. انظر ملف التشغيل في [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start#_2-connect-the-process). على Deno، يسمح `--allow-env` بأن يقرأ chō متغيرَي التنقيح `CHO_DEBUG` و `CHO_DEBUGLOG` دون أن يتوقف Deno ليسأل.

## قراءة متغيرات البيئة {#read-the-environment}

يقرأ `loans.ts` مسار السجل باستخدام `env("LIBRARY_LEDGER")`. تصدّر `@chojs/command` خمس دوال مساعدة تقرأ متغيرات البيئة بالطريقة نفسها في كل بيئة تشغيل:

| الدالة | ما تعطيه |
| --- | --- |
| [`env(key)`](/api/command#symbol-env) | المتغير، أو `undefined` إن لم يكن معيَّنًا |
| [`envNum(key)`](/api/command#symbol-envNum) | المتغير كعدد. وتعطي `NaN` إن لم يكن معيَّنًا، أو كان فارغًا، أو لم يكن عددًا |
| [`envBool(key)`](/api/command#symbol-envBool) | `true` للقيم `1` و `true` و `yes` و `on`، بأي حالة أحرف. و `false` في غير ذلك |
| [`setEnv(source)`](/api/command#symbol-setEnv) | تحدد من أين يُقرأ أولًا: سجل متغيرات، أو دالة. ويُقرأ `process.env` بعده |
| [`engine()`](/api/command#symbol-engine) | بيئة التشغيل: `"deno"` أو `"node"` أو `"bun"` أو `"workerd"` أو `"edge"` أو `"unknown"` |

لأن `envNum` تعطي `NaN` للمتغير المفقود، تحقق من وجود المتغير قبل استخدام العدد: `env("COPIES") ? envNum("COPIES") : 1`.

```console
$ LIBRARY_LEDGER=archive.json deno run --allow-env embed.ts
…
open archive.json
```

على Deno لا يُقرأ المتغير إلا بإذن. يمنح `--allow-env` الإذن لكل المتغيرات. إذا ضيّقته إلى `--allow-env=CHO_DEBUG,CHO_DEBUGLOG` فأضف كل متغير يقرؤه التطبيق، وهو هنا `LIBRARY_LEDGER`. تسري `setEnv` على البرنامج كله، فيستطيع الاختبار تقديم سجل متغيرات قبل إنشاء التطبيق. [قراءة الإعدادات عبر بيئات التشغيل](/ar/guide/environment)

## تحرير الموارد {#release-resources}

أغلق التطبيق بعد انتهاء آخر تشغيل. الدالة `run` لا تفعل ذلك أبدًا: تبقى النسخ محفوظة بين التشغيلات.

- تحرّر `close()` كل قيمة أُنشئت ولها تابع `[Symbol.asyncDispose]()`، أو تابع `[Symbol.dispose]()` إن لم يوجد الأول: المزوّدات، وما تعيده الدوال المصنعية للمزوّدات، والمتحكّمات، والوحدات. هذان هما التابعان القياسيان للإدارة الصريحة للموارد، فلا توجد واجهة خاصة بـ chō يجب تنفيذها. للصنف `Ledger` التابع الأول وللصنف `Desk` الثاني.
- تُحرَّر القيم بعكس ترتيب إنشائها: القيمة قبل ما تعتمد عليه.
- القيمة التي لم تُنشأ قط لا تُحرَّر. طباعة المساعدة لا تفتح اتصالًا لا يحتاج إلى دالته المصنعية إلا إجراء، فلا شيء يُغلق.
- بعد `close()` تطبع `run` النص `Error: The injector is disposed` وتنتهي بالقيمة `1`. ويبقى `--help` و `--version` يجيبان.
- للتطبيق نفسه تابع `[Symbol.asyncDispose]()`، وهو يستدعي `close()`.

حيث تدعم بيئة التشغيل وأدوات TypeScript الإدارة الصريحة للموارد، تغلق `await using` التطبيق عند نهاية الكتلة. احفظ الملف باسم `using.ts` بجانب `loans.ts`:

<<< @/examples/command/using.ts

```text
open ledger.json
open desk
close desk
close ledger
done
```

فشل واحد لا يوقف عمليات التحرير الأخرى. عندئذ تُرفض `close()` بخطأ `AggregateError` يحوي خطأ واحدًا لكل فشل، ولكلٍّ منها الخطأ الأصلي في `cause`. احفظ الملف باسم `close.ts`:

<<< @/examples/command/close.ts

```text
Failed to dispose Printer in module Library: The printer is jammed
```

كل فشل هو `ChoError` برمز الخطأ `CHO_CORE_DISPOSE_FAILED`. استدعاء `close()` مرة أخرى لا يحرّر شيئًا مرتين: يعيد عملية التحرير نفسها، ويُرفض مجددًا إن رُفض الاستدعاء الأول.

استخدم `CHO_DEBUGLOG=cho:command` لترى اختيار الأمر ورموز الخروج، و `CHO_DEBUGLOG=cho:*` لتضيف إنشاء كل نسخة وتحريرها. [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging) · [تهيئة التبعيات وتحريرها](/ar/di/lifecycle)

## جرّب: اختر ما يبقى عبر عدة تشغيلات {#try-it-choose-what-survives-multiple-runs}

في `embed.ts`، أنشئ تطبيقًا ثانيًا للأمر `list`:

```ts
const other = createApp();
console.log(await other.run(["list"]) + " after list, in another application");
await other.close();
```

أضف الأسطر الثلاثة في آخر كتلة `try` وشغّل الملف. بعد `0 after list` يفتح التطبيق الثاني سجله الخاص، وتكون قائمته سطرًا فارغًا:

```text
open ledger.json
open desk

0 after list, in another application
close desk
close ledger
```

للمزوّد نسخة واحدة لكل تطبيق، يشترك فيها كل أمر وكل تشغيل لذلك التطبيق. القيمة الخاصة بتشغيل واحد، مثل خيار (flag) الإسهاب، مكانها وسائط ذلك التشغيل أو `ctx.state`.
