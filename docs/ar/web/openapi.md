---
description: "قدّم مستند OpenAPI 3.1.1 وصفحة توثيق لتطبيق HTTP في chō بواسطة openApi من @chojs/openapi."
---

# نشر مستند OpenAPI

امنح الفهرس صفحة يستطيع العميل أن يستكشف فيها نقاط نهايته وينزّل مستند OpenAPI 3.1.1. يصرّح الفهرس أصلًا بمسارات عناوينه ووسائطه ومدقّقاته وحالات استجاباته. يقرؤها `@chojs/openapi` من التطبيق المُنشأ.

تبني هذه الصفحة على ملفي `app.ts` و`catalog.ts` من [ابنِ فهرس كتب قابلًا للكتابة](/ar/web/example). وتضيف ملفًا واحدًا، `openapi.ts`، يحلّ محلّ `main.ts` بوصفه نقطة الدخول.

## 1. إضافة الحزمة {#_1-add-the-package}

::: code-group

```sh [Deno]
deno add jsr:@chojs/openapi
```

```sh [Node.js]
npx jsr add @chojs/openapi
```

```sh [Bun]
bunx jsr add @chojs/openapi
```

:::

## 2. تقديم الفهرس وتوثيقه {#_2-serve-the-catalog-and-its-documentation}

احفظ نقطة الدخول هذه باسم `openapi.ts` بجانب `app.ts`. استدعِ [`openApi`](/api/openapi#symbol-openApi) بعد إنشاء التطبيق وقبل تشغيل المستمع. تعرّف القيمة `info.version` بواجهة API الخاصة بفهرسك.

<<< @/examples/catalog/openapi.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env openapi.ts
```

```sh [Node.js]
npx tsx openapi.ts
```

```sh [Bun]
bun run openapi.ts
```

:::

```text
Documentation on http://127.0.0.1:3000/docs
```

افتح `http://127.0.0.1:3000/docs` لعرض Swagger UI. تضع بادئة الفهرس عملياته تحت `/api/books`. يقدّم `openApi` الصفحة على `/docs` والمستند على `/docs/openapi.json`.

## 3. التحقق مما يتلقاه العملاء {#_3-check-what-clients-receive}

في طرفية ثانية:

```console
$ curl -s http://127.0.0.1:3000/docs/openapi.json
{"openapi":"3.1.1","info":{"title":"Library catalog","version":"1.0.0"},"paths":{"/api/books":{"post":{"operationId":"createBook","tags":["Books"],"summary":"Add a book to the catalog","requestBody":{"content":{"application/json":{"schema":{"type":"object","properties":{"title":{"type":"string","pattern":"\\S"}}}}}},"responses":{"201":{"description":"Book created","content":{"application/json":{}}},"400":{"description":"The request is not valid"}}}},"/api/books/{id}":{"get":{"operationId":"findBook","tags":["Books"],"summary":"Find a book by ID","parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"OK"},"404":{"description":"Book not found"}}}}}}
```

| في المستند | لهذا الفهرس | المصدر |
| --- | --- | --- |
| `paths["/api/books/{id}"].get` | العملية `findBook` مع معامل مسار إلزامي `id` | `@Get(":id")` و`@Doc` |
| `paths["/api/books"].post.requestBody` | كائن `application/json` له خاصية نصية `title` | `Body("title", bookTitle)` والخيار `toJsonSchema` |
| `paths["/api/books"].post.responses` | `201` للإنشاء و`400` للإدخال غير الصالح | استجابة `@Doc`، و`validate()` الذي يشمل وسيطًا له مدقّق |
| `tags` | `Books` | اسم صنف المتحكّم، لأن لا `@Doc` يعيّن `tags` |

يبني `openApi` المستند مرة واحدة، عند استدعائه. تسرد صفحة [صِف HTTP API لتستخدمه الأدوات](/ar/web/api-docs) ما يساهم به كل مزخرف (decorator) وما يضيفه `@Doc`.

## اختيار الصفحة ومن يستطيع فتحها {#choose-the-page-and-who-can-open-it}

يضيف `openApi` مساريه بواسطة `app.mount`. هما **مساران مركّبان**: مساران يُضافان إلى تطبيق مُنشأ، ولا يصرّح بهما متحكّم. [ركّب مسارًا](/ar/web/application#mount-a-route)

| الخيار | الافتراضي | ما هو |
| --- | --- | --- |
| `route` | `"docs"` | المسار الأساسي للمسارين، يُكتب مثل مسار مزخرف. يضع `route: "internal/api-docs"` المستند على `/internal/api-docs/openapi.json` |
| `ui` | `"swagger"` | العميل الذي تحمّله الصفحة: `"swagger"` أو `"scalar"` أو `"redoc"`، أو دالة تتلقى `{ url, title }` وتعيد HTML. القيمة `false` تقدّم المستند فقط |
| `assets` | شبكة CDN لـ jsDelivr | عنوان URL الأساسي لنسخة من ملفات العميل تستضيفها بنفسك |
| `middlewares` | لا شيء | دوال برمجية وسيطة (middleware) `(ctx, next)` تعمل للمسارين |

ما يترتب على التركيب:

- **المساران ليسا تحت بادئة التطبيق.** مع `prefix: "api"` تبقى الصفحة على `/docs`. و`route` هو مسار العنوان كاملًا.
- **لا تعمل لهما أي برمجية وسيطة لوحدة أو متحكّم، ولا أي معالج `@Catch`.** لتقييد الصفحة والمستند، مرّر فحص الوصول في `middlewares`؛ يشغّله المساران كلاهما. `securitySchemes` و`security` يصفان بيانات الاعتماد لعملاء واجهة API فقط. أما الإنفاذ فمكانه البرمجية الوسيطة للطلبات.
- **ليسا في المستند،** ولا أي مسار مركّب آخر: المستند يُصنع من التصريحات.
- **يُسجَّلان في الآخر.** على الموجّه المضمّن وعلى Hono يجيب أول مسار مصرَّح به يطابق، فمتحكّم له `@Get(":slug")` في الجذر يجيب عن `GET /docs` بنفسه ولا يوصَل إلى الصفحة أبدًا. المستند على `/docs/openapi.json` يجيب مع ذلك، لأن له مقطعين. اختر `route` لا يطابقه أي مسار مصرَّح به.
- **تجد الصفحة المستند من عنوانها هي:** مسار طلب الصفحة مضافًا إليه `/openapi.json`. خلف وكيل يعيد كتابة المسارات، عيّن `servers` ليعرف العملاء العنوان العام لواجهة API.
- **لئلا يكون هناك توثيق في بيئة ما،** لا تستدعِ `openApi` فيها.

**مع سياسة أمان المحتوى.** تحمّل الصفحة سكربتًا واحدًا من `cdn.jsdelivr.net`، أو من `assets`. تحمّل صفحة Swagger UI أيضًا ورقة أنماط من المكان نفسه وفيها سكربت مضمّن قصير؛ ولصفحة Scalar سكربت مضمّن كذلك. يجب أن تسمح بها أي سياسة على هذين المسارين. ولـ Swagger UI و Scalar و Redoc احتياجات خاصة بها فوق ذلك (أنماط مضمّنة، خطوط، workers)، موصوفة في توثيقها.

## نشر مستند ثانٍ بخيارات من مزوّد {#publish-a-second-document-with-options-from-a-provider}

كل استدعاء لـ `openApi` بقيمة `route` مختلفة يمنح التطبيق توثيقًا إضافيًا، بخياراته الخاصة. التطبيق موجود عندما يعمل `openApi`، فيمكن أن يأتي خيار من مزوّد: اطلبه من الحاقن.

المثال ملف كامل. لا يحتاج إلا إلى مشروع فيه `@chojs/web` و`@chojs/openapi`، ولا يستخدم `app.ts` الخاص بالفهرس. احفظه باسم `two-docs.ts`.

```ts
import { openApi } from "@chojs/openapi";
import {
  ChoWeb, type ChoWebMiddlewareFn, Controller, env, Get, HttpError, Injectable, isChoError, Module,
} from "@chojs/web";

@Injectable()
class Release {
  readonly version = env("RELEASE") ?? "1.0.0";
  readonly publicUrl = env("PUBLIC_URL") ?? "https://library.example";
}

@Controller({ route: "books" })
class Books {
  @Get("")
  list() { return []; }
}

@Module({ providers: [Release], controllers: [Books] })
class Library {}

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });
const release = await app.injector.resolve(Release); // the application exists: ask a provider

const info = { title: "Library catalog", version: release.version };
openApi(app, { info, servers: [{ url: release.publicUrl }] }); // /docs
openApi(app, { info, route: "internal/docs", ui: "redoc", middlewares: [staffOnly] });

const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers }));

const document = await (await get("/docs/openapi.json")).json();
console.log(document.info.version, JSON.stringify(document.servers), Object.keys(document.paths).join(" "));
console.log((await get("/internal/docs")).status);
console.log((await get("/internal/docs", { "x-staff": "yes" })).headers.get("content-type"));
console.log(app.routes.map((route) => route.path).join(" "));

try {
  openApi(app, { info, ui: "rapidoc" as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info: { title: "Library catalog" } as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info }); // /docs again
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env two-docs.ts
```

```sh [Node.js]
npx tsx two-docs.ts
```

```sh [Bun]
bun run two-docs.ts
```

:::

```text
1.0.0 [{"url":"https://library.example"}] /api/books
403
text/html; charset=utf-8
/api/books /docs /docs/openapi.json /internal/docs /internal/docs/openapi.json
CHO_OPENAPI_UNKNOWN_UI
CHO_OPENAPI_INVALID_OPTION
CHO_WEB_DUPLICATE_ROUTE
```

سطرًا بسطر: يحمل المستند العام الإصدار وعنوان URL للخادم اللذين قرأهما المزوّد `Release` من البيئة (شغّله مع `RELEASE=2.3.0` لترى القيمة الأولى تتغير). تجيب صفحة الموظفين بـ `403` دون الترويسة وبـ HTML معها. يسرد `app.routes` المسارات المركّبة الأربعة بعد المسار المصرَّح به. الأسطر الثلاثة الأخيرة هي الأخطاء المذكورة أدناه.

## أخطاء الخيارات {#errors-of-the-options}

يفحص `openApi` خياراته ويصنع المستند عند استدعائه، فالخطأ يوقف العملية قبل أن تبدأ الاستماع. كل إخفاق هو `ChoError` له `code` ثابت؛ طابقه بواسطة [`isChoError`](/api/core#symbol-isChoError).

| الرمز | يُرمى عندما |
| --- | --- |
| `CHO_OPENAPI_INVALID_OPTION` | لا توجد خيارات، أو `info` أو `title` الخاص به أو `version` الخاص به مفقود أو فارغ |
| `CHO_OPENAPI_UNKNOWN_UI` | `ui` ليس `"swagger"` ولا `"scalar"` ولا `"redoc"` ولا `false` ولا دالة |
| `CHO_OPENAPI_DUPLICATE_OPERATION_ID` | لعمليتين ظاهرتين `operationId` واحد. قارن `@Doc` في المعالجين |
| `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME` | متطلب `security`، في `@Doc` أو في الخيارات، يسمّي نظامًا ليس في `securitySchemes` |
| `CHO_CORE_UNKNOWN_OPTION` | خيار ليس من الخيارات المعروفة. تسمّي الرسالة الخيارات المعروفة |
| `CHO_WEB_DUPLICATE_ROUTE` | يُستدعى `openApi` مرتين بقيمة `route` واحدة: المساران موجودان أصلًا |

تضم صفحة [تشخيص إخفاق في التطبيق](/ar/reference/errors) كل رموز الإطار.

## تصدير مستند دون فتح منفذ {#export-a-document-without-opening-a-port}

يعيد [`openApiDocument`](/api/openapi#symbol-openApiDocument) المستند ككائن عادي، وهو كائن جديد في كل استدعاء. يقبل خيارات `openApi` نفسها ما عدا `route` و`ui` و`assets` و`middlewares`. احفظ هذا باسم `export.ts` بجانب `app.ts`.

```ts
import { openApiDocument } from "@chojs/openapi";
import { bookTitle, createApp } from "./app.ts";

const app = await createApp();
try {
  const document = openApiDocument(app, {
    info: { title: "Library catalog", version: "1.0.0" },
    toJsonSchema: (validator) =>
      validator === bookTitle ? { type: "string", pattern: "\\S" } : undefined,
  });
  console.log(JSON.stringify(document, null, 2));
} finally {
  await app.close();
}
```

وجّه المخرجات إلى ملف من أجل مولّد عملاء أو فحص عقد في CI:

::: code-group

```sh [Deno]
deno run --allow-env export.ts > openapi.json
```

```sh [Node.js]
npx tsx export.ts > openapi.json
```

```sh [Bun]
bun run export.ts > openapi.json
```

:::

يبدأ الملف بـ:

```json
{
  "openapi": "3.1.1",
  "info": {
    "title": "Library catalog",
    "version": "1.0.0"
  },
  "paths": {
    "/api/books": {
```

لتوليد صفحة HTML لمستند مستضاف أصلًا في مكان آخر، استخدم `docsPage({ url: "/openapi.json", title: "Library catalog", ui: "redoc" })`.

## من أين يأتي المخطط (schema) {#where-a-schema-comes-from}

`bookTitle` في الفهرس كائن له تابع `parse`. مدقّق كهذا لا يستطيع أن يصف نفسه، ولهذا يمرّر `openapi.ts` و`export.ts` الخيار `toJsonSchema`. لكل مدقّق يبحث المولّد بهذا الترتيب:

1. **المدقّق.** المدقّق الذي ينفّذ Standard JSON Schema (`~standard.jsonSchema`) يُسأل، بالهدف `draft-2020-12`. Zod 4.2 وما بعده و ArkType 2.1.28 وما بعده ينفّذانه، فلا يحتاجان إلى أي خيار.
2. **الخيار `toJsonSchema(validator, io)`.** أعِد JSON Schema للمدقّقات التي تعرفها و`undefined` للبقية. قيمة `io` هي `"input"` لوسيط و`"output"` لاستجابة.
3. **لا هذا ولا ذاك.** يكون الوسيط أو الاستجابة في المستند دون مخطط، وتبقى العملية موثّقة. شغّل مع `CHO_DEBUGLOG=cho:openapi` ليُسجَّل كل مخطط مفقود.

في مخطط يحوّل القيم، قد يختلف ما يرسله العميل عن القيمة التي يتلقاها المعالج. يطلب المولّد مخطط الإدخال للوسائط ومخطط الإخراج للاستجابات. أما التحقق في وقت التشغيل فيستخدم المدقّق الذي أرفقته في الحالتين. [استخدام مخطط واحد عند حدود التطبيق](/ar/guide/standard-schema)

## أنواع أخرى من نقاط النهاية، و Workers {#other-kinds-of-endpoint-and-workers}

- **مسارات `@Ws` مستثناة.** يصف OpenAPI الطلبات والاستجابات، لا رسائل المقبس. وثّق عنوان URL للاتصال والأحداث ورموز الإغلاق على حدة. [إضافة نقطة نهاية WebSocket](/ar/web/websockets)
- **لاشتراكات الرسائل مستندها الخاص.** يمكن لخدمة فيها مسارات HTTP ومعالجات رسائل أن تنشر الاثنين على تطبيق ويب واحد: `openApi` للمسارات و[`asyncApi`](/ar/message/asyncapi) للقنوات. يستخدم كلاهما [أداة تحويل المخططات المشتركة](/api/core-utils#shared-json-schema-conversion).
- **Cloudflare Workers.** يعمل المولّد في `workerd` كما يعمل على بيئات التشغيل الخادمية. لحزمة Worker مصغّرة، عيّن `keep_names = true` في `wrangler.toml`، وإلا تغيّرت الوسوم ومعرّفات العمليات الافتراضية، وهي مأخوذة من أسماء الأصناف، مع إعادة التسمية التي يجريها المصغّر. [تقديم تطبيق HTTP على Cloudflare Workers](/ar/guide/cloudflare-workers)
