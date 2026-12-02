---
description: "صرّح بخيارات الأمر، وتعرّف كيف تقرأ @chojs/command كل كلمة في سطر الأوامر، وكيف تعثر على الأمر."
---

# تحليل الخيارات والوسائط الموضعية

صرّح بالخيارات (flags) التي تهمّ كتابتها أو نوعها. معرّفات الفهرس، مثلًا، قد تبدأ بأصفار. التصريح بالخيار على أنه `string` يحفظ تلك المحارف.

احفظ الملف باسم `import.ts` في مشروع ثُبّتت فيه `@chojs/command` (أمر التثبيت في [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start)). يطبع الإجراءان الأمر الذي عمل والوسائط التي استقبلها.

<<< @/examples/command/import.ts

::: code-group

```sh [Deno]
deno run --allow-env import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Node.js]
npx tsx import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Bun]
bun run import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

:::

```text
import {"_":["books.csv"],"branch":"007","tag":["new","fiction"],"p":true,"preview":true,"color":false}
```

يستقبل الأمر الوسيط الموضعي `books.csv`، والفرع كسلسلة نصية `"007"`، والوسمين في مصفوفة، و `true` تحت اسمَي الاسم البديل كليهما، و `false` للخيار المنفي. دون `string` قد تصير قيمة الخيار التي تشبه عددًا عددًا. على Deno، يسمح `--allow-env` بأن يقرأ chō متغيرَي التنقيح `CHO_DEBUG` و `CHO_DEBUGLOG` دون أن يتوقف Deno ليسأل.

مع `import books.csv` وحده تسري القيم الافتراضية:

```text
import {"_":["books.csv"],"branch":"001","color":true,"preview":false,"p":false,"tag":[]}
```

## اختيار تصريح الخيار {#choose-a-flag-declaration}

الوسيط الثاني للمزخرف (decorator) `@Action`، والأول للمزخرف `@Main`، كائن من النوع [`CommandFlags`](/api/command#symbol-CommandFlags).

| الإعداد | المعنى |
| --- | --- |
| `boolean` | مفتاح لا يستهلك الكلمة التالية |
| `string` | يحفظ النص المقدَّم كما هو |
| `collect` | يجمع القيم المكررة في مصفوفة |
| `negatable` | يقبل `--no-name` لخيار منطقي |
| `alias` | يربط أسماء بديلة، ومنها الخيارات القصيرة |
| `default` | القيمة المستخدمة عند حذف الخيار |
| `describe` | النص المعروض في مساعدة الأمر |

تسري خيارات الأمر عند تشغيل ذلك الأمر، وعندئذ فقط: الإجراء `list` أعلاه لا يعرف شيئًا عن `--branch`. التصريح المعيب يرمي خطأ عند تعريف الصنف: `CHO_COMMAND_INVALID_FLAGS` لقائمة أو خريطة من نوع خاطئ، و `CHO_CORE_UNKNOWN_OPTION` لمفتاح ليس في الجدول (مثل `strings`)، و `CHO_COMMAND_RESERVED_FLAG` لخيار اسمه `help` أو `version`.

تحقق من القيم المطلوبة ومن التركيبات المسموحة داخل الأمر أو داخل برمجية وسيطة (middleware). المحلّل يعالج الصياغة. وأمرك هو الذي يحدد ما يُعدّ دخلًا صالحًا.

## كيف تُقرأ كل كلمة {#how-each-word-is-read}

الخيارات غير المصرَّح بها تصل إلى المعالج أيضًا، ويُحدَّد نوعها من سطر الأوامر وحده. يعطي الجدول الوسائط المكتوبة بعد `import.ts` وما يستقبله الأمر. شُغّل كل صف بالملف أعلاه.

| الوسائط | النتيجة |
| --- | --- |
| `import 007 0x10 1e3` | `_: ["007", "0x10", "1e3"]`. الوسائط الموضعية سلاسل نصية، كما كُتبت |
| `import --branch 7` | `branch: "7"`. الخيار المصرَّح به على أنه `string` يبقى كما كُتب، وتبقى `007` هي `"007"` |
| `import --out dir --copies=007` | `out: "dir"`, `copies: 7`. الخيار غير المصرَّح به يأخذ الكلمة التالية قيمة له، والقيمة التي تشبه عددًا تصير عددًا |
| `import -xp` | `x: true`, `p: true`, `preview: true`. يمكن كتابة الخيارات القصيرة معًا |
| `import -5 3` | `_: ["-5", "3"]`. العدد السالب وسيط موضعي. الرقم خيار فقط إذا صُرّح به (`boolean: ["1"]` من أجل `-1`) |
| `import --offset -5` | `offset: -5` |
| `import --branch ""` | `branch: ""`. الكلمة الفارغة قيمة |
| `import -p=false`, `import --preview=false` | `preview: false`، في الصيغتين |
| `import --no-color`, `import --color=false` | `color: false` |
| `import a -- --branch b` | `_: ["a", "--branch", "b"]`، ويحتفظ `branch` بقيمته الافتراضية. الكلمات بعد `--` وسائط موضعية |
| `-- import a` | لا أمر: الكلمة بعد `--` لا تسمّي أمرًا أبدًا. تُطبع المساعدة العامة بالحالة `0`. يأخذ `bun run` العلامة `--` الأولى لنفسه، فعلى Bun يشغّل هذا السطر `import` |
| `--help import` | مساعدة `import`. لا يأخذ `--help` ولا `--version` قيمة أبدًا، ولا يُمرَّران إلى أي أمر |
| `--no-help import x`, `--help=false import x` | يشغّل `import`: الصيغتان تعطّلان الخيار المحجوز |
| `--profile list import books.csv` | يشغّل `list` مع `profile: true` و `_: ["import", "books.csv"]`. يشرح القسم التالي السبب |

## العثور على الأمر {#finding-the-command}

في وضع الإجراءات، الأمر هو أول كلمة تسمّي إجراء وليست خيارًا، ولا قيمة لخيار يصرّح به التطبيق، ولا واقعة بعد `--`. الكلمة التي تأتي بعد خيار يصرّح به التطبيق على أنه `string` أو `collect` هي وحدها التي يُعرف أنها قيمة قبل العثور على الأمر. لهذا يشغّل `--profile list import books.csv` الإجراء `list`: لا شيء يدلّ على أن `--profile` يأخذ قيمة، و `list` اسم إجراء.

ضع في `parseOptions` الخيارات التي تأخذ قيمة ويمكن أن تسبق الأمر. في `import.ts`، غيّر الاستدعاء الذي ينشئ التطبيق:

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  parseOptions: { string: ["profile"], boolean: ["verbose"] },
});
```

سطر الأوامر نفسه يختار الآن `import` ويقدّم `"list"` قيمةً للخيار profile:

```text
import {"_":["books.csv"],"profile":"list","branch":"001","color":true,"verbose":false,"preview":false,"p":false,"tag":[]}
```

بعد اختيار الإجراء، تُدمج تصريحات خياراته مع إعدادات المحلّل الخاصة بالتطبيق. يقبل [`ParserOptions`](/api/command#symbol-ParserOptions) المفاتيح `boolean` و `string` و `collect` و `negatable` و `alias` و `default`، كما يقبلها الأمر، ومعها مفاتيح المحلّل نفسه `stopEarly` و `"--"` و `unknown`. عندما لا تسمّي أي كلمة إجراء، يُبلَّغ عن أول وسيط موضعي قبل `--` على أنه إجراء غير معروف، بالحالة `1`.

## قراءة السياق {#read-the-context}

تابع الأمر وبرمجياته الوسيطة ومعالج أخطائه تستقبل كائن [`ChoCommandContext`](/api/command#symbol-ChoCommandContext) واحدًا لكل تشغيل.

| الخاصية | ما تحويه |
| --- | --- |
| `args` | سطر الأوامر بعد التحليل: الوسائط الموضعية في `_`، والخيارات. في وضع الإجراءات لا يتضمن `_` اسم الإجراء |
| `argv` | سطر الأوامر كما أُعطي للدالة `run` |
| `command` | الأمر الذي يعمل: `"main"`، أو اسم الإجراء |
| `state` | كائن `Map` خاص بالتشغيل: ما تضعه برمجية وسيطة تقرؤه البرمجيات التالية والأمر |

يستهلك chō الخيارين الطويلين المحجوزين `--help` و `--version`: لا يظهران في `args` أبدًا. الأسماء القصيرة مثل `-h` و `-v` تبقى متاحة للتطبيق.

## جرّب: احتفظ بأصفار المعرّف {#try-it-keep-the-zeros-of-an-identifier}

مرّر القيمة نفسها إلى خيار مصرَّح به على أنه `string` وإلى خيار غير مصرَّح به. اكتب الوسائط بعد أمر التشغيل في بيئة التشغيل التي تستخدمها، مثل `deno run --allow-env import.ts`:

```console
$ deno run --allow-env import.ts import --branch 007 --copies 007
import {"_":[],"branch":"007","copies":7,"color":true,"preview":false,"p":false,"tag":[]}
```

احتفظ `branch` بأصفاره وصار `copies` العدد `7`. إذا كان `007` و `7` يدلّان على فرعين مختلفين، فالتصريح `string` هو ما يفرّق بينهما. أبقِه في `parseOptions` كلما أمكن أن يسبق الخيار الإجراء.
