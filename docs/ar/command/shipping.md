---
description: "حوّل مشغّل تطبيق سطر أوامر chō إلى ملف تنفيذي يحمل اسم الأداة، مصرَّفًا أو مثبَّتًا عبر مُدخل bin."
---

# انشر واجهة CLI

تشغّل الدروس `deno run --allow-env cli.ts label …`. أما مستخدم الأداة فيكتب `library label …`. تعرض هذه الصفحة ثلاث طرق للانتقال من الأول إلى الثاني، بالملفين `app.ts` و`cli.ts` من [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start): ملف تنفيذي مصرَّف، ومشغّل قابل للتنفيذ، ومُدخل `bin` في حزمة npm.

أعطِ `ChoCommand.create` الاسم الذي سيحمله الملف التنفيذي. أسطر الاستخدام في المساعدة ومخرجات `--version` تطبع الخيار `name`، لا اسم الملف.

## صرِّف ملفًا تنفيذيًّا واحدًا {#compile-one-executable}

يستطيع كلٌّ من Deno و Bun كتابة ملف واحد يحتوي على التطبيق وبيئة التشغيل. لا يحتاج المستخدم إلى بيئة التشغيل ولا إلى المشروع.

::: code-group

```sh [Deno]
deno compile --allow-env --output library cli.ts
```

```sh [Bun]
bun build --compile cli.ts --outfile library
```

:::

```console
$ ./library label "The Odyssey" -s classics
[classics] The Odyssey
$ ./library label
Supply a book title.
$ echo $?
2
$ ./library --version
library version 1.0.0
```

يعمل الملف من أي مجلد. انقله إلى مجلد من مجلدات `PATH` لتكتب `library` وحدها.

مع Deno، الأذونات المعطاة لـ `deno compile` هي أذونات الملف التنفيذي. يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG`. أضف ما تحتاجه الأوامر، مثل `--allow-read` لأداة تقرأ ملفات.

## اجعل المشغّل قابلًا للتنفيذ {#make-the-launcher-executable}

على جهاز فيه بيئة التشغيل والمشروع، يخبر سطر أول في `cli.ts` الصدفة (shell) كيف تشغّل الملف.

::: code-group

```ts [Deno]
#!/usr/bin/env -S deno run --allow-env
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Node.js]
#!/usr/bin/env -S npx tsx
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Bun]
#!/usr/bin/env bun
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

:::

`-S` يجعل `env` يقسّم بقية السطر إلى أمر ووسطائه. علّم الملف بأنه قابل للتنفيذ وشغّله:

```console
$ chmod +x cli.ts
$ ./cli.ts label "The Odyssey" -s classics
[classics] The Odyssey
```

يبقى الملف في مشروعه، حيث تُحَلّ استيراداته.

- مع Deno ومع Bun، يمكن تشغيل الملف بمساره الكامل من أي مجلد.
- مع Bun، يعمل رابط رمزي اسمه `library` في مجلد من مجلدات `PATH`. ومع Deno لا يعمل: يُحَلّ استيراد `./app.ts` بجانب الرابط، ويفشل مع `Module not found`. استخدم المسار الكامل، أو اسمًا بديلًا في الصدفة، أو الملف التنفيذي المصرَّف.
- مع Node.js، شغّل الملف من مجلد المشروع، حيث يجد `npx` الحزمة `tsx` الخاصة بالمشروع. لتثبيت الأداة للاستخدام في أي مكان، احزمها في ملف واحد، كما يفعل القسم التالي.

## ثبّت عبر مُدخل `bin` {#install-through-a-bin-entry}

يثبّت npm، والأدوات التي تقرأ حزمه، أمرًا من المُدخل `bin` في `package.json`. الملف الذي يسمّيه يجب أن يكون JavaScript يستطيع `node` تشغيله، وأن يبدأ بـ `#!/usr/bin/env node`. التطبيق مكتوب بـ TypeScript مع مزخرفات (decorators)، فاحزمه أولًا: يصبح المشغّل والتطبيق والـ framework ملف JavaScript واحدًا بلا أي تبعية.

::: code-group

```sh [Deno]
deno bundle --platform=node --output=dist/library.js cli.ts
printf '#!/usr/bin/env node\n' | cat - dist/library.js > dist/tmp && mv dist/tmp dist/library.js
chmod +x dist/library.js
```

```sh [Bun]
bun build cli.ts --target=node --outfile dist/library.js --banner '#!/usr/bin/env node'
chmod +x dist/library.js
```

:::

`deno bundle` تجريبي ويقول ذلك عند تشغيله. سطره الثاني يضع shebang قبل الحزمة. استيرادات `node:process` تبقى كما هي: هي موجودة في Node.js.

سمِّ الملف في `package.json`:

```json
{
  "name": "library",
  "version": "1.0.0",
  "type": "module",
  "bin": { "library": "dist/library.js" },
  "files": ["dist/library.js"]
}
```

`"type": "module"` يقول إن الحزمة وحدة ES. دونه يطبع Node.js تحذيرًا قبل أن يشغّل الملف. تحقّق من الحزمة بـ Node.js وحده، ثم ثبّت الحزمة من مجلدها:

```console
$ node dist/library.js label "The Odyssey" -s classics
[classics] The Odyssey
$ npm install --global .
$ library label "The Odyssey" -s classics
[classics] The Odyssey
$ library
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

`npm pack --dry-run` يسرد ما ستنشره الحزمة: `dist/library.js` و`package.json`. الأمر `cho` الخاص بـ chō نفسه يُنشر على npm بهذه الطريقة، ملفًّا محزومًا واحدًا خلف مُدخل `bin`.

## رمز الخروج يبقى {#the-exit-code-survives}

في كل صيغة يبقى السطر الأخير من المشغّل هو `process.exit(code)`، فيقرأ السكربت الذي يستدعي `library` حالة الأمر:

```console
$ library shelve; echo $?
Error: Action 'shelve' not found. Use --help for usage information.
1
```

تسرد صفحة [الإبلاغ عن الإخفاقات ورموز الخروج](/ar/command/errors) كل الحالات.
