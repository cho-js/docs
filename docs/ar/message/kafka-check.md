---
description: "تحقق على وسيط Kafka محلي مما يفعله محوّل chō بسجل فاشل، واقرأ رسالته الميتة، وافحص الإزاحات المثبّتة للمجموعة."
---

# تحقق من التسليم وإعادة المحاولة في Kafka

استخدم وسيط رسائل محليًا لفحص الأجزاء التي لا يغطيها اختبار اشتراك في الذاكرة: إعادات المحاولة، والرسالة الميتة (dead letter)، والإزاحات (offsets) المثبّتة. هذه الجولة تكمل [استهلك أحداث المخزون من Kafka](/ar/message/kafka). ترسل سجلًا يقبله المعالج وسجلًا يرفضه، وتفحص ما ثبّته المحوّل.

## 1. ابدأ من صفحة Kafka {#_1-start-from-the-kafka-page}

نفّذ الخطوات من 1 إلى 4 في صفحة Kafka. تترك ثلاثة أشياء تعمل أو في مكانها:

- وسيط الرسائل `cho-docs-kafka` على `127.0.0.1:9092`، وفي سجله السطر `Kafka Server started`؛
- الموضوعان `books.received` و `books.received.failed`، ولكل منهما قسم (partition) واحد، فيسهل تتبّع الإزاحات أدناه؛
- `worker.ts`، يعمل بالمجموعة `inventory` مع `retries: 2` و `deadLetter: (topic) => topic + ".failed"`، بعد أن طبع `Reading books.received`.

الأرقام في هذه الصفحة هي أرقام موضوع جديد. إذا نشرت في الخطوة 5 من صفحة Kafka، فكل إزاحة أدناه أعلى بعدد السجلات التي أُرسلت من قبل.

## 2. انشر شحنة صالحة وشحنة غير صالحة {#_2-publish-a-valid-and-an-invalid-shipment}

```sh
printf '%s\n' '{"isbn":"9780140268867"}' '{"isbn":17}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

العامل يطبع سطرًا واحدًا، للسجل الأول.

```text
Received 9780140268867 on books.received
```

السجل الثاني يفشل في فحص المعالج. مع `retries: 2` يحصل على محاولة أولى وإعادتَي محاولة، بفاصل 500 مللي ثانية، ولا يطبع شيئًا. ثم ينشره المحوّل إلى `books.received.failed`. اقرأ تلك الرسالة الميتة:

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server localhost:9092 --topic books.received.failed \
  --from-beginning --max-messages 1 --property print.headers=true
```

توقّع الحمولة الأصلية `{"isbn":17}` وترويسات التشخيص، ومنها `cho-topic:books.received` و `cho-group:inventory` و `cho-attempts:3` و `cho-error:Expected a string isbn`. المحوّل يثبّت السجل المصدر بعد نشر الرسالة الميتة.

## 3. افحص تقدّم المجموعة {#_3-inspect-the-group-s-progress}

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-consumer-groups.sh \
  --bootstrap-server localhost:9092 --describe --group inventory
```

لموضوع جديد يحمل هذين السجلين، انتظر حتى يصل `CURRENT-OFFSET` إلى `2` و `LAG` إلى `0`. أوقف العامل بـ Ctrl+C، ثم شغّله مجددًا بالمجموعة نفسها. يطبع `Reading books.received` ولا يطبع أي سطر `Received`: للسجلين إزاحات مثبّتة، و `from: "earliest"` ينطبق فقط على مجموعة ليس لها أي إزاحة. السجل الصالح الجديد يُعالج فور وصوله.

الإزاحة التي تتحرك تخبرك أن سجلًا سُوّي، كمعالَج أو كرسالة ميتة. لا تستطيع أن تخبرك هل نجحت كتابة المعالج. افحص الأثر الجانبي، أو موضوع الرسائل الميتة، مع الموضع المثبّت.

## 4. عندما لا تصل الرسالة الميتة {#_4-when-the-dead-letter-does-not-arrive}

إذا انتظر مستهلك الرسائل الميتة دون أن يطبع شيئًا، فافحص ما يلي بالترتيب:

- عنوان `brokers` الخاص بالعامل و `groupId` الخاص به.
- معالج أخطاء. [`@Catch`](/api/message#symbol-Catch) أو `onError` الذي يسوّي الخطأ بـ `true` أو بردّ بديل يتجاوز إعادات المحاولة والرسالة الميتة: يُثبَّت السجل كمعالَج.
- طرفية العامل. دون الخيار `deadLetter`، أو عندما يتعذر إرسال الرسالة الميتة، يتوقف المستهلك بالرمز [`CHO_KAFKA_NO_DEAD_LETTER`](/ar/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER) أو [`CHO_KAFKA_DEAD_LETTER_FAILED`](/ar/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED)، وتنتهي العملية بذلك الخطأ.

لرؤية كل محاولة، شغّل العامل مع تفعيل سجل التنقيح. المتغيّر مذكور في [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging).

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:message,cho:kafka deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:message,cho:kafka npx tsx worker.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:message,cho:kafka bun run worker.ts
```

:::

أوقف العامل وشغّل `docker stop cho-docs-kafka` للتخلص من وسيط الرسائل المحلي وبياناته.

## افحص المحوّل على بيئة التشغيل لديك {#check-the-adapter-on-your-runtime}

هذا القسم اختياري ويحتاج إلى مستودع chō، لأن اختبارات المحوّل ليست جزءًا من الحزمة المنشورة. تغطي الإزاحات المثبّتة، وإعادات المحاولة، وترتيب القسم، وإعادة توازن المجموعة، على وسيط رسائل حقيقي. يشغّلها CI الخاص بـ chō على Node.js. شغّلها بنفسك قبل أن تعتمد على المحوّل على Deno أو Bun، أو بعد ترقية مكتبة العميل.

```sh
git clone https://github.com/cho-js/cho.git
cd cho
deno install
tools/brokers.sh start kafka
```

`tools/brokers.sh` يحتاج إلى Docker وإلى أن يكون المنفذ 9092 متاحًا. يشغّل وسيط رسائل اسمه `cho-kafka` وينتظر حتى يصبح جاهزًا. ضبط `KAFKA_BROKERS` يفعّل اختبارات وسيط الرسائل. أمر Node.js يحتاج إلى `tsx` في المسار.

::: code-group

```sh [Deno]
KAFKA_BROKERS=localhost:9092 deno test --allow-all vendor/kafka/kafka_test.ts
```

```sh [Node.js]
KAFKA_BROKERS=localhost:9092 npx tsx --test vendor/kafka/kafka_test.ts
```

```sh [Bun]
KAFKA_BROKERS=localhost:9092 bun test --timeout 120000 vendor/kafka/kafka_test.ts
```

:::

شغّل `tools/brokers.sh stop` لإزالة وسيط الاختبار. الاختبارات التي لا تحتاج إلى وسيط رسائل، واختبارات NATS و JetStream على خادم حقيقي، تعمل في CI على Node.js و Deno و Bun. لـ Cloudflare Workers [مهمة اختبار workerd](/ar/guide/cloudflare-workers#what-runs-in-workerd) خاصة به.
