---
description: "أعِد قيمة من تابع @Subscribe ردًّا على رسالة، وأرفق بها ترويسات، وأبلغ الطالب بالإخفاق باستخدام ReplyError."
---

# أعِد ردًّا من اشتراك

يستطيع الاشتراك أن يعيد قيمة إلى مستدعيه. في التسليم المحلي، يعيد `await app.handle(topic, delivery)` الردّ المرمّز، أو `undefined` إذا اكتمل المعالج بلا ردّ. المثال أدناه بحث عن رف على الموضوع `books.locate`. الصفحات التالية تحتفظ بهذا البحث وتضيف إليه: [عقدًا](/ar/message/contracts) مع عميل محدّد الأنواع، ثم [اتصال NATS](/ar/message/nats).

## شغّل بحثًا عن رف {#run-a-shelf-lookup}

في مشروع فيه `@chojs/message`، كمشروع [البداية السريعة](/ar/message/quick-start)، احفظ المثال باسم `replies.ts`. يحمل الطلب معرّف نسخة نصًّا عاديًّا، والردّ هو تسمية الرف نصًّا عاديًّا. النسخة غير المعروفة إخفاق ينبغي أن يعلم به الطالب، لذا يرمي المعالج `ReplyError` برمز ووصف.

<<< @/examples/message/replies.ts

`ctx.text()` يقرأ معرّف النسخة غير المحاط بعلامات اقتباس. مسار النجاح يعيد سلسلة نصية، يرسلها chō بصورة بايتات UTF-8. يتحقق المستدعي من وجود ردّ قبل فكّ ترميز بايتاته. للنسخة غير المعروفة يُرفض `handle` بالخطأ `ReplyError` نفسه، ويقرأ المستدعي `code` و`description` منه.

::: code-group

```sh [Deno]
deno run --allow-env replies.ts
```

```sh [Node.js]
npx tsx replies.ts
```

```sh [Bun]
bun run replies.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

على Deno، يتيح `--allow-env` لـ chō قراءة متغيّرَي التنقيح دون طلب إذن.

## اختر صيغة الردّ {#choose-the-reply-format}

تنطبق هذه القواعد على اشتراك معرَّف بسلسلة موضوع. [الاشتراك المعرَّف بعقد](/ar/message/contracts) يرمّز القيمة التي يعيدها المعالج بصيغة JSON، حتى لو كانت سلسلة نصية. عميله المحدّد الأنواع يفكّ ترميز ذلك الـ JSON ويشغّل مدقّق الردّ إن وُجد.

| الاشتراك يعيد | ما يستلمه المستدعي |
| --- | --- |
| لا شيء أو `undefined` | `undefined`. نجحت المعالجة بلا ردّ |
| سلسلة نصية | بايتاتها بترميز UTF-8. اقرأها بـ `new TextDecoder().decode(reply.value)` |
| `ArrayBuffer` أو مصفوفة محدّدة النوع أو `DataView` | بيانات ثنائية. في حالة العرض (view)، لا تُضمَّن إلا البايتات الواقعة في نطاقه |
| قيمة JSON مثل كائن أو مصفوفة أو قيمة منطقية أو عدد أو `null` | JSON بترميز UTF-8. اقرأه بـ `JSON.parse(new TextDecoder().decode(reply.value))` |

[`Reply`](/api/message#symbol-Reply) يحمل البايتات المرمّزة في `value` وترويسات نصية اختيارية في `headers`. مصفوفة بايتات طولها صفر أو سلسلة فارغة تنتج ردًّا من صفر بايت. تحقق من `reply === undefined` عندما يكون الفرق مهمًّا. إذا أخفق التسلسل، مثلًا لأن الكائن المعاد يحتوي على حلقة، يرسل chō الخطأ [`CHO_MESSAGE_INVALID_REPLY`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) إلى [معالج الأخطاء](/ar/message/error-handling) المختار.

## أرفق ترويسات بالردّ {#attach-headers-to-a-reply}

استورد [`ChoMessageReply`](/api/message#symbol-ChoMessageReply) من `@chojs/message` عندما يحتاج المستدعي إلى بيانات وصفية أيضًا. في `replies.ts`، ضع ما يلي مكان `return shelf;`.

```ts
return new ChoMessageReply(shelf, {
  headers: { "Content-Type": "text/plain" },
});
```

يقرأ المستدعي `reply.headers?.["Content-Type"]` ويفكّ ترميز `reply.value` كما من قبل. أضف هذا التعبير إلى `console.log` الخاص بالبحث الناجح فيصبح السطر الأول من التشغيل `copy-17 B2 text/plain`. يعمل هذا الغلاف في الاشتراكات وفي معالجات [`@Catch`](/api/message#symbol-Catch) على السواء. لإقرار بالترويسات فقط، أعِد `new ChoMessageReply(undefined, { headers: { "X-Result": "accepted" } })`. يستلم المستدعي ردًّا موجودًا حمولته صفر بايت. الكائن العادي مثل `{ value, headers }` يُرمَّز كـ JSON عادي.

## أبلغ الطالب بما أخفق {#tell-the-requester-what-failed}

ارمِ [`ReplyError`](/api/message#symbol-ReplyError) في المعالج عند إخفاق ينبغي إبلاغ الطالب به: `new ReplyError(404, "Unknown copy")`. المحوّل الذي يدعم وسيط رسائله الردود يجيب بذلك الرمز وذلك الوصف، والعميل المحدّد الأنواع يُرفض بالخطأ `ReplyError` نفسه. قواعد هذا الصنف:

- `code` عدد صحيح، 1 أو أكثر. رموز حالة HTTP هي ما يتوقعه الطالب، ولا شيء يفرضها.
- `description` سلسلة غير فارغة من سطر واحد. وهي تُرسل. أما `cause` المعطى في الوسيط الثالث فيُسجَّل ولا يُرسل أبدًا.
- أي شيء آخر يرمي [`CHO_MESSAGE_INVALID_REPLY_ERROR`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_REPLY_ERROR) عند إنشاء الخطأ.
- ليس `ChoError`. طابِقه بـ `isReplyError(error)` أو `isReplyError(error, 404)`.
- يذهب أولًا إلى `@Catch` المختار، كأي خطأ. في رسالة لا تطلب ردًّا، وعلى Kafka، هو تسليم مخفق كأي تسليم آخر.

كل خطأ آخر لا يخبر الطالب بشيء عن نفسه: الرسالة الأصلية تبقى في سجلات الخدمة. على NATS يستلم الطالب `500` افتراضيًّا، أو `400` لطلب رفضه التحقق، ويستطيع الخيار `errorReply` في الرابط (linker) اختيار جواب آخر لهذه الأخطاء. لذا ارمِ `ReplyError` حيث يعرف المعالج ما يقوله، وأبقِ `errorReply` للأخطاء التي لم يتوقعها.

[`@Catch`](/api/message#symbol-Catch) الذي يعيد قيمة يفعل شيئًا آخر: يسوّي التسليم بتلك القيمة ردًّا عاديًّا ناجحًا. في `replies.ts`، استورد `Catch` وأضف هذا السطر بين `@Subscribe("locate")` والتابع.

```ts
@Catch((error) => isReplyError(error, 404) ? "unshelved" : false)
```

يصبح السطر الثاني من التشغيل `copy-99 unshelved`، ولا يستطيع الطالب بعد ذلك أن يميّز الإخفاق من الرف إلا بالنص. إعادة `false` تُبقي كل إخفاق آخر ظاهرًا للمستدعي.

## استلم الردّ عبر وسيط رسائل {#receive-the-reply-through-a-broker}

التسليم المباشر يعيد الردّ إلى المستدعي المحلي. مع [محوّل NATS](/ar/message/nats)، يستلم المستدعي البعيد البايتات والترويسات معًا. [محوّل Kafka](/ar/message/kafka) والمسار المستهلَك من [دفق (stream) في JetStream](/ar/message/jetstream) يتجاهلان الردود المعادة. انشر حدث متابعة عندما يحتاج مستهلك آخر إلى النتيجة: النمط موجود في [اقرأ التسليم وعالجه](/ar/message/handlers#publish-a-follow-up-event-from-a-handler).

أعِد قيمة عادية عندما لا يحتاج المستدعي إلا إلى النتيجة بعد فكّ ترميزها. لبيانات النقل الوصفية، أعِد `ChoMessageReply` مع ترويسات. التابع `request` في العميل المحدّد الأنواع يعيد الحمولة بعد فكّ ترميزها فقط، فالمستدعي الذي يحتاج إلى الترويسات يقرأ ردّ وسيط الرسائل الخام.
