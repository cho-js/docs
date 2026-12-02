---
description: "سجّل خدمة في وحدة، واحقنها في متحكّم، وشغّل النتيجة، واقرأ الخطأ الذي يبلّغ عنه chō عند وجود خلل في التوصيل."
---

# حقن خدمة في متحكّم

يتيح حقن التبعيات للمتحكّم أن يصرّح بما يحتاج إليه في دالته البانية. في هذا المثال، تسجّل الوحدة مزوّدًا لـ `Catalog`. ينشئ الحاقن، وهو الكائن الذي ينشئ مثيلات التطبيق، فهرسًا ويمرّره إلى `Books`. عند كل طلب HTTP مطابق، تبحث `Books.find` عن المعرّف المطلوب في الفهرس.

تستخدم صفحات هذا القسم `@chojs/web`. في [مشروع ثُبّتت فيه هذه الحزمة](/ar/guide/getting-started)، احفظ هذا الملف باسم `app.ts`.

```ts
import { Args, ChoWeb, Controller, Get, Injectable, Module, Param } from "@chojs/web";

@Injectable()
class Catalog {
  readonly titles = new Map([["42", "The Odyssey"]]);
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const title = this.catalog.titles.get(id);
    return title === undefined
      ? new Response("Unknown book", { status: 404 })
      : { id, title };
  }
}

@Module({ providers: [Catalog], controllers: [Books] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

احفظ هذا الملف بجانبه باسم `check.ts`. ينشئ التطبيق ويمرّر طلبين إلى معالجه، دون فتح منفذ.

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  for (const id of ["42", "99"]) {
    const response = await app.handler(new Request("http://library/books/" + id));
    console.log(response.status, await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

```text
200 {"id":"42","title":"The Odyssey"}
404 Unknown book
```

على Deno، يسمح الخيار (flag) `--allow-env` لـ chō بقراءة متغيّرَي التصحيح `CHO_DEBUG` و`CHO_DEBUGLOG` عند إنشاء الحاقن. من دون هذا الخيار، يتوقف Deno ويطلب الإذن. تشغّل الصفحات الأخرى في هذا القسم ملفاتها بالأوامر الثلاثة نفسها.

## تتبّع التبعية {#trace-the-dependency}

- `providers: [Catalog]` يسجّل الصنف تحت الرمز (token) `Catalog`. يصرّح [`@Injectable()`](/api/core#symbol-Injectable) بأن الدالة البانية لا تأخذ أي تبعيات.
- `dependencies: [Catalog]` يخبر chō بالرمز الذي يجب حلّه للوسيط الأول للدالة البانية. يتحقق المترجم (compiler) من الدالة البانية مقابل تلك القائمة.
- `controllers: [Books]` يسجّل نقطة دخول HTTP. عند إنشاء `Books`، يبحث chō عن `Catalog` في الوحدة التي تصرّح بـ `Books`.

داخل الحاقن الواحد، يتلقى مستهلكو تسجيل الصنف نفسه المثيل نفسه. يمكن للفهرس أن يحتفظ بعناوين مشتركة بين الطلبات. احتفظ بالبيانات الخاصة بالطلب في [سياق الطلب](/ar/web/context).

## قراءة خطأ في التوصيل {#read-a-wiring-error}

يتحقق chō من كل تصريح عند إنشاء التطبيق، قبل وجود أي مثيل. لترى كيف يبدو الخطأ، احذف المزوّد من الوحدة في `app.ts`:

```ts
@Module({ controllers: [Books] })
export class Library {}
```

شغّل `check.ts` مرة أخرى. ترفض `createApp()` الآن، وتبلّغ بيئة التشغيل عن الخطأ غير الملتقط. على Deno يكون السطر الأول:

```text
error: Uncaught (in promise) ChoError: Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.
```

يطبع Node.js و Bun رسالة `ChoError` نفسها، يتبعها تتبّع المكدّس (stack trace). اقرأ الرسالة من اليسار إلى اليمين:

| الجزء | المعنى |
| --- | --- |
| `Cannot resolve Catalog` | الرمز الذي لا يزوّده شيء. الرمز المنشأ بـ `token("branch")` يظهر هنا بالصيغة `InjectionToken(branch)`. |
| `(argument #0) of Books` | المستهلك، والموضع في قائمة تبعياته. يبدأ عدّ المواضع من الصفر. |
| `in module Library` | الوحدة التي تصرّح بالمستهلك. يبحث chō عن الرمز في هذه الوحدة وفي ما تصدّره الوحدات التي تستوردها، ولا يبحث في أي مكان آخر. |
| `Provide it there or import a module that exports it.` | الحلّان: أضف `Catalog` إلى `providers` في `Library`، أو استورد وحدة تدرجه في `exports`. |

كل تبعية مطلوبة، ولذلك يوقف غياب إحداها التطبيق دائمًا عند بدء التشغيل. هذه هي أخطاء التوصيل التي يواجهها تطبيق جديد أولًا. الرسائل هي التي يطبعها chō لمثال الفهرس:

| الخطأ | رمز الخطأ | الرسالة |
| --- | --- | --- |
| تبعية لا يزوّدها شيء | `CHO_CORE_UNRESOLVED_DEPENDENCY` | `Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.` |
| صنف في `providers` من دون `@Injectable` | `CHO_CORE_NOT_INJECTABLE` | `Class Catalog is not injectable. Did you forget @Injectable?` |
| متحكّم مدرج في `providers` | `CHO_CORE_MISPLACED_PROVIDER` | `Class Books is a controller: declare it in "controllers", not in "providers".` |
| رمز مدرج مرتين في وحدة واحدة | `CHO_CORE_DUPLICATE_TOKEN` | `Catalog is declared more than once in module Library (as a provider and as a provider). Declare each token once.` |
| مزوّدان يحتاج كل منهما إلى الآخر | `CHO_CORE_CIRCULAR_DEPENDENCY` | `Circular dependency detected in module Library: Catalog → InjectionToken(loans) → Loans → Catalog` |

كل خطأ يرفعه chō هو `ChoError` له `code` ثابت. الرسالة موجّهة إلى البشر وقد تُعاد صياغتها في إصدار لاحق، ولذلك فإن الشيفرة التي تتفاعل مع خطأ تتحقق من رمزه باستخدام `isChoError`:

```ts
import { isChoError } from "@chojs/web";
import { createApp } from "./app.ts";

try {
  await createApp();
} catch (error) {
  if (isChoError(error, "CHO_CORE_UNRESOLVED_DEPENDENCY")) {
    console.error("Wiring:", error.message);
  } else {
    throw error;
  }
}
```

ما دام المزوّد محذوفًا، يطبع هذا `Wiring:` متبوعًا بالرسالة أعلاه. أعد `providers: [Catalog]` قبل المتابعة. تسرد صفحة [تشخيص إخفاق في التطبيق](/ar/reference/errors) رموز الأخطاء بحسب الحزمة.

## اختيار الخطوة التالية {#choose-the-next-step}

| المتطلّب | الآلية |
| --- | --- |
| حقن سلسلة نصية أو واجهة أو عميل يُنشأ بشكل غير متزامن | [تزويد القيم بالرموز والمصانع](/ar/di/providers) |
| تزويد قيمة ثابتة أو اختيار تنفيذ أو إنشاء اسم بديل لخدمة موجودة | [تزويد قيمة أو صنف أو اسم بديل أو مصنع](/ar/di/recipes/bindings) |
| إنشاء كائن جديد لكل عملية أو مشاركته ضمن طلب واحد | [مشاركة مثيل أو إنشاء مثيل لكل عملية](/ar/di/recipes/lifetimes) |
| استخدام فهرس واحد في عدة وحدات | [شارك المزوّدات بين الوحدات](/ar/di/modules) |
| تحرير عميل أو استبداله أثناء اختبار | [تهيئة التبعيات وتحريرها](/ar/di/lifecycle) |
| مشاركة المثيلات بين معالجات HTTP ومعالجات الرسائل | [شارك مخزنًا بين HTTP والرسائل](/ar/message/with-web) |
