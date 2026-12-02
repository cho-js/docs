---
description: "استهلك مواضيع رسائل chō من دفق NATS JetStream، مع أحداث مخزَّنة ومستهلك دائم وإعادة محاولة بعد مهلة و subject للرسائل الميتة."
---

# سلّم أحداث المخزون عبر NATS JetStream

استخدم دفقًا (stream) عندما يجب أن يستلم عامل أحداثًا نُشرت أثناء توقفه. في تطبيق chō نفسه، يمكن أن يواصل البحث عن رف الإجابة على طلبات Core NATS بينما تمر تحديثات المخزون عبر مستهلك JetStream دائم. الـ subjects التي تلتقطها دفوقك تحدد أي مسار يستخدم أي سلوك.

هذه الصفحة تكمل [اطلب ردًّا من خدمة عبر NATS](/ar/message/nats). تستخدم مشروع تلك الصفحة: الحزم و `transport.ts` و `app.ts` و `contracts.ts` و `shelves.ts`. يحصل العامل على خيار إضافي واحد، ويصبح `books.received` حدثًا مخزَّنًا.

## 1. ثبّت عميل JetStream {#_1-install-the-jetstream-client}

المحوّل لا يستورد عميل JetStream، كما لا يستورد أي ناقل. أضف عميل nats.js إلى حزم صفحة NATS.

::: code-group

```sh [Deno]
deno add jsr:@nats-io/jetstream
```

```sh [Node.js]
npm install @nats-io/jetstream
```

```sh [Bun]
bun add @nats-io/jetstream
```

:::

الاستيراد هو `@nats-io/jetstream` على بيئات التشغيل الثلاث.

## 2. شغّل خادمًا مع JetStream {#_2-start-a-server-with-jetstream}

أوقف العامل والخادم الخاصين بصفحة NATS، ثم شغّل خادمًا بالخيار (flag) `-js`. يكون جاهزًا عندما يظهر في سجله `Server is ready`.

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2 -js
```

## 3. أنشئ الدفوق {#_3-create-the-streams}

الدفوق مسؤوليتك: المحوّل لا ينشئ أيًّا منها. احفظ هذا الملف باسم `streams.ts`. ينشئ `INVENTORY`، الذي يخزّن الموضوع `books.received`، و `INVENTORY_DEAD`، الذي يخزّن الرسائل الميتة (dead letter) لذلك الموضوع.

<<< @/examples/message/jetstream-streams.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env streams.ts
```

```sh [Node.js]
npx tsx streams.ts
```

```sh [Bun]
bun run streams.ts
```

:::

```text
Created INVENTORY and INVENTORY_DEAD
```

`books.locate` ليس subject لأي دفق، فيبقى ذلك المسار اشتراك Core NATS ويواصل الإجابة على الطلبات.

## 4. احفظ العامل {#_4-save-the-worker}

استبدل `worker.ts` بهذا الملف. الخيار `jetstream` هو التغيير الوحيد عن عامل صفحة NATS.

<<< @/examples/message/jetstream-worker.ts

1. `client` ينشئ عميل JetStream من الاتصال الذي فتحه الرابط (linker).
2. `streams: ["INVENTORY"]` يسمّي الدفوق التي يسأل الرابط الخادم عنها. المسار الذي يكون موضوعه subject لأحدها يُستهلك من ذلك الدفق. كل مسار آخر اشتراك Core NATS.
3. `retries: 2` يسمح بتسليمين إضافيين بعد تسليم فاشل، بفاصل 200 مللي ثانية مع `retryDelay: 200`.
4. `deadLetter` يحسب subject الرسالة التي استنفدت إعادات محاولتها: `dead.books.received`، الذي يخزّنه `INVENTORY_DEAD`.

## 5. شغّل العامل {#_5-run-the-worker}

::: code-group

```sh [Deno]
deno run --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Listening on books.received, books.locate
```

على Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح دون طلب إذن. إذا رُفض `start()` بالرمز [`CHO_NATS_STREAM_NOT_FOUND`](/ar/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND)، فأحد دفوق الخيار `streams` غير موجود أو الخادم يعمل دون JetStream: أعد الخطوتين 2 و 3.

في هذا التشغيل الأول أنشأ المحوّل مستهلكًا دائمًا للمسار، باسم مشتق من مجموعة الطابور والموضوع: `library_books_received`. كل نسخ العامل تتشاركه، وكل رسالة تذهب إلى واحدة منها.

## 6. انشر رسالة اختبار {#publish-with-a-storage-acknowledgment}

الناشر الذي يحتاج إلى دليل على التخزين يستخدم عميل JetStream، الذي يُحلّ بالدفق وبالرقم التسلسلي للرسالة المخزَّنة. احفظ هذا الملف باسم `publish.ts`، بدل ملف صفحة NATS.

<<< @/examples/message/jetstream-publish.ts

شغّله في طرفية ثانية بـ `deno run --allow-net --allow-env publish.ts` أو `npx tsx publish.ts` أو `bun run publish.ts`. الناشر يطبع السطر الأول أدناه، وطرفية العامل تطبع الثاني.

```text
Stored in INVENTORY as sequence 1
```

```text
Received 9780140268867 on books.received
```

`linker.sender`، وكذلك `ChoMessageClient` المبني عليه، ينشران على الاتصال. الدفق يخزّن رسالة كهذه أيضًا، ولا يحصل المستدعي على أي إقرار. داخل تطبيق chō، عميل JetStream للاتصال نفسه هو `jetstream(app.linked.instance)`، بعد أن يُحلّ `start()`.

::: warning لا ترسل طلبًا إلى subject تابع لدفق
الطلب إلى subject يلتقطه دفق، بـ `client.request` أو `nc.request`، يُحلّ بإقرار التخزين من JetStream، مثل `{"stream":"INVENTORY","seq":7}`، لا بما أعاده المعالج. المرسل لا يرفضه. انشر إلى مواضيع الدفق، وأبقِ المواضيع التي ترسل إليها طلبات، مثل `books.locate`، خارج كل الدفوق.
:::

## 7. جرّب: تسليم أثناء توقف العامل {#_7-try-it-a-delivery-while-the-worker-is-down}

أوقف العامل بـ Ctrl+C. انشر شحنة، ثم شغّل العامل مجددًا.

```text
Stored in INVENTORY as sequence 2
```

```text
Listening on books.received, books.locate
Received 9780140268867 on books.received
```

الدفق احتفظ بالرسالة، والمستهلك الدائم تابع بعد آخر رسالة أقرّ باستلامها. على Core NATS كانت الرسالة نفسها ستضيع.

## 8. جرّب: إعادة محاولة ورسالة ميتة {#_8-try-it-a-retry-and-a-dead-letter}

انشر شحنة يرفضها المعالج: أضف `'{"isbn":17}'` إلى أمر النشر، كما في `npx tsx publish.ts '{"isbn":17}'`. تُخزَّن بالرقم التسلسلي 3. المعالج يرمي خطأ في كل من تسليماته الثلاثة، الأول وإعادتَي المحاولة، ولا يطبع شيئًا. ثم ينشر المحوّل الرسالة إلى `dead.books.received` وينهيها.

احفظ هذا الملف باسم `dead.ts`. يقرأ أول رسالة في `INVENTORY_DEAD` مع ترويسات التشخيص.

<<< @/examples/message/jetstream-dead.ts

شغّله بـ `deno run --allow-net --allow-env dead.ts` أو `npx tsx dead.ts` أو `bun run dead.ts`.

```text
dead letter: {"isbn":17} after 3 attempts: Expected a string isbn
```

## اضبط خيارات الدفق {#set-the-stream-options}

| خيار `jetstream` | القيمة الافتراضية | ما يتحكم فيه |
| --- | --- | --- |
| `client` | مطلوب | ينشئ عميل JetStream: `(nc) => jetstream(nc)` |
| `streams` | مطلوب | أسماء دفوق التطبيق، واحد على الأقل. يمكن أن يحتوي subject الدفق على أحرف البدل في NATS، مثل `books.>` |
| `retries` | `3` | عدد مرات إعادة تسليم رسالة فاشلة |
| `retryDelay` | `1000` | المللي ثانية قبل إعادة المحاولة: رقم، أو دالة لرقم إعادة المحاولة، و `1` للأولى |
| `deadLetter` | لا شيء | subject الرسائل الميتة: اسم، أو دالة للموضوع |
| `ackWait` | `30000` | المللي ثانية المتاحة للمعالج قبل أن يسلّم الخادم رسالته مجددًا |

بقية خيارات `NatsLinker` موجودة في [جدوله](/ar/message/nats#configure-the-linker). `concurrency` هو، لمسار تابع لدفق، عدد رسائله التي لم تُسوَّ بعد، ومنها التي تنتظر إعادة المحاولة. مع `1`، وهي القيمة الافتراضية، يعالج المسار رسائله بالترتيب، حتى عند فشل إحداها. مع قيمة أكبر، تُعالج رسالة أخرى بينما تنتظر واحدة إعادة محاولتها.

## اختر سياسة الفشل {#choose-the-failure-policy}

| النتيجة | ما يفعله المستهلك |
| --- | --- |
| المعالج يكتمل أو `@Catch` يسوّي التسليم | يقرّ باستلام الرسالة. الردّ المُعاد يُهمل: رسالة الدفق ليس لها من يُجاب |
| فشل عادي في المعالج | يطلب من الخادم التسليم مجددًا بعد `retryDelay`، حتى `retries` مرة |
| استُنفدت إعادات المحاولة، أو فشل التحقق بالرمز [`CHO_MESSAGE_INVALID_MESSAGE`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) | ينشر الرسالة الميتة، ثم ينهي التسليم. دون `deadLetter`، ينهي التسليم ويسجّله: الرسالة تبقى في الدفق والمسار يتابع |
| فشل نشر الرسالة الميتة | يسجّل `CHO_NATS_DEAD_LETTER_FAILED` ويترك الرسالة لتسليم آخر بعد `retryDelay`. ذلك التسليم ينشر الرسالة الميتة فقط: المعالج لا يُستدعى مرة أخرى |

الرسالة الميتة هي الرسالة كما كانت، بحمولتها وترويساتها، مع ترويسات تذكر مصدرها: `cho-topic` و `cho-stream` و `cho-sequence` و `cho-consumer` و `cho-attempts` و `cho-error`. الحزمة تصدّر أسماءها باسم [`DEAD_LETTER_HEADERS`](/api/vendor-nats#symbol-DEAD_LETTER_HEADERS).

يجب أن يكون subject الرسائل الميتة subject تابعًا لدفق، كي تُحفظ الرسائل الميتة. عندما لا يحمله أي دفق، يسجّل المحوّل خطأ عند البدء ويبدأ التطبيق مع ذلك. `deadLetter` الذي يسمّي الموضوع نفسه يوقف `ChoMessage.create` بالرمز `CHO_NATS_INVALID_DEAD_LETTER`، لأن الرسالة الميتة كانت ستُعالج مجددًا بلا نهاية.

في المعالج، `ctx.native` هو [`NatsStreamNative`](/api/vendor-nats#symbol-NatsStreamNative): رسالة عميل JetStream ورقم التسليم.

```ts
import type { NatsStreamNative } from "@chojs/vendor-nats";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as NatsStreamNative;
  attempt; //      1 the first time, 2 on the first retry
  message.seq; //  the sequence of the message in its stream
  message.time; // when the stream stored it
}
```

## اعرف ما تستعيده إعادة التشغيل {#know-what-a-restart-recovers}

- **المستهلك الدائم الجديد يقرأ دفقه من أول رسالة**، ومنها الرسائل المنشورة قبل وجود المسار. هذا هو الافتراضي في JetStream، وهو عكس مجموعة Kafka الجديدة التي تبدأ من النهاية. المسار المضاف إلى دفق له سجل سابق، أو العامل الذي تغيّر `queue` الخاص به، يعالج ذلك السجل أولًا، لأن اسم المستهلك يحتوي على مجموعة الطابور.
- **إعادة التشغيل بالطابور والموضوع نفسيهما تتابع** من الموضع الذي يحفظه الخادم للمستهلك. المحوّل ينشئ المستهلك، أو يغيّره إلى ما تقوله الخيارات، عند كل بدء.
- **التسليم مرة واحدة على الأقل**. تُعالج الرسالة مرتين بعد تعطّل، أو عندما يعمل معالجها أطول من `ackWait`: المحوّل لا يمدّد ذلك الوقت، والخادم يسلّم الرسالة مجددًا، إلى هذه النسخة أو إلى غيرها، بينما المعالج الأول ما زال يعمل. اضبط `ackWait` فوق أطول زمن معالجة عادي، وسجّل معرّف حدث ثابتًا مع الكتابة كي لا يغيّر التسليم الثاني شيئًا.
- **`app.close()` ينتظر المعالجات الجارية**، ويُقرّ باستلام رسائلها. الرسالة التي استُلمت ولم تُعالج بعد تُعاد إلى الخادم وتُسلَّم مجددًا في الحال.

ثلاثة رموز ترفض `start()` بسبب مستهلك. [`CHO_NATS_STREAM_NOT_FOUND`](/ar/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) يعني دفقًا غير موجود. [`CHO_NATS_DUPLICATE_CONSUMER`](/ar/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) يعني موضوعين لهما اسم مستهلك واحد، مثل `a.b_c` و `a_b.c`، لأن `.` في الموضوع تصبح `_` في الاسم. `CHO_NATS_CONSUMER_FAILED` يعني مستهلكًا رفضه الخادم. الخيار `client` الذي يعيد شيئًا غير عميل JetStream يُرفض بالرمز `CHO_NATS_INVALID_JETSTREAM`.

لمعرفة معنى رمز ما، راجع [تشخيص إخفاق في التطبيق](/ar/reference/errors). `CHO_DEBUGLOG=cho:nats` يسجّل كل رسالة ميتة وكل ردّ مُهمل، كما يصف [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging).
