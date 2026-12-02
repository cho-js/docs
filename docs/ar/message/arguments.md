---
description: "صرّح بما يستقبله معالج الرسائل باستخدام @Args، وتحقق منه بمخطط، وقرّر ما تفعله الرسالة غير الصالحة."
---

# قراءة وسائط الرسائل والتحقق منها

استخدم [`@Args`](/api/message#symbol-Args) حين يحتاج المعالج إلى حقول محددة من التسليم. في إشعار شحنة، يمكن أن يحمل الجسم رقم ISBN، وأن يحدد المفتاح النسخة، وأن تسمّي ترويسة الفرع. المشترك التالي يزيل الفراغات من رقم ISBN ويرفض الشحنة غير الصالحة قبل أن يعمل تابع المخزون.

احفظ الملف باسم `arguments.ts` في مشروع فيه `@chojs/message`، مثل مشروع [البداية السريعة](/ar/message/quick-start). الملف كامل: يصرّح بالمشترك ويسلّم إليه شحنتين.

<<< @/examples/message/arguments.ts

1. `Value("isbn", isbn)` يختار خاصية JSON. `isbn` الأولى هي اسم الحقل، والثانية هي المحلّل الذي يزيل الفراغات من سلسلة نصية صالحة.
2. `Key()` و`Header("branch")` يملآن المعاملين الثاني والثالث. كل منهما قد يعطي `undefined` إذا أغفله المنتِج.
3. `@Middlewares(validate())` يفعّل المحلّل على هذا المتحكّم. رقم ISBN العددي في الاستدعاء الثاني يفشل قبل أن يعمل `receive`.
4. `isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` يفحص سبب ذلك الرفض. حالات الفشل الأخرى تنتقل إلى المستدعي.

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

التسليم الصالح يطبع السطر الأول، والتسليم الثاني يطبع رمز رفضه. على Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح دون طلب إذن.

```text
9780140268867 copy-17 central
CHO_MESSAGE_INVALID_MESSAGE
```

| القارئ من `@chojs/message` | القيمة الممرَّرة إلى التابع |
| --- | --- |
| `Value()` أو `Value("isbn")` | جسم JSON بعد فك ترميزه أو خاصية واحدة منه. الجسم الفارغ يعطي `undefined` |
| `Key()` | المفتاح النصي، أو `undefined` |
| `Header()` أو `Header("branch")` | كل الترويسات أو الترويسة المسمّاة بعينها. الترويسة المسمّاة المفقودة تعطي `undefined` |
| قارئ مخصص مثل `ctx => ctx.text()` | القيمة المُعادة، بعد انتظارها إن كانت غير متزامنة. استخدم `ctx.value` للبيانات الثنائية |

اسرد القرّاء بترتيب المعاملات. يمكن للتابع أيضًا أن يأخذ [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) معاملًا أخيرًا. الاشتراك بموضوع نصي دون `@Args` يستقبل السياق فقط. يعمل القرّاء بعد البرمجيات الوسيطة (middleware)، قبل التابع مباشرة. يفحص المصرّف كل معامل مقابل قارئه: التابع الذي ينتظر نوعًا آخر أو ترتيبًا آخر لا يُصرَّف.

## كتابة قارئ خاص بك {#write-a-reader-of-your-own}

القارئ هو أي دالة تأخذ السياق. في `arguments.ts`، استورد النوع `ChoMessageContext` من `@chojs/message`، وصرّح بـ `Branch` فوق المتحكّم واستخدمه مكان `Header("branch")`. يصبح المعامل الثالث `string` عاديًا.

```ts
const Branch = (ctx: ChoMessageContext) => ctx.headers.branch ?? "central";

// in Inventory:
@Args(Value("isbn", isbn), Key(), Branch)
receive(isbn: string, copy: string | undefined, branch: string) {
  console.log(isbn, copy, branch);
}
```

يبقى خرج التشغيل كما هو، والتسليم الذي ليس فيه ترويسة `branch` يطبع الآن `central` حيث كان يطبع `undefined`. القارئ الخاص بك لا يأخذ مدقّقًا ولا يوصف في [مستند AsyncAPI](/ar/message/asyncapi). وهو الطريقة لتمرير ما خزّنته برمجية وسيطة في `ctx.state`.

## تحديد ما يفعله الإدخال غير الصالح {#decide-what-invalid-input-does}

استخدم [مدقّق Standard Schema أو مدقّقًا مبنيًّا على parse](/ar/guide/standard-schema). خطّاف الإدخال غير الصالح يستقبل مشكلات موحّدة الصيغة. الاستثناء الذي ترميه دالة التحقق في Standard Schema يتبع سياسة أخطاء التسليم العادية.

مرّر المدقّق وسيطًا أخيرًا إلى قارئ مدمج. يمكنه أن يحلّل القيمة أو يحوّلها أو يفحصها بشكل غير متزامن. [`validate()`](/api/message#symbol-validate) يفعّل المدقّقات على التابع أو المتحكّم أو وحدة الميزة المصرِّحة. حين ينطبق أكثر من واحد، الأقرب هو الذي يحدد السياسة.

مع `validate()` على المسار، الحقل غير الصالح أو JSON المشوّه الذي يقرؤه [`Value`](/api/message#symbol-Value) يُفشل التسليم بـ [`CHO_MESSAGE_INVALID_MESSAGE`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE). يمكن لـ [`@Catch`](/api/message#symbol-Catch) المختار أن يعالج الخطأ. إذا بقي فاشلًا، يتجاوز Kafka وJetStream إعادة المحاولة العادية ويطبّقان سياسة الرسائل الميتة (dead letter). طلب Core NATS يتلقى ردّ خدمة افتراضيًا `400 Bad Request`.

دون `validate()` على المسار، لا ينطبق شيء من هذا. لا تعمل المدقّقات ويستقبل المعالج نتائج القرّاء الخام. JSON المشوّه يكون عندئذ `SyntaxError` العادي من `JSON.parse`، ويعيد وسيط الرسائل محاولته مثل أي فشل آخر. سجل التنقيح `cho:message` يسمّي عند إنشاء التطبيق كل معالج له مدقّق وليس عليه `validate()`.

لتجاوز حدث مشوّه عمدًا، قدّم دالة `onInvalid` إلى برمجية التحقق الوسيطة. في `arguments.ts` تحلّ محل `validate()` داخل `@Middlewares(...)`.

```ts
validate({
  onInvalid: ({ source, key, issues }, ctx) => {
    console.warn(ctx.topic, source, key, issues);
    return true;
  },
});
```

إعادة `true` تسوّي التسليم دون ردّ. إعادة `false` أو `undefined` تُبقي الفشل. أي قيمة أخرى قابلة للترميز تقدّم ردًّا احتياطيًا. في [قرّر هل يُسوّى التسليم الفاشل](/ar/message/error-handling) النتائج الثلاث نفسها لـ `@Catch`.

## جرّب: أزل التحقق {#try-it-remove-the-validation}

احذف السطر `@Middlewares(validate())` من `arguments.ts` وشغّله مرة أخرى. يصل التسليمان الآن إلى `receive` بما أرسله المنتِج: رقم ISBN يحتفظ بفراغاته، والعدد `17` يصل حيث يصرّح التابع بـ `string`، ولا يُرفض أي تسليم.

```text
 9780140268867  copy-17 central
17 undefined undefined
```

أنواع المعاملات ما زالت تأتي من المدقّقات، ولذلك لا تصحّ إلا لمعالج يغطيه `validate()`.
