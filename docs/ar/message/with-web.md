---
description: "أعطِ متحكّم HTTP ومشترك رسائل نسخ الخدمات نفسها باستخدام ChoMessage.from، وأغلق مستمعًا ومستهلكًا بالترتيب."
---

# شارك مخزنًا بين HTTP والرسائل

يستطيع متحكّم HTTP ومشترك رسائل استخدام نسخة المخزون نفسها. أنشئ تطبيق الويب أولًا ومرّر حاقنه إلى `ChoMessage.from`. عندئذ يكون التحديث الذي يجريه المشترك مرئيًّا لمعالج HTTP.

## شغّل نقطتَي الدخول في عملية واحدة {#run-both-entry-points-in-one-process}

في [مشروع معدّ لبيئة التشغيل لديك](/ar/guide/getting-started)، أضف الحزمتين.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message
```

:::

احفظ ما يلي باسم `main.ts`. لا يحتاج إلى وسيط رسائل ولا إلى منفذ: يسلّم رسالة واحدة ويرسل طلب HTTP واحدًا في الذاكرة.

<<< @/examples/shared/app.ts

1. `providers: [Inventory]` يسجّل مخزونًا واحدًا في `Library`. المتحكّمان كلاهما يسمّيانه في تبعيات الباني.
2. `ChoWeb.create(Library)` يهيّئ ذلك المخزون. `ChoMessage.from(web.injector)` يحلّ متحكّم الرسائل وفق التعريف نفسه.
3. `messages.handle` ينتظر إدراج `copy-17`. استدعاء `web.handler` الذي يليه يقرأ ذلك المفتاح من المجموعة المشتركة.
4. كتلة `finally` الداخلية تغلق استقبال الرسائل. كتلة `finally` الخارجية تغلق تطبيق الويب الذي يملك النسخ المشتركة.

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```json
{"received":true}
```

على Deno، يتيح `--allow-env` لـ chō قراءة متغيّرَي التنقيح دون طلب إذن. تكرار مفتاح الشحنة نفسه يترك المجموعة بلا تغيير.

## جرّب: مخزنان بالخطأ {#try-it-two-stores-by-mistake}

في `main.ts`، ضع `ChoMessage.create(Library)` مكان `ChoMessage.from(web.injector)` وشغّله من جديد.

```json
{"received":false}
```

`create` يبني حاقنًا ثانيًا له `Inventory` خاص به. أضاف المشترك المفتاح إلى هذا الثاني، وقرأ معالج HTTP الأول. أعِد `ChoMessage.from(web.injector)` إلى مكانه.

## احصر البرمجيات الوسيطة (middleware) في ناقلها {#scope-middleware-to-its-transport}

أبقِ متحكّمات HTTP ومتحكّمات الرسائل منفصلة. في وحدة تعرّف النوعين، ضع [`@Middlewares`](/api/message#symbol-Middlewares) و[`@Catch`](/api/message#symbol-Catch) الخاصة بناقل معيّن على المتحكّمات أو التوابع. التعريف على مستوى الوحدة مرئي لخطَّي المعالجة كليهما، وسياقاتهما ونتائجهما مختلفة.

## من يملك الحاقن {#who-owns-the-injector}

اضبط استبدال المزوّدين على `ChoWeb.create`. `ChoMessage.from` يستعير الحاقن ويقبل `prefix` و`linker` و`onError` خاصة به. إعطاؤه `overrides` يُرفض بالرمز `CHO_CORE_UNKNOWN_OPTION`. إغلاق المستهلك يُنهي عمليات تسليمه ويترك التبعيات المشتركة متاحة للمالك.

## شغّل مستمعًا ومستهلكًا معًا {#run-a-listener-and-a-consumer-together}

الخدمة المنشورة تستمع على منفذ وتستهلك من وسيط رسائل في عملية واحدة. في `main.ts`، أبقِ الأصناف وضع ما يلي مكان كل شيء من `const web` إلى النهاية. أضف الاستيرادات التي تستخدمها الأسطر الجديدة: `process` من `node:process`، و`serve` من `@chojs/web/serve` و`KafkaLinker` من `@chojs/vendor-kafka`.

<<< @/examples/message/with-web-server.ts#entry

ترتيب `shutdown` مهم. يُغلق المستمع أولًا، فلا يصل طلب جديد، و`closeTimeout` يحدّ مدة انتظار الطلبات الجارية. يُغلق المستهلك ثانيًا: يوقف الاستقبال وينتظر عمليات تسليمه، وهي قد تكتب بعدُ في المخزن المشترك. يُغلق تطبيق الويب أخيرًا، لأنه يملك الحاقن ويحرّر النسخ المشتركة. `messages.close()` لا يحرّرها أبدًا.

تحتاج نقطة الدخول هذه إلى `@chojs/vendor-kafka`، ووسيط رسائل قيد التشغيل والموضوعين `books.received` و`books.received.failed`: الأوامر في [استهلك أحداث المخزون من Kafka](/ar/message/kafka). إذا كان الملف `worker.ts` من تلك الصفحة يعمل، فأوقفه أولًا، لأن كليهما يستخدم المجموعة `inventory` وسيتقاسمان السجلات. على Deno أمر التشغيل هو `deno run --allow-read --allow-net --allow-env main.ts`. على Node.js وBun هو الأمر المذكور أعلاه.

والخدمة قيد التشغيل، يجيب `curl http://localhost:3000/shipments/copy-17` بـ `{"received":false}`. انشر سجلًّا بالمفتاح `copy-17`، مثلًا بالملف `publish.ts` من [صفحة Kafka](/ar/message/kafka#publish-with-the-linked-producer)، فيجيب الطلب نفسه بـ `{"received":true}`.
