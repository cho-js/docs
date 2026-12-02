---
description: "اكتب محوّل وسيط رسائل لرسائل chō بالأنواع Linker وLinked وRoute وSender، مع قواعد البدء والإيقاف وإعادة المحاولة والطلبات."
---

# ربط وسيط رسائل بالاشتراكات المُصرَّفة

حزمة الرسائل تتولى التحليل والبرمجيات الوسيطة (middleware) ومعالجة الأخطاء. والمحوّل يتولى الاتصال وسياسة الإقرار الخاصة بوسيط الرسائل. مدخله قائمة مسارات بأسماء مواضيع كاملة.

## تنفيذ دورة الحياة {#implement-the-lifecycle}

| المرحلة | مسؤولية المحوّل |
| --- | --- |
| `link(routes)` | يبني فهرس مواضيع ويعيد `Linked<T>` فيه `instance` و`start` و`stop`. أبقِ هذه الخطوة خالية من عمليات الإدخال والإخراج مع وسيط الرسائل |
| `start()` | يتصل ويشترك. يكتمل حين تجهز الاشتراكات |
| سجل وارد | يحوّله إلى `Delivery`، ويستدعي `route.handle(delivery, native)` المختار وينتظره |
| `stop()` | يوقف الاستقبال، ويسوّي العمليات الجارية ويغلق موارد العميل |

استورد [`Linker`](/api/message#symbol-Linker) و[`Linked`](/api/message#symbol-Linked) و[`Route`](/api/message#symbol-Route) و[`Delivery`](/api/message#symbol-Delivery) من `@chojs/message/linker`. المفاتيح والترويسات سلاسل نصية. القيم قد تكون بايتات أو سلسلة نصية أو `null`. استخدم `native` للتفاصيل الخاصة بوسيط الرسائل التي يمكن للمعالجات المحمولة تجاهلها.

## تشغيل رابط كامل {#run-a-complete-linker}

هذا الرابط (linker) وسيط رسائل في الذاكرة. فيه المراحل الأربع، ومرسِل، وثلاث محاولات للتسليم الفاشل، ولا إعادة محاولة لرسالة غير صالحة. احفظه باسم `adapter.ts` بجانب `app.ts` من [البداية السريعة](/ar/message/quick-start).

<<< @/examples/message/adapter.ts

::: code-group

```sh [Deno]
deno run --allow-env adapter.ts
```

```sh [Node.js]
npx tsx adapter.ts
```

```sh [Bun]
bun run adapter.ts
```

:::

```text
Received 9780140268867 on books.received
dead after 3 attempt(s): Expected a string isbn
```

الشحنة الثانية جعلت المعالج يرمي `TypeError`، وهو فشل عادي، فحاول الرابط تسليمها ثلاث مرات. على Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح دون طلب إذن.

## اتباع قواعد المحوّل {#follow-the-rules-of-an-adapter}

يعتمد `ChoMessage` على أربعة أمور لا تذكرها الأنواع.

- **يُستدعى `stop()` أيضًا حين لم يُستدعَ `start()` أو حين فشل.** يوقف `app.close()` الرابط دائمًا، لكي يُغلق عميل فُتح مبكرًا، مثل منتِج اتصل من أجل أول نشر. اكتب `stop()` بحيث يعمل في كل حالة من هذه الحالات.
- **المرسِل موجود منذ الإنشاء.** يبني التطبيق [`ChoMessageClient`](/api/message#symbol-ChoMessageClient) على `linker.sender` قبل أن يستدعي `ChoMessage.create`، ولذلك `sender` خاصية يضبطها المُنشئ. حين لا يستطيع الإرسال بعد، يرفض برمز من المحوّل: محوّل NATS بالرمز `CHO_NATS_NOT_STARTED`، ومحوّل Kafka بالرمز `CHO_KAFKA_NOT_LINKED`.
- **`request` الذي لا يتلقى جوابًا يرفض بـ `request_error`.** استورده من `@chojs/message/linker`. `request_error("CHO_MESSAGE_NO_RESPONDERS", topic)` هو الخطأ لوسيط رسائل يقول إن لا أحد يستمع، و`request_error("CHO_MESSAGE_REQUEST_TIMEOUT", topic)` لجواب لم يصل في الوقت المحدد. يطابق المستدعي عندئذ الرمزين نفسيهما على كل محوّل.
- **الرسالة غير الصالحة لا يُعاد تسليمها.** التسليم الذي يرفض بـ [`CHO_MESSAGE_INVALID_MESSAGE`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) رفضه `validate()` وسيرفضه في المرة التالية أيضًا. تعرّف عليه بـ `isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` وطبّق سياسة الرسالة الميتة فورًا.

يُستدعى `link()` مرة واحدة، عند إنشاء التطبيق. محوّلا chō يرميان خطأ عند استدعاء ثانٍ، لكي يخدم الرابط الواحد تطبيقًا واحدًا.

## توفير مرسِل للعملاء {#expose-a-sender-for-clients}

المسارات الممرَّرة إلى `link` تعالج عمليات التسليم الواردة. من أجل [رسائل العقود](/ar/message/contracts) الصادرة، وفّر `sender` ينفّذ [`Sender`](/api/message#symbol-Sender) من `@chojs/message/linker`. تابعه `publish(topic, delivery)` يرسل بايتات مع مفتاح وترويسات اختيارية. نفّذ `request(topic, delivery, options?)` لوسيط رسائل يدعم الردود والتزم بمهلة المستدعي. المرسِل الذي ينشر فقط يمكنه إغفال هذا التابع. عندئذ يرفض `ChoMessageClient` الطلبات بـ [`CHO_MESSAGE_NO_REPLIES`](/ar/reference/error-codes#CHO_MESSAGE_NO_REPLIES).

يُبلَّغ الطالب بالفشل عبر [`ReplyError`](/api/message#symbol-ReplyError). حين يقول جواب وسيط الرسائل إن المعالج فشل، يرفض `request` بـ `new ReplyError(code, description)` مبنيًّا من ذلك الجواب، كما يفعل مرسِل NATS من ترويستَي الخطأ.

## الفصل بين التسليم والإقرار {#keep-delivery-and-acknowledgment-distinct}

يوضح هذا الاستدعاء الراجع الحدّ الفاصل، مع عميل يوفّر العمليتين `ack` و`retry`. كيّف هاتين العمليتين مع وسيط الرسائل الفعلي.

```ts
import type { Delivery, Reply, Route } from "@chojs/message/linker";

interface BrokerRecord {
  delivery: Delivery;
  sendReply?(reply: Reply): Promise<void>;
  ack(): Promise<void>;
  retry(error: unknown): Promise<void>;
}

async function dispatch(route: Route, record: BrokerRecord) {
  try {
    const reply = await route.handle(record.delivery, record);
    if (reply && record.sendReply) await record.sendReply(reply);
  } catch (error) {
    await record.retry(error);
    return;
  }
  await record.ack();
}
```

في `dispatch`، يمرّر `route.handle(record.delivery, record)` البيانات المحمولة إلى المسار وسجل وسيط الرسائل بوصفه `ctx.native`. الردّ الاختياري مُرمَّز مسبقًا. انتظار `sendReply` داخل `try` يُدخل فشل الإرسال في سياسة إعادة المحاولة لهذا المحوّل. و`return` المبكر بعد `retry` يمنع الإقرار بتلك المحاولة أيضًا. ولا يعمل `ack` الأخير إلا بعد نجاح المعالجة.

لطلب له عنوان ردّ، اربط `sendReply` بذلك العنوان، وأرسل `reply.value`، وانسخ `reply.headers` إن كانت مدعومة، وانقل معرّف الارتباط الخاص بوسيط الرسائل. المحوّلات الخاصة بالأحداث فقط يمكنها تجاهل النتيجة. يعدّ هذا المثال فشل إرسال الردّ قابلًا لإعادة المحاولة، ولذلك قد يعمل التسليم مرة أخرى. لـ [محوّل Core NATS](/ar/message/nats) سياسته الخاصة، ومنها استجابة فارغة حين لا يعيد معالج الطلب شيئًا.

فشل الإقرار يقع بعد أن يكون المعالج قد كتب بيانات على الأرجح. احسب حساب إعادة التسليم عند تصميم تلك الكتابة. حدّد الترتيب، والتزامن، وحدود إعادة المحاولة، وما يحدث عند استنفاد المحاولات. يوثّق [محوّل Kafka](/ar/message/kafka) هذه القرارات لوسيط رسائل بعينه.

## اختيار نقطة الدخول العامة {#choose-the-public-entry-point}

استورد `Linker` و`Sender` من `@chojs/message/linker` لكتابة المحوّل: تسرد [واجهة API الخاصة بـ Linker](/api/message-linker) ما تصدّره. الأدوات التي تصف الاشتراكات تستورد أنواع المخطط البياني من `@chojs/message/graph`، كما تبيّن صفحة [افحص اشتراكات الرسائل](/ar/message/graph)، أما التطبيق الذي يستخدم محوّلك فيصرّح بمتحكّماته عبر `@chojs/message`. لمعرفة ما قرّره المحوّلان الموجودان، اقرأ [قارن دعم التسليم والردّ](/ar/message/transports).
