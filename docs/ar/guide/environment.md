---
description: "اقرأ متغيرات البيئة واكتشف بيئة التشغيل باستخدام env و envBool و envNum و engine، على Deno و Node.js و Bun و Cloudflare Workers."
---

# قراءة الإعدادات عبر بيئات التشغيل

تستطيع تطبيقات الويب والأوامر والرسائل استيراد دوال البيئة المساعدة نفسها من حزمتها الخاصة. مثلًا، يستطيع مستهلك رسائل أن يقرأ عنوان URL لوسيط الرسائل وإعداداته عند بدء التشغيل. في مشروع ثُبّت فيه `@chojs/message`، احفظ هذا باسم `config.ts`:

```ts
import { engine, env, envBool, envNum } from "@chojs/message";

const broker = env("NATS_URL") ?? "localhost:4222";
const verbose = envBool("VERBOSE");
const configured = envNum("BATCH_SIZE");
const batchSize = Number.isInteger(configured) && configured > 0 ? configured : 50;
if (verbose) console.log(engine(), broker, batchSize);
```

شغّله مع ضبط متغيّرين. على Deno، يمنح الخيار (flag) `--allow-env` الوصول إلى البيئة. يقرأ chō نفسه `CHO_DEBUG` و`CHO_DEBUGLOG` هناك عند إنشاء تطبيق، ولذلك تمرّر أوامر Deno في هذا الموقع الخيار دائمًا.

::: code-group

```sh [Deno]
VERBOSE=1 BATCH_SIZE=200 deno run --allow-env config.ts
```

```sh [Node.js]
VERBOSE=1 BATCH_SIZE=200 npx tsx config.ts
```

```sh [Bun]
VERBOSE=1 BATCH_SIZE=200 bun run config.ts
```

:::

الناتج هو بيئة التشغيل ووسيط الرسائل وحجم الدفعة: `deno localhost:4222 200` على Deno، وتكون الكلمة الأولى `node` أو `bun` على البيئتين الأخريين. إذا كان `BATCH_SIZE` فارغًا أو غائبًا، تكون القيمة الأخيرة هي القيمة الاحتياطية، `50`.

| التصدير | السلوك |
| --- | --- |
| `env(key)` | يعيد سلسلة نصية (ومنها السلسلة الفارغة)، أو `undefined` إذا كان المتغيّر غائبًا أو تعذّر الوصول إليه. |
| `envBool(key)` | يقبل `1` و`true` و`yes` و`on`، دون تمييز بين الأحرف الكبيرة والصغيرة. كل القيم الأخرى تعطي `false`. |
| `envNum(key)` | يطبّق تحويل `Number` في JavaScript. القيمة الغائبة أو الفارغة أو غير الرقمية تعطي `NaN`. |
| `engine(): EngineType` | يحدّد المضيف الحالي: `node` أو `deno` أو `bun` أو `workerd` أو `edge` أو `unknown`. راجع [التوافق مع بيئات التشغيل](/ar/reference/compatibility) عند اختيار محوّل. |

لأن `envNum` يعيد `NaN` لمتغيّر ليس رقمًا، تحقق من النتيجة قبل استخدامها، كما يفعل `batchSize` أعلاه.

## تزويد ارتباطات Worker قبل بدء التشغيل {#supply-worker-bindings-before-startup}

ليس للـ Worker كائن `process.env`. في نقطة دخول [Worker](/ar/guide/cloudflare-workers)، سلّم ارتباطاته (bindings) إلى `setEnv` أولًا:

```ts
import { env as bindings } from "cloudflare:workers";
import { env, setEnv, type EnvSource } from "@chojs/web";

const source: EnvSource = bindings;
setEnv(source);
const branch = env("BRANCH") ?? "central";
```

استدعِ `setEnv` قبل إنشاء التطبيق لكي ترى شيفرة بدء التشغيل والمسجّلات المنشأة حديثًا الارتباطات. المصدر المضبوط مشترك بين حزم التطبيقات الثلاث طوال عمر البرنامج. زوّد هنا الإعدادات العامة للنشر واحتفظ بالقيم الخاصة بالطلب في سياق الطلب.

يجوز أن يكون `EnvSource` أيضًا دالة بحث مثل `key => settings.get(key)`. يبحث chō هناك أولًا. إذا لم تكن النتيجة سلسلة نصية أو رمى البحث خطأً، يجرّب `process.env` إن كان متاحًا. استخدم `setEnv(undefined)` لاستعادة البحث في العملية. تصدّر الدوال المساعدة أيضًا الحزمة [`@chojs/core/utils`](/api/core-utils)، وهي الحزمة الداخلية التي تستوردها منها حزم إطار العمل نفسه. يستوردها التطبيق من حزمة التطبيق الخاصة به. المشروع الذي يعمل بإصدار أقدم من 3.8.0 لا يملك هذه التصديرات: راجع [ملاحظات الترقية](/ar/guide/upgrade-notes).
