---
description: "كيف يبني chō مسار العنوان لمسار من أربعة مستويات، وأيّ مسار يفوز عند تطابق اثنين، وقواعد المسارات ورموز أخطائها."
---

# ربط التوابع بعناوين URL

يحدّد المسار تابع نسخة عامًا بفعل HTTP ومسار عنوان. استخدم [`@Get`](/api/web#symbol-Get) أو [`@Post`](/api/web#symbol-Post) أو [`@Put`](/api/web#symbol-Put) أو [`@Patch`](/api/web#symbol-Patch) أو [`@Delete`](/api/web#symbol-Delete) أو [`@Head`](/api/web#symbol-Head) أو [`@Options`](/api/web#symbol-Options). مرّر `""` لمسار العنوان الحالي. عندما تكون كل المستويات فارغة، يخدم `@Get("")` العنوان `/`.

الأمثلة في هذه الصفحة ملفات كاملة. لا تحتاج إلا إلى مشروع فيه `@chojs/web`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا تغيّر ملف `app.ts` فيه. احفظ كلًّا منها بالاسم المذكور وشغّله:

::: code-group

```sh [Deno]
deno run --allow-env routing.ts
```

```sh [Node.js]
npx tsx routing.ts
```

```sh [Bun]
bun run routing.ts
```

:::

## تجميع مسار العنوان الكامل {#assemble-the-full-path}

| المستوى | مثال | النتيجة حتى الآن |
| --- | --- | --- |
| `prefix` التطبيق | `"api"` | `/api` |
| `route` الوحدة المصرِّحة | `"v1"` | `/api/v1` |
| `route` المتحكّم | `"books"` | `/api/v1/books` |
| مسار التابع | `":id"` | `/api/v1/books/:id` |

الوحدة المصرِّحة هي التي تدرج المتحكّم في `controllers`. يسمّي chō وحدة كهذه **وحدة ميزة**. تلك الوحدة وحدها تساهم بمسار عنوان: استيراد `BooksModule` من وحدة أخرى لا يضع مساراتها تحت `route` الوحدة المستورِدة. استخدم بادئة التطبيق لمقطع مسار مشترك بين كل الميزات.

## ترتيب المطابقة {#matching-order}

احفظ هذا باسم `routing.ts`. يصرّح بمسار عنوان ثابت وبمسار شقيق ذي معامل، تحت مسار ميزة وبادئة تطبيق، ويرسل عشرة طلبات في الذاكرة.

```ts
import { Args, ChoWeb, Controller, Get, Module, Param } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }

  @Get(":id")
  @Args(Param("id"))
  byId(id: string) { return { id }; }
}

@Module({ route: "v1", controllers: [Books] })
class BooksModule {}

@Module({ route: "admin", imports: [BooksModule] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api" });
const send = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  console.log(method, path, "->", response.status, await response.text());
};
await send("GET", "/api/v1/books/featured");
await send("GET", "/api/v1/books/42");
await send("GET", "/api/v1/Books/42");
await send("GET", "/api/v1/books/42/");
await send("POST", "/api/v1/books/42");
await send("HEAD", "/api/v1/books/42");
await send("GET", "/api/v1/books/First%20Edition");
await send("GET", "/api/v1/books/a%2Fb");
await send("GET", "/api/v1/books/%");
await send("GET", "/api/admin/v1/books/42");
await app.close();
```

```text
GET /api/v1/books/featured -> 200 ["42"]
GET /api/v1/books/42 -> 200 {"id":"42"}
GET /api/v1/Books/42 -> 404 Not Found
GET /api/v1/books/42/ -> 404 Not Found
POST /api/v1/books/42 -> 404 Not Found
HEAD /api/v1/books/42 -> 200 
GET /api/v1/books/First%20Edition -> 200 {"id":"First Edition"}
GET /api/v1/books/a%2Fb -> 200 {"id":"a/b"}
GET /api/v1/books/% -> 400 {"error":"The path parameter \"id\" cannot be decoded"}
GET /api/admin/v1/books/42 -> 404 Not Found
```

صرّح بمسارات العناوين الثابتة قبل شقيقاتها ذات المعاملات. يختار الموجّه المضمّن و Hono أول مسار مصرَّح به يطابق. يعطي Fastify الأولوية للمسار الثابت أينما صُرِّح به. بالترتيب أعلاه، يصل `GET /books/featured` إلى `featured` على الثلاثة.

ما تبيّنه الأسطر الأخرى، على الموجّه المضمّن:

- **حالة الأحرف والشرطة المائلة الأخيرة لهما أثر.** `/Books/42` و`/books/42/` لا يطابقان شيئًا.
- **مسار عنوان معروف تحت فعل آخر يعطي `404`، لا `405`.** يطابق الموجّه الفعل ومسار العنوان معًا.
- **`HEAD` يرجع إلى `GET`.** دون مسار `@Head` صريح، يجيب تابع `GET` ولا يُرسل الجسم. الروابط (linker) الثلاثة المتوفّرة تفعل ذلك.
- **مسار الوحدة المستورِدة لا يُضاف.** للصنف `Library` الخيار `route: "admin"` ولا يصرّح بأي متحكّم، فلا وجود لـ `/api/admin/v1/…`.

## قواعد المسارات ورموز أخطائها {#route-rules-and-their-error-codes}

المسار الذي يخالف قاعدة يوقف التطبيق قبل أن يخدم: يُفحص مسار التابع عند تعريف صنفه، والمستويات الأخرى عند تشغيل `ChoWeb.create`. كل إخفاق هو `ChoError` له `code` ثابت.

| القاعدة | الرمز عند مخالفتها |
| --- | --- |
| اكتب مقاطع نسبية مثل `"books/:id"`: دون شرطة مائلة في البداية أو النهاية، ودون مقطع فارغ، ودون `.` أو `..` | `CHO_WEB_INVALID_ROUTE` |
| المعامل مقطع كامل، `:name`، من أحرف أو أرقام أو شرطات سفلية. لا توجد أحرف بدل ولا مقاطع اختيارية ولا أنماط | `CHO_WEB_INVALID_ROUTE` |
| يظهر اسم المعامل مرة واحدة في مسار العنوان الكامل، عبر المستويات الأربعة كلها: `:id` على المتحكّم و`:id` على التابع مرفوض | `CHO_WEB_INVALID_ROUTE` |
| طريقة HTTP واحدة مع مسار عنوان واحد يخصّان معالجًا واحدًا. أسماء المعاملات لا تُحتسب: `books/:id` و`books/:isbn` هما مسار العنوان نفسه | `CHO_WEB_DUPLICATE_ROUTE` |
| يسمّي `Param("name")` معاملًا في مسار العنوان الكامل للتابع | `CHO_WEB_UNKNOWN_PARAM` |

احفظ هذا باسم `route-errors.ts` وشغّله بالطريقة نفسها لترى ثلاثة منها:

```ts
import { Args, ChoWeb, Controller, Get, isChoError, Module, Param } from "@chojs/web";

@Controller({ route: "shelves/:id" })
class Twice {
  @Get("books/:id")
  find() { return "never"; }
}
@Module({ controllers: [Twice] })
class TwiceModule {}

@Controller({ route: "books" })
class Same {
  @Get(":id")
  byId() { return "a"; }
  @Get(":isbn")
  byIsbn() { return "b"; }
}
@Module({ controllers: [Same] })
class SameModule {}

@Controller({ route: "books" })
class Unknown {
  @Get(":id")
  @Args(Param("isbn"))
  find(isbn: string) { return isbn; }
}
@Module({ controllers: [Unknown] })
class UnknownModule {}

for (const root of [TwiceModule, SameModule, UnknownModule]) {
  try {
    await ChoWeb.create(root);
  } catch (error) {
    if (!isChoError(error)) throw error;
    console.log(error.code + ": " + error.message);
  }
}
```

```text
CHO_WEB_INVALID_ROUTE: Invalid route "/shelves/:id/books/:id" of Twice.find: the parameter ":id" is there twice, at two levels of the route. Give one of them another name
CHO_WEB_DUPLICATE_ROUTE: Duplicate route "GET /books/:id": declared by Same.byId and Same.byIsbn
CHO_WEB_UNKNOWN_PARAM: @Args() of Unknown.find: Param("isbn") is not a parameter of the route "/books/:id"
```

طابق على الرمز بواسطة [`isChoError`](/api/core#symbol-isChoError)، لا على الرسالة: الصياغة قد تتغير. [تشخيص إخفاق في التطبيق](/ar/reference/errors)

## وراثة المسارات من صنف أساسي {#inherit-routes-from-a-base-class}

للمتحكّم مسارات صنفه الأساسي إضافة إلى مساراته. لا يحتاج الصنف الأساسي إلى مزخرف (decorator) خاص به؛ كل صنف فرعي عليه `@Controller` يحصل على التوابع الموروثة تحت `route` الخاص به.

- التابع المُعاد تعريفه **يحتفظ** بالمسار الموروث وبـ `@Args` الموروث، ما لم يصرّح بما يخصّه.
- `@Middlewares` على تابع مُعاد تعريفه **يضيف** إلى البرمجيات الوسيطة (middleware) الموروثة، التي تعمل أولًا.
- مزخرف طريقة HTTP على تابع مُعاد تعريفه **يستبدل** المسار الموروث.

احفظ هذا باسم `inherit.ts` وشغّله بالطريقة نفسها.

```ts
import {
  Args, ChoWeb, type ChoWebMiddlewareFn, Controller, Get, Middlewares, Module, Param,
} from "@chojs/web";

const label = (name: string): ChoWebMiddlewareFn => async (_ctx, next) => {
  const response = await next();
  response.headers.append("x-ran", name);
  return response;
};

class Records {
  @Get("")
  list() { return [this.kind()]; }

  @Middlewares(label("base"))
  @Get(":id")
  @Args(Param("id"))
  find(id: string) { return { kind: this.kind(), id }; }

  kind() { return "record"; }
}

@Controller({ route: "books" })
class Books extends Records {
  override kind() { return "book"; }

  @Middlewares(label("books"))
  override find(id: string) { return { kind: "book", id: id.toUpperCase() }; }
}

@Controller({ route: "maps" })
class Maps extends Records {
  override kind() { return "map"; }

  @Get("all")
  override list() { return ["every map"]; }
}

@Module({ controllers: [Books, Maps] })
class Library {}

const app = await ChoWeb.create(Library);
for (const path of ["/books", "/books/a1", "/maps", "/maps/all", "/maps/m7"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text(), response.headers.get("x-ran") ?? "");
}
await app.close();
```

```text
/books -> 200 ["book"] 
/books/a1 -> 200 {"kind":"book","id":"A1"} books, base
/maps -> 404 Not Found 
/maps/all -> 200 ["every map"] 
/maps/m7 -> 200 {"kind":"map","id":"m7"} base
```

احتفظ `Books.find` بالمسار `:id` وبـ `Param("id")`، وعمل داخل البرمجيتين الوسيطتين: `base` تغلّف `books`، فتضيف `books` ترويستها أولًا في طريق الخروج. انتقل `Maps.list` إلى `/maps/all`، ولم يعد `/maps` موجودًا.

## العثور على مسار لا يعمل أبدًا {#find-a-route-that-never-runs}

عند `404`، انظر إلى ما سُجِّل قبل تنقيح المعالج. أداتان تعرضانه.

**سجل التنقيح.** عيّن `CHO_DEBUGLOG=cho:web` فيكتب chō كل مسار مع طريقة HTTP ومسار عنوانه الكامل ومعالجه إلى stderr عند إنشاء التطبيق. للملف `routing.ts` أعلاه:

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web deno run --allow-env routing.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web npx tsx routing.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web bun run routing.ts
```

:::

```text
15:53:00.719 cho:web GET /api/v1/books/featured -> Books.featured
15:53:00.720 cho:web GET /api/v1/books/:id -> Books.byId
15:53:00.720 cho:web application Library created +3ms
```

قارن الفعل والبادئة وحالة الأحرف وترتيب المسارات الثابتة وذات المعاملات بالطلب الذي أرسلته. يسجّل السجل نفسه كل خطأ يتلقاه معالج أخطاء. [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging)

**جدول نقاط النهاية.** يطبع `printEndpoints(app)` من `@chojs/dev` المسارات نفسها مع وحدتها وبرمجياتها الوسيطة. استدعه دون مرشّح `types`، لتُدرج مسارات `@Sse` و`@Ws` أيضًا. في [فحص المسارات بواسطة `@chojs/dev`](/ar/web/mounted-routes) أمر التثبيت ومثال كامل.

```ts
import { printEndpoints } from "@chojs/dev";

printEndpoints(app);
```

إذا كانت طريقة HTTP ومسار العنوان المتوقعان موجودين، أرسل الطلب نفسه عبر `app.handler` وافحص الاستجابة. عند تداخل مسار ثابت ومسار ذي معامل، تحقق أيهما مصرَّح به أولًا: الموجّه، لا chō، هو الذي يقرّر أيهما يفوز.

## معاملات مسار العنوان المرمّزة بالنسبة المئوية {#percent-encoded-path-parameters}

للمعالج `byId` أعلاه، يوفّر `GET /books/First%20Edition` القيمة `"First Edition"` لـ `Param("id")`. يفكّ الموجّه المضمّن ترميز المقطع الملتقَط مرة واحدة، فيوفّر `/books/a%2Fb` معرّفًا واحدًا، `"a/b"`. مرّر تلك القيمة مباشرة إلى عملية البحث.

الترميز المشوّه يتوقف على الموجّه. مع الموجّه المضمّن، ينتج `GET /books/%` حالة HTTP 400 قبل أن يعمل معالج المسار. ما زال بإمكان البرمجية الوسيطة على مستوى الموجّه أن تغلّف الاستجابة. استدعاء `ChoRouter.match` مباشرة يرمي `HttpError` بالحالة 400. يجيب Fastify أيضًا بـ 400. يمرّر Hono المعامل المشوّه كما ورد.
