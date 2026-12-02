---
description: "أعطِ وحدة مكتبة إعداداتها باستخدام configure، وشارك الوحدة المُعدّة بين المستهلكين، واعرف ما لا يغيّره configure."
---

# أعدّ وحدة مكتبة لتطبيق

استخدم [`configure`](/api/core#symbol-configure) لتوفير إعدادات خاصة بالتطبيق لوحدة. في هذا المثال، تسجّل `LabelsModule` طابعة واسم فرع افتراضيًّا. يستبدل التطبيق الفرع ويعيد استخدام صنف الطابعة.

## انشر قيمة افتراضية {#publish-a-default}

في [مشروع ثُبِّت فيه `@chojs/web`](/ar/guide/getting-started)، احفظ هذا الملف باسم `labels.ts`. هذا جانب المكتبة.

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

export const BRANCH = token<string>("branch");

@Injectable([BRANCH])
export class Labels {
  constructor(readonly branch: string) {}
  print(title: string) {
    return "[" + this.branch + "] " + title;
  }
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Labels],
  exports: [Labels],
})
export class LabelsModule {}
```

تصدّر الوحدة الطابعة. تبقى إعداداتها خاصة بنطاق حاقن الوحدة، مع أن ملف TypeScript يصدّر الرمز (token) ليتمكن المستدعون من إعداده.

## وفّر الفرع واستخدم الطابعة {#supply-the-branch-and-use-the-printer}

احفظ التطبيق بجانبه باسم `main.ts`.

```ts
import { ChoWeb, configure, Controller, Get, Module, provider } from "@chojs/web";
import { BRANCH, Labels, LabelsModule } from "./labels.ts";

export const EastLabels = configure(LabelsModule, {
  name: "EastLabels",
  providers: [provider({ provide: BRANCH, factory: () => "east" })],
});

@Controller({ dependencies: [Labels] })
class Desk {
  constructor(readonly labels: Labels) {}

  @Get("label")
  label() {
    return this.labels.print("Odyssey");
  }
}

@Module({ imports: [EastLabels], controllers: [Desk] })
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
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

يطبع `[east] Odyssey`. مع `imports: [LabelsModule]` بدلًا من `EastLabels`، يطبع `[central] Odyssey`. في Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG`. دون هذا الخيار (flag)، يتوقف Deno ويطلب الإذن.

يطابق البديل المزوّد الأصلي عبر الرمز. يرث الصنف المُعدّ متحكّمات الوحدة وتصديراتها وبرمجياتها الوسيطة (middleware) وخياراتها. إذا احتاجت دالة المصنع البديلة إلى خدمة إعدادات، فأدرج وحدتها في `imports` في استدعاء `configure` نفسه واذكر رمز الخدمة في `deps` الخاص بالمزوّد. يجب أن تصدّر الوحدة المستوردة ذلك الرمز.

## قرّر أي المستهلكين يتشاركون النسخة {#decide-which-consumers-share-the-instance}

استورد الثابت `EastLabels` نفسه حيثما ينبغي أن يتشارك المستهلكون الطابعة. كل استدعاء لـ `configure` ينشئ وحدة مستقلة لها مزوّداتها الخاصة. الوحدة التي تستورد `LabelsModule` الأصلية تبقى تتلقى الفرع المركزي. أعطِ الإعدادات المختلفة أسماء ذات معنى حتى تحدّد تشخيصات التبعيات الإعداد المعنيّ.

لاختبار يستبدل مزوّدًا في كامل مخطط التطبيق، مرّر `overrides` عند إنشاء التطبيق. ولإعداد الإنتاج الذي يخصّ وحدة واحدة، استورد الوحدة المُعدّة في موضع استخدامها. [تهيئة التبعيات وتحريرها](/ar/di/lifecycle) · [واجهة API للإعداد](/api/core#symbol-configure)

## ما لا يفعله configure {#what-configure-does-not-do}

- **يأخذ `imports` و`providers` و`name`، ولا شيء غيرها.** المتحكّمات والتصديرات والخيارات مثل `route` تبقى كما تصرّح بها الوحدة. أي مفتاح آخر لا يُصرَّف، وفي وقت التشغيل يرمي `CHO_CORE_UNKNOWN_OPTION`: `configure(): unknown option "controllers". Known options: imports, name, providers`.
- **لا يغيّر الوحدة الأصلية.** النتيجة وحدة جديدة توسّعها. الوحدة التي تستورد الأصلية لا تحصل على المزوّدات المُعدّة.
- **الوحدة الأصلية والوحدة المُعدّة لا تجتمعان في مستورِد واحد.** مع `imports: [LabelsModule, EastLabels]`، تصدّر الاثنتان طابعتين مختلفتين تحت رمز واحد، ويفشل حقن `Labels` عند بدء التشغيل مع `CHO_CORE_AMBIGUOUS_TOKEN`:

  ```text
  Labels is ambiguous in module Library: LabelsModule, EastLabels export different instances of it. Provide Labels in Library to choose which one to use.
  ```

  احفظ نتيجة `configure` في ثابت مصدَّر واحد واستورد ذلك الثابت في كل مكان.

## اطلب إعدادًا بدل إعطائه قيمة افتراضية {#require-a-setting-instead-of-defaulting-it}

تأتي `LabelsModule` بفرع افتراضي. وحدة المكتبة التي ليست لها قيمة افتراضية معقولة تصرّح بعنصر نائب: مزوّد ترمي دالة مصنعه خطأ، برسالة تقول ما يجب توفيره. يستبدل `configure` العنصر النائب، فلا يعمل أبدًا في تطبيق أعدّ الوحدة.

```ts
provider({
  provide: BRANCH,
  factory: (): string => {
    throw new Error("Give BRANCH to LabelsModule with configure()");
  },
}),
```

التطبيق الذي يستورد الوحدة دون إعدادها لا يبدأ. يُرفض إنشاؤه مع `CHO_CORE_CREATE_FAILED` والرسالة `Failed to create InjectionToken(branch) in module LabelsModule`. الخطأ الذي رمته دالة المصنع هو `cause` الخاص به.
