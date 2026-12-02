---
description: "اسرد نقاط النهاية في تطبيق chō وارسم وحداته وتبعياته باستخدام @chojs/dev، دون تشغيله."
---

# فحص تطبيق

تسرد `@chojs/dev` المعالجات التي يكشفها التطبيق، وتبيّن كيف تترابط وحداته وتبعياته. أعطها الوحدة الجذر: تقرأ البيانات الوصفية للمزخرفات (decorators) دون تشغيل التطبيق ودون استدعاء أي دالة مصنعية لمزوّد.

تستورد أمثلة هذه الصفحة `Library` و `createApp` من الملف `app.ts` في صفحة [ابنِ فهرس كتب قابلًا للكتابة](/ar/web/example). يصدّر الملف `app.ts` في صفحة [تقديم كتاب بصيغة JSON](/ar/web/quick-start) الاسمين نفسيهما ويصلح أيضًا، بمسار واحد ودون مزوّد. احفظ كل مثال بجانب `app.ts`.

## تثبيت أدوات التطوير {#install-the-development-tools}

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

## سرد نقاط النهاية {#list-the-endpoints}

احفظ هذا الملف باسم `inspect.ts`.

```ts
import { endpoints, printEndpoints } from "@chojs/dev";
import { createApp, Library } from "./app.ts";

printEndpoints(Library);

const app = await createApp();
try {
  printEndpoints(app, { types: ["http"] });
  for (const endpoint of endpoints(app)) {
    console.log(endpoint.type, endpoint.method, endpoint.path, endpoint.handler);
  }
} finally {
  await app.close();
}
```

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
HTTP
POST  /books      Books.create  Library  middleware
GET   /books/:id  Books.find    Library  middleware
HTTP
POST  /api/books      Books.create  Library  middleware
GET   /api/books/:id  Books.find    Library  middleware
http POST /api/books create
http GET /api/books/:id find
```

يحوي كل سطر ما يُوصَل إليه، والتابع الذي يعالجه، ووحدته، وأسماء البرمجيات الوسيطة (middleware) التي تعمل له. هنا `middleware` هو اسم الدالة التي يعيدها `validate()`.

يُقرأ الجدول الأول من الوحدة الجذر وحدها، فلا يُنشأ شيء. ويُقرأ الثاني من التطبيق، الذي يضيف ما لا يعرفه غيره: البادئة `api`، وفي تطبيق الويب المسارات التي أضيفت باستخدام `app.mount`. يمكن إعطاء تطبيق ويب أو تطبيق رسائل. أما تطبيق سطر الأوامر فأعطِ وحدته الجذر.

| الدالة | ما تعطيه |
| --- | --- |
| `printEndpoints(target, options?)` | الجدول، مكتوبًا باستخدام `console.log` |
| `formatEndpoints(target, options?)` | الجدول، كسلسلة نصية |
| `endpoints(target)` | نقاط النهاية كسجلات من النوع `ChoDevEndpoint` |

الإعداد الوحيد هو `types`: أنواع نقاط النهاية المراد عرضها، من بين `"http"` و `"sse"` و `"ws"` و `"message"` و `"command"`.

## تتبّع تبعية {#trace-a-dependency}

احفظ هذا الملف باسم `graph.ts` وشغّله مثل `inspect.ts`.

```ts
import { filterGraph, inspect, toMermaid } from "@chojs/dev";
import { Library } from "./app.ts";

const graph = inspect(Library);
if (graph.error) console.error(graph.error.code, graph.error.message);

for (const edge of graph.edges) {
  console.log(edge.kind + ": " + edge.from + " -> " + edge.to);
}

const controller = graph.nodes.find((node) => node.kind === "controller");
if (controller) {
  const nearby = filterGraph(graph, { around: controller.id, depth: 1 });
  console.log(toMermaid(nearby));
}
```

```text
injects: Library/Books -> Library/Catalog
flowchart LR
  subgraph n0["Library"]
    n1["Catalog"]
    n2(["Books"])
    n3[/"POST /books"/]
    n4[/"GET /books/:id"/]
  end
  n2 --> n1
  n2 --- n3
  n2 --- n4
```

السطر الأول هو التبعية الوحيدة في الفهرس: المتحكّم `Books` يحقن المزوّد `Catalog`، وكلاهما مصرَّح به في `Library`. والباقي هو صيغة Mermaid المصدرية للمتحكّم ولما يبعد عنه خطوة واحدة. الصقه في ملف Markdown على GitHub، أو في أي عارض Mermaid، لترى الرسم.

تأخذ `inspect` قيمة من النوع `ChoDevTarget` (وحدة جذر، أو حاقن، أو تطبيق ويب أو رسائل، أو مخطط موجود) وتعيد `ChoDevGraph` قابلًا للتسلسل. يحوي المخطط معرّف الجذر، والعُقد، والروابط، وتشخيصًا اختياريًّا في `error`. التبعية المفقودة أو الملتبسة تترك مخططًا جزئيًّا مع تشخيص: ابحث عن عقدة من النوع `missing`، واتبع الروابط الواردة إليها لتعرف من طلبها. البيانات الوصفية غير الصالحة لوحدة، ومنها الاستيراد الدائري، ترمي خطأ قبل أن يتوفر أي مخطط.

تأخذ `filterGraph` قيمة من النوع `ChoDevFilter`. اجمع `kinds` مع `search`، وهو بحث لا يفرّق بين الأحرف الكبيرة والصغيرة عن اسم أو مسار أو موضوع أو أمر. للحصول على جوار عقدة، أعطِ معرّفها في `around`. القيمة الافتراضية للإعداد `depth` خطوة واحدة. نقطة النهاية المطابقة تحتفظ بمتحكّمها ووحدتها لبيان السياق. تقبل `toMermaid` و `toDot` المرشّح نفسه وتعيدان الصيغة المصدرية للرسم في Mermaid أو Graphviz.

| نوع النموذج | ما يُقرأ منه |
| --- | --- |
| `ChoDevNode`, `ChoDevNodeKind` | ضيّق النوع بحسب `kind`. لكل عقدة معرّف واسم للعرض ووحدة مالكة |
| `ChoDevModule`, `ChoDevController` | أسماء البرمجيات الوسيطة ومعالج الأخطاء المعيَّن. وتذكر الوحدة أيضًا هل هي الجذر |
| `ChoDevProvider`, `ChoDevMissing` | رمز (token) مصرَّح به، أو تبعية لم يستطع المخطط حلّها |
| `ChoDevEndpoint`, `ChoDevSocketEvent` | المعالج ومساره أو موضوعه أو أمره. وتسرد نقطة نهاية المقبس أيضًا الأحداث التي تعالجها |
| `ChoDevEdge` | الطرفان `from` و `to` لعلاقة `imports` أو `exports` أو `injects` |
| `ChoDevInjector`, `ChoDevApplication` | واجهات بنيوية لفحص حاقن أو تطبيق موجود |
| `ChoDevErrorCode` | [رموز أخطاء الحزمة](/ar/reference/error-codes#chojs-dev): هدف غير صالح، إعداد غير صالح، معرّف عقدة غير معروف |

## فتح المخطط في المتصفح {#open-the-graph-in-a-browser}

تركّب `devRoutes` صفحة تفاعلية على تطبيق ويب. احفظ هذا الملف باسم `dev.ts`. إنه ملف تشغيل ثانٍ، بجانب `main.ts`، للاستخدام على جهازك.

```ts
import { devRoutes } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
devRoutes(app, { title: "Library application" });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-env --allow-net dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

يطبع `Graph on http://127.0.0.1:3000/__cho`. افتح ذلك العنوان لترى الرسم، أو `/__cho/graph.json` للحصول على المخطط بصيغة JSON. تحمّل الصفحة مكتبات الرسم من CDN، فيحتاج المتصفح إلى الشبكة. أوقف الخادم بالضغط على Ctrl+C.

::: warning لا تركّبها في بيئة الإنتاج
تعرض الصفحة وحدات التطبيق ومزوّداته ومساراته لكل من يستطيع الوصول إلى المسار. أبقِ `devRoutes` في ملف تشغيل خاص بالتطوير، أو احمِ مسارَيها ببرمجية وسيطة للمصادقة في الإعداد `middlewares`. عند تركيبها دون `middlewares` وقيمة `NODE_ENV` هي `production`، تكتب `devRoutes` تحذيرًا في `console.error` وتركّب المسارين مع ذلك.
:::

يقع المساران خارج البادئة العامة للتطبيق: هنا `/__cho` وليس `/api/__cho`. اضبط `route` لتغيير أساسهما المشترك. لا تعمل لهما أي برمجية وسيطة تابعة لوحدة أو متحكّم. ليس لهما إلا ما في `middlewares` ضمن الإعدادات. يُقرأ المخطط مرة واحدة، عند استدعاء `devRoutes`: يسرد المسارات المركّبة قبل الاستدعاء، فاستدعِ `openApi` أولًا إن أردت أن تظهر مساراتها.

للحصول على تقرير مستقل، احفظ سلسلة HTML التي تعيدها `graphPage(Library, { title: "Library" })`. تضمّن الصفحة المخطط وتحمّل مكتبات العارض من CDN. لاستضافتها بنفسك، اضبط `assets` في `GraphPageOptions` أو `DevRoutesOptions` على مجلد يحوي `cytoscape.min.js` و `elk.bundled.js` و `cytoscape-elk.js`. يسرد الثابت المصدَّر `PAGE_VERSIONS` الإصدارات التي يستخدمها العارض.
