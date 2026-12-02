---
description: "ما تقرؤه دالة @Subscribe من ChoMessageContext، وكيف تنهي التسليم أو تُفشله، وكيف تنشر حدث متابعة."
---

# اقرأ التسليم وعالجه

الدالة المعلنة بـ `@Subscribe("topic")` تتلقى [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) افتراضيًا. لتلقي حقول مختارة كمعاملات، استخدم [قارئات الوسائط](/ar/message/arguments). لمشاركة حمولة وردّ لهما أنواع مع المستدعي، اشترك في [عقد](/ar/message/contracts). انتظر بـ `await` كل كتابة يجب أن تنجح قبل أن يقرّ مستهلك دائم باستلام الحدث.

| العضو | القيمة لتسليم واحد |
| --- | --- |
| `topic` | الموضوع المشترَك فيه كاملًا، مع البادئة |
| `value` | `Uint8Array` خام. القيم المفقودة وقيم null تنتج صفر بايت |
| `key` | سلسلة نصية اختيارية |
| `headers` | قاموس سلاسل نصية للقراءة فقط. الترويسات المفقودة تنتج كائنًا فارغًا |
| `text()` | نص UTF-8، يُفكّ ترميزه عند الطلب ويُخزَّن مؤقتًا |
| `json<T>()` | JSON محلَّل. الجسم الفارغ يعطي `undefined` و JSON غير الصالح يرمي خطأ |
| `state` | خريطة جديدة مشتركة بين البرمجية الوسيطة (middleware) والمعالج |
| `native` | تفاصيل التسليم التي يوفرها المحوّل، وتغيب في التسليم اليدوي |

معالج [البداية السريعة](/ar/message/quick-start) يقرأ `ctx.json<unknown>()` و `ctx.topic`. ملفه `app.ts` هو الملف الكامل الذي تجرّب فيه أي عضو من هذا الجدول.

## اختر تمثيلًا للجسم {#pick-a-body-representation}

لصورة أو حمولة مرمّزة، استخدم `ctx.value` مباشرةً. للنص العادي، استخدم `ctx.text()`. للبيانات المنظَّمة، ابدأ بـ `ctx.json<unknown>()` وتحقق من الشكل قبل حفظه. تقديم نوع عام يخبر TypeScript بما تتوقعه فقط. عامل مفتاح الرسالة كمدخل مستقل حتى عندما يبدو نصه مثل معرّف السجل.

JSON غير الصالح يجعل `ctx.json()` يرمي `SyntaxError`، وهذا يُفشل التسليم مثل أي خطأ في المعالج. [الوسيط المتحقَّق منه](/ar/message/arguments) يحوّل المدخل نفسه إلى `CHO_MESSAGE_INVALID_MESSAGE`، وهو خطأ لا يعيد محوّل وسيط الرسائل محاولته.

## أنهِ أو أفشِل أو انشر {#finish-fail-or-publish}

لا تُعد شيئًا لإنهاء حدث، أو أعد قيمة للإجابة على المستدعي. مثلًا، إعادة `false` من اشتراك ترسل قيمة JSON `false`. ارمِ خطأ أو ارفض للإبلاغ عن الفشل. راجع [أعِد ردًّا من اشتراك](/ar/message/replies) لمعرفة الترميز، و [قرّر هل يُسوّى التسليم الفاشل](/ar/message/error-handling) لمعرفة المعنى المستقل لقيمة منطقية يعيدها [`@Catch`](/api/message#symbol-Catch).

`app.handle` يستدعي معالجًا محليًا مباشرةً. للوصول إلى تطبيق آخر، انشر عبر وسيط الرسائل: بعميل ذي أنواع كما في الأسفل، أو بـ[اتصال NATS](/ar/message/nats#use-the-connection-directly)، أو بـ[منتج Kafka](/ar/message/kafka#publish-with-the-linked-producer).

## انشر حدث متابعة من معالج {#publish-a-follow-up-event-from-a-handler}

للرابط (linker) خاصية `sender` منذ لحظة إنشائه، قبل وجود التطبيق. لذلك يستطيع مزوّد أن يبني عليها [`ChoMessageClient`](/api/message#symbol-ChoMessageClient)، ويستطيع متحكّم أن يعتمد على ذلك العميل كما يعتمد على أي خدمة. الملف أدناه عامل Kafka يعلن معالجه أين وُضع على الرف كتاب مستلَم. احفظه باسم `followup.ts`. هو ملف كامل، ولا يستورد أي ملف آخر من الدرس.

<<< @/examples/message/followup.ts

1. `BookShelved` عقد له نوع وليس له مدقّق. `client.publish` يرمّز قيمته بصيغة JSON.
2. `linker.sender` يُقرأ داخل دالة المصنع للمزوّد. على Kafka يرسل بعد أن يُحلّ `ChoMessage.create`، وعلى NATS بعد استدعاء `app.start()`. المعالج يعمل بعد الاثنين، فيجد المرسل جاهزًا دائمًا.
3. `await this.client.publish(...)` يجعل النشر الفاشل يُفشل التسليم، فيعيد Kafka محاولته.

يحتاج إلى `@chojs/vendor-kafka` ووسيط رسائل والمواضيع `books.received` و `books.received.failed` و `books.shelved`. اتبع الخطوات الثلاث الأولى من [استهلك أحداث المخزون من Kafka](/ar/message/kafka)، وأنشئ `books.shelved` بالأمر نفسه، وشغّل `followup.ts` بدل `worker.ts`. لكل شحنة صالحة يطبع `Shelved 9780140268867`.

في الاختبار لا حاجة إلى وسيط رسائل: استبدل مزوّد `ChoMessageClient` عبر `overrides` بعميل مبني على مرسل يسجّل، وهو كائن له دالة `publish(topic, delivery)` تحتفظ بما يُعطى لها. يعرض [اختبر اشتراكًا بلا وسيط رسائل](/ar/message/testing) الخيار `overrides`.
