---
description: "صرّح بموضوع مع طلبه وردّه مرة واحدة في عقد رسالة، وعالجه بـ @Subscribe، واستدعه بعميل مضبوط الأنواع في الذاكرة أو عبر NATS."
---

# مشاركة عقد رسالة بين الخدمات

عقد الرسالة يعرّف الموضوع ونوعَي الطلب والردّ. الخدمتان تستوردان العقد نفسه. تعطي هذه الصفحة عقدًا للبحث عن الرف الوارد في [أعِد ردًّا من اشتراك](/ar/message/replies): الموضوع نفسه `books.locate`، ومعرّف النسخة نفسه دخولًا وملصق الرف خروجًا، و`ReplyError` نفسه للنسخة المجهولة. يعمل العميل على مرسِل محلي أولًا، ثم عبر NATS، دون تغيير في العقد أو المشترك.

توضع الملفات في مشروع فيه `@chojs/message`، مثل مشروع [البداية السريعة](/ar/message/quick-start).

## تعريف البحث {#define-the-lookup}

احفظ العقد باسم `contracts.ts`. لا يستورد شيئًا من أي تطبيق، ولذلك تستطيع الخدمتان استيراده، ملفًا أو حزمة. يقبل هذا البحث معرّف نسخة ويعيد ملصق رف. كلاهما سلسلة نصية غير فارغة مرمَّزة بصيغة JSON، ومعها علامتا الاقتباس عند النقل.

<<< @/examples/message/contracts.ts

`nonemptyText.parse` يقبل مُدخلًا مجهول النوع، ويرفض القيمة الفارغة ويعيد نصًا أُزيلت فراغات طرفيه. استخدامه لكل من `request` و`reply` يعرّف صيغة النقل في الاتجاهين. المعالج المستقبِل والعميل الطالب يشغّل كل منهما فحصه.

يمكن لـ Standard Schema أن يصف نوعين مختلفين للمُدخل والمُخرج. لمدقّق يعتمد على parse فقط، يستنتج chō النوعين من النتيجة بعد انتظارها. للحدث، احذف `reply` واستخدم `client.publish`. إذا كنت تحتاج إلى أنواع وقت التصريف فقط، استخدم `contract<Request, Reply>({ topic })`. معاملات النوع وحدها لا تجري أي فحص وقت التشغيل.

العقد يتكلم JSON في الاتجاهين. هذا هو الشيء الوحيد الذي تغيّر عند النقل منذ بحث الصفحة السابقة: المعالج المصرَّح به بموضوع نصي يقرأ النص `copy-17` ويجيب بالنص `B2`، أما هذا فيستقبل `"copy-17"` ويجيب بـ `"B2"`، مع علامتَي الاقتباس.

## تنفيذ المشترك {#implement-the-subscriber}

احفظ المشترك باسم `shelves.ts` بجانب العقد.

<<< @/examples/message/shelves.ts

`@Subscribe(LocateCopy)` يقدّم الطلب بعد فك ترميزه، يليه سياق تسليم اختياري. وهو يصرّح مسبقًا بطريقة قراءة الحمولة، ولذلك إضافة [`@Args`](/api/message#symbol-Args) إلى التابع نفسه خطأ. [`validate()`](/api/message#symbol-validate) يشغّل مدقّق الطلب على المسار المستقبِل. والعميل يفحص بمدقّق الردّ حين يقرأ الجواب.

استخدم الموضوع كاملًا في العقد. مواضيع وحدة الميزة والمتحكّم المصرِّحين يجب أن تطابق مقاطعه الأولى. إذا كان التطبيق يستخدم بادئة نشر مثل `staging`، ضع تلك البادئة في خيارات التطبيق وخيارات العميل. عندئذ يخاطب كلاهما `staging.books.locate` بالعقد نفسه.

لإخبار الطالب بأن البحث فشل، يرمي المعالج [`ReplyError`](/api/message#symbol-ReplyError) مع رمز ووصف من سطر واحد. هذه هي القاعدة في كل صفحة من هذا القسم. أما ما يعيده معالج أخطاء فهو ردّ عادي، وسيحاول العميل قراءته كملصق رف.

## تجربة النتيجتين في الذاكرة {#try-both-outcomes-in-memory}

احفظ المستدعي باسم `lookup.ts`. [`localSender(app)`](/api/message#symbol-localSender) مرسِل يسلّم إلى التطبيق في العملية نفسها، ولذلك يعمل العميل مضبوط الأنواع دون وسيط رسائل.

<<< @/examples/message/lookup.ts

::: code-group

```sh [Deno]
deno run --allow-env lookup.ts
```

```sh [Node.js]
npx tsx lookup.ts
```

```sh [Bun]
bun run lookup.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

يمرّ التشغيل بترميز JSON، والتحقق، والمعالج وفك ترميز الردّ. مع مرسِل محلي، التسليم الفاشل يرفض الطلب بالخطأ نفسه: `ReplyError` هنا، والخطأ الأصلي لأي شيء آخر يرميه المعالج. على Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح دون طلب إذن.

## الإرسال عبر وسيط رسائل {#send-through-a-broker}

عبر وسيط رسائل يُبنى العميل على مرسِل رابط (linker). `linker.sender` موجود فور إنشاء الرابط. على NATS يرسل بعد استدعاء `app.start()`، ويرفض بـ [`CHO_NATS_NOT_STARTED`](/ar/reference/error-codes#CHO_NATS_NOT_STARTED) قبل ذلك. العملية التي تسأل فقط ليس لها معالج: تنشئ مع ذلك `ChoMessage` بالرابط وتبدؤه، لأن التطبيق هو من يملك الاتصال.

احفظ هذا الملف باسم `client.ts`. هو الخدمة الطالبة كلها.

<<< @/examples/message/nats-client.ts

`contracts.ts` هو ملف هذه الصفحة دون تغيير، وكذلك المشترك في `shelves.ts`. `transport.ts` والعامل الذي يجيب يأتيان من [اطلب ردًّا من خدمة عبر NATS](/ar/message/nats): نفّذ خطواتها من 1 إلى 4 أولًا، ليكون خادم NATS والعامل قيد التشغيل. ثم شغّل `client.ts` في طرفية ثانية.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env client.ts
```

```sh [Node.js]
npx tsx client.ts
```

```sh [Bun]
bun run client.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

قدّم `prefix` ومهلة طلب افتراضية على العميل. الاستدعاءات المفردة تقبل `headers` و`key`، والطلبات يمكنها تجاوز `timeout` بالميلي ثانية. دون مهلة، ينتظر مرسِل NATS 1000 ميلي ثانية. Kafka يحافظ على المفتاح ويدعم `publish`. Core NATS يدعم `publish` و`request` معًا ويتجاهل المفاتيح. لإقرار بالتخزين على NATS، استخدم [ناشر JetStream](/ar/message/jetstream#publish-with-a-storage-acknowledgment).

| ما يلاحظه الطالب | كيف تعالجه |
| --- | --- |
| المعالج رمى `ReplyError` | طابق `isReplyError(error, 404)` أو اقرأ `code` و`description` العامّين فيه |
| المعالج رمى أي خطأ آخر | عبر وسيط رسائل، `ReplyError` بالرمز `500` ودون تفاصيل عن الخطأ الأصلي. مع `localSender`، الخطأ الأصلي |
| الطلب لم يجتز مدقّق المشترك | عبر وسيط رسائل، `ReplyError` بالرمز `400`. مع `localSender`، `CHO_MESSAGE_INVALID_MESSAGE` |
| لا مشترك في Core NATS أو انتهت مهلة الطلب | طابق [`CHO_MESSAGE_NO_RESPONDERS`](/ar/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS) أو [`CHO_MESSAGE_REQUEST_TIMEOUT`](/ar/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) بـ `isChoError` |
| المرسِل يدعم النشر فقط | `request` يرفض بـ [`CHO_MESSAGE_NO_REPLIES`](/ar/reference/error-codes#CHO_MESSAGE_NO_REPLIES) |
| الجواب JSON مشوّه أو يرفضه مدقّق الردّ | افحص [`CHO_MESSAGE_UNEXPECTED_REPLY`](/ar/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) وسببه |

الجواب الفارغ يُفك ترميزه إلى `undefined` قبل أن يعمل مدقّق الردّ. للمستدعين الذين يحتاجون إلى بايتات خام أو ترويسات الردّ، استخدم [اتصال NATS](/ar/message/nats#use-the-connection-directly). لرؤية الصف الرابع، أوقف العامل وشغّل `client.ts` مرة أخرى: ينتهي السطران كلاهما بـ `CHO_MESSAGE_NO_RESPONDERS`.

## استخدام أنواع مختلفة عند النقل وفي المعالج {#use-different-types-on-the-wire-and-in-the-handler}

لاستدعاء RPC يقبل معرّفًا عشريًا، استخدم مخططًا (schema) مُدخله سلسلة نصية ومُخرجه عدد. الطرفان يستوردان العقد نفسه. هنا يعبر الردّ أيضًا على شكل سلسلة نصية. يستخدم المثال Zod 4، وهي مكتبة Standard Schema. أضفها إلى المشروع.

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

احفظ هذا الملف باسم `next-id.ts` وشغّله بـ `deno run --allow-env next-id.ts` أو `npx tsx next-id.ts` أو `bun run next-id.ts`.

<<< @/examples/message/next-id.ts

يطبع `number 42`: أرسل المستدعي السلسلة النصية `"41"` واستقبل عددًا.

معاملات العقد الأربعة هي `Contract<Request, Reply, Sent, Returned>`. وهي هنا `number, number, string, string`. العميل يسلسل القيمة المرسَلة؛ والمشترك يتحقق من الطلب بعد فك ترميزه. المعالج يعيد مُدخل مخطط الردّ؛ والمستدعي يتحقق من الردّ بعد فك ترميزه ويحوّله. قيمة الردّ المرفوضة تنتج `CHO_MESSAGE_UNEXPECTED_REPLY`. الاستثناء الذي يُرمى داخل دالة التحقق في Standard Schema ينتقل إلى المستدعي. للمدقّقات التي تعتمد على parse فقط أو لنوع مُدخل غير محدد، يستخدم استنتاج العقد المُخرج نوعًا للنقل.
