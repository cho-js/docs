---
description: "أنشئ تطبيق ChoMessage، وسلّم إليه يدويًا أو شغّله على وسيط رسائل، وأغلقه بحيث تكتمل أولًا عمليات التسليم الجارية."
---

# بدء مستهلك والتسليم إليه وإغلاقه

`await ChoMessage.create(Root, options)` يتحقق من التصريحات، ويحلّ التبعيات ويصرّف الاشتراكات. إذا قُدّم رابط (linker)، يجهّز الإنشاء المحوّل. الاتصال والاشتراك يحدثان حين تستدعي `start`.

| الخيار | الأثر |
| --- | --- |
| `prefix` | يضيف مساحة أسماء في بداية كل موضوع |
| `linker` | يُلحق محوّل وسيط رسائل |
| `onError` | يضبط معالج أخطاء التسليم الاحتياطي |
| `overrides` | يستبدل المزوّدات المصرَّح بها في تطبيق يملك حاقنه |

الخيار الذي ليس في هذا الجدول يُرفض بـ `CHO_CORE_UNKNOWN_OPTION`. الموضوع الخاطئ أو المكرر، والمزوّد المفقود، والبرمجية الوسيطة (middleware) التي يتعذر إنشاؤها ترفض الإنشاء أيضًا، ويُحرَّر ما أُنشئ حتى تلك اللحظة. يوفّر التطبيق `start()` و`handle()` و`close()`، وأربع خصائص للقراءة فقط: `routes` (كل موضوع كامل مع اسم معالجه)، و`graph` (الاشتراكات نفسها على شكل شجرة)، و`linked` (كائن المحوّل نفسه) و`injector`.

## تسليم رسالة يدويًا {#deliver-a-message-by-hand}

`main.ts` من [البداية السريعة](/ar/message/quick-start) هو المثال الكامل: يستورد `createApp` من `app.ts`، ويسلّم شحنة واحدة ثم يغلق.

<<< @/examples/message/main.ts

يختار `handle` الموضوع المطابق تمامًا وينتظر سلسلة معالجته. عند النجاح يعيد [ردًّا](/ar/message/replies) أو `undefined`. الموضوع المجهول يرفض بـ [`CHO_MESSAGE_UNKNOWN_TOPIC`](/ar/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) قبل أن يعمل أي معالج، والقيمة التي ليست بايتات ولا سلسلة نصية ترفض بـ `CHO_MESSAGE_INVALID_VALUE`. يعمل هذا المسار دون `start` ودون وسيط رسائل.

## الإغلاق، وما يرفضه الإغلاق {#close-and-what-closing-refuses}

احفظ هذا الملف باسم `lifecycle.ts` بجانب `app.ts`. يُظهر الرمزين اللذين ينتجان عن استخدام التطبيق خارج الترتيب.

<<< @/examples/message/lifecycle.ts

::: code-group

```sh [Deno]
deno run --allow-env lifecycle.ts
```

```sh [Node.js]
npx tsx lifecycle.ts
```

```sh [Bun]
bun run lifecycle.ts
```

:::

```text
Received 9780140268867 on books.received
start: CHO_MESSAGE_NO_LINKER
handle after close: CHO_MESSAGE_CLOSED
```

- `start()` على تطبيق بلا رابط يرفض بـ [`CHO_MESSAGE_NO_LINKER`](/ar/reference/error-codes#CHO_MESSAGE_NO_LINKER). التسليم اليدوي لا يحتاج إلى بدء.
- بعد استدعاء `close()`، يرفض `start()` و`handle()` بـ [`CHO_MESSAGE_CLOSED`](/ar/reference/error-codes#CHO_MESSAGE_CLOSED).
- `await using app = …` يغلق التطبيق عند نهاية الكتلة، حتى حين ترمي الكتلة خطأ. وهو الاستدعاء نفسه كـ `await app.close()` داخل `finally`.

على Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح دون طلب إذن.

## إدارة تطبيق متصل {#manage-a-connected-application}

ينشئ العامل التطبيق مع رابط، ويبدؤه ويغلقه عند وصول إشارة. هذا هو `worker.ts` من البداية السريعة، مع محوّل Kafka. تشغّله صفحة [استهلك أحداث المخزون من Kafka](/ar/message/kafka) على وسيط رسائل.

<<< @/examples/message/worker.ts

انتظر `start()` قبل الإبلاغ بأن المستهلك جاهز: يكتمل حين يشترك التطبيق، ويرفض حين يتعذر الوصول إلى وسيط الرسائل. قد تصل رسائل قبل أن يكتمل. عمليات البدء المتكررة تتشارك وعد البدء الأول، وفشله كذلك. أغلق النسخة الفاشلة قبل إنشاء نسخة أخرى لمحاولة اتصال جديدة.

ينتظر `close()` أي بدء معلّق ويستدعي `stop()` الخاص بالرابط حتى لو لم يبدأ المستهلك قط. منتِج Kafka مثلًا قد يكون فتح اتصالًا عند أول نشر له. أثناء توقف الرابط، تُعالَج عمليات التسليم التي ما زال يسلّمها. بعد ذلك يرفض التطبيق عمليات التسليم الجديدة، وينتظر تسوية العمل المتتبَّع ويحرّر الحاقن إن كان يملكه، بعكس ترتيب الإنشاء. عمليات الإغلاق المتكررة تتشارك وعد الإيقاف. إذا فشل الرابط في التوقف، تُحرَّر النسخ على أي حال ويرفض `close()` بخطأ الرابط.

ليس لـ `close()` مهلة: ينتظر المعالجات الجارية مهما طال وقتها. لا يتلقى المعالج أي إشارة بأن التطبيق يُغلق. حدّد عمل المعالج بنفسك حين تمنح المنصة العملية وقتًا ثابتًا للتوقف.

`app.linked.instance` هو عميل المحوّل: اتصال NATS، أو `{ consumer, producer }` الخاص بـ Kafka. دون رابط يكون `undefined`. على NATS، قراءته قبل اكتمال `start()` ترمي [`CHO_NATS_NOT_STARTED`](/ar/reference/error-codes#CHO_NATS_NOT_STARTED)، لأنه لا اتصال بعد. لسرد مواضيع تطبيق يعمل، اقرأ `app.routes` أو استخدم [`printEndpoints`](/ar/message/graph). لاستخدام نسخ الخدمات من تطبيق آخر، استخدم [`ChoMessage.from`](/ar/message/with-web).

## قبول عمليات تسليم يدفعها وسيط الرسائل عبر HTTP {#accept-deliveries-a-broker-pushes-over-http}

بعض وسطاء الرسائل يستدعون نقطة HTTP لكل رسالة. لا حاجة إلى محوّل لهم: مسار في تطبيق ويب يستدعي `messages.handle`، وحالة الاستجابة تخبر وسيط الرسائل بالنتيجة. احفظ هذا الملف باسم `push.ts` بجانب `app.ts`، مع تثبيت `@chojs/web` أيضًا.

<<< @/examples/message/push.ts

يرسل إلى نفسه طلبين في الذاكرة ويطبع حالتيهما، وبينهما سطر المعالج:

```text
Received 9780140268867 on books.received
204
500
```

شغّله بـ `deno run --allow-env push.ts` أو `npx tsx push.ts` أو `bun run push.ts`. أي حالة تجعل وسيط الرسائل يعيد التسليم؟ تلك قاعدة ذلك الوسيط. للاستماع على منفذ، مرّر `web` إلى `serve` كما في [شارك مخزنًا بين HTTP والرسائل](/ar/message/with-web#run-a-listener-and-a-consumer-together).
