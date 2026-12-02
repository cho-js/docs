---
description: "شغّل عامل رسائل chō كمجموعة مستهلكين في Kafka، مع المواضيع المطلوب إنشاؤها وإعادة المحاولة في القسم وموضوع للرسائل الميتة ومنتج ذي أنواع."
---

# استهلك أحداث المخزون من Kafka

`@chojs/vendor-kafka` يُشرك مواضيع تطبيق رسائل chō في Apache Kafka، كمجموعة مستهلكين واحدة. يثبّت إزاحة (offset) بعد كل تسليم مسوّى، ويعيد محاولة السجل الفاشل في قسمه (partition)، وينشر السجل الذي يستمر فشله إلى موضوع للرسائل الميتة (dead letter).

المحوّل يعمل مع Apache Kafka من 3.5 إلى 4.2. مكتبة العميل التي يستخدمها، `@platformatic/kafka`، مكتوبة لـ Node.js 22.22، أو 24.6 وما بعده. على Deno 2.9 و Bun 1.4 المحوّل مختبَر على وسيط رسائل وغير مضمون: [تحقق من التسليم وإعادة المحاولة في Kafka](/ar/message/kafka-check#check-the-adapter-on-your-runtime) يشغّل تلك الاختبارات على بيئة التشغيل لديك. [Cloudflare Workers](/ar/guide/cloudflare-workers) لا يشغّل أي مستهلك Kafka.

هذه الصفحة تشغّل معالج المخزون من [البداية السريعة](/ar/message/quick-start) على وسيط رسائل محلي. الخطوات تحتاج إلى Docker، أو إلى وسيط رسائل خاص بك على المنفذ 9092.

## ابدأ بقالب CLI {#start-with-the-cli-template}

مع تثبيت [الأمر `cho`](/ar/guide/create-workspace)، المشروع المولَّد هو أقصر طريق إلى مستهلك يعمل. الخطوات من 1 إلى 5 أدناه تبني الشيء نفسه يدويًا.

```sh
cho new inventory --kind message --yes
cd inventory
```

المشروع الافتراضي هو `apps/worker`. شغّل وسيط رسائل كما في الخطوة 2 وأنشئ الموضوع `worker.hello`، أو اضبط `KAFKA_BROKERS` على قائمة عناوين وسطاء مفصولة بفواصل. ثم شغّل `cho serve worker`. بعد أن يقول العامل إنه يقرأ، انشر `{"name":"Ada"}` إلى `worker.hello` فيسجّل `Hello, Ada!`.

قيمتان افتراضيتان في القالب مهمتان عند التشغيل الأول:

- رابطه (linker) ليس له الخيار `from`، فتبدأ المجموعة من `"latest"`. الرسالة المنشورة قبل أول تشغيل للعامل تُتخطى. انشر بعد أن يبدأ العامل بالقراءة.
- رابطه ليس له موضوع `deadLetter`. الرسالة التي يستمر فشلها توقف المستهلك بعد إعادات محاولتها، وتنتهي العملية. أضف `deadLetter` كما في `worker.ts` أدناه قبل أن يواجه العامل بيانات حقيقية.

لمساحة عمل موجودة، استخدم `cho add events --kind message --yes` و `cho serve events`. اسم المشروع يحدد مجموعة المستهلكين (`events`) والموضوع النموذجي (`events.hello`) معًا. الاشتراك موجود في `app.ts`. نقطة الدخول في `main.ts` تنشئ رابط Kafka، وتشغّل المستهلك، وتغلقه عند SIGINT أو SIGTERM. هذا الفصل يتيح للاختبار المولَّد أن يسلّم الرسائل محليًا دون وسيط رسائل. لإضافة اشتراك آخر، [ولّد متحكّمًا](/ar/guide/generate) في مشروع الرسائل.

## 1. ثبّت المحوّل {#_1-install-the-adapter}

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-kafka
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-kafka
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-kafka
```

:::

مكتبة العميل تأتي مع المحوّل.

## 2. شغّل وسيط رسائل وأنشئ المواضيع {#_2-start-a-broker-and-create-the-topics}

شغّل وسيط رسائل من عقدة واحدة، مربوطًا بالواجهة المحلية.

```sh
docker run -d --rm --name cho-docs-kafka -p 127.0.0.1:9092:9092 apache/kafka:4.1.0
```

يكون جاهزًا عندما يحتوي `docker logs cho-docs-kafka` على السطر `Kafka Server started`. المحوّل لا ينشئ أي موضوع. أنشئ موضوع المعالج وموضوع رسائله الميتة، من صدفة POSIX:

```sh
for topic in books.received books.received.failed; do
  docker exec cho-docs-kafka /opt/kafka/bin/kafka-topics.sh \
    --bootstrap-server localhost:9092 --create --if-not-exists \
    --topic "$topic" --partitions 1 --replication-factor 1
done
```

## 3. احفظ العامل {#_3-save-the-worker}

احفظ هذا الملف باسم `worker.ts` بجانب `app.ts` الخاص بالبداية السريعة. هو الملف الذي تنتهي به البداية السريعة.

<<< @/examples/message/worker.ts

1. `brokers` يسرد العناوين التي يُتصل بها أولًا. `groupId: "inventory"` هو مجموعة المستهلكين: لكل نسخ العامل المجموعة نفسها، ويقسّم Kafka الأقسام بينها.
2. `from: "earliest"` يبدأ مجموعة ليس لها إزاحة مثبّتة من أول سجل محفوظ. إعادة التشغيل تتابع بعد آخر إزاحة مثبّتة.
3. `retries: 2` و `retryDelay: 500` يبقيان السجل الفاشل في قسمه لمحاولتين إضافيتين، بفاصل 500 مللي ثانية. `deadLetter` يسمّي الموضوع الذي يستلم سجلًا استنفدها.
4. `await app.start()` يتصل وينضم إلى المجموعة. إذا لم يجب أي وسيط رسائل فإنه يُرفض، وكتلة `catch` تغلق التطبيق.

::: details `app.ts`، من البداية السريعة
<<< @/examples/message/app.ts
:::

## 4. شغّل العامل {#start-the-consumer}

::: code-group

```sh [Deno]
deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Reading books.received
```

على Deno تقرأ مكتبة العميل ملفًا عند تحميلها، فيحتاج العامل إلى `--allow-read` مع `--allow-net`. `--allow-env` يسمح لـ chō بقراءة متغيّرَي التنقيح دون طلب إذن. الاتصال يبقي العملية تعمل حتى Ctrl+C.

## 5. انشر رسالة اختبار {#_5-publish-a-test-message}

في طرفية ثانية، أرسل شحنة البداية السريعة بالمنتج الذي يأتي مع وسيط الرسائل.

```sh
printf '%s\n' '{"isbn":"9780140268867"}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

طرفية العامل تطبع السطر الذي طبعه `main.ts` دون وسيط رسائل.

```text
Received 9780140268867 on books.received
```

ثم يثبّت المحوّل إزاحة السجل. [تحقق من التسليم وإعادة المحاولة في Kafka](/ar/message/kafka-check) يكمل من هنا: ينشر سجلًا يرفضه المعالج، ويقرأ رسالته الميتة، ويفحص إزاحات المجموعة. عندما تنتهي، أوقف العامل وشغّل `docker stop cho-docs-kafka`.

## اضبط خيارات الرابط {#set-the-linker-options}

| الخيار | القيمة الافتراضية | الأثر |
| --- | --- | --- |
| `brokers` | مطلوب | الوسطاء الذين يُتصل بهم أولًا، بصيغة `host:port` |
| `groupId` | مطلوب | مجموعة المستهلكين، وهي اسم التطبيق عند Kafka |
| `clientId` | قيمة `groupId` | اسم هذا العميل في سجلات الوسطاء |
| `from` | `"latest"` | من أين تبدأ المجموعة في موضوع لم تقرأه قط: `"earliest"` أو `"latest"` |
| `retries` | `3` | عدد مرات إعادة محاولة سجل فاشل |
| `retryDelay` | `1000` | المللي ثانية قبل إعادة المحاولة: رقم، أو دالة لرقم إعادة المحاولة، و `1` للأولى |
| `deadLetter` | لا شيء | موضوع الرسائل الميتة: اسم، أو دالة للموضوع المصدر |
| `concurrency` | `1` | عدد الأقسام التي يعمل فيها سجل في الوقت نفسه |
| `onFatal` | يرمي الخطأ | يُستدعى بعد أن يتوقف المستهلك من تلقاء نفسه |
| `client` | لا شيء | خيارات الاتصال في مكتبة العميل: `tls` و `sasl` و `connectTimeout` وغيرها |
| `consume` | لا شيء | خيارات مستهلك إضافية في مكتبة العميل: `sessionTimeout` و `maxBytes` و `maxWaitTime` وغيرها |

الخيار المفقود أو الخاطئ يرمي [`CHO_KAFKA_INVALID_OPTION`](/ar/reference/error-codes#CHO_KAFKA_INVALID_OPTION) من الدالة البانية، والخيار غير المعروف يرمي `CHO_CORE_UNKNOWN_OPTION`. مع `from: "latest"`، المجموعة الجديدة لا تقرأ السجلات المرسلة قبل أول تشغيل لها.

TLS و SASL يُضبطان في `client`. اختبارات chō تستخدم اتصالًا غير مشفّر، فلا يُختبر TLS ولا SASL ولا الضغط على أي بيئة تشغيل.

```ts
new KafkaLinker({
  brokers: ["kafka-1:9093", "kafka-2:9093"],
  groupId: "inventory",
  retryDelay: (retry) => 500 * 2 ** retry, // 1 s, 2 s, 4 s
  deadLetter: (topic) => topic + ".failed",
  concurrency: 8,
  client: {
    tls: {},
    sasl: { mechanism: "SCRAM-SHA-512", username: "inventory", password },
  },
  consume: { sessionTimeout: 30_000 },
});
```

## اختر سياسة الفشل {#choose-the-failure-policy}

يفشل التسليم عندما يرمي معالجه خطأ ولا يسوّيه أي معالج أخطاء. Kafka لا يستطيع رفض سجل واحد: المستهلك يثبّت موضعًا في قسم، وكل ما قبله منتهٍ. لذلك يقرر المحوّل، بهذا الترتيب.

1. **يعيد محاولة السجل في مكانه**، `retries` مرة وبفاصل `retryDelay`. القسم ينتظر في الأثناء، وهذا يحفظ ترتيبه.
2. **ثم يصبح السجل ميتًا**. يُنشر إلى موضوع `deadLetter` وتُثبَّت إزاحته. القسم يتابع.
3. **دون `deadLetter` يتوقف المستهلك** بالرمز [`CHO_KAFKA_NO_DEAD_LETTER`](/ar/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER). الإزاحة لا تُثبَّت، فيُسلَّم السجل مجددًا عندما يبدأ التطبيق من جديد. يحدث الشيء نفسه عندما يتعذر إرسال الرسالة الميتة: [`CHO_KAFKA_DEAD_LETTER_FAILED`](/ar/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED).

السجل الذي رفضه [`validate()`](/ar/message/arguments)، أي تسليم يُرفض بالرمز [`CHO_MESSAGE_INVALID_MESSAGE`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE)، يتخطى الخطوة 1 ويصبح ميتًا في الحال. معالج المخزون في هذه الصفحة يرمي `TypeError` خاصًا به، فيمر بإعادات المحاولة.

معالج الأخطاء يسوّي السجل قبل أن يرى المحوّل فشلًا. [`@Catch`](/api/message#symbol-Catch) الذي يعيد `true` أو ردًّا بديلًا ينهي التسليم كمعالَج: تُثبَّت الإزاحة، دون إعادة محاولة ودون رسالة ميتة. القواعد في [قرّر هل يُسوّى التسليم الفاشل](/ar/message/error-handling).

الرسالة الميتة هي السجل كما كان، بمفتاحه وقيمته وترويساته، مع إضافة هذه الترويسات: `cho-topic` و `cho-partition` و `cho-offset` و `cho-group` و `cho-attempts` و `cho-error`. أسماؤها مصدَّرة باسم `DEAD_LETTER_HEADERS`. لا يمكن أن يكون موضوع الرسائل الميتة هو موضوع السجل نفسه: ذلك يوقف `ChoMessage.create` بالرمز `CHO_KAFKA_INVALID_DEAD_LETTER`.

## انشر بالمنتج المرتبط {#publish-with-the-linked-producer}

ليس في Kafka ردود. ما يعيده المعالج يُهمل، و `client.request` يُرفض بالرمز [`CHO_MESSAGE_NO_REPLIES`](/ar/reference/error-codes#CHO_MESSAGE_NO_REPLIES). النتيجة التي تحتاجها خدمة أخرى سجل مستقل بذاته.

من أجل [حدث ذي أنواع](/ar/message/contracts)، احفظ `KafkaLinker` في ثابت وابنِ `ChoMessageClient` على `linker.sender`. احفظ هذا الملف باسم `publish.ts`. هو عملية ترسل فقط.

<<< @/examples/message/kafka-publish.ts

شغّله مثل العامل، مع `publish.ts` بدل `worker.ts`. يطبع السطر الأول أدناه، والعامل الذي يعمل يطبع الثاني.

```text
Published copy-17
```

```text
Received 9780140268867 on books.received
```

- المرسل موجود فور إنشاء الرابط، ويرسل بعد إنشاء التطبيق. قبل ذلك يُرفض بالرمز [`CHO_KAFKA_NOT_LINKED`](/ar/reference/error-codes#CHO_KAFKA_NOT_LINKED).
- المنتج يتصل عند أول سجل له. `app.close()` يغلقه، سواء شُغّل التطبيق أم لا، فالعملية التي ترسل فقط يجب أن تستدعي `close()` أيضًا لقطع الاتصال.
- `key: "copy-17"` هو مفتاح Kafka. السجلات ذات المفتاح الواحد تذهب إلى قسم واحد، فتبقى تحديثات النسخة الواحدة مرتّبة.

للنشر من معالج في العامل، أعطِ العميل للتطبيق كمزوّد: ذلك الملف موجود في [اقرأ التسليم وعالجه](/ar/message/handlers#publish-a-follow-up-event-from-a-handler). منتج مكتبة العميل متاح أيضًا باسم `app.linked.instance.producer`. يكتب بايتات: المفاتيح والقيم والترويسات كائنات `Buffer`.

```ts
import { Buffer } from "node:buffer";

await app.linked.instance.producer.send({
  messages: [{
    topic: "books.received",
    key: Buffer.from("copy-17"),
    value: Buffer.from(JSON.stringify({ isbn: "9780140268867" })),
  }],
});
```

`send` الذي حُلّ يبلّغ عن النشر. لا يقول إن مستهلكًا عالج السجل.

## صمّم لإعادة التسليم {#design-for-redelivery}

التسليم مرة واحدة على الأقل. يُعالج السجل مجددًا عندما يتوقف التطبيق قبل تثبيته، أو عندما ينتقل قسمه إلى نسخة أخرى في الأثناء. التثبيت الذي يفشل يُسجَّل والمستهلك يتابع، فقد يُسلَّم السجل مجددًا. استخدم معرّف حدث ثابتًا للكتابات التي يجب أن تتحمل تسليمًا ثانيًا.

سجلات القسم الواحد تُعالج واحدًا تلو الآخر، بترتيب القسم، أيًّا كانت قيمة `concurrency`. `concurrency` هو عدد السجلات من أقسام مختلفة التي تعمل في الوقت نفسه. مع `1`، وهي القيمة الافتراضية، يعالج التطبيق سجلًا واحدًا في كل مرة، والسجل الذي ينتظر إعادة محاولته يؤخر البقية. Kafka يعطي سجلات القسم مجتمعةً، فمع قيمة أكبر من `1` يقرأ المحوّل مسبقًا، حتى 1024 سجلًا، ليجد القسم التالي.

## عالج فشلًا قاتلًا للمستهلك {#handle-a-fatal-consumer-failure}

المستهلك يتوقف من تلقاء نفسه في ثلاث حالات: سجل ميت دون موضوع `deadLetter`، ورسالة ميتة يتعذر إرسالها، واتصال لم تستطع مكتبة العميل استعادته. عندها ينهي السجلات الجارية، ويغلق عملاءه، ويستدعي `onFatal` مع الخطأ. خطأ الحالتين الأوليين، وخطأ مستهلك لا يستطيع قراءة مواضيعه مجددًا، هو [`ChoError`](/api/core#symbol-ChoError) يحمل رمزًا: `CHO_KAFKA_NO_DEAD_LETTER` أو `CHO_KAFKA_DEAD_LETTER_FAILED` أو `CHO_KAFKA_CONSUME_FAILED`. خاصيته `cause` هي خطأ المعالج أو خطأ العميل.

دون `onFatal` يُرمى الخطأ كاستثناء غير ملتقَط، وهذا ينهي العملية، كي يعيد تشغيل العامل ما يشغّله. لفعل شيء آخر، أعطِ `onFatal` لرابط `worker.ts`.

```ts
new KafkaLinker({
  brokers: ["localhost:9092"],
  groupId: "inventory",
  onFatal: async (error) => {
    console.error("The Kafka consumer stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

## افحص القسم والإزاحة الحاليين {#inspect-the-current-partition-and-offset}

في المعالج، `ctx.key` و `ctx.headers` سلاسل نصية. المفتاح أو الترويسة غير الصالحة بترميز UTF-8 يُفكّ ترميزها بمحارف الاستبدال، وعندما تتكرر ترويسة تُعتمد الأخيرة. البايتات، وكل الترويسات، موجودة في `ctx.native`، وهو [`KafkaNative`](/api/vendor-kafka#symbol-KafkaNative): سجل مكتبة العميل ورقم المحاولة.

```ts
import type { KafkaNative } from "@chojs/vendor-kafka";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as KafkaNative;
  attempt; //               1 the first time, 2 on the first retry
  message.partition; //     number
  message.offset; //        bigint
  message.timestamp; //     bigint, in milliseconds
  message.key; //           the bytes of the key
  message.headerEntries; // every header, as bytes, repeated ones included
}
```

المعالج الذي يقرأ `ctx.native` يعمل على هذا المحوّل فقط. مع `app.handle` لا يوجد سجل أصلي.

## أشياء ينبغي معرفتها {#things-to-know}

- **المحوّل لا ينشئ أي موضوع**، ومنها موضوع الرسائل الميتة. أنشئها، أو دع وسيط الرسائل يفعل ذلك بإعداده `auto.create.topics.enable`.
- **الموضوع يحتفظ باسمه**. موضوع chō `books.received` هو موضوع Kafka `books.received`. الموضوع الأطول من 249 حرفًا، وهو حد Kafka، يوقف `ChoMessage.create` بالرمز `CHO_KAFKA_INVALID_TOPIC`.
- **سجل الحذف (tombstone) يصل كقيمة فارغة**. لسجل دون قيمة، `ctx.value` ليس فيه بايتات، و `ctx.text()` هو `""` و `ctx.json()` هو `undefined`.
- **مجموعة مستهلكين واحدة تقرأ كل مواضيع** التطبيق، والرابط يخدم تطبيقًا واحدًا. تمرير `KafkaLinker` نفسه إلى `ChoMessage.create` ثانٍ يرمي `CHO_KAFKA_ALREADY_LINKED`.
- **`app.close()`** يوقف القراءة، وينتظر السجلات الجارية، ويغادر المجموعة، ويقطع الاتصال. السجل الذي لم ينتهِ لا يُثبَّت، ويسلّمه Kafka مجددًا.

لمعرفة معنى رمز ما، راجع [تشخيص إخفاق في التطبيق](/ar/reference/errors). `CHO_DEBUGLOG=cho:kafka,cho:message` يتتبّع المستهلك وكل تسليم، كما يصف [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging). يفصل [تقرير التوافق](/ar/reference/compatibility#note-16) بين الدعم الرسمي لـ Node.js والتشغيل المختبَر على وسيط رسائل على Deno و Bun.
