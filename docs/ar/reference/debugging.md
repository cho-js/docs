---
description: "فعّل سياقات التنقيح في chō عبر CHO_DEBUGLOG لتتبّع التوجيه وحقن التبعيات والأوامر وتسليم الرسائل."
---

# تتبّع التوجيه والحقن والتسليم

اختر سياق تنقيح قبل إنشاء التطبيق. يكتب chō تشخيصاته إلى stderr، فيبقى stdout الخاص بالأمر متاحًا لمخرجاته.

| السياق | استخدمه لفحص |
| --- | --- |
| `cho:di` | نطاقات الوحدات، وعمليات حلّ التبعيات، وإنشاء المزوّدات والإخفاقات |
| `cho:web` | أزواج التابع/المسار المسجّلة، وأخطاء بدء التشغيل واستثناءات المسارات |
| `cho:openapi` | المدقّقات التي يصفها مستند OpenAPI دون مخطط (schema)، وخطأ المحوِّل الذي فشل |
| `cho:asyncapi` | المدقّقات التي يصفها مستند AsyncAPI دون مخطط (schema)، وخطأ المحوِّل الذي فشل |
| `cho:command` | الإجراءات المكتشفة، ووسائط كل تشغيل، والأمر المختار، ومدته وحالة خروجه |
| `cho:message` | المواضيع الكاملة، وإنشاء المخطط البياني، والمدقّقات على المسارات التي ينقصها `validate()` وإخفاقات التسليم |
| `cho:kafka` | الاشتراك، وإعادة المحاولة، ومعالجة الرسائل الميتة (dead letter)، وإخفاقات التثبيت (commit) والإيقاف |
| `cho:nats` | اشتراكات core، والمستهلكون الدائمون للدفق (stream)، وإعادة المحاولات، وتسليم الرسائل الميتة والإيقاف |

يأخذ `CHO_DEBUGLOG` اسمًا واحدًا أو عدة أسماء تفصل بينها فواصل. الاسم الذي ينتهي بـ `*` يختار كل سياق يبدأ به، لذا يختارها `CHO_DEBUGLOG='cho:*'` كلها. ويفعّل `CHO_DEBUG=1` كذلك كل السياقات.

## تتبّع تطبيق HTTP {#trace-an-http-application}

في مجلد البداية السريعة لـ HTTP، [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، شغّل الملف `main.ts` فيه مع سياقين. الأوامر مكتوبة لصدفة POSIX.

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web,cho:di deno run --allow-env --allow-net main.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web,cho:di npx tsx main.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web,cho:di bun run main.ts
```

:::

يعرض التتبّع مخطط الوحدات، والنسخ التي أُنشئت، والمسار مع معالجه. السطر الأخير هو stdout الخاص بـ `main.ts`. تختلف الأوقات في كل تشغيل.

```text
15:58:56.238 cho:di module Library: 2 declarations
15:58:56.239 cho:di graph of Library built: 1 modules +1ms
15:58:56.239 cho:di created Books in module Library +0ms
15:58:56.239 cho:di created Library in module Library +0ms
15:58:56.240 cho:di module Library initialized +0ms
15:58:56.240 cho:di resolve Books in module Library
15:58:56.240 cho:web GET /api/books/:id -> Books.find
15:58:56.241 cho:web application Library created +3ms
Library listening on http://127.0.0.1:3000
```

على Deno، يحتاج chō إلى إذن لقراءة `CHO_DEBUG` و `CHO_DEBUGLOG`. يقرأ كليهما عند إنشاء التطبيق، سواء ضبطتهما أم لا. يمنح `--allow-env` الإذن لكل المتغيرات. أضيق خيار (flag) لا يتوقف عند طلب إذن هو `--allow-env=CHO_DEBUG,CHO_DEBUGLOG`: مع `CHO_DEBUGLOG` وحده، يظل Deno يسأل عن `CHO_DEBUG`.

على مستضيف يوفّر ارتباطات البيئة مباشرة، استدعِ [`setEnv(bindings)`](/ar/guide/environment) من حزمة تطبيقك قبل إنشاء التطبيق. مصدر البيئة مشترك على مستوى العملية كلها، ويقرأ المسجِّل الإعداد عند إنشائه.

## تتبّع أمر {#trace-a-command}

في مجلد البداية السريعة للأوامر، [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start)، شغّل الملف `cli.ts` فيه مع `cho:command`.

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:command deno run --allow-env cli.ts label "The Odyssey" -s classics
```

```sh [Node.js]
CHO_DEBUGLOG=cho:command npx tsx cli.ts label "The Odyssey" -s classics
```

```sh [Bun]
CHO_DEBUGLOG=cho:command bun run cli.ts label "The Odyssey" -s classics
```

:::

```text
15:59:08.461 cho:command actions mode: label (Catalog.label)
15:59:08.462 cho:command run [ "label", "The Odyssey", "-s", "classics" ]
[classics] The Odyssey
15:59:08.462 cho:command label (Catalog.label) exited 0 +0ms
```

يسرد السطر الأول الإجراءات التي وجدها التطبيق. ويعرض الثاني الكلمات التي تلقّتها `run`، ويسمّي الأخير التابع المختار وحالة خروجه. لا يظهر على stdout إلا `[classics] The Odyssey`: أضف `2>/dev/null` إلى الأمر لترى المخرجات وحدها. شغّل `label` دون عنوان فينتهي السطر الأخير بـ `exited 2`.

## استخدام التتبّع لعزل إخفاق {#use-the-trace-to-isolate-a-failure}

1. **تابع HTTP لا يعمل أبدًا.** ابحث عن تابعه ومساره الكاملين في `cho:web`. قارن الفعل وبادئة التطبيق وترتيب المسارات الحرفية ومسارات المعاملات. مع مسار غير مطابق يجيب المحوّل قبل البرمجية الوسيطة (middleware) الخاصة بالمسار.
2. **تبعية يتعذّر إنشاؤها.** ابحث عن أول إخفاق في `cho:di`. الوحدة المسمّاة هي المكان الذي يجب أن تكون التبعية مرئية فيه. افحص `cause` في الخطأ الأصلي إذا فشلت دالة مصنع.
3. **رسالة Kafka تظهر مرتين.** افحص `cho:message` بحثًا عن إخفاقات المعالج و `cho:kafka` بحثًا عن إعادة المحاولات أو أخطاء التثبيت. قد ينجح المعالج ثم يفشل تثبيت الإزاحة (offset) بعده.
4. **CLI يعيد حالة غير متوقعة.** تحقق من الإجراء الذي اختاره `cho:command`. ثم قارن القيم التي يعيدها الأمر والبرمجية الوسيطة ومعالج الأخطاء بجدول رموز الخروج في [الإبلاغ عن الإخفاقات ورموز الخروج](/ar/command/errors).

للإخفاقات المصنّفة بحسب الرمز وبحسب العَرَض، انظر [تشخيص إخفاق في التطبيق](/ar/reference/errors).
