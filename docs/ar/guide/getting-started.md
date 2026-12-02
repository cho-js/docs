---
description: "أعدّ مشروع chō يدويًا على Deno أو Node.js أو Bun، من إصدار بيئة التشغيل إلى أول درس تطبيقي."
---

# إعداد مشروع chō

تُعدّ هذه الصفحة مشروعًا يدويًا، في مجلد فارغ أو في مشروع موجود لديك. إذا أردت أن تُكتب الملفات لك، فاستخدم [إنشاء مساحة عمل باستخدام chō CLI](/ar/guide/create-workspace) بدلًا من ذلك: فهو يولّد تطبيق ويب أو أداة سطر أوامر أو مستهلك Kafka يعمل كما هو.

## 1. تحقّق من بيئة التشغيل {#_1-check-the-runtime}

| بيئة التشغيل | الإصدار |
| --- | --- |
| Deno | 2 أو أحدث |
| Node.js | 24 أو أحدث |
| Bun | 1.3.4 أو أحدث |

chō مُختبر على هذه الإصدارات. يحتاج موجّه HTTP المدمج إلى واجهة `URLPattern` العامة، وهذه الإصدارات توفّرها.

:::: details تحقّق من بيئة تشغيل لم تثبّتها بنفسك

نفّذ السطر الخاص ببيئة التشغيل لديك. النتيجة `function` تعني أن الموجّه المدمج متاح. في بيئة تشغيل بلا `URLPattern`، استخدم [محوّل Hono](/ar/adapters/hono). تطبيقات سطر الأوامر وتسليم الرسائل في الذاكرة لا تستخدم موجّه HTTP.

::: code-group

```sh [Deno]
deno eval 'console.log(typeof URLPattern)'
```

```sh [Node.js]
node -p 'typeof URLPattern'
```

```sh [Bun]
bun -e 'console.log(typeof URLPattern)'
```

:::

::::

## 2. أنشئ مجلدًا {#_2-create-a-directory}

```sh
mkdir library
cd library
```

## 3. هيّئ المشروع {#_3-initialize-the-project}

::: code-group

```sh [Deno]
deno init
```

```sh [Node.js]
npm init -y
npm pkg set type=module
npm install --save-dev tsx typescript @types/node
```

```sh [Bun]
bun init -y
```

:::

على Node.js، يكتب السطر الثاني `"type": "module"` في `package.json`. نقاط الدخول في هذا الموقع تستخدم `await` في المستوى الأعلى، ومن دون هذا السطر يتوقف `tsx` مع الرسالة `Top-level await is currently not supported with the "cjs" output format`. يشغّل `tsx` ملفات TypeScript: فـ Node.js لا يشغّل مزخرفات (decorators) TypeScript بنفسه. أما `typescript` و`@types/node` فهما للمحرّر ولإجراء [فحص الأنواع](/ar/guide/runtimes#node-js).

## 4. ثبّت حزمة تطبيقك {#_4-install-the-package-of-your-application}

لكل نوع من التطبيقات حزمة واحدة تجلب كل ما يستورده التطبيق. نفّذ السطر الموافق لما تبنيه. لإضافة واجهة ثانية إلى التطبيق لاحقًا، أضف حزمتها حينئذ.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web        # an HTTP API, or a Cloudflare Worker
deno add jsr:@chojs/command    # a command-line tool
deno add jsr:@chojs/message    # a message consumer
```

```sh [Node.js]
npx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
npx jsr add @chojs/command    # a command-line tool
npx jsr add @chojs/message    # a message consumer
```

```sh [Bun]
bunx jsr add @chojs/web        # an HTTP API, or a Cloudflare Worker
bunx jsr add @chojs/command    # a command-line tool
bunx jsr add @chojs/message    # a message consumer
```

:::

## 5. احذف ملفات البداية {#_5-remove-the-starter-files}

تسمّي الدروس كل ملف تستخدمه، وهما في الغالب `app.ts` و`main.ts`. أزل ما ولّدته بيئة التشغيل حتى لا يعترض طريقك.

| بيئة التشغيل | ما تولّده | ما عليك فعله |
| --- | --- | --- |
| Deno | `main.ts` و`main_test.ts` | احذف `main_test.ts`: فهو يختبر `main.ts` المولَّد ويتوقف عن الترجمة البرمجية حالما يستبدل أحد الدروس ذلك الملف. استبدل `main.ts` حين يطلب الدرس ذلك. أبقِ `deno.json`. |
| Node.js | `package.json` | لا شيء يُحذف. |
| Bun | `index.ts` وملفات أخرى | احذف `index.ts`: فالدروس لا تستخدمه. أبقِ `package.json` و`tsconfig.json`. |

على Deno، شغّل الدروس بالأوامر التي تذكرها لا بمهمة `dev` التي كتبها `deno init` في `deno.json`. الأوامر في هذا الموقع تمرّر `--allow-env`: فـ chō يقرأ متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG` عند إنشاء التطبيق، ومن دون هذا الخيار (flag) يتوقف Deno في الطرفية ليطلب الإذن.

## 6. شغّل تطبيقك الأول {#_6-run-your-first-application}

افتح الدرس الخاص بالحزمة التي ثبّتّها. في كل درس تطبيق كامل، والأمر الذي يشغّله على كل بيئة تشغيل، والنتيجة المتوقعة.

| ما تبنيه | الحزمة | الدرس الأول |
| --- | --- | --- |
| واجهة HTTP API | `@chojs/web` | [تقديم كتاب بصيغة JSON](/ar/web/quick-start) |
| Cloudflare Worker | `@chojs/web` | [تقديم تطبيق HTTP على Cloudflare Workers](/ar/guide/cloudflare-workers) |
| أداة سطر أوامر | `@chojs/command` | [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start) |
| مستهلك رسائل | `@chojs/message` | [استلم رسالة مخزون](/ar/message/quick-start) |

يوضّح درس HTTP أيضًا كيف ترسل طلبًا إلى التطبيق قبل أن يفتح منفذًا.
