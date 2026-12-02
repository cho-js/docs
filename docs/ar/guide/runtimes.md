---
description: "ما يحتاج إليه كل من Deno و Node.js و Bun و Cloudflare Workers لتشغيل تطبيق chō: الإصدارات والأوامر وإعدادات TypeScript ونقاط الدخول."
---

# تشغيل chō على منصّتك

لـ chō أربع بيئات تشغيل مدعومة رسميًا: **Deno و Node.js و Bun و Cloudflare Workers**. تستخدم متحكّمات HTTP معالج Fetch نفسه على الأربع. عملية الخادم تفتح مستمعًا. و Cloudflare يستدعي معالج `fetch` الذي يصدّره الـ Worker. اختر بيئة التشغيل لكل نقطة دخول بحسب المحوّلات التي تستخدمها.

| المنصّة | الإصدار | تنفيذ TypeScript المزخرف | استقبال طلب HTTP | قراءة وسائط CLI |
| --- | --- | --- | --- | --- |
| Deno | 2 أو أحدث | `deno run` | `serve(app)` | `process.argv.slice(2)` |
| Node.js | 24 أو أحدث | `tsx` أو ESM مترجَم | `serve(app)` أو Fastify | `process.argv.slice(2)` |
| Bun | 1.3.4 أو أحدث | `bun run` | `serve(app)` | `process.argv.slice(2)` |
| Cloudflare Workers | تاريخ التوافق `2025-09-01` في CI | التحزيم بـ Wrangler | تصدير `{ fetch: app.handler }` | — |

## نقطة دخول واحدة لثلاث بيئات تشغيل {#one-entry-point-for-three-runtimes}

الدالة [`serve`](/api/web-serve#symbol-serve) من `@chojs/web/serve` تختار خادم بيئة التشغيل: `Deno.serve` على Deno، و`Bun.serve` على Bun، وخادم `node:http` على Node.js. لذلك يعمل ملف `main.ts` نفسه على الثلاث.

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const server = await serve(app, { port: 3000 });
console.log("Library listening on http://localhost:" + server.port);
```

هنا يصدّر `app.ts` الوحدة الجذر `Library`، كما يفعل `app.ts` في [تقديم كتاب بصيغة JSON](/ar/web/quick-start). مرّر التطبيق إلى `serve`. تقبل الدالة أيضًا المعالج وحده، `serve(app.handler)`، لكن الخادم الذي يبدأ بهذه الطريقة على Node.js و Bun لا يرقّي أي اتصال إلى [WebSocket](/ar/web/websockets).

مشغّل سطر الأوامر قابل للنقل بالطريقة نفسها. استورد `process` من `node:process`، وهو متوفر في Deno و Node.js و Bun جميعًا، ومرّر `process.argv.slice(2)` إلى `run` وأعطِ نتيجته لـ `process.exit`. [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start)

## Deno {#deno}

ثبّت حزمة التطبيق بالأمر `deno add jsr:@chojs/web`. شغّل مستمعًا بالأمر:

```sh
deno run --allow-net --allow-env main.ts
```

`--allow-net` يفتح المنفذ. `--allow-env` لازم لـ chō نفسه: فهو يقرأ متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG` عند إنشاء التطبيق، ومن دون هذا الخيار (flag) يتوقف Deno في الطرفية ويطلب الإذن. التطبيق الذي لا يفتح منفذًا، مثل دروس البداية السريعة التي تعمل في الذاكرة أو أداة سطر أوامر، يعمل بالأمر `deno run --allow-env`. يشغّل Deno مزخرفات (decorators) TypeScript مباشرة ولا يحتاج إلى `tsconfig.json`. افحص الأنواع بالأمر `deno check main.ts`.

## Node.js {#node-js}

استخدم Node.js 24 أو أحدث ومشروع ESM (`"type": "module"` في `package.json`). ثبّت بالأمر `npx jsr add @chojs/web` وشغّل ملفات TypeScript بـ `tsx`:

```sh
npm install --save-dev tsx typescript @types/node
npx tsx main.ts
```

Node.js لا يشغّل مزخرفات TypeScript، لذلك يحوّلها `tsx`. وهو يدعم أيضًا `await` في المستوى الأعلى المستخدم في نقاط الدخول في هذا الموقع. لفحص الأنواع، احفظ ملف `tsconfig.json` الذي يكتبه `cho new` لكل مشروع ونفّذ `npx tsc --noEmit`.

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Preserve",
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true,
    "types": ["node"]
  }
}
```

تستورد الملفات بعضها بعضًا بامتدادها `.ts` ولا يُترجَم شيء إلى مجلد، وهذا ما يعنيه `allowImportingTsExtensions` و`noEmit`. الخيار `types` يسمّي أنواع Node.js من `@types/node`. المشروع الجديد يترك `experimentalDecorators` بلا تعيين: فـ chō مكتوب للمزخرفات القياسية، ويقبل القديمة أيضًا. [إعداد المزخرفات](/ar/guide/decorators)

على Node.js، تصل `serve` خادم HTTP الأصلي بـ Fetch. مع [Fastify](/ar/adapters/fastify)، يستطيع كائن Fastify أن يستمع مباشرة. في إصدار Node.js بلا `URLPattern`، اختر [محوّل Hono](/ar/adapters/hono) بدلًا من الموجّه المدمج.

## Bun {#bun}

استخدم Bun 1.3.4 أو أحدث، فهو يوفّر `URLPattern` للموجّه المدمج. ثبّت بالأمر `bunx jsr add @chojs/web` ونفّذ `bun run main.ts`. يشغّل Bun مزخرفات TypeScript مباشرة. عند تنقيح الفروق بين المحوّلات، اختبر `app.handler` في بيئة التشغيل نفسها التي تنشر عليها.

## Cloudflare Workers {#cloudflare-workers}

الـ Worker ليس له مستمع يفتحه: صدّر معالج التطبيق باسم `fetch`، وسيحزّم Wrangler شيفرة TypeScript. في [تقديم تطبيق HTTP على Cloudflare Workers](/ar/guide/cloudflare-workers) نقطة دخول كاملة، وإعداد Wrangler، والارتباطات (bindings)، ونقطة الدخول التي تنشئ التطبيق عند أول طلب.

لمعرفة علامات الدعم بحسب الحزمة، وتفاصيل استضافة WebSocket، والاستثناءات الخاصة بإصدارات معيّنة، راجع [التوافق مع بيئات التشغيل](/ar/reference/compatibility).

## أدوات المطوّر {#developer-tools}

[فاحص التطبيق](/ar/advanced/inspect-application) يقرأ البيانات الوصفية على بيئات التشغيل الأربع، ومنها داخل Worker. أما [CLI مساحة العمل](/ar/guide/create-workspace) و[الأسئلة التفاعلية](/ar/command/prompts) فتعمل في طرفية على Deno أو Node.js أو Bun. عند استهداف Workers، أنشئ المشروع محليًا واستخدم [نقطة دخول fetch للـ Worker](/ar/guide/cloudflare-workers).

## الإمكانات بحسب بيئة التشغيل {#capabilities-by-runtime}

| الإمكانية | Node.js | Deno | Bun | Cloudflare Workers |
| --- | --- | --- | --- | --- |
| موجّه HTTP المدمج و Hono و OpenAPI وحقن التبعيات | نعم | نعم | نعم | مُختبر في `workerd` |
| التسليم المحلي في `@chojs/message` عبر `app.handle` | نعم | نعم | نعم | مُختبر في `workerd` |
| منتج ومستهلك Kafka | بيئة التشغيل الأصلية للعميل | مُختبر على 2.9 | مُختبر على 1.4 | — |
| محوّل وسيط الرسائل NATS | نعم | نعم | نعم | — |
| محوّل HTTP لـ Fastify | نعم | — | — | — |

يستخدم Kafka طبقات التوافق مع Node على Deno و Bun. للتثبيت وأذونات Deno والتحقق من وسيط الرسائل، اتبع [استهلك أحداث المخزون من Kafka](/ar/message/kafka). مع NATS، وفّر [الناقل المناسب لبيئة التشغيل لديك](/ar/message/nats).

## اختر نقاط الدخول لكل نشر {#choose-entry-points-per-deployment}

تستطيع خدمة أن تعرض HTTP من Cloudflare Workers وأن تستهلك أحداث Kafka للفهرس نفسه من عملية Node.js أو Bun أو Deno. شارك شيفرة الخدمة والعقود بين عمليات النشر. وفّر اتصالات كل نشر وارتباطاته في إعداد وحدته الخاص.
