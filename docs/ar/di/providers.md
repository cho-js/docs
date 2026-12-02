---
description: "زوّد الحاقن بسلسلة نصية أو تنفيذ لواجهة أو قيمة تُبنى بشكل غير متزامن، باستخدام رمز ذي نوع ومزوّد مصنع."
---

# تزويد القيم بالرموز والمصانع

يصرّح **المزوّد** بالطريقة التي يحصل بها الحاقن على قيمة لرمز (token). سجّل صنفًا مباشرةً لاستخدامه رمزًا ودالةً بانيةً معًا. استخدم `provider({ provide, deps, factory })` لتزويد قيمة من مصنع (factory). استدعاء `provider()` ينشئ التصريح. يستدعي الحاقن المصنع عندما يحلّ ذلك التصريح.

استخدم رمزًا ذا نوع لقيم مثل سلاسل الإعدادات النصية، أو تنفيذات الواجهات، أو عميلين من الصنف نفسه لكلٍّ منهما إعداده. صدّر كائن الرمز نفسه وأعد استخدامه. ينتج استدعاءان لـ `token()` مفتاحين مختلفين، حتى لو تطابق الوصفان.

## بناء مزوّد من تبعيات {#build-a-provider-from-dependencies}

في [مشروع ثُبّت فيه `@chojs/web`](/ar/guide/getting-started)، احفظ هذا الملف باسم `labels.ts`.

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("library branch");
const LABEL_PREFIX = token<string>("label prefix");

@Injectable([LABEL_PREFIX])
class Printer {
  constructor(readonly prefix: string) {}
  label(title: string) {
    return this.prefix + " " + title;
  }
}

@Module({
  providers: [
    provider({ provide: BRANCH, factory: () => "central" }),
    provider({
      provide: LABEL_PREFIX,
      deps: [BRANCH],
      factory: (branch) => "[" + branch.toUpperCase() + "]",
    }),
    Printer,
  ],
  exports: [Printer],
})
export class LabelsModule {}

@Controller({ dependencies: [Printer] })
class Desk {
  constructor(readonly printer: Printer) {}

  @Get("label")
  label() {
    return this.printer.label("The Odyssey");
  }
}

@Module({ imports: [LabelsModule], controllers: [Desk] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/label"));
  console.log(await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env labels.ts
```

```sh [Node.js]
npx tsx labels.ts
```

```sh [Bun]
bun run labels.ts
```

:::

يطبع `[CENTRAL] The Odyssey`. على Deno، يسمح الخيار (flag) `--allow-env` لـ chō بقراءة متغيّرَي التصحيح `CHO_DEBUG` و`CHO_DEBUGLOG`. من دون هذا الخيار، يتوقف Deno ويطلب الإذن.

1. `provide: BRANCH` يربط رمز الفرع بمصنع يعيد `"central"`. لا يحتاج هذا المصنع إلى تبعيات، ولذلك يحذف التصريح `deps`.
2. `provide: LABEL_PREFIX` يصرّح بربط ثانٍ. يخبر `deps: [BRANCH]` الحاقن بأن يحلّ الفرع ويمرّر تلك السلسلة النصية وسيطًا أول إلى المصنع. النتيجة هي `"[CENTRAL]"`.
3. `Printer` في قائمة `providers` الخاصة بالوحدة يسجّل الصنف تحت رمزه الخاص. يصرّح `@Injectable([LABEL_PREFIX])` بوسيط دالته البانية. يستخدم المثيل الناتج البادئة في كل مرة يُنفَّذ فيها تابعه `label(title)`.
4. يتلقى `Desk` الطابعة عبر `dependencies: [Printer]`. تستورد وحدته `LabelsModule`، التي تصدّر الطابعة وتُبقي الرمزين خاصّين بها.

يمكن للمصنع أيضًا أن يعيد وعدًا (promise). ينتظر الحاقن القيمة المحلولة قبل تمريرها إلى مصنع أو دالة بانية يعتمدان عليها.

## مطابقة التصريح مع المستهلك {#match-the-declaration-to-the-consumer}

| المستهلك | أين تصرّح بمدخلاته | ما الذي يتلقى القيم |
| --- | --- | --- |
| صنف مزوّد | `@Injectable([A, B])` | الدالة البانية |
| متحكّم أو وحدة | `dependencies: [A, B]` في خيارات المزخرف (decorator) | الدالة البانية |
| مزوّد مصنع | `deps: [A, B]` في `provider({...})` | دالة المصنع |

إذا كان للدالة البانية ثلاثة معاملات، فأدرج الرموز الثلاثة كلها بالترتيب نفسه. يستطيع TypeScript اكتشاف الأنواع غير المتوافقة. لرمزَي سلسلة نصية نوع القيمة نفسه، ولذلك يبقى ترتيبهما النسبي بحاجة إلى مراجعة. استخدم الرموز ذات النوع لاستنتاج نوع القيمة. تصلح قيم symbol أيضًا مفاتيح في وقت التشغيل.

لاستبدال أحد هذه التصريحات في اختبار، مرّر مزوّدًا يحمل رمز `provide` الأصلي في [`overrides`](/ar/di/lifecycle#overrides-for-tests).

يسمّي NestJS و Angular أشكال المزوّد `useValue` و`useClass` و`useExisting` و`useFactory`، ويطلقان على عدة مزوّدات تحت رمز واحد اسم المزوّد المتعدد (multi-provider). في chō شكل واحد هو `factory`. تعرض صفحة [تزويد قيمة أو صنف أو اسم بديل أو مصنع](/ar/di/recipes/bindings) مقابل كل واحد منها.

## قواعد الرموز والتبعيات {#rules-of-tokens-and-dependencies}

- **السلسلة النصية ليست رمزًا.** قد تختار حزمتان السلسلة نفسها. الرمز صنف، أو قيمة منشأة بـ `token<T>()`، أو symbol. لا يقبل المترجم (compiler) `@Injectable(["branch"])`، وفي وقت التشغيل يرمي المزخرف `CHO_CORE_INVALID_OPTION` مع الرسالة `all dependencies must be classes, symbols or injection tokens: "branch"`.
- **كل تبعية مطلوبة.** لا توجد تبعية اختيارية. الرمز الذي لا يزوّده شيء يوقف التطبيق عند بدء التشغيل بالخطأ [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/ar/di/overview#read-a-wiring-error). للقيمة التي قد تغيب، زوّد قيمة افتراضية.
- **اكتب القائمة داخل المزخرف.** يتحقق المترجم من الدالة البانية مقابل قائمة مكتوبة بالصيغة `@Injectable([A, B])` أو `dependencies: [A, B]`، ولذلك لا يقبل ترتيبًا خاطئًا لنوعين مختلفين. أما القائمة المحفوظة في متغيّر، كما في `const deps = [B, A]` و`@Injectable(deps)`، فلا يُتحقَّق منها.
- **قيمة واحدة لكل تصريح.** يستدعي الحاقن المصنع أو الدالة البانية مرة واحدة ويعطي القيمة نفسها لكل مستهلك. تبيّن صفحة [مشاركة مثيل أو إنشاء مثيل لكل عملية](/ar/di/recipes/lifetimes) كيف تحصل على كائن جديد.

## جرّب: قراءة الفرع من البيئة {#try-it-read-the-branch-from-the-environment}

لا يتغيّر المستهلكون عندما يتغيّر المزوّد. أضف `env` إلى الاستيراد من `@chojs/web` في `labels.ts`، وضع مكان المزوّد الأول مزوّدًا يقرأ إعدادًا من إعدادات النشر:

```ts
provider({ provide: BRANCH, factory: () => env("BRANCH") ?? "central" }),
```

::: code-group

```sh [Deno]
BRANCH=east deno run --allow-env labels.ts
```

```sh [Node.js]
BRANCH=east npx tsx labels.ts
```

```sh [Bun]
BRANCH=east bun run labels.ts
```

:::

يطبع `[EAST] The Odyssey`، ويطبع `[CENTRAL] The Odyssey` مجددًا من دون المتغيّر. إذا تطلّب الحصول على إعداد عمليات إدخال وإخراج (I/O)، فأعد وعدًا من المصنع. يتلقى المستهلكون القيمة المحلولة.
