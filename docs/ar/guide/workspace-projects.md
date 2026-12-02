---
description: "أضف مكتبة وتطبيقًا ثانيًا إلى مساحة عمل chō بالأمر cho add، وشغّل كل تطبيق بالأمر cho serve."
---

# إضافة مشاريع مساحة العمل وتشغيلها

ابدأ بمساحة عمل أنشأها الأمر [`cho new library`](/ar/guide/create-workspace). تفترض الأمثلة التالية أن اسم تطبيقها الأول هو `api`. تستخدم هذه الصفحة أمرين، `cho add` و`cho serve`. شغّلهما من جذر مساحة العمل أو من مجلد فرعي: كلاهما يعثر على مساحة العمل بالبحث عن `cho.json` صعودًا في شجرة المجلدات.

## مشاركة مكتبة بين التطبيقات {#share-a-library-between-applications}

عاين الملفات وتعديلات ملفات البيان، ثم أضف المكتبة وتطبيقًا ثانيًا.

```console
$ cho add shared --type library --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  libs/shared/package.json
  create  libs/shared/tsconfig.json
  create  libs/shared/mod.ts
  create  libs/shared/mod_test.ts
  update  cho.json

$ cho add shared --type library --yes
$ cho add labels --kind cli --yes
```

يضع المولّد المكتبة في `libs/shared` وتطبيق CLI في `apps/labels`. ويحدّث `cho.json` ويضيف مجلد مساحة العمل إلى `package.json` الجذري عند الحاجة. بعد كل مشروع يشغّل مثبّت بيئة التشغيل الخاصة بمساحة العمل ويطبع ما تشغّله بعد ذلك: أمر الاختبار للمكتبة، و`cho serve labels -- hello` لتطبيق CLI.

تصدّر المكتبة TypeScript عاديًا من `mod.ts`: دالة واحدة هي `greet`. لاستخدامها في CLI، أضف هذا المدخل إلى `dependencies` الموجودة في `apps/labels/package.json`:

```json
"@library/shared": "*"
```

نطاق الحزمة مأخوذ من اسم الحزمة الجذرية. ضع اسم مساحة عملك مكان `library`. شغّل مثبّت مساحة العمل مرة أخرى في الجذر.

::: code-group

```sh [Deno]
deno install
```

```sh [Node.js]
npm install
```

```sh [Bun]
bun install
```

:::

في `apps/labels/app.ts`، استورد الدالة واستدعها من الإجراء `hello` المولَّد:

```ts
import { greet } from "@library/shared";

// in HelloCommands
hello(ctx: ChoCommandContext) {
  const name = typeof ctx.args.name === "string" ? ctx.args.name : "world";
  console.log(greet(name));
}
```

شغّل الأمر عبر `cho serve`. السطر الأول هو الأمر الذي يشغّله، وهنا على Deno:

```console
$ cho serve labels -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada, from shared
```

| خيار `cho add [name]` | الأثر |
| --- | --- |
| `--type application\|library` | يختار مشروعًا قابلًا للتشغيل أو حزمة مشتركة. الافتراضي هو التطبيق. |
| `--kind web\|cli\|message` | يختار قالب التطبيق. الافتراضي هو web. المكتبات ليس لها نوع. |
| `--no-install` | يكتب الملفات وملفات البيان ويؤجّل تثبيت الحزم. |
| `--yes`، `-y` | يقبل القيم الافتراضية المتبقية. قدّم الاسم للاستخدام دون تدخّل. |
| `--dry-run` | يعرض التغييرات المقترحة على الملفات وملفات البيان دون كتابة ملفات أو تشغيل المثبّت. |

اختر اسمًا غير مستخدم في إعدادات مساحة العمل وفي المجلد الهدف معًا. يقرأ CLI ملفات البيان بصيغة JSON صارمة ويتراجع عن تعديلاته على الملفات إذا فشلت كتابة. تحتاج مساحة العمل إلى `package.json` جذري له اسم: تتناول [ملاحظات الترقية](/ar/guide/upgrade-notes) مساحات عمل Deno التي أنشأها CLI بالإصدار 3.7، وهي بلا هذا الملف.

## تشغيل التطبيق الصحيح {#run-the-right-application}

```sh
cho serve api                       # restart the web app on file changes
cho serve api --no-watch            # start it once
cho serve api --runtime bun         # use Bun for this invocation
cho serve labels -- hello --name Ada
```

يشغّل CLI ملف الدخول المُعدّ في مجلد المشروع نفسه. تطبيقات الويب والرسائل تراقب الملفات افتراضيًا. يحتاج [تطبيق الرسائل المولَّد](/ar/message/kafka#start-with-the-cli-template) إلى وسيط رسائل Kafka يمكن الوصول إليه. تطبيقات CLI تعمل مرة واحدة وتستقبل الوسائط التي تلي `--`، ومنها خيارات (flags) مثل `--name`. الخيار الذي يسبق `--` يخص `cho serve`، والخيار الذي لا يعرفه خطأ. يطبع المشغّل أمره على الخطأ المعياري بالصيغة `Running <command>` ويترك الخرج المعياري للتطبيق.

### ما الذي يشغّله cho serve {#what-cho-serve-runs}

| نوع المشروع | Deno | Node.js | Bun |
| --- | --- | --- | --- |
| `web` | `deno run --allow-net --allow-env --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `message` | `deno run --allow-net --allow-env --allow-read --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `cli` | `deno run --allow-env main.ts` | `npx tsx main.ts` | `bun main.ts` |

على Deno، يحصل كل نوع على `--allow-env`، لأن chō يقرأ متغيرات التنقيح من البيئة. النوع الذي يستخدم الشبكة يحصل على `--allow-net`. ومستهلك الرسائل يحصل أيضًا على `--allow-read`: مكتبة عميل Kafka تقرأ ملفًا عند تحميلها. التطبيق الذي يحتاج إلى إذن آخر يطلبه Deno منه في الطرفية. مع `--no-watch` يُحذف خيار المراقبة. تطبيق CLI لا يُراقَب أبدًا.

يختار `--runtime` بيئة تشغيل أخرى لتشغيل واحد. يجب أن تكون تلك البيئة قد ثبّتت مساحة العمل أولًا: شغّل مثبّتها في الجذر.

### رموز الخروج {#exit-codes}

ينتهي `cho serve` برمز الخروج الخاص بالمشروع الذي شغّله. ينتهي `cho serve labels -- hello` بالرمز `0`، والإجراء الذي يعيد `1` يجعل `cho serve` ينتهي بالرمز `1`. للمشروع الذي أنهته إشارة، الرمز هو 128 زائد رقم الإشارة. أما `cho serve` نفسه فينتهي بالرمز `1` قبل تشغيل أي شيء إذا لم توجد مساحة عمل، أو لم يوجد المشروع، أو كان المشروع مكتبة، أو كان ملف الدخول مفقودًا، أو لم تكن الحزم مثبّتة، أو لم تكن بيئة التشغيل مثبّتة.

دون اسم مشروع، يختار `cho serve` المشروع الذي يحتوي المجلد الحالي. ومن الجذر يختار التطبيق الوحيد، أو يطلب منك تسمية تطبيق إذا وُجدت عدة تطبيقات. لا يمكن تشغيل مكتبة. إذا كانت تبعيات مساحة العمل مفقودة، شغّل أمر التثبيت المشار إليه في جذر مساحة العمل:

```console
$ cho serve api
Error: The packages of the workspace are not installed. Run deno install at its root, then cho serve again.
```

يعرض `cho help add` و`cho help serve` الخيارات المتاحة. لتوليد صنف داخل تطبيق، انظر [توليد متحكّم أو خدمة أو وحدة](/ar/guide/generate).
