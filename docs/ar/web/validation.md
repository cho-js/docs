---
description: "أعطِ قارئ الوسيط Standard Schema أو كائن parse وضع validate() على المسار، فيُجاب عن المدخلات غير الصالحة بالحالة 400 قبل المعالج."
---

# التحقق من المدخلات وتحويلها

جسم الطلب أو معامل الاستعلام يبدأ بيانات خارجية. أعطِ قارئه مدقِّقًا، ثم ضع [`validate()`](/api/web#symbol-validate) على المسار. القيمة التي يعيدها المدقِّق تصبح وسيط التابع، لذلك يستطيع المدقِّق أن يحوّل القيمة أيضًا.

المدقِّق أحد شيئين:

- **Standard Schema**، وهو الشكل الأساسي: مخططات (schema) Zod وValibot وArkType وغيرها من المكتبات التي تطبّق [Standard Schema](https://standardschema.dev/) تُمرَّر كما هي. لا يعتمد `@chojs/web` على أي منها.
- **كائن له تابع `parse(value)`** يعيد القيمة أو يرمي خطأ، لفحص تكتبه بنفسك.

تشرح صفحة [استخدام مخطط واحد عند حدود التطبيق](/ar/guide/standard-schema) الشكلين وأنواعهما لتطبيقات الويب وتطبيقات الرسائل على السواء.

## التحقق من الجسم بمخطط، ومن الاستعلام بـ `parse` {#validate-a-body-with-a-schema-and-a-query-with-parse}

يستخدم هذا المثال [Zod](https://zod.dev) 4 للجسم وكائن `parse` مكتوبًا يدويًّا للاستعلام. ثبّت Zod في مشروع فيه `@chojs/web`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start):

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

احفظ هذا الملف الكامل باسم `validation.ts`. لا يغيّر ملف `app.ts` في المشروع.

```ts
import { z } from "zod";
import {
  Args, Body, ChoWeb, Controller, Get, Middlewares, Module, Post, Query, validate,
} from "@chojs/web";

const NewBook = z.object({
  title: z.string().trim().min(1),
  year: z.number().int().optional(),
});

const pageNumber = {
  parse(value: unknown): number {
    if (value === undefined) return 1;
    if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value) ||
        !Number.isSafeInteger(Number(value))) {
      throw new Error("page must be a positive integer");
    }
    return Number(value);
  },
};

@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Post("")
  @Args(Body(NewBook))
  create(book: z.infer<typeof NewBook>) { return book; }

  @Get("")
  @Args(Query("page", pageNumber))
  list(page: number) { return { page }; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (path: string, body?: unknown) => {
  const response = await app.handler(new Request("http://library" + path, {
    method: body === undefined ? "GET" : "POST",
    body: body === undefined ? null : JSON.stringify(body),
  }));
  console.log(response.status, await response.text());
};
await show("/books", { title: "  The Odyssey ", year: -700 });
await show("/books", { title: " ", year: "old" });
await show("/books");
await show("/books?page=2");
await show("/books?page=zero");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env validation.ts
```

```sh [Node.js]
npx tsx validation.ts
```

```sh [Bun]
bun run validation.ts
```

:::

```text
200 {"title":"The Odyssey","year":-700}
400 {"error":"Invalid request","source":"body","issues":[{"message":"Too small: expected string to have >=1 characters","path":["title"]},{"message":"Invalid input: expected number, received string","path":["year"]}]}
200 {"page":1}
200 {"page":2}
400 {"error":"Invalid request","source":"query","key":"page","issues":[{"message":"page must be a positive integer"}]}
```

| الطلب | الحالة | النتيجة |
| --- | --- | --- |
| `POST /books` بعنوان تحيط به مسافات | 200 | يستقبل المعالج العنوان بعد حذف المسافات: المخطط حوّله |
| `POST /books` بعنوان فارغ وسنة نصية | 400 | مشكلة واحدة لكل حقل، مع `path` الخاص بها |
| `GET /books` | 200 | `parse` قدّم القيمة الافتراضية، `{"page":1}` |
| `GET /books?page=2` | 200 | يستقبل المعالج العدد `2`، لا السلسلة النصية |
| `GET /books?page=zero` | 400 | `source` هو `"query"` و`key` هو `"page"` |

الإجابة الافتراضية عن المدخلات غير الصالحة هي `400` مع `error: "Invalid request"`، و`source` (`param` أو `query` أو `header` أو `body` أو `form`)، و`key` عندما يكون للقارئ مفتاح، ومصفوفة `issues`. لكل مشكلة `message`، و`path` من مفاتيح نصية أو عددية عندما تتعلق بجزء من القيمة. للجسم هذا الشكل مع كل مكتبة: الحقول الأخرى التي تكتبها المكتبة في المشكلة لا تُرسل. رسائل المشكلات تعود للمكتبة، وقد تتغير صياغتها بتغيّر إصدارها.

## موضع البرمجية الوسيطة {#place-the-middleware}

أرفق `validate()` باستخدام [`@Middlewares`](/api/web#symbol-Middlewares) بتابع أو متحكّم أو وحدة ميزة (الوحدة التي تعرّف المتحكّم). تغطي هذه البرمجية الوسيطة (middleware) المعالجات الواقعة تحتها. لا يوجد مفتاح على مستوى التطبيق كله.

- **يجري التحقق في لحظة واحدة، أينما عُرّف `validate()`:** بعد كل برمجيات المسار الوسيطة، وقبل المعالج مباشرة. لذلك تستطيع برمجية وسيطة للمصادقة أن ترفض الطلب قبل أن يقرأ chō جسمه.
- **بدون `validate()` على المسار، لا تعمل المدقِّقات.** يستقبل المعالج كل قيمة كما يستخرجها قارئها، دون تحويل، مع أن نوع المعامل في TypeScript ما زال يأتي من المدقِّق. كذلك لا يجري تعليق النوع في TypeScript ولا `Body<T>()` وحده أي فحص وقت التشغيل.
- **الجسم الذي يتعذر تحليله** (JSON غير صالح) يجيب عنه `validate()` بوصفه مدخلات غير صالحة. بدون البرمجية الوسيطة يكون خطأ كأي خطأ آخر ويمرّ عبر [معالجة أخطاء المسار](/ar/web/error-handling).
- **المدقِّقات غير المتزامنة مدعومة.** المدقِّق الذي يعيد وعدًا (promise) يُنتظر.

## ضبط صيغة الخطأ، والتمييز بين المدخلات غير الصالحة والإخفاق {#on-invalid}

يستبدل `validate({ onInvalid })` الإجابة الافتراضية. تستقبل الدالة ما فشل وسياق الطلب، وما تعيده هو الاستجابة. إعادة `undefined` تختار الإجابة الافتراضية.

| خاصية الوسيط الأول | محتواها |
| --- | --- |
| `source` | من أين يقرأ القارئ: `"param"` أو `"query"` أو `"header"` أو `"body"` أو `"form"` |
| `key` | مفتاح القارئ، عندما يكون له مفتاح |
| `issues` | ما هو غير صالح، كما في الجسم الافتراضي |
| `error` | ما رُمي، إن رُمي شيء: من تابع `parse`، أو بسبب جسم يتعذر تحليله. يبلّغ Standard Schema عن المدخلات غير الصالحة في نتيجته ولا يرمي شيئًا، فتغيب `error` في حالته |

**المخطط الذي يرمي خطأ ليس `400`.** يذكر Standard Schema ما هو غير صالح في نتيجته. ما ترميه دالته `validate` (بحث فشل مثلًا) خطأ كأي خطأ آخر: يذهب إلى معالج أخطاء المسار، ويُجاب عنه بالحالة `500` افتراضيًّا، ولا تُستدعى `onInvalid`. أما كائن `parse` فله طريقة واحدة للرفض، لذلك كل ما يرميه مدخلات غير صالحة.

احفظ هذا الملف الكامل باسم `invalid.ts`. مخططه مكتوب يدويًّا، لإظهار النتيجتين دون مكتبة.

```ts
import {
  Args, ChoWeb, Controller, Get, Middlewares, Module, Query, type StandardSchemaV1, validate,
} from "@chojs/web";

const shelf: StandardSchemaV1<unknown, string> = {
  "~standard": {
    version: 1,
    vendor: "library",
    validate(value) {
      if (value === "offline") throw new Error("the shelf index is offline");
      return typeof value === "string" && /^[A-Z][0-9]+$/.test(value)
        ? { value }
        : { issues: [{ message: "a shelf is a letter and a number" }] };
    },
  },
};

@Controller({ route: "shelves" })
class Shelves {
  @Middlewares(validate({
    onInvalid: ({ source, key, issues, error }, ctx) =>
      Response.json({
        field: key ?? source,
        problems: issues.map((issue) => issue.message),
        path: ctx.url.pathname,
        threw: error !== undefined,
      }, { status: 422 }),
  }))
  @Get("")
  @Args(Query("shelf", shelf))
  find(shelf: string) { return { shelf }; }

  @Get("unchecked")
  @Args(Query("shelf", shelf))
  unchecked(shelf: string) { return { shelf }; }
}

@Module({ controllers: [Shelves] })
class Library {}

const app = await ChoWeb.create(Library);
for (const path of ["/shelves?shelf=B7", "/shelves?shelf=7", "/shelves/unchecked?shelf=7", "/shelves?shelf=offline"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(response.status, await response.text());
}
await app.close();
```

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web deno run --allow-env invalid.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web npx tsx invalid.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web bun run invalid.ts
```

:::

```text
15:55:27.230 cho:web Shelves.unchecked has an argument with a validator and no validate() middleware: it is not validated
15:55:27.230 cho:web GET /shelves -> Shelves.find
15:55:27.230 cho:web GET /shelves/unchecked -> Shelves.unchecked
15:55:27.231 cho:web application Library created +2ms
200 {"shelf":"B7"}
422 {"field":"shelf","problems":["a shelf is a letter and a number"],"path":"/shelves","threw":false}
200 {"shelf":"7"}
Error: the shelf index is offline
    at Object.validate (…)
500 Internal Server Error
```

تتبّع المكدّس مختصر هنا. ما تُظهره المخرجات:

1. السطر الأول هو سجل التنقيح، ويسمّي معالجًا له مدقِّق وليس عليه `validate()`. شغّل مع `CHO_DEBUGLOG=cho:web` عندما يبدو أن مدقِّقًا يُتجاهل. [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging)
2. `shelf=7` مدخلات غير صالحة: تجيب `onInvalid` بالحالة `422`.
3. القيمة نفسها على `unchecked` تصل إلى المعالج كما أُرسلت، لأن لا شيء يغطي ذلك المسار.
4. `shelf=offline` تجعل المخطط يرمي خطأ. لم يُعرَّف أي معالج أخطاء، لذلك يسجّل الموجّه المدمج الخطأ ويجيب بالحالة `500`.

## التحقق من مستند كامل {#validate-an-entire-document}

قارئ حقل مثل `Body("title", validator)` يصلح لحقل مستقل. استخدم مدقِّقًا على [`Body`](/api/web#symbol-Body) نفسه عندما يجب أن تتوافق عدة حقول. يوحّد هذا المثال المسافات البيضاء ويتحقق من العلاقة بين كميتين.

```ts
import type { ChoParseValidator } from "@chojs/web";

type Stock = { isbn: string; copies: number; reserved: number };

const stock: ChoParseValidator<Stock> = {
  parse(input) {
    if (typeof input !== "object" || input === null) throw new Error("Expected stock data");
    const { isbn, copies, reserved } = input as Record<string, unknown>;
    if (typeof isbn !== "string" || !isbn.trim()) throw new Error("Supply an ISBN");
    if (typeof copies !== "number" || !Number.isSafeInteger(copies) || copies < 0) {
      throw new Error("copies must be a non-negative integer");
    }
    if (typeof reserved !== "number" || !Number.isSafeInteger(reserved) ||
        reserved < 0 || reserved > copies) {
      throw new Error("reserved must be between zero and copies");
    }
    return { isbn: isbn.trim(), copies, reserved };
  },
};
```

أرفق `@Args(Body(stock))` بمعالج POST تحت `@Middlewares(validate())`. الطلب الذي فيه نسختان وثلاثة حجوزات يفشل الآن قبل الكتابة. تستطيع مكتبة مخططات أن تقدّم العقد `parse` نفسه. إذا كان اسم واجهتها غير المتزامنة `parseAsync`، فكيّفها هكذا: `{ parse: (value) => schema.parseAsync(value) }`.
