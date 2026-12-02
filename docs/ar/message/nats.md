---
description: "شغّل عامل رسائل chō على Core NATS، وانشر حدثًا إليه، واطلب منه ردًّا بعميل محدّد الأنواع، وحدّد ما يُبلَّغ به الطالب عند الإخفاق."
---

# اطلب ردًّا من خدمة عبر NATS

استخدم `@chojs/vendor-nats` عندما يحتاج المستدعي إلى جواب من خدمة رسائل قيد التشغيل. كل موضوع كامل في chō يصبح subject في NATS بالاسم نفسه. إذا اشتركت عدة نسخ في مجموعة الطابور نفسها، يختار NATS واحدة منها لمعالجة كل رسالة.

تشغّل هذه الصفحة معالج المخزون من [البداية السريعة](/ar/message/quick-start) والبحث عن الرف من [مشاركة عقد رسالة بين الخدمات](/ar/message/contracts) في عامل واحد. ثم تنشر شحنة إلى العامل وتطلب منه رفًّا. تحتاج الخطوات إلى Docker، أو إلى خادم NATS خاص بك على المنفذ 4222.

## 1. ثبّت المحوّل وناقلًا {#_1-install-the-adapter-and-a-transport}

المحوّل لا يستورد أي ناقل. يعطيه التطبيق اتصالًا تنشئه حزمة الناقل الخاصة ببيئة التشغيل: `@nats-io/transport-deno` على Deno، و`@nats-io/transport-node` على Node.js وعلى Bun.

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-nats jsr:@nats-io/transport-deno
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-nats
npm install @nats-io/transport-node
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-nats
bun add @nats-io/transport-node
```

:::

## 2. شغّل خادم NATS {#_2-start-a-nats-server}

شغّل خادمًا في طرفية خاصة به واتركه يعمل. يربطه هذا الأمر بالواجهة المحلية. يكون جاهزًا عندما يظهر في سجله `Server is ready`.

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2
```

ليس في Core NATS دفق (stream) ولا موضوع يجب إنشاؤه قبل أن يبدأ العامل.

## 3. احفظ العامل {#_3-save-the-worker}

الناقل هو السطر الوحيد الذي يختلف بين بيئات التشغيل. احفظه باسم `transport.ts`، وكل ملف آخر في هذه الصفحة يستورد `connect` منه.

::: code-group

<<< @/examples/message/transport.deno.ts [Deno]

<<< @/examples/message/transport.ts [Node.js]

<<< @/examples/message/transport.ts [Bun]

:::

احفظ العامل باسم `worker.ts`. إذا كان في المشروع ملف `worker.ts` من البداية السريعة، وهو يستخدم Kafka، فهذا الملف يحلّ محلّه.

<<< @/examples/message/nats-worker.ts

1. `Worker` يستورد وحدتَي الميزة، فيكون للتطبيق موضوعان: `books.received`، وهو حدث، و`books.locate`، وهو طلب له ردّ.
2. `connect` دالة يستدعيها المحوّل مرة واحدة، عند `start()`. الخوادم وبيانات الاعتماد وTLS وسياسة إعادة الاتصال هي خيارات `connect` الخاصة بالناقل.
3. `queue: "library"` هي مجموعة الطابور. أعطِ كل نسخة من هذا العامل الاسم نفسه فيعطي NATS كل رسالة لواحدة منها.
4. `await app.start()` يتصل، ويكتمل عندما تصبح الاشتراكات لدى الخادم. إذا تعذّر الوصول إلى الخادم يُرفض بخطأ الناقل، وتغلق كتلة `catch` التطبيق.

::: details الملفات الثلاثة التي يستوردها `worker.ts`
`app.ts`، من البداية السريعة:

<<< @/examples/message/app.ts

`contracts.ts` و`shelves.ts`، من صفحة العقد:

<<< @/examples/message/contracts.ts

<<< @/examples/message/shelves.ts
:::

## 4. شغّل العامل {#_4-run-the-worker}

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

يُبقي الاتصال العملية قيد التشغيل حتى Ctrl+C. على Deno، يسمح `--allow-net` بالاتصال، ويتيح `--allow-env` لـ chō قراءة متغيّرَي التنقيح دون طلب إذن.

## 5. انشر رسالة اختبار {#_5-publish-a-test-message}

احفظ هذا الملف باسم `publish.ts`. هو عميل NATS عادي لا يحتوي على chō، كما يكون ناشر مكتوب بلغة أخرى.

<<< @/examples/message/nats-publish.ts

شغّله في طرفية ثانية.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env publish.ts
```

```sh [Node.js]
npx tsx publish.ts
```

```sh [Bun]
bun run publish.ts
```

:::

يطبع الناشر السطر الأول أدناه، وتطبع طرفية العامل السطر الثاني.

```text
Published {"isbn":"9780140268867"}
```

```text
Received 9780140268867 on books.received
```

إذا كانت أداة سطر الأوامر `nats` مثبّتة، فإن `nats pub books.received '{"isbn":"9780140268867"}'` ينشر الرسالة نفسها.

انشر الآن شحنة يرفضها المعالج: أضف `'{"isbn":17}'` إلى الأمر، كما في `npx tsx publish.ts '{"isbn":17}'`. يطبع الناشر سطره ولا يطبع العامل شيئًا. رمى المعالج خطأ، ولم يطلب أحد ردًّا، وليس لدى Core NATS ما يسلّمه مرة أخرى: ضاعت الرسالة. شغّل العامل مع `CHO_DEBUGLOG=cho:nats` لترى إخفاقًا كهذا في سجله. للأحداث التي يجب ألا تضيع، تابع مع [سلّم أحداث المخزون عبر NATS JetStream](/ar/message/jetstream).

## 6. اطلب ردًّا {#_6-ask-for-a-reply}

احفظ هذا الملف باسم `client.ts`. هو تطبيق ثانٍ، بلا معالج خاص به، يملك اتصالًا ويرسل عبر `linker.sender`.

<<< @/examples/message/nats-client.ts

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

أعاد المعالج في `shelves.ts` القيمة `"B2"` للطلب الأول ورمى `new ReplyError(404, "Unknown copy")` للثاني. أرسل المحوّل ذلك الرمز وذلك الوصف، ورُفض العميل بالخطأ `ReplyError` نفسه. تسرد [مشاركة عقد رسالة بين الخدمات](/ar/message/contracts#send-through-a-broker) كل ما عدا ذلك مما يمكن أن يلاحظه الطالب.

### جرّب: لا أحد يجيب {#try-it-nobody-answers}

أوقف العامل بـ Ctrl+C وشغّل `client.ts` مرة أخرى.

```text
copy-17 CHO_MESSAGE_NO_RESPONDERS
copy-99 CHO_MESSAGE_NO_RESPONDERS
```

يخبر NATS الطالب فورًا بأن لا اشتراك يستمع على هذا الـ subject، ويُرفض المرسِل بالرمز [`CHO_MESSAGE_NO_RESPONDERS`](/ar/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS). عندما يوجد مشترك ولا يجيب في الوقت المحدد، يكون الرمز [`CHO_MESSAGE_REQUEST_TIMEOUT`](/ar/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT). ينتظر الطلب 1000 مللي ثانية ما لم يحدّد الطلب أو العميل `timeout`. شغّل العامل من جديد لبقية الصفحة.

## اختر بين طلب وحدث {#choose-between-a-request-and-an-event}

المعالج لا يعرف هل ينتظر مستدعيه أم لا. المعالج نفسه يخدم `publish` و`request`.

| نتيجة الاشتراك | الرسالة تطلب ردًّا | الرسالة لا تطلب ردًّا |
| --- | --- | --- |
| يعيد قيمة | يستلم الطالب الحمولة المرمّزة وأي [ترويسات ردّ](/ar/message/replies#attach-headers-to-a-reply) | يتجاهل المحوّل القيمة. يذكر سجل `cho:nats` ذلك مرة واحدة لهذا المعالج |
| لا يعيد شيئًا | يستلم الطالب ردًّا فارغًا، فلا ينتظر انقضاء مهلته | تنتهي المعالجة |
| يخفق بعد معالجة الأخطاء في chō | يستلم الطالب ردّ خطأ | يضيع الحدث. الإخفاق مسجّل في سجل `cho:nats` |

يسلّم Core NATS مرة واحدة على الأكثر. الرسالة المنشورة حين لا تستمع أي نسخة، أو حين ينقطع الاتصال، لا تُستلم. استخدم طلبًا عندما يحتاج المستدعي إلى معرفة النتيجة.

## اضبط الرابط (linker) {#configure-the-linker}

| الخيار | القيمة الافتراضية | ما يتحكم فيه |
| --- | --- | --- |
| `connect` | مطلوب | دالة تفتح الاتصال عند `start()`. الرابط يملك هذا الاتصال ويغلقه عندما يُغلق التطبيق |
| `queue` | مطلوب | مجموعة الطابور. أعطِ نسخ الخدمة الواحدة الاسم نفسه لتقسيم العمل بينها |
| `concurrency` | `1` | عدد المعالجات الجارية **لكل موضوع**. القيمة `1` تحفظ الترتيب داخل الموضوع. المواضيع لا ينتظر بعضها بعضًا |
| `errorReply` | `500 Internal Error` | ما يُبلَّغ به الطالب عن خطأ ليس `ReplyError`: `(error, message) => ({ code, description, value? })` |
| `onFatal` | يرمي الخطأ | يُستدعى بعد أن يتوقف المحوّل من تلقاء نفسه |
| `jetstream` | لا شيء | دفوق التطبيق. خياراته في [سلّم أحداث المخزون عبر NATS JetStream](/ar/message/jetstream) |

خيار ناقص أو خاطئ يجعل الباني يرمي [`CHO_NATS_INVALID_OPTION`](/ar/reference/error-codes#CHO_NATS_INVALID_OPTION)، وخيار غير معروف يجعله يرمي `CHO_CORE_UNKNOWN_OPTION`. إذا أعادت `connect` شيئًا غير اتصال NATS، يُرفض `start()` بالرمز `CHO_NATS_INVALID_CONNECTION`.

في `@nats-io/nats-core` أيضًا `wsconnect`، وهو يتصل عبر WebSockets على أي بيئة تشغيل. يقبل المحوّل اتصاله، واختبارات chō لا تغطيه.

## حدّد ما يُبلَّغ به المستدعي عند الإخفاق {#map-a-failure-for-the-caller}

الطلب الذي أخفق يُجاب بردّ خطأ: حمولة فارغة والترويستان اللتان تجيب بهما خدمة NATS، `Nats-Service-Error-Code` و`Nats-Service-Error`. ما تحملانه يتوقف على الخطأ.

| أخفق التسليم بسبب | الرمز | الوصف |
| --- | --- | --- |
| [`ReplyError`](/api/message#symbol-ReplyError) رماه المعالج | قيمة `code` فيه | قيمة `description` فيه |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE)، أي طلب رفضه `validate()` | `400` | `Bad Request` |
| أي خطأ آخر | `500` | `Internal Error` |

رسالة الخطأ الأصلي تُسجَّل ولا تُرسل أبدًا، لأنها قد تخبر الطالب بما لا ينبغي أن يعرفه. القاعدة الخاصة بالمعالج في [أعِد ردًّا من اشتراك](/ar/message/replies#tell-the-requester-what-failed): ارمِ `ReplyError` حيث يعرف المعالج ما يقوله. أما `errorReply` فلكل خطأ آخر. لا يُستدعى من أجل `ReplyError`. يستلم الخطأ ورسالة NATS، ويعيد رمزًا ووصفًا وحمولة اختيارية. عندما لا يعيد شيئًا، يُرسل الجواب الافتراضي المذكور في الجدول.

```ts
class IndexOffline extends Error {}

new NatsLinker({
  connect: () => connect({ servers: "127.0.0.1:4222" }),
  queue: "library",
  errorReply: (error) =>
    error instanceof IndexOffline
      ? { code: 503, description: "Shelf index offline" }
      : undefined, // the default answer
});
```

[`@Catch`](/api/message#symbol-Catch) الذي يعيد قيمة ليس ردّ خطأ. تُرسل قيمته ردًّا ناجحًا عاديًّا، بلا ترويسات خطأ. الردّ الذي يتعذّر إرساله، كردّ أكبر مما يقبله الخادم أو ردّ فيه ترويسة يرفضها NATS، يُسجَّل بالرمز `CHO_NATS_REPLY_FAILED`، ويستلم الطالب ردّ خطأ عنه.

## استخدم الاتصال مباشرة {#use-the-connection-directly}

الطالب لا يحتاج إلى chō. أي عميل NATS يستطيع أن يسأل العامل، ويقرأ الخطأ من الترويستين اللتين يصدّر `@chojs/vendor-nats` اسميهما باسم `ERROR_HEADERS`. احفظ هذا الملف باسم `request.ts` وشغّله بأمر `publish.ts`، مع اسم الملف الجديد.

<<< @/examples/message/nats-request.ts

```text
copy-17 B2
copy-99 404 Unknown copy
```

يحمل الطلب `"copy-17"` بصيغة JSON، مع علامتَي الاقتباس، لأن المشترك معرَّف بعقد. بأداة `nats` يكون الطلب نفسه `nats request books.locate '"copy-17"'`. اقرأ ترويسة الخطأ قبل فكّ ترميز الحمولة: حمولة ردّ الخطأ فارغة.

داخل تطبيق chō، الاتصال نفسه هو `app.linked.instance` بعد أن يكتمل `start()`. نوعه هو نوع ما تعيده دالة `connect` الخاصة بك.

```ts
await app.start();
const nc = app.linked.instance;

nc.publish("books.received", JSON.stringify({ isbn: "9780140268867" }));
const reply = await nc.request("books.locate", JSON.stringify("copy-17"));
```

قراءة `app.linked.instance` قبل أن يكتمل `start()` ترمي [`CHO_NATS_NOT_STARTED`](/ar/reference/error-codes#CHO_NATS_NOT_STARTED). ويُرفض `linker.sender` بالرمز نفسه عندما يُستخدم قبل استدعاء `start()`.

## اقرأ رسالة NATS الأصلية {#read-the-native-nats-message}

في المعالج، يحتوي `ctx.headers` على القيمة الأولى لكل ترويسة وتكون قيمة `ctx.key` هي `undefined`، لأن NATS ليس فيه مفتاح. المفتاح المعطى إلى `client.publish` لا يُرسل. للترويسات المكررة أو عنوان الردّ، اقرأ رسالة مكتبة العميل من `ctx.native`.

```ts
import type { NatsNative } from "@chojs/vendor-nats";

@Subscribe("audited")
audited(ctx: ChoMessageContext) {
  const { message } = ctx.native as NatsNative;
  message.subject; //                   "books.audited"
  message.reply; //                     where a reply goes, when one was asked
  message.headers?.values("Branch"); // every value of a repeated header
}
```

المعالج الذي يقرأ `ctx.native` يعمل على هذا المحوّل فقط. مع `app.handle` لا توجد رسالة أصلية.

## عالج اتصالًا مغلقًا أو اشتراكًا مرفوضًا {#handle-a-closed-connection-or-a-refused-subscription}

يتوقف المحوّل من تلقاء نفسه في حالتين. أُغلق الاتصال والعميل لا يتصل من جديد: `CHO_NATS_CONNECTION_CLOSED`. أو أخفق اشتراك، كما يحدث لاشتراك يرفضه الخادم: `CHO_NATS_SUBSCRIPTION_FAILED`. عندئذ يُنهي الرسائل الجارية، ويغلق ما بقي مفتوحًا ويستدعي `onFatal` بالخطأ، وقيمة `cause` فيه هي خطأ العميل.

من دون `onFatal` يُرمى الخطأ استثناءً غير ملتقَط، فتنتهي العملية، كي يعيد تشغيلَ العامل ما يشغّله. لفعل شيء آخر، أعطِ `onFatal` لرابط `worker.ts`.

```ts
new NatsLinker({
  connect: () =>
    connect({ servers: "127.0.0.1:4222", maxReconnectAttempts: -1 }),
  queue: "library",
  onFatal: async (error) => {
    console.error("The NATS adapter stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

يتصل nats.js من جديد تلقائيًّا، 10 مرات افتراضيًّا بفاصل ثانيتين. الخيار `maxReconnectAttempts: -1` يجعله لا يتوقف عن المحاولة أبدًا. ما يُنشر أثناء انقطاع الاتصال لا يُستلم.

## أمور ينبغي معرفتها {#things-to-know}

- **الطلب المرسل إلى subject تابع لدفق لا يجيب عنه المعالج.** مع الخيار `jetstream`، الطلب المرسل إلى subject يلتقطه دفق يكتمل بإقرار التخزين من JetStream، مثل `{"stream":"INVENTORY","seq":7}`. المرسِل لا يرفضه. أبقِ المواضيع التي تطلب منها ردًّا خارج الدفوق، واستخدم `publish` للأخرى.
- **الرابط يخدم تطبيقًا واحدًا.** تمرير `NatsLinker` نفسه إلى `ChoMessage.create` ثانٍ يرمي `CHO_NATS_ALREADY_LINKED`.
- **المعالج البطيء يخزّن الرسائل في الذاكرة.** يرسل NATS الرسائل بالسرعة التي تُنشر بها، ويُبقي العميل الرسائل المنتظرة في ذاكرة العامل. المعالج الذي يبقى أبطأ من ناشريه يحتاج إلى [دفق](/ar/message/jetstream)، وهو يحفظها على الخادم.
- **الإغلاق يجيب عمّا استُلم.** `app.close()` يطلب من الخادم ألا يرسل المزيد، ويعالج كل رسالة سبق استلامها ويجيب عنها، ثم يغلق الاتصال. الطلب المرسل بعد ذلك يذهب إلى نسخة أخرى من مجموعة الطابور، أو يخفق فورًا لعدم وجود مجيب.
- **الرسالة التي بلا حمولة** تصل إلى معالجها بقيمة فارغة: `ctx.text()` يعيد `""` و`ctx.json()` يعيد `undefined`.

لمعرفة معنى رمز ما، انظر [تشخيص إخفاق في التطبيق](/ar/reference/errors). المتغيّر `CHO_DEBUGLOG=cho:nats,cho:message` يتتبّع الاشتراكات وعمليات التسليم، كما يصف [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging).
