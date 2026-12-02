---
description: "ما يسجّله @Doc عن المسار، وكيف تصبح المسارات وقارئات الوسائط والمدقّقات عناصر في مستند OpenAPI."
---

# صِف HTTP API لتستخدمه الأدوات

يسجّل [`@Doc`](/api/web#symbol-Doc) ما يحتاج العملاء إلى معرفته زيادة على المسار وقارئات وسائطه: ملخّص، ومعرّف عملية، والاستجابات، وبيانات الاعتماد. لا يغيّر شيئًا في طريقة معالجة الطلب. تجمع `@chojs/openapi` هذه التصريحات في مستند: صفحة [نشر مستند OpenAPI](/ar/web/openapi) تثبّت الحزمة وتقدّم المستند. هذه الصفحة مرجع لما يدخل في ذلك المستند.

## وثّق متحكّمًا {#document-a-controller}

المثال ملف كامل. يحتاج إلى مشروع فيه `@chojs/web` و`@chojs/openapi`، مثل مشروع [نشر مستند OpenAPI](/ar/web/openapi)، ولا يغيّر ملف `app.ts` فيه. احفظه باسم `describe.ts`.

```ts
import { openApiDocument } from "@chojs/openapi";
import {
  Args, ChoWeb, Controller, Delete, Doc, Get, Middlewares, Module, Param, Query, validate,
} from "@chojs/web";

const pageNumber = {
  parse(value: unknown): number {
    const page = Number(value ?? 1);
    if (!Number.isInteger(page) || page < 1) throw new Error("page is a positive integer");
    return page;
  },
};

@Doc({ tags: ["catalog"], security: [{ bearer: [] }] })
@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Doc({ summary: "List the books", security: [] })
  @Get("")
  @Args(Query("page", pageNumber))
  list(page: number) { return { page, books: [] }; }

  @Doc({
    operationId: "findBook",
    summary: "Find a book by catalog ID",
    responses: { 200: { description: "Book record" }, 404: { description: "Unknown ID" } },
  })
  @Get(":id")
  @Args(Param("id"))
  find(id: string) { return { id }; }

  @Doc({
    deprecated: true,
    responses: { 200: { description: "The cover", contentType: "image/png" } },
  })
  @Get(":id/cover")
  cover() { return new Response(null, { status: 404 }); }

  @Doc({ hidden: true })
  @Delete(":id")
  remove() { return null; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api" });
const document = openApiDocument(app, {
  info: { title: "Library catalog", version: "1.0.0" },
  securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
  toJsonSchema: (validator) =>
    validator === pageNumber ? { type: "integer", minimum: 1 } : undefined,
});
for (const [path, item] of Object.entries(document.paths)) {
  for (const [method, operation] of Object.entries(item)) {
    console.log(method.toUpperCase(), path, JSON.stringify(operation));
  }
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env describe.ts
```

```sh [Node.js]
npx tsx describe.ts
```

```sh [Bun]
bun run describe.ts
```

:::

```text
GET /api/books {"operationId":"Books.list","tags":["catalog"],"summary":"List the books","security":[],"parameters":[{"name":"page","in":"query","schema":{"type":"integer","minimum":1}}],"responses":{"200":{"description":"OK"},"400":{"description":"The request is not valid"}}}
GET /api/books/{id} {"operationId":"findBook","tags":["catalog"],"summary":"Find a book by catalog ID","security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"Book record"},"404":{"description":"Unknown ID"}}}
GET /api/books/{id}/cover {"operationId":"Books.cover","tags":["catalog"],"deprecated":true,"security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"The cover","content":{"image/png":{}}}}}
```

صُرّح بأربعة مسارات وطُبعت ثلاث عمليات: `remove` مخفي. لـ `list` معرّف العملية الافتراضي، أي اسم صنف المتحكّم واسم التابع، و`security: []` يجعله عامًّا خلافًا لمتطلّب `bearer` في المتحكّم. يرث `cover` الوسم والمتطلّب، وهو موسوم بأنه مهمَل (deprecated). كل مسار ما زال يخدم الطلبات، ومنها المسار المخفي.

## ما يفعله كل حقل في `@Doc` {#what-each-doc-field-does}

| حقل `@Doc` | على | في المستند |
| --- | --- | --- |
| `summary` | تابع | قيمة `summary` للعملية |
| `operationId` | تابع | قيمة `operationId` للعملية. الافتراضي: اسم الصنف واسم التابع، مثل `Books.find`. عيّنه حين ينبغي أن يحتفظ العميل بالاسم نفسه بعد إعادة هيكلة الشيفرة. كل عملية ظاهرة تحتاج إلى معرّف فريد |
| `responses` | تابع | بحسب الحالة. يقبل العنصر `description` (الافتراضي: عبارة السبب الخاصة بالحالة)، ومدقّقًا في `schema`، و`contentType` لنوع وسائط مثل `"text/csv"` (الافتراضي: `application/json`) |
| `description` | تابع | قيمة `description` للعملية. وصف المتحكّم أو وحدة الميزة لا يدخل في المستند |
| `tags` | تابع، متحكّم، وحدة ميزة | تتراكم الوسوم من المستويات الثلاثة، كل وسم مرة واحدة. العملية التي بلا وسم تأخذ اسم صنف متحكّمها، من دون اللاحقة `Controller` |
| `hidden` | تابع، متحكّم، وحدة ميزة | `true` في أي مستوى يُخرج العملية من المستند |
| `deprecated` | تابع، متحكّم، وحدة ميزة | `true` في أي مستوى يَسِم العملية بأنها مهمَلة |
| `security` | تابع، متحكّم، وحدة ميزة | أقرب تصريح يتقدّم على القيمة الافتراضية للمستند. `security: []` يصف عملية عامة |

سجّل كل نظام حماية يسمّيه `security` في الخيار `securitySchemes`، كما يفعل المثال مع `bearer`. نظام مفقود أو معرّف عملية مكرّر يوقف التوليد بالخطأ `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME` أو `CHO_OPENAPI_DUPLICATE_OPERATION_ID`. أما `security` على مستوى المستند، وعناوين الخوادم (`servers`)، وأوصاف الوسوم (`tags`)، وعنوان توثيق إضافي (`externalDocs`)، فهي خيارات للمولِّد لا لـ `@Doc`.

## كيف تتحوّل المدخلات والاستجابات إلى عناصر في OpenAPI {#how-inputs-and-responses-become-openapi-entries}

| تصريح المعالج | العقد المولَّد |
| --- | --- |
| مقطع مسار العنوان `:id` | معامل `in: path` إلزامي اسمه `id`، حتى إن لم يستهلكه أي قارئ. سلسلة نصية ما لم يعطِ `Param("id", v)` مخططًا (schema) |
| `Query("page", v)` أو `Header("x-branch", v)` | معامل مسمّى بمخطط دخل المدقّق إن توفّر، وإلا فسلسلة نصية. المعامل المقروء بمفتاحه لا يوسَم بأنه إلزامي |
| `Query(v)` أو `Header(v)` أو `Param(v)` | معامل واحد لكل خاصية في مخطط الكائن الخاص بالمدقّق، ويكون إلزاميًا حين يفرضه المخطط |
| `Body(v)` أو `Form(v)` | جسم طلب إلزامي، بصيغة `application/json` أو `application/x-www-form-urlencoded` |
| `Body("title", v)` أو `Form("title", v)` | خاصية في كائن نوع الوسائط ذاك. لا الخاصية ولا الجسم يوسَمان بأنهما إلزاميان |
| دالة قارئة تكتبها بنفسك | لا شيء: لا تحمل مصدرًا يمكن وصفه |
| لا استجابة `2xx` مصرَّح بها | `200` بالوصف `OK`. وثّق صراحةً ما يُعاد من `201` أو `204` |
| `@Sse` بلا استجابة `2xx` مصرَّح بها | `200` مع `text/event-stream` |
| `validate()` يغطّي قارئًا له مدقّق | استجابة `400`، ما لم يُصرَّح بواحدة |
| `@Ws` | يُستبعد المسار |

المعالجات التي تختلف مسارات عناوينها في أسماء المعاملات فقط، مثل `@Get(":id")` و`@Delete(":isbn")`، تتشارك عنصر مسار واحدًا بأسماء الأول: OpenAPI يعدّها مسارًا واحدًا.

يأتي JSON Schema الخاص بالمدقّق من المدقّق نفسه حين يطبّق Standard JSON Schema، وإلا فمن الخيار `toJsonSchema` في المولِّد، كما في `pageNumber` أعلاه. التعريفات القابلة لإعادة الاستخدام (`$defs`) تُنقل إلى `components.schemas` وتُعاد كتابة مراجعها. في [من أين يأتي المخطط (schema)](/ar/web/openapi#where-a-schema-comes-from) الترتيب وما يحدث حين لا يوجد مخطط.

لمعرفة المتحكّم والوحدة والبرمجية الوسيطة (middleware) خلف عنوان URL موثَّق أثناء التطوير، استخدم `printEndpoints(app)`. [فحص المسارات بواسطة `@chojs/dev`](/ar/web/mounted-routes)
