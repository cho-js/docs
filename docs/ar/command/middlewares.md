---
description: "طبّق @Middlewares على أمر أو متحكّم أو وحدة، وتتبّع ترتيب تشغيلها، وأوقف التشغيل أو غيّره برمز خروج."
---

# أحِط استدعاء الأمر ببرمجيات وسيطة

استخدم البرمجية الوسيطة (middleware) للأوامر من أجل سلوك تشترك فيه عدة إجراءات، مثل قياس الوقت أو فحص ملف تعريف أو فتح سياق خاص بالعملية. يحصل كل استدعاء على خريطة `state` جديدة، حتى عندما يعيد التطبيق استخدام نسخة المتحكّم نفسها.

البرمجية الوسيطة دالة `(ctx, next)`. وهي تحيط ببقية السلسلة: البرمجيات الوسيطة التالية، ثم الأمر.

```ts
import type { ChoCommandMiddlewareFn } from "@chojs/command";

const report: ChoCommandMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const code = await next();
  console.error(ctx.command, code, Math.round(performance.now() - start) + "ms");
  return code;
};
```

## طبّقها {#apply-it}

احفظ الملف باسم `middlewares.ts` في مشروع ثُبِّت فيه `@chojs/command` (أمر التثبيت موجود في [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start)). يطبّق الملف `report` وأربع برمجيات وسيطة أخرى باستخدام [`@Middlewares`](/api/command#symbol-Middlewares)، على وحدة ومتحكّم وتابعين.

<<< @/examples/command/middlewares.ts

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts label "The Odyssey"
```

```sh [Node.js]
npx tsx middlewares.ts label "The Odyssey"
```

```sh [Bun]
bun run middlewares.ts label "The Odyssey"
```

:::

```text
> module
> controller
> method
[classics] The Odyssey
< method 0
< controller 0
< module 0
```

الأسطر التي فيها `>` و`<` تذهب إلى stderr، والملصق إلى stdout. في Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG` دون أن يتوقف Deno ليسأل.

## اختر أين تعمل {#choose-where-it-runs}

ألحق `@Middlewares(...)` بأمر من أجل عملية واحدة، أو بمتحكّم من أجل إجراءاته، أو بالوحدة المصرِّحة من أجل متحكّماتها. ترتيب الدخول هو الوحدة، ثم المتحكّم، ثم التابع، ثم الأمر، وعدة برمجيات وسيطة في مزخرف (decorator) واحد تعمل بترتيب كتابتها. بعد `await next()`، تُستأنف البرمجيات الوسيطة بالترتيب المعاكس، كما يُظهر التتبّع أعلاه.

البرمجيات الوسيطة تنتمي إلى أوامرها. الأمر `list` في المتحكّم نفسه وله برمجية وسيطة خاصة بتابعه، هي `report`:

```console
$ deno run --allow-env middlewares.ts list
> module
> controller
The Odyssey
list 0 0ms
< controller 0
< module 0
```

يختلف الوقت من تشغيل إلى آخر. لم تعمل البرمجيات الوسيطة الخاصة بـ `label`. ولا تعمل أي برمجية وسيطة مع `--help` أو `--version` أو إجراء غير معروف: يجيب التطبيق عن هذه بنفسه، قبل السلسلة.

## أنهِ التشغيل، أو غيّر رمز خروجه {#end-a-run-or-change-its-exit-code}

ما تعيده البرمجية الوسيطة يحدّد مصير التشغيل:

| البرمجية الوسيطة | الأثر |
| --- | --- |
| تعيد عددًا صحيحًا غير سالب دون استدعاء `next()` | لا يعمل الأمر. العدد الصحيح هو رمز الخروج |
| تستدعي `next()` ولا تعيد شيئًا | يُمرَّر رمز خروج بقية السلسلة. `await next();` وحدها تكفي |
| تستدعي `next()` وتعيد عددًا صحيحًا غير سالب | يحلّ العدد الصحيح محلّ رمز الخروج |

`requireTitle` هي الحالة الأولى. تطبع رسالة تشخيص وتعيد `2` قبل أن يعمل الأمر. تُستأنف البرمجيات الوسيطة الخارجية مع ذلك، بهذا الرمز:

```console
$ deno run --allow-env middlewares.ts label
> module
> controller
> method
label: supply a title
< method 2
< controller 2
< module 2
$ echo $?
2
```

`strict` هي الحالة الثالثة. ينجح `label` ويترك تحذيرًا في `ctx.state` عند عنوان أطول من 20 حرفًا، وتحوّل `strict` ذلك النجاح إلى `4`:

```console
$ deno run --allow-env middlewares.ts label "The Left Hand of Darkness"
> module
> controller
> method
[classics] The Left Hand of Darkness
< method 4
< controller 4
< module 4
```

أي استخدام آخر لـ `next()` أو للقيمة المعادة يجعل التشغيل يفشل. يذهب الخطأ إلى معالج أخطاء الأمر، أو يُطبع بالصيغة `Error: <message>` مع الحالة `1`:

| البرمجية الوسيطة | الرمز | الرسالة |
| --- | --- | --- |
| تستدعي `next()` مرتين | `CHO_CORE_NEXT_CALLED_TWICE` | `middleware <name>: next() called more than once` |
| لا تعيد شيئًا دون استدعاء `next()` | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` | `middleware <name> returned no exit code: return an exit code or call next()` |
| تعيد شيئًا ليس رمز خروج | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` | `middleware <name> must return an exit code or nothing, got <typeof>` |

## احقن تبعية {#inject-a-dependency}

استخدم صنفًا قابلًا للحقن له تابع `handle(ctx, next)` عندما يحتاج الفحص إلى إعداد أو خدمة. `FindShelf` أعلاه يعتمد على `Shelves`. سجّل الصنف كمزوّد مرئي في الوحدة التي تصرّح بالمتحكّم، ومرّر الصنف إلى `@Middlewares`. تنشئه السلسلة في أول مرة يعمل فيها أمر ينطبق عليه، وتحتفظ به. مخرجات المساعدة والإصدار تتجاوز السلسلة كليًّا، فلا تنشئ شيئًا.

الصنف الذي لا تستطيع الوحدة حقنه خطأ في الربط، يبلّغ عنه `ChoCommand.create` لا التشغيل الأول: `CHO_COMMAND_NOT_VISIBLE` عندما لا يوفّره أي مزوّد أو استيراد، و`CHO_COMMAND_AMBIGUOUS_CLASS` عندما يصدّره استيرادان، و`CHO_CORE_INVALID_MIDDLEWARE` لصنف ليس له تابع `handle`.

للاستثناءات في برمجية وسيطة، انظر [الإبلاغ عن الإخفاقات ورموز الخروج](/ar/command/errors). الخطأ الذي ترميه برمجية وسيطة يذهب إلى `@Catch` أو `onError` نفسه الذي يذهب إليه خطأ أمرها.

## جرّب: أبقِ حالة التشغيل الواحد محلية {#try-it-keep-one-run-s-state-local}

`ctx.state` ينتمي إلى تشغيل واحد، والمتحكّم ينتمي إلى التطبيق. الاختبار أدناه يشغّل أمرًا واحدًا مرتين في تطبيق واحد. تعدّ البرمجية الوسيطة زياراتها في الحالة، ويعدّ المتحكّم مرات تشغيله في حقل. احفظ الملف باسم `state_test.ts`:

<<< @/examples/command/state_test.ts

::: code-group

```sh [Deno]
deno test state_test.ts
```

```sh [Node.js]
npx tsx --test state_test.ts
```

```sh [Bun]
bun test state_test.ts
```

:::

ينجح الاختبار: يعيد التشغيل الثاني `21`، لا `22`. تذكّر المتحكّم التشغيل الأول، ولم تتذكّره الحالة. ضع ما ينتمي إلى تشغيل في `ctx.state`، وما ينتمي إلى التطبيق في مزوّد.
