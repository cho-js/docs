---
description: "اعرض مسارات تطبيق HTTP في chō في الطرفية وتصفّح الرسم البياني لوحداته بواسطة printEndpoints و devRoutes من @chojs/dev."
---

# فحص المسارات بواسطة `@chojs/dev`

يقرأ `@chojs/dev` ما صرّحت به المزخرفات (decorator): يطبع كل مسار مع تابع المتحكّم والوحدة والبرمجية الوسيطة (middleware) الخاصة به، ويقدّم صفحة ترسم التطبيق. استخدمه للإجابة عن السؤال «أيّ تابع يعالج هذا العنوان؟» قبل قراءة الشيفرة.

تبني هذه الصفحة على ملفات `app.ts` و`catalog.ts` و`main.ts` من [ابنِ فهرس كتب قابلًا للكتابة](/ar/web/example). وتضيف ملفين، `health.ts` و`dev.ts`، وسطرين إلى `app.ts`.

## التصريح بنقطة نهاية للبحث عنها {#declare-an-endpoint-to-look-for}

فحص السلامة نقطة نهاية في التطبيق. ضعه على متحكّم، في وحدة خاصة به، ليطبّق chō بادئة التطبيق ويحقن التبعيات ويشغّل البرمجية الوسيطة له كأي مسار آخر. احفظ هذا باسم `health.ts` بجانب `app.ts`.

```ts
import { Controller, Get, Module } from "@chojs/web";

@Controller({ route: "health" })
class Health {
  @Get("")
  status() {
    return { status: "ok" };
  }
}

@Module({ controllers: [Health] })
export class HealthModule {}
```

يصرّح `@Controller` بمسار العنوان المشترك. يعالج `@Get("")` طلب GET على ذلك المسار. يصبح الكائن المُعاد جسم الاستجابة. تملك `HealthModule` المتحكّم: الوحدة التي تصرّح بمتحكّمات هي ما يسمّيه chō **وحدة ميزة**.

في `app.ts`، أضف الاستيراد، وأضف `imports: [HealthModule]` إلى `@Module` الموجود على `Library`. أبقِ كل خيارات الوحدة الأخرى: السطر `providers: [Catalog]` هو ما يتيح لـ `Books` أن يتلقى مخزنه.

```ts
import { HealthModule } from "./health.ts"; // new

@Module({ imports: [HealthModule], providers: [Catalog], controllers: [Books] }) // imports is new
export class Library {}
```

إذا كان `app.ts` لديك ما زال ملف البداية السريعة، فليس لوحدته `providers`؛ أضف `imports: [HealthModule]` بالطريقة نفسها.

## تثبيت `@chojs/dev` {#install-chojs-dev}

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

## طباعة المسارات وتقديم الرسم البياني {#print-the-routes-and-serve-the-graph}

احفظ نقطة الدخول الخاصة بالتطوير هذه باسم `dev.ts` بجانب `app.ts`. تحلّ محلّ `main.ts` أثناء التطوير.

```ts
import { devRoutes, printEndpoints } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
printEndpoints(app);
devRoutes(app);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

```text
HTTP
POST  /api/books      Books.create   Library       middleware
GET   /api/books/:id  Books.find     Library       middleware
GET   /api/health     Health.status  HealthModule
Graph on http://127.0.0.1:3000/__cho
```

1. يطبع `printEndpoints(app)` سطرًا لكل نقطة نهاية: طريقة HTTP ومسار العنوان الكامل، وتابع المتحكّم، والوحدة التي تصرّح بها، والبرمجيات الوسيطة التي تعمل لها، باسم الدالة (`middleware` هي الدالة التي تعيدها `validate()`). تُدرج المسارات المصرَّح بها بواسطة `@Sse` و`@Ws` تحت العنوان نفسه.
2. يضيف `devRoutes(app)` مسارين إلى التطبيق: الصفحة على `/__cho` ونموذجها بصيغة JSON على `/__cho/graph.json`. افتح الصفحة واختر `Health` لترى أيّ وحدة تصرّح به.
3. يفتح `serve` المستمع بعد تسجيل الأدوات.

تحقق من نقطة النهاية الجديدة ومن النموذج من طرفية ثانية:

```console
$ curl http://127.0.0.1:3000/api/health
{"status":"ok"}
$ curl -s http://127.0.0.1:3000/__cho/graph.json | head -c 60
{"root":"Library","nodes":[{"id":"Library","kind":"module","
```

## اختيار موضع الصفحة ومن يستطيع فتحها {#choose-where-the-page-is-and-who-can-open-it}

يضيف `devRoutes` مساريه بواسطة `app.mount`: هما **مساران مركّبان**، يُضافان إلى تطبيق مُنشأ ولا يصرّح بهما متحكّم. المسار المركّب لا يقع تحت بادئة التطبيق، ولا تعمل له أي برمجية وسيطة لوحدة أو متحكّم. [تركيب مسار](/ar/web/application#mount-a-route)

| الخيار | الافتراضي | ما هو |
| --- | --- | --- |
| `route` | `"__cho"` | المسار الأساسي للمسارين، يُكتب مثل مسار مزخرف |
| `middlewares` | لا شيء | دوال برمجية وسيطة `(ctx, next)` تعمل للمسارين |
| `title` | اسم الوحدة الجذر | عنوان الصفحة |
| `assets` | شبكة CDN لـ jsDelivr | عنوان مجلد فيه ملفات السكربت الثلاثة للصفحة، لتستضيفها بنفسك |

تعرض الصفحة بنية التطبيق لكل من يستطيع الوصول إلى المسار. إنها أداة تطوير: لا تستدعِ `devRoutes` في الإنتاج، أو أعطها فحص وصول عبر `middlewares`. عندما تكون قيمة `NODE_ENV` هي `production` ولا تُعطى أي برمجية وسيطة، تكتب `devRoutes` تحذيرًا بواسطة `console.error` وتركّب المسارين مع ذلك.

```ts
import { devRoutes } from "@chojs/dev";
import { type ChoWebMiddlewareFn, env } from "@chojs/web";
import { createApp } from "./app.ts";

const withToken: ChoWebMiddlewareFn = (ctx, next) => {
  const token = env("DEV_TOKEN");
  return token !== undefined && ctx.req.headers.get("x-dev-token") === token
    ? next()
    : new Response("Not Found", { status: 404 });
};

const app = await createApp();
devRoutes(app, { route: "internal/graph", title: "Library", middlewares: [withToken] });
```

مع `DEV_TOKEN=s3cret` في البيئة، يجيب `GET /internal/graph` بـ `404` دون الترويسة `x-dev-token: s3cret` وبـ `200` معها.

## قراءة التصريحات دون إنشاء التطبيق {#read-the-declarations-without-creating-the-application}

تقبل الأدوات أيضًا صنف الوحدة الجذر. لا يُنشأ شيء عندئذ، فلا تُطلب أبدًا قاعدة بيانات كان التطبيق سيتصل بها. احفظ هذا باسم `routes.ts` بجانب `app.ts`.

```ts
import { printEndpoints } from "@chojs/dev";
import { Library } from "./app.ts";

printEndpoints(Library);
```

::: code-group

```sh [Deno]
deno run --allow-env routes.ts
```

```sh [Node.js]
npx tsx routes.ts
```

```sh [Bun]
bun run routes.ts
```

:::

```text
HTTP
POST  /books      Books.create   Library       middleware
GET   /books/:id  Books.find     Library       middleware
GET   /health     Health.status  HealthModule
```

مسارات العناوين لا تحوي `/api`، لأن البادئة خيار من خيارات `ChoWeb.create` وليست جزءًا من التصريحات. مرّر `{ types: ["http"] }` وسيطًا ثانيًا لإخفاء أنواع نقاط النهاية الأخرى (`"sse"` و`"ws"` و`"message"` و`"command"`).

للحصول على قائمة تقرؤها الآلة استخدم `endpoints`. ولإنتاج ملف رسم تخطيطي من التصريحات نفسها استخدم `graphPage` أو `toMermaid`. [فحص تطبيق](/ar/advanced/inspect-application)
