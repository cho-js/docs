---
description: "اطرح أسئلة text و select و confirm باستخدام @chojs/prompt، وعالج الإلغاء، واختبر أمرًا على طرفية مبرمجة."
---

# اطرح أسئلة في الطرفية

استخدم `@chojs/prompt` عندما يحتاج أمر إلى قرار من الشخص الذي يشغّله. الإدخال من الطرفية يعمل على Deno و Node.js و Bun. يستطيع Worker استيراد الحزمة، لكن ليست له طرفية تفاعلية. للأوامر التي تعمل أيضًا في الأتمتة، اقبل الخيارات (flags) واستخدم `isInteractive()` قبل السؤال عن الإدخال الناقص.

أضف حزمة الأسئلة إلى مشروع الأمر.

::: code-group

```sh [Deno]
deno add jsr:@chojs/prompt
```

```sh [Node.js]
npx jsr add @chojs/prompt
```

```sh [Bun]
bunx jsr add @chojs/prompt
```

:::

تتضمن الحزمة نفسها الطرفية المبرمجة المستخدمة أدناه.

## اجمع الإجابات وتحقّق منها {#collect-and-validate-answers}

احفظ الملف باسم `ask.ts`.

<<< @/examples/command/ask.ts

::: code-group

```sh [Deno]
deno run ask.ts
```

```sh [Node.js]
npx tsx ask.ts
```

```sh [Bun]
bun run ask.ts
```

:::

شغّله في طرفية. اكتب `poetry` ثم Enter، اضغط السهم الأعلى ثم Enter، ثم `y` ثم Enter. يأخذ كل سؤال مُجاب سطرًا واحدًا، وتبدأ المخرجات التالية تحته:

```text
✔ Catalog name · poetry
✔ Export format · JSON
✔ Continue with export? · Yes
poetry json
```

وهي مفتوحة، تبدو الأسئلة الثلاثة هكذا:

```text
? Catalog name › poetry
```

```text
? Export format
  JSON (For another application)
❯ CSV (For a spreadsheet)
```

```text
? Continue with export? › ○ Yes / ● No
```

عندما يكون الإدخال أو الإخراج أنبوبًا أو ملفًا، تكون قيمة `isInteractive()` هي `false` ويطبع السكربت `Not a terminal: nobody can answer.` جرّب `deno run ask.ts < /dev/null`. لا ينشئ هذا الملف تطبيق chō، فلا يحتاج Deno إلى `--allow-env` هنا، وقراءة لوحة المفاتيح لا تحتاج إلى إذن.

انتظر سؤالًا واحدًا باستخدام await قبل فتح التالي.

## الأسئلة الثلاثة {#the-three-questions}

### `text` {#text}

`text(options: TextOptions)` يُحَلّ إلى السلسلة النصية المُدخلة كما كُتبت: تبقى المسافات.

| الخيار | ما هو |
| --- | --- |
| `message` | السؤال. مطلوب |
| `default` | إجابة السطر الفارغ، تُعرض بين قوسين: `? Catalog name › (central)` |
| `placeholder` | مثال على إجابة، بلون باهت. ليس هو الإجابة أبدًا، والطرفية التي بلا ألوان لا تعرضه |
| `validate` | يفحص الإجابة: يعيد نص الخطأ، أو لا شيء. يمكن أن يكون غير متزامن |

يُعرض الخطأ تحت السؤال، الذي يبقى مفتوحًا حتى يتغيّر النص. نوع نتيجة المتحقِّق هو `ChoPromptMistake`. الضغط على Enter في سطر فارغ في `ask.ts` يعرض الخطأ تحت السؤال، حيث `central` هو النص النائب الباهت:

```text
? Catalog name › central
✖ Enter a catalog name
```

| المفتاح | ما يفعله |
| --- | --- |
| حرف | يُكتب في موضع المؤشر |
| Backspace | يمحو الحرف الذي قبل المؤشر |
| Delete، Ctrl+D | يمحو الحرف الذي تحت المؤشر |
| السهم الأيسر، السهم الأيمن | يحرّكان المؤشر |
| Home، Ctrl+A؛ End، Ctrl+E | إلى البداية، وإلى النهاية |
| Ctrl+U | يمحو ما قبل المؤشر |
| Enter | يجيب |
| Ctrl+D، في سطر فارغ | يلغي |

### `select` {#select}

`select(options: SelectOptions<T>)` يُحَلّ إلى القيمة `value` للاختيار المحدَّد. نوع الإجابة هو قيم الاختيارات: `"json" | "csv"` في `ask.ts`.

| الخيار | ما هو |
| --- | --- |
| `message` | السؤال. مطلوب |
| `choices` | الاختيارات، واحد على الأقل. كل `ChoPromptChoice<T>` هو `{ value, label?, hint? }` |
| `default` | قيمة الاختيار الذي يبدأ عنده السؤال. الأول، افتراضيًّا |

الاختيار الذي ليس له `label` يعرض قيمته. يُكتب `hint` بعده، بين قوسين. لا يمكن أن يكون لاختيارين قيمة واحدة.

| المفتاح | ما يفعله |
| --- | --- |
| السهم الأعلى، `k` | إلى الاختيار الأعلى. ومن الأول، إلى الأخير |
| السهم الأسفل، `j` | إلى الاختيار الأسفل. ومن الأخير، إلى الأول |
| Enter | يجيب بالاختيار الذي يقف عليه المؤشر |

### `confirm` {#confirm}

`confirm(options: ConfirmOptions)` يُحَلّ إلى قيمة منطقية.

| الخيار | ما هو |
| --- | --- |
| `message` | السؤال. مطلوب |
| `default` | الإجابة التي يبدأ عندها السؤال |

| المفتاح | ما يفعله |
| --- | --- |
| `y`، السهم الأيسر | يختار نعم |
| `n`، السهم الأيمن | يختار لا |
| Enter | يجيب، بعد اختيار نعم أو لا |

دون `default`، لا يكون أيٌّ منهما مختارًا في البداية: `○ Yes / ○ No`. عندها لا يجيب Enter، ويقول السؤال `✖ Press y for yes, or n for no`.

## الإلغاء، وغياب الطرفية {#cancel-and-no-terminal}

يلغي Ctrl+C السؤال، وكذلك Ctrl+D في نص فارغ. تُعاد الطرفية كما كانت، ويترك السؤال سطرًا واحدًا، `✖ Catalog name`، ويُرفض مع `CHO_PROMPT_CANCELLED`. لا تُنهى العملية: التطبيق يقرر ما يعنيه الإلغاء. لا يلتقط `ask.ts` الرفض، فينهي Ctrl+C هناك السكربت بالخطأ غير الملتقط `text(): "Catalog name" was cancelled`. أمر القسم التالي يلتقطه.

كل خطأ في الحزمة هو `ChoError` له رمز: أحد رموز `ChoPromptErrorCode`، أو `CHO_CORE_UNKNOWN_OPTION` من النواة. لا تصدّر `@chojs/prompt` الدالة `isChoError`: استوردها من `@chojs/command`.

| الرمز | متى | كيف |
| --- | --- | --- |
| `CHO_PROMPT_CANCELLED` | أُلغي السؤال: Ctrl+C، أو Ctrl+D في نص فارغ | رفض |
| `CHO_PROMPT_NO_TERMINAL` | طُرح سؤال حيث لا أحد يستطيع الإجابة. لا تؤخذ أي قيمة افتراضية بصمت | رفض |
| `CHO_PROMPT_BUSY` | طُرح سؤال بينما سؤال آخر مفتوح | رفض |
| `CHO_PROMPT_INVALID_OPTION` | خيار ليس كما يجب أن يكون: `message` فارغ، `choices` فارغة | رمي |
| `CHO_CORE_UNKNOWN_OPTION` | خيار غير موجود | رمي |

الخطأ في الخيارات يُرمى عند طرح السؤال، قبل رسم أي شيء. والبقية رفض للوعد (promise).

## اسأل داخل أمر {#ask-inside-a-command}

`createPrompts(terminal?)` يعطي الأسئلة الثلاثة في كائن واحد، `ChoPrompts`، مرتبط بالـ `ChoPromptTerminal` المعطى أو بطرفية العملية افتراضيًّا. وفّره خلف رمز (token)، ودع الأوامر تسأل من خلاله. عندها يستطيع اختبار أن يستبدل الرمز.

احفظ الملف باسم `export.ts` في مشروع ثُبِّت فيه `@chojs/command` و`@chojs/prompt`.

<<< @/examples/command/export.ts

1. `ASK` رمز لـ `ChoPrompts`. مزوّده يستدعي `createPrompts()`، أي طرفية العملية.
2. يأخذ الأمر كل إجابة من خيارها عندما يُعطى الخيار، ويسأل في غير ذلك. `export --name poetry --format csv` لا يسأل شيئًا.
3. `@Catch` على التابع يحدّد رمز الخروج. الإلغاء هو `130`، حالة أمر قوطع. والسؤال دون طرفية هو `2`، مع رسالة تسمّي الخيارات.

شغّله بالملف `cli.ts` من [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start#_2-connect-the-process)، بعد تغيير استيراده إلى `./export.ts`.

::: code-group

```sh [Deno]
deno run --allow-env cli.ts export
```

```sh [Node.js]
npx tsx cli.ts export
```

```sh [Bun]
bun run cli.ts export
```

:::

في Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG` دون أن يتوقف Deno ليسأل. أجب عن السؤالين، أو اضغط Ctrl+C عند الأول:

```console
$ deno run --allow-env cli.ts export
✖ Catalog name
Cancelled: nothing was exported.
$ echo $?
130
```

دون طرفية، لا ينتظر الأمر إجابة:

```console
$ deno run --allow-env cli.ts export < /dev/null
Not a terminal: pass --name and --format.
$ echo $?
2
$ deno run --allow-env cli.ts export --name poetry --format csv < /dev/null
Exported poetry.csv
```

## برمِج طرفية {#script-a-terminal}

`scriptedTerminal(keys?, options?)`، من `@chojs/prompt/testing`، يعيد `ScriptedTerminal`: طرفية تضغط مفاتيح سكربت. تعمل الأسئلة كما على طرفية حقيقية، بالمفاتيح نفسها ورموز الهروب نفسها، وتحتفظ الطرفية بما رُسم. استبدل `ASK` بأسئلة مرتبطة بها.

احفظ الملف باسم `export_test.ts` بجانب `export.ts`.

<<< @/examples/command/export_test.ts

::: code-group

```sh [Deno]
deno test export_test.ts
```

```sh [Node.js]
npx tsx --test export_test.ts
```

```sh [Bun]
bun test export_test.ts
```

:::

تنجح أربعة اختبارات. الأول يجيب عن السؤالين ويقارن الشاشة النهائية. الثاني يترك سؤالًا مفتوحًا وتحته خطأ. عندما تنتهي مفاتيح السكربت وما زال سؤال مفتوحًا، يُلغى، فلا ينتظر الاختبار أبدًا مفتاحًا لا يأتي. الثالث يضغط Ctrl+C، والرابع يستخدم طرفية لا أحد يستطيع الإجابة عليها.

كل `ScriptedKey` في سكربت هو واحد من:

| مفتاح في سكربت | ما يضغطه |
| --- | --- |
| `"return"`, `"enter"`, `"up"`, `"down"`, `"left"`, `"right"`, `"backspace"`, `"delete"`, `"home"`, `"end"`, `"tab"`, `"escape"`, `"space"` | المفتاح الذي له ذلك الاسم |
| `"ctrl+c"` | حرف مع Ctrl |
| أي نص آخر: `"poetry"` | حروفه، مفتاح لكل حرف |
| `{ name, text, ctrl }` | ذلك المفتاح، وهو `ChoPromptKey` |

لكتابة كلمة هي اسم مفتاح، أعطِ حروفها: `[..."home"]`.

| من الطرفية | ما هو |
| --- | --- |
| `screen()` | ما تعرضه الشاشة الآن: أسطرها، بلا ألوان |
| `screens` | الشاشة عند فتح سؤال، وبعد كل مفتاح تركه مفتوحًا |
| `written` | كل ما كُتب، مع رموز الهروب |
| `cursor` | موضع المؤشر، وهل هو مخفي |
| `left` | عدد المفاتيح التي لم تُضغط بعد |
| `reading` | هل يوجد سؤال مفتوح |

لـ `ScriptedTerminalOptions` ثلاثة خيارات: `columns` (الافتراضي `80`)، و`colors` (الافتراضي `false`)، و`interactive` (الافتراضي `true`؛ و`false` طرفية لا أحد يستطيع الإجابة عليها).

## الألوان والحدود {#colours-and-limits}

الطرفية التي لها ألوان تحصل عليها. لا شيء يعتمد عليها: العلامات `?` و`✔` و`✖` و`❯` و`●` تقول الشيء نفسه دونها. لا يُكتب أي لون عندما لا يكون الإخراج طرفية، أو عندما يكون [`NO_COLOR`](https://no-color.org) معيَّنًا.

الحزمة مختبَرة على Deno و Node.js و Bun. وهي غير مختبَرة على Windows. في هذا الإصدار ثلاثة أسئلة. ليس فيه اختيار عدة عناصر من قائمة، ولا إدخال سرّي، ولا سؤال عن عدد، ولا بحث في قائمة طويلة. القائمة الأطول من الشاشة لا تُمرَّر.

## جرّب: أجب بالقيمة الافتراضية {#try-it-answer-with-the-default}

في `export_test.ts`، أضف اختبارًا يضغط Enter وحده عند السؤال الأول:

```ts
test("an empty line answers the default", async () => {
  const { code, terminal } = await exportWith(["return", "return"]);
  assert.equal(code, 0);
  assert.deepEqual(terminal.screen(), [
    "✔ Catalog name · central",
    "✔ Export format · JSON",
  ]);
});
```

شغّل الملف مرة أخرى: تنجح خمسة اختبارات. أخذ السطر الفارغ `default: "central"`، ثم قبله `validate`، واختار Enter الثاني الاختيار الأول.
