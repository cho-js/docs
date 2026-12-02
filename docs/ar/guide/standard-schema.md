---
description: "تحقّق من مُدخلات HTTP والرسائل وحوّلها بمدقّق Standard Schema مثل Zod، وتعرّف كيف يفصل chō بين المُدخل غير الصالح والإخفاق."
---

# استخدام مخطط واحد عند حدود التطبيق

يقبل Web و Message مدقّقات Standard Schema V1، ومنها الإصدارات المتوافقة من Zod و Valibot و ArkType. يستطيع المخطط (schema) أن يتحقق أو يحوّل أو يفعل الأمرين معًا. يقبل chō أيضًا الكائنات الموجودة التي لها تابع `parse(value)` متزامن أو غير متزامن. إذا وفّر المدقّق الواجهتين معًا، اختار chō الواجهة `~standard.validate`.

## حوّل سلسلة الاستعلام قبل تشغيل المعالج {#convert-a-query-string-before-the-handler-runs}

يستخدم هذا المثال Zod 4. لا يعتمد chō على أي مكتبة مخططات، فثبّتها إلى جانب `@chojs/web`:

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

يرسل العميل أرقامًا في سلسلة الاستعلام ويستلم المعالج عددًا. احفظ هذا باسم `books.ts`:

```ts
import { z } from "zod";
import {
  Args, type ChoInput, type ChoOutput, ChoWeb, Controller, Get, Middlewares, Module, Query, validate,
} from "@chojs/web";

const Page = z.string().regex(/^[1-9]\d*$/).transform(Number);
type PageText = ChoInput<typeof Page>;    // string
type PageNumber = ChoOutput<typeof Page>; // number

@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Get("")
  @Args(Query("page", Page))
  list(page: PageNumber) { return { page }; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  for (const page of ["2", "zero"] satisfies PageText[]) {
    const response = await app.handler(new Request("http://library/books?page=" + page));
    console.log(response.status, await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env books.ts
```

```sh [Node.js]
npx tsx books.ts
```

```sh [Bun]
bun run books.ts
```

:::

```text
200 {"page":2}
400 {"error":"Invalid request","source":"query","key":"page","issues":[{"message":"Invalid string: must match pattern /^[1-9]\\d*$/"}]}
```

مع `?page=2`، يستلم المعالج العدد `2`. مع `?page=zero`، يبلّغ القارئ عن مشكلة في الاستعلام وتعيد سياسة التحقق الافتراضية HTTP 400. نص المشكلة من Zod. على Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG`. من دون هذا الخيار (flag)، يتوقف Deno ويطلب الإذن.

ضع `validate()` على التابع أو على المتحكّم أو على الوحدة التي تصرّح بالمتحكّم. من دونه، يقدّم القارئ قيمته الخام. القاعدة نفسها تنطبق على قارئات وسائط الرسائل. [التحقق من المدخلات وتحويلها](/ar/web/validation) · [قراءة وسائط الرسائل والتحقق منها](/ar/message/arguments)

## افصل المُدخل غير الصالح عن إخفاق المدقّق {#separate-invalid-input-from-a-validator-failure}

| ما يفعله المدقّق | ما يفعله chō |
| --- | --- |
| Standard Schema يعيد `{ value }` | يمرّر القيمة المحوَّلة إلى ما بعده |
| Standard Schema يعيد `{ issues }` | يوحّد كل مشكلة في رسالة ومسار اختياري، ثم يستدعي سياسة المُدخل غير الصالح |
| Standard Schema يرمي استثناءً أو يُرفض وعده | ينشر الاستثناء عبر معالجة الأخطاء العادية. لذلك يمكن معالجة انقطاع تبعية داخل المدقّق على أنه إخفاق خدمة |
| تابع `parse` قديم يرمي استثناءً | يعدّ المُدخل غير صالح، ويوحّد المشكلات، ويتيح الاستثناء الأصلي في `invalid.error` |

في `onInvalid`، اقرأ `issues` أيًّا كان المدقّق. تستخدم المسارات أسماء الحقول النصية وفهارس المصفوفات الرقمية، مثل `["items", 0, "isbn"]`. المشكلة في الجذر قد تخلو من المسار. استخدم `error` الاختياري للتشخيص حين يكون التحليل قد رمى استثناءً فعلًا. أبقِ الاستثناءات الخام خارج الاستجابات العامة.

## سمِّ أنواع المدقّق {#name-the-types-of-a-validator}

حدّد أنواع دوالّك المساعدة بـ `ChoValidator<T>`، وهو مصدَّر من `@chojs/web` و`@chojs/message`. استخدم `ChoParseValidator<T>` حين تحتاج شيفرتك تحديدًا إلى استدعاء `parse`. الكائنات المعتمدة على parse لا تحتاج إلى غلاف. أنواع البروتوكول تضع المُدخل أولًا (`StandardSchemaV1<Input, Output>`)، أما النوع المختصر فيضع المُخرج أولًا (`ChoValidator<Output, Input>`). تسرد صفحة [ملاحظات الترقية](/ar/guide/upgrade-notes) أسماء الأنواع التي حلّت هذه محلّها.

في العقود، يرسل العميل مُدخل مخطط الطلب ويستلم مُخرج مخطط الردّ. فعّل التحقق عند المشترك لتسليم الطلبات المحوَّلة إلى تابعه. في OpenAPI، يستطيع المدقّق أيضًا أن ينفّذ تحويل Standard JSON Schema أو أن يوفّر التطبيق محوِّلًا. التحقق وقت التشغيل وتوليد المستند يستخدمان خطافين مختلفين. [مثال العقد](/ar/message/contracts#use-different-types-on-the-wire-and-in-the-handler) · [نشر مستند OpenAPI](/ar/web/openapi) · [أنواع المدقّقات المشتركة](/api/core#symbol-ChoValidator)
