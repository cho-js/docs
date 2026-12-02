---
description: "صِف الأوامر باستخدام @Help وتصريحات الخيارات، واقرأ النص الدقيق الذي يطبعه --help و--version."
---

# اكتب مساعدة تطابق واجهة CLI

تُولَّد المساعدة من البيانات الوصفية للمتحكّم والتابع. يستطيع المستخدم فحص أمر مثبَّت حتى عندما تكون خدمة يحتاجها معالجه في العادة غير متصلة. يفحص chō التصريحات عند بدء التشغيل وينشئ تبعيات الأمر عندما يعمل الأمر فعلًا.

## صِف العملية مرة واحدة {#describe-an-operation-once}

احفظ الملف باسم `help.ts` في مشروع ثُبِّت فيه `@chojs/command` (أمر التثبيت موجود في [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start)).

<<< @/examples/command/help.ts

::: code-group

```sh [Deno]
deno run --allow-env help.ts --help
deno run --allow-env help.ts label --help
```

```sh [Node.js]
npx tsx help.ts --help
npx tsx help.ts label --help
```

```sh [Bun]
bun run help.ts --help
bun run help.ts label --help
```

:::

في Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG` دون أن يتوقف Deno ليسأل. تُطبع المساعدة على stdout، والحالة هي `0`.

## المساعدة العامة {#the-global-help}

يطبع `help.ts --help`، وكذلك `help.ts` دون أي وسيط، كل الإجراءات:

```text
Usage: library <command> [options] [args]

Catalog:
  label   Print a shelf label
  import  Import books from a file

Commands:
  overdue

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

- يبدأ سطر الاستخدام بالاسم `name` المعطى لـ `ChoCommand.create`.
- تُجمَّع الإجراءات تحت السطر الأول من `@Help` الخاص بمتحكّمها. إجراءات المتحكّم الذي ليس له `@Help` تظهر تحت `Commands`.
- يعرض كل إجراء السطر الأول من `@Help` الخاص به. الإجراء الذي ليس له واحد، مثل `overdue`، يُدرج باسمه فقط.
- تحافظ المجموعات والإجراءات على ترتيب التصريح عنها.
- الإجراء غير المعروف مع `--help` يطبع هذا النص أيضًا: `help.ts nope --help`. ودون `--help`، يكون الإجراء غير المعروف خطأ بالحالة `1`.

## مساعدة إجراء واحد {#the-help-of-one-action}

يطبع `help.ts label --help` الوصف الكامل والخيارات (flags) التي يصرّح بها الإجراء:

```text
Usage: library label [options] [args]

Print a shelf label
Pass the book title as one quoted argument.

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

يعرض `help.ts import --help` الطرق الأخرى لكتابة الخيار:

```text
Usage: library import [options] [args]

Import books from a file

Options:
  -p, --preview     Read the file and change nothing
  --tag <value>...  Attach a tag
  --[no-]color
  --help            Show this help
  --version         Show the version
```

| في الخيارات | المعنى |
| --- | --- |
| `-p, --preview` | خيار مع أسمائه الأخرى من `alias`، الأقصر أولًا |
| `--shelf <value>` | خيار من نوع `string`: يأخذ قيمة |
| `--tag <value>...` | خيار من نوع `collect`: يمكن تكراره |
| `--[no-]color` | خيار من نوع `negatable`: `--color` أو `--no-color` |
| `(default: general)` | مُدخل الخيار في `default`، بعد وصفه |
| `--help`، `--version` | الخياران المحجوزان، يُدرجان في آخر كل مساعدة |

يُدرج الخيار عندما يسمّيه `boolean` أو `string` أو `collect` أو `negatable`. الخيار الذي يصرّح به `negatable` وحده، مثل `color` أعلاه، يُدرج بالصيغة `--[no-]color` دون قيمة. الخيار المسمّى فقط في `alias` أو `default` أو `describe` لا يُدرج: مُدخل في `describe` وحده لا يضيف صفًّا. الخريطة `describe` مفتاح من مفاتيح [`CommandFlags`](/api/command#symbol-CommandFlags). تتبع الخيارات الترتيب `boolean` ثم `string` ثم `collect` ثم `negatable`.

## أمر وحيد {#a-single-command}

في وضع `@Main` يوجد نص مساعدة واحد: الاستخدام، ثم `@Help` المتحكّم، ثم `@Help` التابع، ثم الخيارات. الملف `count.ts` في [اختيار تخطيط الأوامر](/ar/command/commands#one-implicit-command) فيه النصّان وخيار واحد. يطبع `deno run --allow-env count.ts --help`:

```text
Usage: count [options] [args]

Count words

Print the number of arguments
Quote an argument to keep its spaces.

Options:
  -q, --quiet  Print nothing
  --help       Show this help
  --version    Show the version
```

استخدم مساعدة المتحكّم لوصف البرنامج ومساعدة التابع لتفاصيل الاستخدام. في وضع الإجراءات، أعطِ كل تابع سطرًا أول له معنى في قائمة الأوامر.

## تحقّق من الواجهة العامة {#check-the-public-interface}

| الاستدعاء | المخرجات |
| --- | --- |
| `library` مع إجراءات مسمّاة | الاستخدام العام ومجموعات الأوامر |
| `library --help` | المساعدة العامة، أو مساعدة الأمر الوحيد في وضع `@Main` |
| `library label --help`، `library --help label` | الاستخدام والوصف والخيارات للإجراء `label` |
| `library nope --help` | المساعدة العامة |
| `library --version` | `library version 1.0.0` عند الإعداد بهذا الإصدار |
| `library --version` دون الخيار `version` | `library (no version)` |

يجب أن يكون نص `@Help` سلسلة نصية غير فارغة. يتقدّم `--help` على `--version` عندما يحتوي سطر الأوامر عليهما معًا. شغّل أمر المساعدة الفعلي عند مراجعة الأسماء البديلة والقيم الافتراضية وأمثلة الوسطاء.

## جرّب: صِف الخيار الذي ليس له وصف {#try-it-describe-the-flag-without-a-description}

ليس للخيار `--[no-]color` نص في مساعدة `import`. في `help.ts`، أضف مُدخلًا إلى الخريطة `describe` لذلك الإجراء:

```ts
describe: {
  preview: "Read the file and change nothing",
  tag: "Attach a tag",
  color: "Colour the report",
},
```

شغّل `import --help` مرة أخرى. يصبح الصف:

```text
  --[no-]color      Colour the report
```
