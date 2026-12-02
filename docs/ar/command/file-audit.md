---
description: "أنشئ CLI بأمر واحد يدقّق ملف فهرس بحثًا عن معرّفات مكررة، واختبره دون قراءة القرص."
---

# بناء أمر لتدقيق الفهرس

يجب أن يتوقف استيراد الفهرس إذا استخدم سجلان المعرّف نفسه. اكتب CLI يفحص ملفًّا ويبلّغ عن حالة تصلح لسكربت صدفة. ثم اختبر اكتشاف التكرار دون قراءة نظام الملفات. تعمل الملفات نفسها على Deno و Node.js و Bun.

يجمع هذا الدرس ما تقدّمه الصفحات السابقة واحدًا واحدًا. إن كان مصطلح جديدًا عليك فاقرأ صفحته أولًا:

| المستخدم هنا | صفحة تقديمه |
| --- | --- |
| `@Main`، أمر ضمني واحد | [اختيار تخطيط الأوامر](/ar/command/commands) |
| `token` و `provider`، قيمة ليست صنفًا | [تزويد القيم بالرموز والمصانع](/ar/di/providers) |
| `overrides`، بديل لمزوّد في اختبار | [اختبر عقد واجهة CLI](/ar/command/testing) |
| ملف التشغيل `cli.ts` وأمر التثبيت | [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start) |

## 1. حقن عملية الإدخال {#_1-inject-the-input-operation}

في مجلد ثُبّتت فيه `@chojs/command`، احفظ ما يلي باسم `app.ts`. يحوي ملف الإدخال معرّفًا واحدًا في كل سطر غير فارغ. يستقبل الأمر دالة لقراءة تلك المعرّفات عبر الرمز (token) `READ_CATALOG`.

<<< @/examples/audit/app.ts

1. يسمّي `READ_CATALOG` دالة تعيد مصفوفة معرّفات بشكل غير متزامن. يصرّح المتحكّم بذلك الرمز تبعيةً لمُنشئه.
2. في `factory: () => async () => …`، يستدعي الحاقن الدالة الخارجية مرة واحدة ليحصل على القارئ. كل استدعاء للدالة `this.read()` يفتح الملف الحالي ويقرأ محتواه من جديد. تأتي `readFile` من `node:fs/promises`، وهي متوفرة في بيئات التشغيل الثلاث.
3. يختار `@Main()` التابع `check` عند تشغيل الملف التنفيذي. المتغير `seen` خاص بهذا الاستدعاء، فيبدأ تشغيلان للتطبيق نفسه بمجموعتين مستقلتين.
4. فرع التكرار يكتب تشخيصًا ويعيد `1`. وعند بلوغ النهاية يُطبع العدد ويُعاد `0`، ويمرّره ملف التشغيل إلى الصدفة.

## 2. إظهار الحالة للصدفة {#_2-expose-the-status-to-the-shell}

احفظ ملف التشغيل باسم `cli.ts` بجانب `app.ts`. إنه ملف التشغيل نفسه في درس ملصقات الرفوف، دون تغيير: يصدّر المثالان كلاهما دالة `createApp`.

<<< @/examples/audit/cli.ts

شغّل ما يلي في صدفة POSIX:

::: code-group

```sh [Deno]
printf 'A17\nB21\n' > catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
printf 'A17\n' >> catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
echo $?
```

```sh [Node.js]
printf 'A17\nB21\n' > catalog.txt
npx tsx cli.ts
printf 'A17\n' >> catalog.txt
npx tsx cli.ts
echo $?
```

```sh [Bun]
printf 'A17\nB21\n' > catalog.txt
bun run cli.ts
printf 'A17\n' >> catalog.txt
bun run cli.ts
echo $?
```

:::

```text
Checked 2 identifiers
Duplicate identifier: A17
1
```

يطبع الاستدعاء الأول `Checked 2 identifiers`. ويبلّغ الثاني عن `Duplicate identifier: A17` في stderr ويخرج بالحالة `1`. يستقبل [`@Main`](/api/command#symbol-Main) الاستدعاء مباشرة، فلا توجد كلمة إجراء `audit`.

على Deno، يسمح `--allow-read=catalog.txt` للقارئ بفتح ذلك الملف وحده، ويسمح `--allow-env` بأن يقرأ chō متغيرَي التنقيح `CHO_DEBUG` و `CHO_DEBUGLOG`. دون أيٍّ من الخيارين (flags) يتوقف Deno ويطلب الإذن.

## 3. استبدال الوصول إلى القرص في اختبار {#_3-replace-disk-access-in-a-test}

احفظ الملف باسم `audit_test.ts`. يقدّم البديل محتوى الملف من الذاكرة، فلا يقرأ الاختبار أي ملف فهرس ولا يحتاج إلى إذن قراءة.

<<< @/examples/audit/audit_test.ts

::: code-group

```sh [Deno]
deno test audit_test.ts
```

```sh [Node.js]
npx tsx --test audit_test.ts
```

```sh [Bun]
bun test audit_test.ts
```

:::

ينجح اختباران. لا يختلف بين حالة الفشل وحالة النجاح إلا بيانات القارئ الزائف، وكلتاهما تشغّل التابع `check` الحقيقي عبر `run([])`، وهو الاستدعاء الذي يجريه ملف التشغيل. لا اكتشاف التكرار ولا الاختبار يعتمد على API لنظام الملفات.

## جرّب: دقّق ملفًّا مفقودًا {#try-it-audit-a-missing-file}

احذف `catalog.txt` وشغّل ملف التشغيل مرة أخرى. يُرفض وعد القارئ، ولا يوجد معالج أخطاء مصرَّح به، فيطبع chō الخطأ بالحالة `1`:

```console
$ rm catalog.txt
$ deno run --allow-env --allow-read=catalog.txt cli.ts
Error: ENOENT: no such file or directory, open 'catalog.txt'
$ echo $?
1
```

مع Node.js اكتب `npx tsx cli.ts`، ومع Bun اكتب `bun run cli.ts`. لإعطاء هذا الفشل حالة ورسالة خاصتين به، أضف `onError` إلى `ChoCommand.create`، كما تبيّن صفحة [الإبلاغ عن الإخفاقات ورموز الخروج](/ar/command/errors).
