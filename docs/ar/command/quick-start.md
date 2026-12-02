---
description: "صرّح بأمر واحد باستخدام @chojs/command، وشغّله على Deno أو Node.js أو Bun، واقرأ مخرجاته ومساعدته ورمز خروجه."
---

# ابنِ واجهة CLI لملصقات الرفوف

سيطبع الأمر `library label "The Odyssey" --shelf classics` ملصقًا. وسيخبر أيضًا سكربت الصدفة (shell) عندما يكون العنوان ناقصًا. ابدأ في مجلد مشروع: تنشئ صفحة [إعداد مشروع chō](/ar/guide/getting-started) واحدًا لكل بيئة تشغيل. الحزمة الوحيدة التي يحتاجها هذا الدرس هي `@chojs/command`:

::: code-group

```sh [Deno]
deno add jsr:@chojs/command
```

```sh [Node.js]
npx jsr add @chojs/command
```

```sh [Bun]
bunx jsr add @chojs/command
```

:::

في Node.js يجب أيضًا أن يكون المشروع وحدة ES (`"type": "module"` في `package.json`) وأن يكون `tsx` مثبَّتًا فيه، كما تفعل صفحة الإعداد: يستخدم المشغّل أدناه `await` في المستوى الأعلى، ويشغّل `tsx` مزخرفات (decorators) TypeScript.

## 1. صرّح بالأمر {#_1-declare-the-command}

احفظ الملف باسم `app.ts`.

<<< @/examples/command/app.ts

1. `@Help` يصف الأداة وإجراءها. `@Action("label", …)` يجعل الوسيط الأول `label` يختار هذا التابع.
2. `string: ["shelf"]` يُبقي قيمة الرفّ نصًّا. `alias` يسمح للمستدعي بكتابة `-s`. `default` يوفّر `general` عند غياب الخيار، و`describe` يشرحه في المساعدة.
3. `const [title] = args._` يقرأ الوسيط الموضعي الأول. إذا كان ناقصًا، يكتب الإجراء إلى stderr ويعيد الحالة `2`. وعند النجاح يطبع الملصق وينتهي دون قيمة، فتكون الحالة `0`.
4. `@Module` يسجّل المتحكّم. `ChoCommand.create` يعطي المحلّل اسم البرنامج وإصداره لعرضهما.

## 2. اربط العملية {#_2-connect-the-process}

احفظ الملف باسم `cli.ts` بجانب `app.ts`. نقطة الدخول هذه وحدها تعرف أين تحفظ العملية وسطاءها وكيف تبلّغ عن رمز الخروج.

<<< @/examples/command/cli.ts

`node:process` موجود في Deno و Node.js و Bun، فيخدم مشغّل واحد الثلاثة. `process.argv.slice(2)` هو قائمة الوسطاء دون بيئة التشغيل واسم السكربت. `run` يُحَلّ إلى رمز خروج ولا ينهي العملية بنفسه أبدًا. `finally` يغلق التطبيق، فيحرّر ما أنشأه، ثم يبلّغ `process.exit(code)` الصدفة بالحالة.

## 3. جرّب النجاح والمساعدة والفشل {#_3-try-success-help-and-failure}

::: code-group

```sh [Deno]
deno run --allow-env cli.ts label "The Odyssey" -s classics
deno run --allow-env cli.ts label --help
deno run --allow-env cli.ts label
```

```sh [Node.js]
npx tsx cli.ts label "The Odyssey" -s classics
npx tsx cli.ts label --help
npx tsx cli.ts label
```

```sh [Bun]
bun run cli.ts label "The Odyssey" -s classics
bun run cli.ts label --help
bun run cli.ts label
```

:::

في Deno، يلزم `--allow-env` لأن chō يقرأ المتغيّرين `CHO_DEBUG` و`CHO_DEBUGLOG` عندما ينشئ التطبيق؛ دون هذا الخيار (flag) يتوقف Deno ويطلب الإذن. `--allow-env=CHO_DEBUG,CHO_DEBUGLOG` يمنح هذين المتغيّرين ولا شيء غيرهما.

الاستدعاء الأول يطبع الملصق:

```text
[classics] The Odyssey
```

الثاني يطبع المساعدة التي يبنيها chō من التصريح:

```text
Usage: library label [options] [args]

Print a label for a book

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

الأخير يطبع `Supply a book title.` إلى stderr. في صدفة POSIX، شغّل `echo $?` بعده مباشرة لترى الحالة `2`.

## جرّب: الإجابات التي يعطيها chō بنفسه {#try-it-the-answers-cho-gives-itself}

ثلاثة أسطر أوامر لا تصل إلى `label` أبدًا. يجيب عنها التطبيق، وتخبر الحالة السكربت أيّها صادف. اكتبها بعد أمر التشغيل الخاص ببيئة تشغيلك (`deno run --allow-env cli.ts` أو `npx tsx cli.ts` أو `bun run cli.ts`):

| الوسطاء | المخرجات | الحالة |
| --- | --- | --- |
| لا شيء | المساعدة العامة، أدناه | `0` |
| `--version` | `library version 1.0.0` | `0` |
| `shelve` | `Error: Action 'shelve' not found. Use --help for usage information.` على stderr | `1` |

```text
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

## التالي {#next}

- [اختيار تخطيط الأوامر](/ar/command/commands): أمر ضمني واحد باستخدام `@Main`، أو عدة إجراءات مسمّاة.
- [تحليل الخيارات والوسائط الموضعية](/ar/command/flags) و[اكتب مساعدة تطابق واجهة CLI](/ar/command/help) للتصريحات المستخدمة أعلاه.
- [اختبر عقد واجهة CLI](/ar/command/testing): استدعِ `run` بقائمة وسطاء وتحقّق من الحالة.
- [بناء أمر لتدقيق الفهرس](/ar/command/file-audit): مشروع كامل بأمر وحيد مع قارئ ملفات محقون.
- [انشر واجهة CLI](/ar/command/shipping): كيف يصبح `cli.ts` ملفًا تنفيذيًّا اسمه `library`.
