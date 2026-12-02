---
description: "قدّم مستند AsyncAPI 3.0 وصفحة لمواضيع تطبيق رسائل chō، مولَّدَين من @Subscribe و@Args و@Doc والعقود."
cover:
  src: /social/asyncapi.png
  alt: "chō يدعم الآن AsyncAPI 3.0. انشر عقود رسائلك."
---


# نشر توثيق AsyncAPI لمستهلكي الرسائل

`@chojs/asyncapi` يحوّل اشتراكات تطبيق رسائل إلى مستند AsyncAPI 3.0.0. يستطيع فريق مستهلك أن يبحث في المتصفح عن موضوع وحمولته وترويساته وردّه. المستند يأتي من المخطط البياني للرسائل، ولذلك يمكنك نشره قبل الاتصال بـ Kafka أو NATS.

## تقديم فهرس للمواضيع {#serve-a-topic-catalog}

في [مشروع مُعدّ لبيئة تشغيلك](/ar/guide/getting-started)، أضف الحزم الثلاث. التوثيق يقدّمه تطبيق ويب، ولذلك `@chojs/web` واحدة منها.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message jsr:@chojs/asyncapi
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

:::

في هذا المثال تسجّل مكتبة عامة إعادة كتاب. يصرّح المعالج بالحقل والترويسة اللذين يقرؤهما، ويعطي عمليته اسمًا ثابتًا للعملاء. احفظ الملف باسم `catalog.ts`.

<<< @/examples/message/asyncapi.ts

1. `@Subscribe("returned")` ينشئ قناة تحت `books`. و`@Args` يصرّح بحقل الحمولة والترويسة اللذين يستطيع المولّد وصفهما.
2. `@Doc` على المتحكّم يجمع العمليات حسب الوسم. و`operationId` على مستوى التابع يعطي هذه العملية معرّفًا ثابتًا مستقلًا عن اسم تابع TypeScript.
3. `ChoMessage.from(web.injector)` يبني المخطط البياني للرسائل. و`asyncApi(web, messages, …)` يقرأ ذلك المخطط البياني ويركّب الفهرس على تطبيق HTTP.
4. `serve` يتيح الصفحات المركّبة. توليد هذا الفهرس يحتاج إلى التصريحات ونقطة ويب، ولذلك يعمل هذا المثال دون وسيط رسائل.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env catalog.ts
```

```sh [Node.js]
npx tsx catalog.ts
```

```sh [Bun]
bun run catalog.ts
```

:::

```text
Catalog on http://localhost:3000/asyncapi
```

افتح `http://localhost:3000/asyncapi` وابحث عن **Record a returned copy**. تستقبل العملية على `books.returned`. رسالتها تصف كائنًا له خاصية `copyId` وترويسة `branch`. مستند JSON موجود على `/asyncapi/asyncapi.json`. أوقف الخادم بـ Ctrl+C. على Deno، يسمح `--allow-net` بالاستماع، ويسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح دون طلب إذن.

استدعِ `asyncApi` بعد إنشاء التطبيقين و**قبل** `serve`. يصنع المستند في تلك اللحظة، مرة واحدة، والخطأ يُرمى هناك، قبل أن يبدأ الخادم. إذا استُدعي لاحقًا، يرفض محوّلا Hono وFastify المسارات.

لتطبيق يستهلك أيضًا رسائل حيّة، أعطِ `ChoMessage.from` رابط (linker) وسيط الرسائل وابدأ المستهلك بعد `serve`. في [شارك مخزنًا بين HTTP والرسائل](/ar/message/with-web#run-a-listener-and-a-consumer-together) نقطة الدخول هذه مع ترتيب إيقافها. التطبيق الذي يعالج الرسائل فقط ينشئ `ChoWeb` من أجل توثيقه وحده.

## وصف صيغة النقل {#describe-the-wire-format}

| ما يصرّح به المعالج | ما يراه القرّاء |
| --- | --- |
| `@Subscribe("returned")` | عملية استقبال على الموضوع بكامل اسمه، ومعه بادئة تطبيق الرسائل. |
| `Value(schema)` أو `Value("copyId", schema)` | حمولة JSON أو خاصية مسمّاة من حمولة هي كائن. القرّاء المسمَّون وحدهم لا يحددون أي الحقول مطلوب. |
| `Header("branch")`، `Header(schema)`، `Key(schema)` | ترويسة مسمّاة، أو كائن ترويسات، أو مفتاح رسالة تحت الامتداد `x-key`. |
| `@Subscribe(contract)` | مخططا (schema) الطلب والردّ من [العقد المشترك](/ar/message/contracts). للردّ قناته الخاصة بعنوان null لأن الطالب هو من يقدّم الوجهة. |

المعالجات التي تقرأ السياق مباشرة، أو تستخدم قارئ وسائط خاصًا بها، لا تقدّم من تلك القراءات حمولة مستنتَجة.

## إضافة ما لا تستطيع الشيفرة قوله {#add-what-the-code-cannot-tell}

[`@Doc`](/api/message#symbol-Doc)، من `@chojs/message`، يوضع على معالج أو متحكّم أو وحدة ميزة.

| الخيار | على | في المستند |
| --- | --- | --- |
| `summary` | معالج | ملخص العملية |
| `description` | معالج | وصفها. يُعرض Markdown كما كُتب |
| `reply` | معالج | ردّها: `{ description, schema }`. معالج العقد لديه مخطط العقد مسبقًا |
| `operationId` | معالج | مفتاحها. الافتراضي هو المتحكّم والتابع، `Returns.record`. المفاتيح فريدة |
| `tags` | معالج، متحكّم، وحدة ميزة | وسوم العمليات التي تحته. وهي تتراكم. الافتراضي هو اسم المتحكّم، دون اللاحقة `Controller` |
| `hidden` | معالج، متحكّم، وحدة ميزة | `true` يُخرج العمليات التي تحته من المستند. يغيّر التوثيق فقط |

المخطط البياني يصف ما يستقبله التطبيق. وثّق الرسائل الصادرة بـ `sends`: العقود التي يرسلها التطبيق، مفهرسة بمعرّف العملية الذي تريده. الخيارات الأخرى تصف التطبيق ككل.

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  id: "urn:example:library:events",
  externalDocs: { url: "https://library.example/handbook" },
  tags: { circulation: "Loans, returns and reminders" },
  sends: { remindBorrower: ReminderDue },
  servers: {
    production: { host: "broker.example.com:9092", protocol: "kafka" },
  },
});
```

| الخيار | الافتراضي | ما هو |
| --- | --- | --- |
| `info` | مطلوب | كائن Info. `title` و`version` مطلوبان |
| `route` | `"asyncapi"` | المسار الأساسي للصفحة والمستند |
| `ui` | صفحة الحزمة | دالة لصفحة خاصة بك، أو `false` لعدم تقديم صفحة |
| `middlewares` | لا شيء | دوال برمجيات وسيطة (middleware) من `@chojs/web` للمسارين |
| `servers` | لا شيء | وسطاء الرسائل، بالاسم. لكل منهم `host` و`protocol` |
| `tags` | لا شيء | وصف لوسم، بالاسم |
| `sends` | لا شيء | العقود التي يرسلها التطبيق، بمعرّف العملية |
| `id` | لا شيء | معرّف للتطبيق، وهو URI |
| `externalDocs` | لا شيء | رابط إلى توثيق إضافي: `{ url, description? }` |
| `toJsonSchema` | لا شيء | تحويل لمدقّق ليس له JSON Schema خاص به |

مخططا الطلب والردّ كلاهما يصفان **مُدخل** المدقّق، بصيغة JSON Schema draft-07. مدقّقات Standard JSON Schema تقدّم تحويلها الخاص. لمدقّق آخر، قدّم `toJsonSchema(validator, io)`. التحويل المفقود يترك ذلك الجزء دون توثيق ويكتب سطرًا في `cho:asyncapi`. التعريفات المشتركة تنتقل إلى `components.schemas`.

رمزان يخصّان هذه الحزمة، ويرميهما `asyncApi` كليهما عند استدعائه. `CHO_ASYNCAPI_INVALID_OPTION` هو خيار مفقود أو خاطئ، مثل `info` بلا `version`. `CHO_ASYNCAPI_DUPLICATE_OPERATION_ID` هو عمليتان بمفتاح واحد، مثل مدخل في `sends` يحمل اسم `operationId` لمعالج. الخيار غير الموجود هو `CHO_CORE_UNKNOWN_OPTION`.

## اختيار طريقة النشر {#choose-how-to-publish}

**فهرس خاص.** المساران مركّبان، لا مصرَّح بهما. يقعان خارج بادئة تطبيق الويب، وبرمجياته الوسيطة لا تعمل لهما. أعطهما برمجياتهما الخاصة في `middlewares`، وعنوانًا آخر في `route`.

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

const staffOnly: ChoWebMiddlewareFn = async (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") {
    return new Response(null, { status: 403 });
  }
  return await next();
};

asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  route: "internal/events",
  middlewares: [staffOnly],
});
```

تكون الصفحة عندئذ على `/internal/events` والمستند على `/internal/events/asyncapi.json`، وكلاهما يجيب بـ `403` دون الترويسة. لكي لا يكون هناك توثيق في نشر معيّن، لا تستدعِ `asyncApi` هناك.

**JSON فقط، أو صفحة خاصة بك.** اضبط `ui: false` لتقديم `<route>/asyncapi.json` فقط. صفحة HTML الافتراضية تتضمن أنماطها ولا تستخدم JavaScript في العميل ولا موارد خارجية. الدالة في `ui` تعيد HTML صفحة أخرى. تستقبل المستند وعنوان URL الخاص بـ JSON والعنوان.

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  ui: ({ url, title }) =>
    `<!doctype html><title>${title}</title><a href="${url}">${title}</a>`,
});
```

**ملفات ثابتة.** استخدم `asyncApiDocument` و`docsPage` وحدهما. كل استدعاء للمستند يعيد كائنًا عاديًا جديدًا.

```ts
import { asyncApiDocument, docsPage } from "@chojs/asyncapi";

const spec = asyncApiDocument(messages, { info: { title: "Library events", version: "1.0" } });
const json = JSON.stringify(spec, null, 2);
const html = docsPage(spec, { url: "./asyncapi.json" });
// Write json and html to adjacent files when publishing a static catalog.
```

ما تصدّره الحزمة موجود في [واجهة API الخاصة بـ `@chojs/asyncapi`](/api/asyncapi). لمسارات HTTP في التطبيق نفسه، انظر [نشر مستند OpenAPI](/ar/web/openapi): الفهرسان يقفان جنبًا إلى جنب.
