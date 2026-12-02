---
description: "صرّح بما يتلقاه المعالج عبر @Args والقارئات Param وQuery وHeader وBody وForm، أو عبر دالة قارئة تكتبها بنفسك."
---

# اربط بيانات الطلب بوسائط التابع

يصف [`@Args`](/api/web#symbol-Args) مدخلات التابع بترتيب المعاملات. في `PUT /books/42?notify=yes`، يتلقى المعالج `update` أدناه `"42"` و`"yes"` وجسم الطلب المحلَّل. ومعامل سياق أخير اختياري يبقي الوصول إلى الطلب متاحًا.

المثال ملف كامل. يحتاج فقط إلى مشروع فيه `@chojs/web`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا يغيّر ملف `app.ts` فيه. احفظه باسم `arguments.ts`.

```ts
import {
  Args, Body, ChoWeb, type ChoWebContext, Controller, Get, Module, Param, Put, Query,
} from "@chojs/web";

const tags = (ctx: ChoWebContext) => ctx.url.searchParams.getAll("tag");

@Controller({ route: "books" })
class Books {
  @Put(":id")
  @Args(Param("id"), Query("notify"), Body())
  update(id: string, notify: string | undefined, body: unknown, ctx: ChoWebContext) {
    return { id, notify, body, path: ctx.url.pathname };
  }

  @Get("search")
  @Args(tags)
  search(values: string[]) { return { tags: values }; }

  @Put(":id/title")
  @Args(Body("title"), Body("constructor"))
  retitle(title: unknown, inherited: unknown) {
    return { title, inherited: inherited === undefined ? "undefined" : "set" };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (request: Request) => {
  const response = await app.handler(request);
  console.log(response.status, await response.text());
};
await show(new Request("http://library/books/42?notify=yes", {
  method: "PUT",
  body: JSON.stringify({ title: "The Odyssey" }),
}));
await show(new Request("http://library/books/search?tag=epic&tag=greek"));
await show(new Request("http://library/books/42/title", {
  method: "PUT",
  body: JSON.stringify({ title: "The Iliad" }),
}));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env arguments.ts
```

```sh [Node.js]
npx tsx arguments.ts
```

```sh [Bun]
bun run arguments.ts
```

:::

```text
200 {"id":"42","notify":"yes","body":{"title":"The Odyssey"},"path":"/books/42"}
200 {"tags":["epic","greek"]}
200 {"title":"The Iliad","inherited":"undefined"}
```

## اختر قارئًا {#choose-a-reader}

| القارئ | المصدر كاملًا | قيمة مسمّاة |
| --- | --- | --- |
| `Param` | معاملات مسار العنوان بعد فكّ ترميزها | سلسلة نصية. يتحقق chō من الاسم مقابل مسار العنوان الكامل أثناء الإنشاء |
| `Query` | مفاتيح الاستعلام مربوطة بأولى قيمها | القيمة الأولى أو `undefined` |
| `Header` | ترويسات الطلب بأسماء بأحرف صغيرة | بحث لا يميّز حالة الأحرف أو `undefined` |
| `Body` | JSON محلَّل، أو `undefined` لدخل فارغ | خاصية كائن أو `undefined` |
| `Form` | حقول بترميز URL مربوطة بأولى قيمها | قيمة الحقل الأولى أو `undefined` |

استدعِ القارئ بلا وسائط للحصول على المصدر كاملًا. مرّر مفتاحًا نصيًا لحقل واحد. لتحويل النتيجة، مرّر مدقّقًا وسيطًا أخيرًا وضع [`validate()`](/ar/web/validation) على المسار.

`Body("key")` و`Form("key")` يقرآن المفاتيح التي يملكها الجسم نفسه، لا الموروثة أبدًا. يُظهر الطلب الثالث أعلاه ذلك: `Body("constructor")` قيمته `undefined` لجسم بلا ذلك المفتاح، بينما `body.constructor` في JavaScript كان سيكون الدالة `Object`.

## تعامل مع القيم المكرّرة والأجسام {#work-with-repeated-values-and-bodies}

استخدم `ctx.url.searchParams.getAll("tag")` للحصول على كل قيم الاستعلام. للنماذج متعددة الأجزاء (multipart)، استخدم `await ctx.req.formData()`. يحلّل [`Form`](/api/web#symbol-Form) النص المرمَّز بترميز URL. قارئ الجسم المختار يحدّد كيف يفسّر chō الجسم، بمعزل عن نوع محتوى الطلب.

يمكن لعدة وسائط [`Body`](/api/web#symbol-Body) أن تستخدم تحليل JSON المخزَّن مؤقتًا نفسه. يتشارك `Body` و`Form` قراءة النص الأساسية ويخزّن كل منهما تمثيله المحلَّل. اختر القارئ الذي يطابق الدخل الذي تقبله نقطة النهاية. المعالج الذي يصرّح بقارئ يجب ألا يقرأ `ctx.req` بنفسه: استدعاء `req.json()` بعد أن يستهلك `Body()` الدفق (stream) يفشل.

**يُقرأ الجسم كاملًا، أيًّا كان حجمه.** لا شيء في `@chojs/web` يضع حدًّا. ضع [`bodyLimit`](/ar/adapters/middlewares#bodylimit) من `@chojs/vendor-cho` على المسارات التي تأخذ جسمًا، أو اعتمد على حدّ الوكيل (proxy) الذي أمام التطبيق.

## عرّف قارئًا مخصّصًا {#define-a-custom-reader}

القارئ أي دالة `(ctx) => value`. و`tags` في المثال أعلاه واحد منها: يعيد كل قيم مفتاح استعلام مكرّر، وهو ما لا يفعله `Query("tag")`.

```ts
const tags = (ctx: ChoWebContext) => ctx.url.searchParams.getAll("tag");
```

يمكن أن تعيد القارئات وعودًا. يقيّمها chō بالترتيب، بعد أن تستدعي البرمجية الوسيطة (middleware) للمسار ما يليها، وقبل التابع مباشرة. فشل سابق يمنع القراءات اللاحقة ويتخطى المعالج. يتحقق TypeScript من كل معامل مقابل النوع الذي يعطيه قارئه، فلن يُصرَّف `search(values: number[])` أعلاه. ومع ذلك يمكن تبديل موضعَي معاملين من النوع نفسه خطأً.

المعالج الذي له `@Args` ما زال يتلقى [سياق الطلب](/ar/web/context) وسيطًا أخيرًا، كما يفعل `update`. استخدمه لما لا يغطّيه أي قارئ، مثل تمرير الطلب الأصلي إلى جهة أخرى.
