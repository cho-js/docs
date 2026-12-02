---
description: "أجب عن طلب بـ HttpError، وحوّل الإخفاقات الأخرى بـ @Catch وonError، واعرف أي معالج واحد يتلقى الخطأ."
---

# حوّل إخفاقات المسار إلى استجابات HTTP

ارمِ [`HttpError`](/api/web#symbol-HttpError) حين يعرف المسار ما ينبغي أن يتلقاه العميل. في ملف `app.ts` من [ابنِ فهرس كتب قابلًا للكتابة](/ar/web/example)، أضف `HttpError` إلى الاستيراد من `@chojs/web` وضع هذه الأسطر الثلاثة مكان جسم `Books.find`.

```ts
const book = this.catalog.find(id);
if (book === undefined) throw new HttpError(404, "Book not found");
return book;
```

شغّل الخادم بملف `main.ts` وأمر التشغيل من [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ثم:

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

حين يكون الفهرس غير متاح مؤقتًا، يستطيع مسار أو برمجية وسيطة (middleware) أن يخبر العميل متى يعيد المحاولة.

```ts
throw new HttpError(503, "Catalog index rebuild in progress", {
  headers: { "Retry-After": "30" },
});
```

| نتيجة الطلب | ما يتلقاه العميل |
| --- | --- |
| النسخة مفقودة | الحالة `404` و`{"error":"Book not found"}` |
| الفهرس قيد إعادة البناء | الحالة `503` و`Retry-After: 30` و`{"error":"Service Unavailable"}` |

`new HttpError(status, message?, { headers?, cause? })` يقبل حالات بأعداد صحيحة من 400 إلى 599. اكتب رسائل 4xx للمستدعي. في استجابة 5xx يرسل chō نص الحالة في الجسم ويحتفظ بالرسالة والسبب المعطيَين للسجلات. إغفال الرسالة يستخدم نص الحالة. هناك صنف واحد ولا صنف لكل حالة: الشيفرة التي تعالج خطأ تنظر إلى `error.status`.

## ضع سياسة لمسار أو لتطبيق {#set-a-policy-for-a-route-or-application}

![لمسار مطابَق، يُختار أول معالج مهيّأ بالترتيب: @Catch على التابع، ثم @Catch على المتحكّم، ثم @Catch على وحدة الميزة، ثم onError في التطبيق. معالج واحد بالضبط يتلقى الخطأ.](/diagrams/http-errors.svg)

لمسار متحكّم، يختار chō أقرب [`@Catch`](/api/web#symbol-Catch): على التابع، وإلا فعلى المتحكّم، وإلا فعلى وحدة الميزة (الوحدة التي تصرّح بالمتحكّم)، وإلا فـ `onError` في التطبيق. **معالج واحد بالضبط يتلقى الخطأ**، ومن ذلك `HttpError`. و`@Catch` الأقرب الذي لا يعيد شيئًا لا يمرّر الخطأ إلى المستوى التالي.

لمعالج الأخطاء شكلان:

- **دالة** `(error, ctx)`.
- **صنف** له تابع `handle(error, ctx)`. ينشئه الحاقن، فيمكن أن تكون له تبعيات. علّمه بـ `@Injectable` وأدرجه في `providers` الوحدة المصرِّحة، أو وحدة تصدّره إليها.

ما يفعله المعالج يحدّد الجواب:

| المعالج | ما يتلقاه العميل |
| --- | --- |
| يعيد `Response`، أو قيمة تُحوَّل مثل [نتيجة](/ar/web/responses) معالج | تلك الاستجابة |
| لا يعيد شيئًا (`undefined`) | الخطأ لم يعالَج: `HttpError` يجيب بحالته، وأي خطأ آخر يجيب عنه الموجّه بـ `500` |
| يرمي `HttpError` | حالة الخطأ الذي رماه |

لذلك معالج الأخطاء الذي يكتفي بالتسجيل لا يخفي إخفاقًا أبدًا. للإجابة بجسم فارغ، أعد `Response`.

المثال ملف كامل فيه الشكلان و`onError`. يحتاج فقط إلى مشروع فيه `@chojs/web`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا يغيّر ملف `app.ts` فيه. احفظه باسم `errors.ts`.

```ts
import {
  Args, Catch, ChoWeb, type ChoWebContext, Controller, Get, HttpError, Injectable,
  isHttpError, Module, Param, Post,
} from "@chojs/web";

class OnLoan extends Error {}

@Injectable()
class Incidents {
  readonly paths: string[] = [];
}

@Injectable([Incidents])
class LoanErrors {
  constructor(readonly incidents: Incidents) {}

  handle(error: unknown, ctx: ChoWebContext) {
    this.incidents.paths.push(ctx.url.pathname);
    if (error instanceof OnLoan) {
      throw new HttpError(409, "The book is on loan");
    }
    // Returning nothing leaves the error as it is.
  }
}

@Catch(LoanErrors) // class form, on the controller
@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    if (id === "rebuilding") {
      throw new HttpError(503, "Catalog index rebuild in progress", {
        headers: { "Retry-After": "30" },
      });
    }
    if (id !== "42") throw new HttpError(404, "Book not found");
    return { id, title: "The Odyssey" };
  }

  @Post(":id/loans")
  lend() {
    throw new OnLoan();
  }

  @Catch((error, ctx) => // function form, on the method
    Response.json({ error: String(error), book: ctx.params.id }, { status: 502 })
  )
  @Get(":id/cover")
  cover() {
    throw new Error("cover store offline");
  }
}

@Controller({ route: "shelves" })
class Shelves {
  @Get(":id")
  find() {
    throw new Error("shelf index offline");
  }
}

@Module({ providers: [Incidents, LoanErrors], controllers: [Books, Shelves] })
class Library {}

const app = await ChoWeb.create(Library, {
  onError(error, ctx) {
    if (isHttpError(error)) return error.toResponse();
    return Response.json({ error: "Internal error", path: ctx.url.pathname }, { status: 500 });
  },
});
const show = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  const retry = response.headers.get("retry-after");
  console.log(method, path, "->", response.status, await response.text(), retry ? "retry-after: " + retry : "");
};
await show("GET", "/books/42");
await show("GET", "/books/missing");
await show("GET", "/books/rebuilding");
await show("POST", "/books/42/loans");
await show("GET", "/books/42/cover");
await show("GET", "/shelves/B7");
console.log("LoanErrors saw:", (await app.injector.resolve(Incidents)).paths.join(" "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env errors.ts
```

```sh [Node.js]
npx tsx errors.ts
```

```sh [Bun]
bun run errors.ts
```

:::

```text
GET /books/42 -> 200 {"id":"42","title":"The Odyssey"} 
GET /books/missing -> 404 {"error":"Book not found"} 
GET /books/rebuilding -> 503 {"error":"Service Unavailable"} retry-after: 30
POST /books/42/loans -> 409 {"error":"The book is on loan"} 
GET /books/42/cover -> 502 {"error":"Error: cover store offline","book":"42"} 
GET /shelves/B7 -> 500 {"error":"Internal error","path":"/shelves/B7"} 
LoanErrors saw: /books/missing /books/rebuilding /books/42/loans
```

- تلقّى `LoanErrors` خطأَي `HttpError` الصادرين عن `find` ولم يعد شيئًا، فأجاب كل منهما عن نفسه.
- حوّل خطأ المجال `OnLoan` إلى `409` برمي `HttpError`.
- `@Catch` الخاص بالتابع أجاب عن `cover`، ولم يرَ `LoanErrors` ذلك الخطأ.
- ليس لـ `Shelves` أي `@Catch` في أي مستوى، فأجاب `onError` في التطبيق.

يتعرّف [`isHttpError`](/api/web#symbol-isHttpError) على `HttpError` رمته نسخة أخرى من حزمة الويب، وهو ما لا يفعله `instanceof`. يبني `toResponse()` استجابة JSON جديدة بحالة الخطأ وترويساته: استدعه لتجيب كما كان chō سيجيب بعد أن تنفّذ شيئًا خاصًّا بك. من دون أي معالج، يحوّل chō الخطأ `HttpError` بنفسه ويمرّر الأخطاء الأخرى إلى الموجّه، الذي يجيب بـ `500`. مع الموجّه المضمّن يُكتب ذلك الخطأ أيضًا بـ `console.error`.

**المسار المركّب** (مسار أضيف إلى تطبيق منشأ بـ [`app.mount`](/ar/web/application#mount-a-route)، مثل صفحة OpenAPI) لا ينتمي إلى أي متحكّم: لا ينطبق عليه أي `@Catch`، ولا يتلقى أخطاءه إلا `onError` في التطبيق.

## ما يُسجَّل {#what-is-logged}

يسجّل chō أخطاء المسارات في سياق التنقيح `cho:web`، وهو معطّل إلى أن يُضبط `CHO_DEBUGLOG=cho:web`. تشغيل المثال به يضيف هذه الأسطر إلى stderr (بعد حذف تتبّعات المكدّس):

```text
cho:web GET /books/missing answered 404: Book not found
cho:web ERROR GET /books/rebuilding failed: HttpError: Catalog index rebuild in progress
cho:web ERROR GET /books/rebuilding answered 503: HttpError: Catalog index rebuild in progress
cho:web ERROR POST /books/42/loans failed: OnLoan [Error]
cho:web POST /books/42/loans answered 409: The book is on loan
cho:web ERROR GET /books/42/cover failed: Error: cover store offline
cho:web ERROR GET /shelves/B7 failed: Error: shelf index offline
```

- `HttpError` **دون 500** يجيب عن نفسه هو ما اختار التطبيق إرساله: سطر عادي واحد، مع رسالته، ومن دون `ERROR`.
- `HttpError` **من 500 فما فوق** يُسجَّل بوصفه `ERROR`، مع كائن الخطأ و`cause` الخاص به. العميل لم يتلقَّ إلا `Service Unavailable`.
- الخطأ الذي يُعطى لمعالج أخطاء يُسجَّل بوصفه `failed` قبل تشغيل المعالج، مع طريقة الطلب ومسار عنوانه. `HttpError` دون 500 هو الاستثناء: ليس إخفاقًا، ولا يُسجَّل هناك.

حين يكون سياق التنقيح معطّلًا، لا يُكتب أي من هذه الأسطر: سجّل ما تحتاج إليه في `onError`. [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging)

## عالج الإخفاقات خارج المسار {#handle-failures-outside-the-route}

| الإخفاق | أين تعالجه |
| --- | --- |
| قارئ وسائط مضمّن يرفض الدخل تحت `validate()` | خصّص [`onInvalid` الخاص بالتحقق](/ar/web/validation#on-invalid) |
| لا مسار يطابق عنوان URL والطريقة | هيّئ جواب «غير موجود» في الموجّه: [اختيار محوّل HTTP](/ar/adapters/) |
| مكرِّر SSE يفشل بعد إرسال الترويسات | عالج الإخفاق في [منتج الدفق (stream)](/ar/web/sse) |
| تصريح مسار أو مزوّد يمنع بدء التشغيل | التقط الإخفاق من `ChoWeb.create` وافحص رمز خطأ إطار العمل فيه: [تشخيص إخفاق في التطبيق](/ar/reference/errors) |
