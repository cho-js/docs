---
description: "اختبر اشتراكات الرسائل بلا وسيط رسائل على Deno وNode.js وBun، باستخدام node:test وapp.handle وعميل محلي محدّد الأنواع واستبدال المزوّدين."
---

# اختبر اشتراكًا بلا وسيط رسائل

اختبر مستهلكًا بالتأكد مما حدث لسجل مسلَّم. استخدم الحدّ نفسه `app.handle` للمدخلات الصحيحة، والمدخلات غير الصحيحة والبحث عن الموضوع. وهو يشغّل البرمجيات الوسيطة (middleware) وسياسة الأخطاء الفعلية.

تستخدم الاختبارات في هذه الصفحة `node:test` و`node:assert/strict`، وهما متوفران في Deno وNode.js وBun كلها. ملف اختبار واحد يعمل على بيئات التشغيل الثلاث بهذه الأوامر.

::: code-group

```sh [Deno]
deno test inventory_test.ts
```

```sh [Node.js]
npx tsx --test inventory_test.ts
```

```sh [Bun]
bun test inventory_test.ts
```

:::

كل مشغّل يبلّغ عن اختبار واحد ناجح وبلا إخفاق. الاختبار الذي لا يطبع شيئًا لا يحتاج إلى خيار (flag) إذن على Deno. من دون اسم ملف، يشغّل `deno test` و`bun test` كل ملف ينتهي اسمه بـ `_test.ts`.

## اختبر التحليل والتوجيه {#exercise-parsing-and-routing}

احفظ هذا الملف باسم `inventory_test.ts` بجانب `app.ts` من [البداية السريعة](/ar/message/quick-start).

<<< @/examples/message/inventory_test.ts

ينبغي أن يطابق تأكيد الرفض السبب المتوقع. وإلا فقد يجعل خطأ مطبعي في الموضوع اختبار تحقق ينجح. مرّر `new TextEncoder().encode(payload)` قيمةً لاختبار التسليم الثنائي. قدّم `headers` و`key` صراحةً عندما تعتمد عليهما برمجية وسيطة.

في اشتراك يجيب مستدعيه، تأكد من وجود الردّ، ثم فكّ ترميز `reply.value` بصيغة الموضوع. اختبر النتيجة المفقودة بمعزل عن الردّ الفارغ الناجح. في [أعِد ردًّا من اشتراك](/ar/message/replies) مستدعٍ كهذا.

## اختبر عبر عقد {#test-through-a-contract}

عندما يتشارك المنتج والمعالج عقدًا، أنشئ `ChoMessageClient(localSender(app))` وتأكد من نتيجة `await client.request(contract, payload)`. يختبر هذا تحويلَي JSON كليهما ومدقّق الردّ. احفظ هذا الملف باسم `shelves_test.ts` بجانب `contracts.ts` و`shelves.ts` من [مشاركة عقد رسالة بين الخدمات](/ar/message/contracts)، وشغّله بالأوامر الثلاثة نفسها.

<<< @/examples/message/shelves_test.ts

الموضوع المحلي المفقود يُرفض بالرمز [`CHO_MESSAGE_UNKNOWN_TOPIC`](/ar/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC)، والطلب الذي يرفضه المدقّق بالرمز [`CHO_MESSAGE_INVALID_MESSAGE`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE). أما المهلات، وتحويل الخطأ إلى ردّ بعيد وإعادة التسليم الدائمة فتحتاج إلى وسيط الرسائل المعني.

## تأكد من أثر جانبي {#assert-a-side-effect}

استخدم `overrides` لاستبدال مرسل بريد أو كاتب أو مخزن معرَّف بتنفيذ يسجّل الاستدعاءات. انتظر التسليم، ثم تأكد من استدعاءاته. احفظ هذا الملف باسم `stock_test.ts`. الصنف `Stock` المعرَّف كان سيكتب في قاعدة بيانات، والاختبار يضع مكانه صنفًا يسجّل.

<<< @/examples/message/stock_test.ts

الاستبدال يسمّي رمزًا (token) يعرّفه التطبيق، وهو هنا الصنف `Stock`، و`provider({ provide, factory })` يبني بديله. المتحكّم وبرمجياته الوسيطة ومعالجات أخطائه تبقى الحقيقية. التطبيق المنشأ بـ `ChoMessage.from` لا يقبل `overrides`: اضبطها على التطبيق الذي يملك الحاقن. لاختبار أن HTTP يرى الكتابة، [شارك حاقن الويب](/ar/message/with-web) واطلب نقطة نهاية HTTP بعد التسليم.

## ما لا يغطيه الاختبار المحلي {#what-a-local-test-does-not-cover}

اختبار `handle` المحلي يختبر محاولة واحدة. تحقق من السلوك الخاص بوسيط الرسائل، مثل تثبيت الإزاحات (commits) وإعادة التسليم وتوزيع الأقسام (partitions)، بالمحوّل المختار ووسيط رسائل قيد التشغيل: الخطوات في [تحقق من التسليم وإعادة المحاولة في Kafka](/ar/message/kafka-check) و[سلّم أحداث المخزون عبر NATS JetStream](/ar/message/jetstream).
