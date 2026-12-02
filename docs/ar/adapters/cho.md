---
description: "اضبط الموجّه المدمج في @chojs/web عبر ChoLinker: إجابة عدم العثور والبرمجيات الوسيطة، وافحص أي مسار يطابق مسار URL معيّنًا."
---

# ضبط الموجّه المدمج

يستخدم `ChoWeb.create(Library)` افتراضيًا [`ChoLinker`](/api/web#symbol-ChoLinker): وهو الرابط (linker) الخاص بالموجّه المدمج في `@chojs/web`. يصرّف كل مسار إلى `URLPattern` عند إنشاء التطبيق، ولا يحتاج إلى أي حزمة أخرى. يعمل حيثما كان `URLPattern` متاحًا عموميًا: Deno وNode.js 24 وBun 1.3.4 وCloudflare Workers. على مضيف آخر يفشل الإنشاء بالخطأ `CHO_WEB_NO_URL_PATTERN`؛ استخدم [Hono](/ar/adapters/hono) هناك.

أنشئ الرابط بنفسك لتعطي الموجّه خيارات. له خياران: `notFound` و`middlewares`.

## تخصيص الطلبات غير المطابقة، وتغليف كل طلب، وفحص التطابق {#customize-unmatched-requests-wrap-every-request-inspect-a-match}

يعتمد المثال على ملف `app.ts` من [تقديم كتاب بصيغة JSON](/ar/web/quick-start). احفظه باسم `router.ts` بجواره.

```ts
import { ChoLinker, ChoWeb, type ChoWebMiddlewareFn } from "@chojs/web";
import { Library } from "./app.ts";

const showParams: ChoWebMiddlewareFn = async (ctx, next) => {
  const response = await next();
  response.headers.set("x-route-params", JSON.stringify(ctx.params));
  return response;
};

const app = await ChoWeb.create(Library, {
  prefix: "api",
  linker: new ChoLinker({
    middlewares: [showParams],
    notFound: (request) =>
      Response.json(
        { error: "No route", path: new URL(request.url).pathname },
        { status: 404 },
      ),
  }),
});

const match = app.linked.instance.match("GET", "/api/books/42");
console.log(match?.route.name, JSON.stringify(match?.params));
console.log(app.linked.instance.match("POST", "/api/books/42"));

for (const path of ["/api/books/42", "/missing"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text(), response.headers.get("x-route-params"));
}
const head = await app.handler(new Request("http://library/api/books/42", { method: "HEAD" }));
console.log("HEAD ->", head.status, JSON.stringify(await head.text()));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env router.ts
```

```sh [Node.js]
npx tsx router.ts
```

```sh [Bun]
bun run router.ts
```

:::

```text
Books.find {"id":"42"}
undefined
/api/books/42 -> 200 {"id":"42","title":"The Odyssey"} {"id":"42"}
/missing -> 404 {"error":"No route","path":"/missing"} {}
HEAD -> 200 ""
```

- **`notFound`** يجيب عن كل طلب لا يطابقه أي مسار، وكذلك حين يوجد مسار URL نفسه تحت فعل HTTP آخر. من دونه تكون إجابة عدم التطابق `404 Not Found` نصًا عاديًا.
- **`middlewares`** دوال `(ctx, next)` تغلّف كل طلب، بما في ذلك إجابة عدم العثور. يعثر الموجّه على المسار أولًا ثم يشغّلها حوله، ولذلك يحمل `ctx.params` معاملات المسار المطابق ويكون فارغًا عند عدم التطابق، كما تُظهر الترويسة. `ctx.state` هو الكائن الذي تراه البرمجية الوسيطة (middleware) الخاصة بالمسار ومعالجه: ما تضعه فيه برمجية وسيطة للموجّه، مثل معرّف الطلب، يصل إليهما. استخدم هذا النطاق لطلبات CORS التمهيدية (preflight) ومعرّفات الطلبات وتسجيل الوصول. [البرمجيات الوسيطة المدمجة (`@chojs/vendor-cho`)](/ar/adapters/middlewares)
- **`app.linked.instance`** هو `ChoRouter`. تختبر دالته `match(method, path)` فعلًا ومسار URL محدَّدين بدقة دون تشغيل البرمجيات الوسيطة ولا الدالة: طلب `POST` أعلاه لا يطابق شيئًا. و`router.routes` يسرد المسارات بترتيب التصريح.
- **`HEAD`** من دون مسار `@Head` تجيب عنه دالة `@Get`، من دون الجسم. لا يطبّق `match` هذا البديل؛ أما `router.fetch` و`app.handler` فيطبّقانه.

`app.handler` هو `router.fetch` مضافًا إليه حالة إغلاق التطبيق: بعد `app.close()` يجيب بـ `503`. استخدم `app.handler` في الاختبارات.

## عدم التطابق و`HttpError` والإخفاق ثلاثة مسالك {#a-miss-an-httperror-and-a-failure-are-three-paths}

الرابط هو من يقرّر إجابة عدم التطابق. الخطأ الذي يرميه مسار مطابق لا يصل أبدًا إلى `notFound`: بل يتبع [معالجة أخطاء المسار](/ar/web/error-handling). احفظ هذا الملف الكامل باسم `miss-or-error.ts`؛ وهو لا يستخدم `app.ts`.

```ts
import { ChoLinker, ChoWeb, Controller, Get, HttpError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get("lost")
  lost() { throw new HttpError(410, "Withdrawn from the catalog"); }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, {
  linker: new ChoLinker({ notFound: () => new Response("No such page", { status: 404 }) }),
  onError: (error) =>
    error instanceof Error && error.message.includes("corrupt")
      ? Response.json({ error: "Try again later" }, { status: 503 })
      : undefined,
});
for (const path of ["/books/missing", "/books/lost", "/books/broken"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text());
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env miss-or-error.ts
```

```sh [Node.js]
npx tsx miss-or-error.ts
```

```sh [Bun]
bun run miss-or-error.ts
```

:::

```text
/books/missing -> 404 No such page
/books/lost -> 410 {"error":"Withdrawn from the catalog"}
/books/broken -> 503 {"error":"Try again later"}
```

| الطلب | من يجيب عنه |
| --- | --- |
| لا يطابقه أي مسار | `notFound` الخاص بالرابط |
| الدالة ترمي [`HttpError`](/api/web#symbol-HttpError) | أقرب `@Catch`، أو `onError` الخاص بالتطبيق، إن وُجد أحدهما وأعاد قيمة. وإلا يجيب المسار بحالة الخطأ ورسالته |
| الدالة ترمي أي شيء آخر | أقرب `@Catch`، أو `onError` الخاص بالتطبيق. إن لم يوجد أي منهما، أو لم يُعِد معالج الأخطاء شيئًا، يسجّل الموجّه الخطأ بـ `console.error` ويجيب بـ `500` |
| برمجية وسيطة للموجّه أو `notFound` ترمي خطأ | يُجاب عن `HttpError` بحالته. وأي شيء آخر يُسجَّل بـ `console.error` ويُجاب عنه بـ `500` |

## قواعد أخرى لهذا الموجّه {#other-rules-of-this-router}

| الموضوع | السلوك |
| --- | --- |
| ترتيب المطابقة | ترتيب التصريح: صرّح بـ `@Get("featured")` قبل `@Get(":id")` |
| مسارات URL | تُطابَق كما كُتبت: حالة الأحرف والشرطة المائلة الأخيرة معتبرتان. المعامل يطابق مقطعًا واحدًا، ولا يطابق مقطعًا فارغًا أبدًا |
| معاملات المسار | يُفكّ ترميزها المئوي مرة واحدة. المعامل الذي يتعذّر فكّ ترميزه (`/books/%`) يُجاب عنه بـ `400`، ولا يُشغَّل المسار. [معاملات مسار العنوان المرمّزة بالنسبة المئوية](/ar/web/routing#percent-encoded-path-parameters) |
| `ctx.native` | `undefined`: لا يوجد في هذا الموجّه سياق خاص ببيئة التشغيل |
| المسارات المركّبة | `app.mount` يضيف مسارًا في أي وقت، حتى بعد أن أجاب الموجّه عن طلبات. ويُطابَق بعد المسارات الأخرى |
| عدة تطبيقات | يمكن إعطاء `ChoLinker` واحد لعدة استدعاءات `ChoWeb.create`: كل استدعاء ينشئ موجّهًا جديدًا |
