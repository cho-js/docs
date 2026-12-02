---
description: "ثبّت الأمر cho، وأنشئ مساحة عمل بـ cho new، وشغّل تطبيقها الأول، واقرأ ما كتبه المولّد."
---

# إنشاء مساحة عمل باستخدام chō CLI

استخدم `cho new` لإنشاء مساحة عمل وتطبيقها الأول. اختر `web` لخدمة HTTP، أو `cli` لأداة سطر أوامر، أو `message` من أجل [مستهلك Kafka](/ar/message/kafka#start-with-the-cli-template). للنشر على Cloudflare Workers، اتبع [تقديم تطبيق HTTP على Cloudflare Workers](/ar/guide/cloudflare-workers).

للملف التنفيذي `cho` خمسة أوامر: `new` و`add` و`serve` و[`generate`](/ar/guide/generate) و`help`. يعمل على Deno، وعلى Node.js 24 أو أحدث، وعلى Bun 1.3.4 أو أحدث.

## تثبيت الأمر {#install-the-command}

ثبّت الملف التنفيذي `cho` ببيئة التشغيل التي تستخدمها للتطوير. اختر أمرًا واحدًا.

::: code-group

```sh [Deno]
deno install --global --allow-env --allow-read --allow-write --allow-run --name cho jsr:@chojs/cli
```

```sh [Node.js]
npm install --global @chojs/cli
```

```sh [Bun]
bun add --global @chojs/cli
```

:::

على Deno، الخيارات (flags) الأربعة هي الأذونات التي تحتاج إليها الأوامر: تقرأ مساحة العمل وتكتب فيها، وتشغّل `git` والمثبّت. يطبع `cho --version` الإصدار المثبّت، بالصيغة `cho version 3.9.1`.

لتشغيل أمر من دون تثبيت الأداة، ضع قبله مشغّل بيئة التشغيل التي تستخدمها. كل ما يأتي بعد اسم الحزمة هو سطر أوامر `cho`.

::: code-group

```sh [Deno]
deno run --allow-env jsr:@chojs/cli --help
```

```sh [Node.js]
npx @chojs/cli --help
```

```sh [Bun]
bunx @chojs/cli --help
```

:::

## إنشاء مشروع ويب وتشغيله {#create-and-start-a-web-project}

من المجلد الأب لمساحة عملك الجديدة، شغّل `cho new library`. يطرح ستة أسئلة. اضغط Enter عند كل سؤال لقبول الإجابة المعروضة هنا.

```console
$ cho new library
✔ What are you building? · A web application
✔ Runtime · Deno
✔ Project name · api
✔ Folder of the projects · apps
✔ Initialize a git repository? · Yes
✔ Install the dependencies? · Yes
Created library (10 files)
Running git init --quiet
Running deno install

  cd library
  cho serve api
```

بيئة التشغيل التي يقترحها هي التي يعمل عليها `cho` نفسه، والمثبّت هو مثبّت تلك البيئة: `deno install` أو `npm install` أو `bun install`. يظهر ناتجه تحت سطره. داخل مستودع Git موجود لا يُطرح سؤال Git. الأسطر الأخيرة هي الأوامر التي تشغّلها بعد ذلك:

```console
$ cd library
$ cho serve api
Running deno run --allow-net --allow-env --watch main.ts
api is listening on http://localhost:3000
```

السطر الأول هو الأمر الذي يشغّله `cho serve` لبيئة تشغيل مساحة العمل: `npx tsx watch main.ts` على Node.js، و`bun --watch main.ts` على Bun. في طرفية ثانية، اطلب المسار المولّد:

```console
$ curl http://localhost:3000/
{"message":"Hello from api"}
```

عدّل المعالج في `apps/api/app.ts` لتغيير استجابة JSON. يُعاد تشغيل الخادم عند الحفظ. أوقفه بـ Ctrl+C.

## بدء مشروع سطر أوامر {#start-a-command-line-project}

لقالب CLI ابتدائي، اختر **A command-line tool** في السؤال الأول، أو مرّر `--kind cli`. اسم مشروعه الافتراضي `cli` وأمره الأول `hello`. يمرّر `cho serve` الكلمات التي تأتي بعد `--` إلى الأداة، ويشغّلها مرة واحدة، وينتهي برمز خروجها.

```console
$ cho serve cli -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada!
```

## ما الذي كتبه المولّد {#what-the-generator-wrote}

```text
library/
  cho.json           the settings of the workspace, read by cho
  package.json       the workspace: its name, and the folders of its projects
  .npmrc             the JSR registry, for the @chojs packages
  .gitignore
  README.md          the commands of each runtime, for running without cho
  apps/
    api/
      package.json   the project: its name and its dependencies
      tsconfig.json  the TypeScript settings, for the editor and a type check
      main.ts        the entry point: creates the application and serves it
      app.ts         the application: a controller and the root module, AppModule
      app_test.ts    its tests
```

- **مساحة العمل هي نفسها على Deno و Node.js و Bun.** تقرأ الثلاثة `package.json` وحقل `workspaces` فيه، وتأتي حزم chō من JSR عبر سجل npm الخاص به. لا يوجد `deno.json`.
- **ليس للمشروع سكربتات.** لا يوجد أمر واحد يشغّل المشروع على بيئات التشغيل الثلاث، ولذلك لا يوجد `npm start`. `cho serve` هو ذلك الأمر. يسرد ملف `README.md` المولّد أوامر كل بيئة تشغيل لتشغيل المشروع من دون `cho`.
- **كل مشروع يثبّت `tsx` و`@types/node`.** لا يشغّل Node.js مزخرفات (decorators) لغة TypeScript، ولذلك يشغّل `tsx` المشروع واختباراته هناك. تستورد الاختبارات `node:test`، والأنواع لازمة لذلك الاستيراد.
- **لا يُثبَّت أي مدقّق (linter) ولا منسّق (formatter).**

لاستخدام بيئة تشغيل أخرى لتشغيل واحد، مرّر `--runtime`، كما في `cho serve api --runtime bun`. يجب أن تكون تلك البيئة قد ثبّتت مساحة العمل أولًا: كل مثبّت يرتّب `node_modules` بطريقته، فشغّل `bun install` في الجذر قبل أول تشغيل على Bun.

### تشغيل التطبيق واختباراته من دون cho {#run-the-application-and-its-tests-without-cho}

شغّل هذه الأوامر من `apps/api`. هي الأوامر التي يستخدمها `cho serve`، والموجودة في `README.md` المولّد.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
deno test --allow-env
```

```sh [Node.js]
npx tsx main.ts
npx tsx --test
```

```sh [Bun]
bun main.ts
bun test
```

:::

على Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التصحيح `CHO_DEBUG` و`CHO_DEBUGLOG`. من دونه، يتوقف Deno ويطلب الإذن. يستدعي الاختبار المولّد معالج التطبيق بكائن `Request`، فلا يفتح أي منفذ. يستخدم `node:test`، الذي يعمل على بيئات التشغيل الثلاث.

## اختيار كل الإعدادات من سطر الأوامر {#choose-all-settings-on-the-command-line}

مثلًا، ينشئ هذا مشروع سطر أوامر على Bun في `library-tools/tools/catalog` ويتخطى التثبيت وتهيئة Git.

```console
$ cho new library-tools --kind cli --runtime bun --apps-dir tools --project catalog --no-install --no-git --yes
Created library-tools (10 files)

  cd library-tools
  bun install
  cho serve catalog -- hello
```

| الوسيط أو الخيار | المعنى | القيمة الافتراضية |
| --- | --- | --- |
| `[name]` | مجلد مساحة العمل الجديدة | يُسأل عنه تفاعليًا |
| `--kind` | قالب المشروع الأول، `web` أو `cli` أو `message` | `web` |
| `--runtime` | بيئة تشغيل مساحة العمل، `deno` أو `node` أو `bun` | بيئة التشغيل التي تستضيف CLI |
| `--project` | اسم المشروع الأول | `api` للويب، و`cli` للأوامر، و`worker` للرسائل |
| `--apps-dir` | المجلد الذي يحتوي المشاريع | `apps` |
| `--no-git` | تخطي تهيئة Git | التهيئة عند العمل خارج مستودع موجود |
| `--no-install` | تخطي تثبيت التبعيات | تثبيت التبعيات |
| `--dry-run` | معاينة الملفات والخطوات من دون كتابة أو تثبيت | تطبيق التغييرات |
| `--yes`، `-y` | قبول القيم الافتراضية للأسئلة غير المجاب عنها | السؤال عن الإجابات الناقصة |

يتبع اسم مساحة العمل واسم المشروع ومجلد المشاريع قاعدة واحدة: حرف صغير، ثم أحرف صغيرة أو أرقام أو شرطات، بحدّ أقصى 64 حرفًا. تُرفض الأسماء التي يحجزها Windows للأجهزة: `con` و`prn` و`aux` و`nul` ومن `com1` إلى `com9` ومن `lpt1` إلى `lpt9`. اختر اسم مجلد جديدًا، حتى لو كان المجلد الموجود فارغًا. ليس لاسم مساحة العمل قيمة افتراضية، فمرّره مع `--yes` عند الاستخدام غير التفاعلي. من دون طرفية، يُعدّ السؤال الذي بقي مفتوحًا خطأً ولا تُؤخذ أي قيمة افتراضية بصمت. الضغط على Ctrl+C أثناء سؤال يُنهي البرنامج بالحالة 130 قبل كتابة الملفات. إذا فشل التثبيت أو تهيئة Git لاحقًا، يُبقي CLI مساحة العمل المولّدة، وينتهي بالحالة 1، ويطبع الأمر اللازم لإعادة المحاولة.

استخدم `cho help new` لرؤية الخيارات و`cho --version` لمعرفة الملف التنفيذي المثبّت.

## قراءة بيان مساحة العمل {#read-the-workspace-manifest}

في جذر مساحة العمل، يسجّل `cho.json` بيئة التشغيل، ومجلدَي التطبيقات والمكتبات، وموقع كل مشروع. مسارات المشاريع في `root` نسبية إلى مساحة العمل. أما مسار نقطة الدخول ومسار الوحدة فنسبيان إلى ذلك المشروع.

```json
{
  "$schema": "https://chojs.io/schema/cho.v1.json",
  "version": 1,
  "runtime": "node",
  "appsDir": "apps",
  "libsDir": "libs",
  "projects": {
    "api": { "type": "application", "kind": "web", "root": "apps/api", "entry": "main.ts", "module": "app.ts" }
  }
}
```

يجوز أن تحذف مدخلات التطبيقات الموجودة `type`. مدخلة المكتبة تستخدم `type: "library"` ونقطة دخولها الافتراضية `mod.ts`. اتبع [إضافة مشاريع مساحة العمل وتشغيلها](/ar/guide/workspace-projects) لإضافة مكتبة مشتركة واستخدامها من تطبيق آخر.

تستطيع المحرّرات استخدام [مخطط (schema) مساحة العمل](/schema/cho.v1.json) للإكمال والتحقق. لإضافة مسار أو أمر إلى التطبيق المولّد، اتبع [تقديم كتاب بصيغة JSON](/ar/web/quick-start) أو [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start).
