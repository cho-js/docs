---
description: "اختر بين أمر ضمني واحد بالمزخرف @Main وأوامر مسمّاة بالمزخرف @Action، وتعرّف على قواعد الأسماء والمجموعات والأوامر الموروثة."
---

# اختيار تخطيط الأوامر

استخدم [`@Main`](/api/command#symbol-Main) عندما يقبل الملف التنفيذي الوسائط مباشرة، كما في `library "The Odyssey"`. استخدم `@Action("label")` عندما تختار الكلمة الأولى أمرًا فرعيًّا، كما في `library label "The Odyssey"`.

## أمر ضمني واحد {#one-implicit-command}

احفظ الملف باسم `count.ts` في مشروع ثُبّتت فيه `@chojs/command` (أمر التثبيت في [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start)).

<<< @/examples/command/count.ts

::: code-group

```sh [Deno]
deno run --allow-env count.ts a b
```

```sh [Node.js]
npx tsx count.ts a b
```

```sh [Bun]
bun run count.ts a b
```

:::

كلٌّ منها يطبع `main: 2`. الصنف `Count` مسجَّل في قائمة `controllers` للوحدة، والوحدة هي ما تستقبله `ChoCommand.create`. يعرّف السياق الأمر بالاسم `"main"`. تبقى كل الوسائط الموضعية متاحة للمعالج: لا تؤخذ أي كلمة على أنها اسم أمر، فيطبع `count.ts label x` أيضًا `main: 2`. الوسيط الأول للمزخرف (decorator) `@Main` يصرّح بخيارات (flags) الأمر، كما يفعل الوسيط الثاني للمزخرف `@Action`: `count.ts -q a b` لا يطبع شيئًا. تعرض صفحة [اكتب مساعدة تطابق واجهة CLI](/ar/command/help#a-single-command) ما يطبعه `count.ts --help`. على Deno، يسمح `--allow-env` بأن يقرأ chō متغيرَي التنقيح `CHO_DEBUG` و `CHO_DEBUGLOG` دون أن يتوقف Deno ليسأل.

## إجراءات مسمّاة {#named-actions}

استخدم `@Action(name, flags?)` على كل تابع نسخة عام وسجّل متحكّمه. يستقبل الإجراء وسائطه بعد حذف الاسم المطابَق. تعرض صفحة [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start) إجراء كاملًا مع وحدته ونقطة دخول العملية.

يجب أن يصرّح تطبيق الأوامر إما بمزخرف `@Main` واحد وإما بإجراء مسمّى واحد أو أكثر. يفحص chō مخطط الوحدات كاملًا أثناء الإنشاء، فيفشل أيضًا وجود `@Main` ثانٍ في وحدة مستورَدة. التوابع المساعدة العادية في المتحكّم تبقى خاصة بتنفيذه ما لم تُزخرَف كأوامر.

قواعد الاسم والتابع الذي يحمله:

- الاسم سلسلة نصية غير فارغة، بلا مسافات، ولا تبدأ بالمحرف `-`. كل محرف آخر مسموح: `x-y` و `v1.2` و `42` كلها أسماء.
- تشترك الأسماء في فضاء أسماء واحد في التطبيق كله. وجود إجراءين بالاسم نفسه، في أي متحكّمات أو وحدات، خطأ.
- لا توجد أوامر فرعية متداخلة. `library shelf add` هو الإجراء `shelf` مع الوسيط الموضعي `add`، وليس إجراء `add` داخل مجموعة `shelf`.
- تابع الأمر تابع عام غير ساكن اسمه سلسلة نصية، ويحمل مزخرف `@Main` أو `@Action` واحدًا على الأكثر.

كل مخالفة لقاعدة هي `ChoError` له رمز خطأ. الخطأ في مزخرف يُرمى عند تعريف الصنف. والخطأ في التطبيق ككل ترميه `ChoCommand.create`.

| الخطأ | من يرميه | الرمز |
| --- | --- | --- |
| اسم فارغ، أو فيه مسافات، أو يبدأ بالمحرف `-` | المزخرف | `CHO_COMMAND_INVALID_ARGUMENT` |
| `@Main` أو `@Action` على تابع ساكن، أو `#private`، أو تابع اسمه symbol | المزخرف | `CHO_COMMAND_INVALID_TARGET` |
| `@Main` أو `@Action` ثانٍ على التابع نفسه | المزخرف | `CHO_COMMAND_DUPLICATE_DECORATOR` |
| لا يوجد أي أمر في التطبيق | `ChoCommand.create` | `CHO_COMMAND_NO_COMMANDS` |
| `@Main` و `@Action` معًا | `ChoCommand.create` | `CHO_COMMAND_MIXED_COMMANDS` |
| أكثر من `@Main` واحد | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_MAIN` |
| إجراءان باسم واحد | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_ACTION` |

رسالة التكرار تسمّي التابعين كليهما: `Duplicate @Action("label"): declared on Catalog.label and Labels.print`. تبيّن صفحة [الإبلاغ عن الإخفاقات ورموز الخروج](/ar/command/errors#fail-at-startup) كيف تختبر وجود رمز خطأ.

## تجميع الأوامر وتوسيعها {#group-and-extend-commands}

تستطيع المتحكّمات تجميع الإجراءات، مثل الجرد والتقارير. أعطِ كل متحكّم عنوانًا بالمزخرف [`@Help`](/api/command#symbol-Help) لتجميع تلك الإجراءات في المساعدة العامة. إجراءات المتحكّم الذي ليس له عنوان تُسرد تحت `Commands`. تطبع صفحة [اكتب مساعدة تطابق واجهة CLI](/ar/command/help) الحالتين. تستطيع وحدات منفصلة أن تملك مزوّداتها وتساهم مع ذلك بأوامر في الملف التنفيذي نفسه.

يرث الصنف الفرعي الأوامر المزخرفة من صنفه الأساسي. التابع الذي يعيد التعريف يحتفظ بالأمر الموروث ما لم يصرّح هو بأمر: `@Help` أو `@Middlewares` عليه يضيفان إلى ما صرّح به الأصل، و `@Action(…)` عليه يستبدل الأمر. احفظ الملف باسم `archive.ts`:

<<< @/examples/command/archive.ts

`Archive` وحده متحكّم. تابعه `list` يعيد تعريف تابع الصنف الأساسي ويبقى يجيب عن الإجراء `list`:

```console
$ deno run --allow-env archive.ts list classics
Archive
Books on shelf classics
$ deno run --allow-env archive.ts
Usage: library <command> [options] [args]

Commands:
  list   List the books of a shelf
  count

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

مع Node.js اكتب `npx tsx archive.ts`، ومع Bun اكتب `bun run archive.ts`. افحص المساعدة العامة بعد نقل الأوامر بين المتحكّمات للتأكد من الأسماء العامة ومن التجميع.

## معرفة الوحدة التي تقف خلف أمر {#find-the-module-behind-a-command}

في [بناء أمر لتدقيق الفهرس](/ar/command/file-audit) تُصدَّر الوحدة الجذر باسم `AuditModule`. أداة الفحص التي تسرد أوامرها موجودة في `@chojs/dev`، وهي حزمة للتطوير:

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

احفظ الملف باسم `inspect.ts` بجانب الملف `app.ts` الخاص بالتدقيق:

<<< @/examples/audit/inspect.ts

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
COMMAND
main  Audit.check  AuditModule
```

يحدد الجدول `Audit.check` والوحدة المالكة له. مرّر صنف الوحدة لفحص CLI. لا يعمل قارئ الملف ولا الإجراء عندما يقرأ chō تصريحاتهما. [فحص تطبيق](/ar/advanced/inspect-application)

## جرّب: اخلط التخطيطين {#try-it-mix-the-two-layouts}

في `count.ts`، استورد `Action` وأضف تابعًا ثانيًا إلى `Count`:

```ts
@Action("total")
total() {}
```

شغّل الملف مرة أخرى. ترمي `ChoCommand.create` خطأ قبل قراءة أي سطر أوامر، وتطبع بيئة التشغيل الخطأ مع مكدّس الاستدعاءات:

```text
ChoError: Mixing @Main and @Action methods in the same application is not allowed
```

قيمة `code` فيه هي `CHO_COMMAND_MIXED_COMMANDS`. احذف `@Main()` من `count`، أو احذف `total`، لتختار تخطيطًا واحدًا.
