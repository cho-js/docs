---
description: "وصفات لخدمة مشتركة، وكائن جديد عند كل استدعاء، وكائن واحد لكل طلب HTTP، مع فحص يعمل على ثلاث بيئات تشغيل."
---

# مشاركة مثيل أو إنشاء مثيل لكل عملية

يخزّن كل حاقن مؤقتًا قيمة واحدة لكل تصريح مزوّد. لمشاركة كائن، سجّل صنفه أو مصنعًا (factory) يعيد الكائن. لإنشاء كائن لكل عملية، سجّل مصنعًا يعيد دالة إنشاء.

| العمر المطلوب | ما الذي تسجّله | أين يُنشأ الكائن |
| --- | --- | --- |
| خدمة مشتركة (singleton) | صنف الخدمة أو مصنع يعيد مثيلها | مرة واحدة عندما يحلّ chō التصريح |
| كائن جديد عند الطلب (transient) | دالة تنشئ الكائن | في كل مرة يستدعي فيها المستهلك الدالة المحقونة |
| مشترك ضمن طلب HTTP واحد | دالة الإنشاء نفسها مع برمجية وسيطة (middleware) للمسار | مرة واحدة في البرمجية الوسيطة للطلب المطابق |

## مشاركة خدمة واحدة بين الميزات {#share-one-service-across-features}

سجّل الخدمة في وحدة واحدة مالكة، وصدّر رمزها (token)، واستورد تلك الوحدة حيثما احتجت إليها. يتشارك المستهلكون المثيل المخزّن مؤقتًا للتصريح المالك. التصريح بالصنف مرة أخرى في وحدة ثانية ينشئ مثيلًا آخر. تعرض صفحة [شارك المزوّدات بين الوحدات](/ar/di/modules) التسجيل الكامل.

## إنشاء كائن جديد عند الطلب {#create-a-fresh-object-on-demand}

يعرّف الرمز `NEW_SLIP` دالة تنشئ قسيمة إعارة. يتلقى المستهلك الدالة مرة واحدة ويستدعيها عند بداية كل معاملة.

<<< @/examples/di/slips.ts#creator

تعمل الدالة الخارجية مرة واحدة لتصريح المزوّد. وتعمل الدالة الداخلية في كل مرة يستدعي فيها مستهلك `newSlip()`. ينتج استدعاءان قسيمتين مختلفتين، حتى في الطلب نفسه. للكائنات التي تملك موارد، على المستدعي أن يرتّب التنظيف أيضًا. يتتبّع chō نتيجة المزوّد، وهي هنا دالة الإنشاء.

## مشاركة الكائن ضمن طلب HTTP واحد {#share-the-object-for-one-http-request}

استدعِ دالة الإنشاء في البرمجية الوسيطة وخزّن القسيمة في `ctx.state`. يقرأ المتحكّم تلك القسيمة نفسها. يتطابق الجسم والترويسة `X-Slip-Id`، حتى عندما تتداخل الطلبات.

<<< @/examples/di/slips.ts#request

سجّل `slipProvider` و`OpenSlip` تحت `providers` و`Checkout` تحت `controllers`. يعرّف `Symbol` المدخلة في خريطة حالة الطلب. `NEW_SLIP` هو رمز حقن التبعيات لدالة الإنشاء المشتركة. لمستهلك رسائل، طبّق النمط نفسه على سياق التسليم لمشاركة قيمة أثناء تسليم واحد. [اقرأ التسليم وعالجه](/ar/message/handlers)

::: details ملف app.ts الكامل
<<< @/examples/di/slips.ts
:::

لتجربته، احفظ المثال الكامل باسم `app.ts` في [مشروع ثُبّت فيه `@chojs/web`](/ar/guide/getting-started). احفظ ما يلي بجانبه باسم `check.ts`.

```ts
import assert from "node:assert/strict";
import { createApp } from "./app.ts";

const app = await createApp();
try {
  async function readSlip() {
    const response = await app.handler(new Request("http://library.test/slip"));
    assert.equal(response.status, 200);
    const { id } = await response.json();
    assert.equal(id, response.headers.get("X-Slip-Id"));
    return id;
  }
  const [first, second] = await Promise.all([readSlip(), readSlip()]);
  assert.notEqual(first, second);
  console.log("two requests, two slips");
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

يطبع `two requests, two slips`. لا تطبع التأكيدات شيئًا عندما تنجح. إذا فشل أحدها، ينتهي التشغيل بخطأ `AssertionError` قبل ذلك السطر. على Deno، يسمح الخيار (flag) `--allow-env` لـ chō بقراءة متغيّرَي التصحيح `CHO_DEBUG` و`CHO_DEBUGLOG`. من دون هذا الخيار، يتوقف Deno ويطلب الإذن.

يتداخل الطلبان، وتحمل كل استجابة معرّف قسيمتها في الجسم وفي الترويسة معًا. أنشأت البرمجية الوسيطة قسيمة واحدة لكل طلب، وقرأ المتحكّم تلك القسيمة نفسها من حالة الطلب.
