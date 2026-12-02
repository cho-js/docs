---
description: "ما يعيده @Catch و onError لتسوية تسليم رسالة فاشل أو تركه فاشلًا، وما يفعله كل محوّل لوسيط الرسائل بعد ذلك."
---

# قرّر هل يُسوّى التسليم الفاشل

المعالج الذي يرمي خطأ ينتج تسليمًا مرفوضًا، ما لم يقم معالج الأخطاء المختار بتسويته صراحةً. يؤثر هذا القرار في ما يجوز لمحوّل وسيط الرسائل أن يقرّ باستلامه.

## ما يلاحظه المستدعي {#what-the-caller-observes}

| النتيجة | `app.handle` أو `route.handle` | ما يستطيع محوّل وسيط الرسائل فعله |
| --- | --- | --- |
| يكتمل الاشتراك بشكل طبيعي | يُحلّ بـ[الردّ المرمّز](/ar/message/replies)، أو بـ `undefined` عند غياب الردّ | يمرّر الردّ إن كان مدعومًا، ثم يقرّ بالاستلام |
| `@Catch` يعيد `true` | يُحلّ بـ `undefined` | يقرّ بالاستلام دون ردّ |
| `@Catch` يعيد قيمة قابلة للترميز غير `true` و `false` و `undefined` | يُحلّ بردّ بديل، ويشمل ذلك `0` و `null` و `""` | يمرّر الردّ إن كان مدعومًا، ثم يقرّ بالاستلام |
| `@Catch` يعيد `false` أو `undefined`، أو لم يُضبط أي معالج أخطاء | يُرفض بالخطأ الأصلي | يطبّق سياسة الفشل الخاصة به |
| `@Catch` يرمي خطأ أو يعيد قيمة لا يمكن ترميزها | يُرفض بالخطأ الأصلي. يُسجَّل الفشل الثانوي في السجل | يطبّق سياسة الفشل الخاصة به |

لذلك فإن المعالج الذي يكتفي بالتسجيل يُبقي الفشل قائمًا، ولا تضيع بسببه أي رسالة. البرمجية الوسيطة (middleware) ليست في هذا الجدول: فهي [لا تستطيع تسوية فشل](/ar/message/middlewares#a-middleware-cannot-settle-a-failure).

## شغّل النتائج الثلاث {#run-the-three-outcomes}

قد يكون تجاهل مخطط (schema) متقاعد آمنًا، بينما تحتاج كتابة فاشلة إلى محاولة أخرى. احفظ هذا الملف باسم `failures.ts` في مشروع يحتوي على `@chojs/message`، مثل مشروع [البداية السريعة](/ar/message/quick-start).

<<< @/examples/message/failures.ts

1. `@Catch` على `Inventory` هو أقرب معالج لاشتراكه. يعيد `true` لمخطط متقاعد، وهذا يسوّي ذلك التسليم، ويعيد `false` لأي شيء آخر.
2. `Returns` لا يعلن أي `@Catch`، فيصل خطؤه إلى `onError` الخاص بالتطبيق. تلك الدالة تسجّل ولا تعيد شيئًا، وهذا يترك التسليم فاشلًا.
3. كل تسليم يُنتظر بـ `await`. التسليم المسوّى يُحلّ، والتسليم الفاشل يُرفض بخطأ المعالج نفسه.

::: code-group

```sh [Deno]
deno run --allow-env failures.ts
```

```sh [Node.js]
npx tsx failures.ts
```

```sh [Bun]
bun run failures.ts
```

:::

```text
skipped books.received copy-3
rejected books.received Expected a string isbn
onError books.returned Expected a copy key
rejected books.returned Expected a copy key
```

التسليم الأول حُلّ: لا يتبع سطر `skipped` أي سطر `rejected`. التسليم الثاني ذهب إلى `@Catch` نفسه، وقد أعاد `false`. التسليم الثالث يبيّن أن `onError` رأى الخطأ وأن التسليم ظل فاشلًا. على Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح دون طلب إذن.

## اختر صاحب السياسة {#choose-the-policy-owner}

يختار chō أقرب [`@Catch`](/api/message#symbol-Catch) على الدالة أو المتحكّم أو وحدة الميزة التي تعلنه. وإلا فإنه يستخدم `onError` الخاص بالتطبيق. يتلقى الاستثناءَ معالج واحد بالضبط، ويُستدعى مرة واحدة لكل تسليم. يصل الخطأ كما رُمي: خطأ التطبيق نفسه، أو `ChoError` يحمل رمزًا لخطأ اكتشفه chō، مثل `CHO_MESSAGE_INVALID_MESSAGE` أو `CHO_MESSAGE_INVALID_REPLY`.

معالج الأخطاء دالة `(error, ctx)` أو صنف له دالة `handle(error, ctx)`. يمكن أن يكون غير متزامن. الصنف ينشئه الحاقن، مثل صنف البرمجية الوسيطة، فيجب أن يكون مزوّدًا مرئيًا لوحدة الميزة. الصنف الذي يتعذر إنشاؤه يوقف `ChoMessage.create` بالرمز `CHO_MESSAGE_CREATE_FAILED`، و `onError` الذي ليس دالة ولا صنفًا من هذا النوع يوقفه بالرمز `CHO_CORE_INVALID_ERROR_HANDLER`.

## ما يفعله كل ناقل بالفشل {#what-each-transport-does-with-a-failure}

في حالة الطلب، ارمِ `new ReplyError(404, "Unknown copy")` عندما ينبغي أن يتلقى المستدعي فشلًا علنيًا محددًا. يطبّق chō أولًا `@Catch` المختار. إذا وصل الفشل إلى Core NATS، يستطيع طالب ذو أنواع أن يطابقه بـ `isReplyError(error, 404)`. في حالة حدث دائم، يتبع [`ReplyError`](/api/message#symbol-ReplyError) سياسة الفشل العادية. قواعد ذلك في [أعِد ردًّا من اشتراك](/ar/message/replies#tell-the-requester-what-failed).

| الناقل | تسليم يبقى فاشلًا |
| --- | --- |
| `app.handle` | يُرفض بالخطأ. التسليم اليدوي يجري محاولة واحدة |
| [Core NATS](/ar/message/nats#map-a-failure-for-the-caller) | يُجاب الطلب بردّ خطأ خدمة. الحدث المنشور دون عنوان ردّ يضيع، ويُسجَّل في `cho:nats` |
| [JetStream](/ar/message/jetstream#choose-the-failure-policy) | يُسلَّم مجددًا بعد مهلة، ثم يُنشر كرسالة ميتة (dead letter) ويُنهى |
| [Kafka](/ar/message/kafka#choose-the-failure-policy) | تُعاد محاولته في قسمه، ثم يُنشر كرسالة ميتة ويُثبَّت. دون موضوع للرسائل الميتة يتوقف المستهلك |

الخطأ [`CHO_MESSAGE_INVALID_MESSAGE`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) غير المعالَج يتخطى إعادات المحاولة العادية على Kafka و JetStream، ويجيبه Core NATS بـ `400 Bad Request`. الردّ البديل الذي يعيده `@Catch` يُرسل كردّ ناجح على Core NATS، ويتجاوز إعادات المحاولة والرسائل الميتة على النواقل الدائمة.

لمعرفة الرمز الذي يحمله خطأ ما، راجع [تشخيص إخفاق في التطبيق](/ar/reference/errors). لمراقبة كل تسليم فاشل، فعّل سجل `cho:message` كما يصف [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging).
