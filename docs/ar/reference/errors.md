---
description: "اعثر على سبب إخفاق في chō انطلاقًا من رمز الخطأ أو من العَرَض، واعرف ما ينبغي فعله حياله."
---

# تشخيص إخفاق في التطبيق

ابدأ مما تراه. الإخفاق الذي يبلّغ عنه chō هو [`ChoError`](/api/core#symbol-ChoError) له `code`: ابحث عن رمز الخطأ في العمود الأول من الجداول أدناه. وإذا لم يُرمَ شيء، فابحث عن العَرَض. تضم الجداول الإخفاقات الأكثر شيوعًا. أما [رموز الأخطاء](/ar/reference/error-codes) فتسرد كل رمز خطأ في كل حزمة.

## العثور على رمز الخطأ {#find-the-code}

خطأ `ChoError` غير الملتقَط ينهي العملية، وتطبعه بيئة التشغيل. يطبع Node.js و Bun قيمة `code` تحت الرسالة. ويطبع Deno الرسالة فقط. لقراءة رمز الخطأ على كل بيئة تشغيل، التقط الخطأ واطبع `error.code`، كما في [مطابقة رمز خطأ](/ar/reference/error-codes#match-a-code).

طابِق رمز الخطأ في الاختبارات وفي منطق الاستعادة، باستخدام [`isChoError(error, code)`](/api/core#symbol-isChoError). وسجّل الرسالة لمن سيصلح المشكلة: فصياغتها قد تتغير في أي إصدار.

الاستثناء الصادر عن شيفرتك أنت ليس له رمز خطأ. يصلك كما هو، أو بوصفه `cause` لخطأ من الـ framework. و[`HttpError`](/ar/web/error-handling) المرميّ يصف استجابة لعميل. أما [رمز خروج الأمر](/ar/command/errors) فهو الحالة الرقمية المعادة إلى العملية.

## العثور على الخطوة التي أخفقت {#find-the-step-that-failed}

لكل من استدعاء `create` مرفوض، وطلب HTTP بلا مسار مطابق، وتسليم رسالة فاشل، مالك مختلف. حدّد الخطوة قبل أن تختار أين تعالج الإخفاق.

| يقع الإخفاق أثناء… | افحص أولًا | الاستعادة |
| --- | --- | --- |
| استيراد ملف مصدري | هدف المزخرف (decorator) وخياراته | صحّح التصريح أو إعدادات المترجم |
| إنشاء التطبيق | نطاق الوحدة، الأسماء المكررة، الرابط (linker)، المصانع (factories) المنفَّذة مبكرًا | صحّح الرسم البياني أو الإعدادات وأنشئ تطبيقًا جديدًا |
| تنفيذ مسار أو أمر أو اشتراك | المدخلات، والبرمجية الوسيطة (middleware)، وسياسة الأخطاء المختارة | عالج الإخفاق عند نقطة الدخول المعنية |
| إغلاق مورد | دالة التحرير والأخطاء المتداخلة | افحص كل سبب في خطأ التنظيف |

التقط الإخفاق المتوقع عند الحدّ القادر على التصرف حياله، ودع الأخطاء غير المتوقعة تنتشر. احفظ `cause` الأصلي في سجلات الخادم حين لا تعرض الاستجابة إلا رسالة عامة.

## حقن التبعيات {#dependency-injection}

| رمز الخطأ أو العَرَض | السبب | ما العمل |
| --- | --- | --- |
| [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/ar/reference/error-codes#CHO_CORE_UNRESOLVED_DEPENDENCY) | تبعية غير مزوَّدة في وحدة مستهلكها، ولا تصدّرها أي وحدة مستوردة | ابدأ من الوحدة التي تسمّيها الرسالة. تحقق من مزوّداتها ومن تصديرات استيراداتها المباشرة. قارن هوية الرمز (token): استدعاءان لـ `token()` بالوصف نفسه هما رمزان مختلفان |
| [`CHO_CORE_AMBIGUOUS_TOKEN`](/ar/reference/error-codes#CHO_CORE_AMBIGUOUS_TOKEN) | استيرادان يصدّران تصريحين مختلفين للرمز نفسه | شارك التصريح الأصلي، أو استخدم رمزين منفصلين، أو زوّد الرمز في الوحدة المستهلِكة لتختار واحدًا |
| [`CHO_CORE_NOT_INJECTABLE`](/ar/reference/error-codes#CHO_CORE_NOT_INJECTABLE)، [`CHO_CORE_NOT_A_CONTROLLER`](/ar/reference/error-codes#CHO_CORE_NOT_A_CONTROLLER)، [`CHO_CORE_NOT_A_MODULE`](/ar/reference/error-codes#CHO_CORE_NOT_A_MODULE) | صنف مدرج في وحدة بلا مزخرفه | ضع `@Injectable()` على الصنف في `providers`، و`@Controller()` على الصنف في `controllers`، و`@Module()` على الصنف في `imports` |
| [`CHO_CORE_MISPLACED_PROVIDER`](/ar/reference/error-codes#CHO_CORE_MISPLACED_PROVIDER) | متحكّم أو وحدة مدرجة في `providers` | انقل المتحكّم إلى `controllers` والوحدة إلى `imports` |
| [`CHO_CORE_CIRCULAR_DEPENDENCY`](/ar/reference/error-codes#CHO_CORE_CIRCULAR_DEPENDENCY) | وحدات يستورد بعضها بعضًا في حلقة، أو مزوّدات يعتمد بعضها على بعض في حلقة | تتبّع السلسلة في الرسالة. انقل القيم المشتركة إلى وحدة يستطيع المستهلكان استيرادها دون أن يعتمد أحدهما على الآخر |
| [`CHO_CORE_UNKNOWN_OPTION`](/ar/reference/error-codes#CHO_CORE_UNKNOWN_OPTION) | أُعطي مزخرف أو دالة خيارًا غير موجود، وغالبًا خيارًا فيه خطأ إملائي | استخدم أحد الخيارات المعروفة التي تسردها الرسالة |
| [`CHO_CORE_CREATE_FAILED`](/ar/reference/error-codes#CHO_CORE_CREATE_FAILED) | رمى مصنع أو منشئ (constructor) خطأ | اقرأ `error.cause` لمعرفة الاستثناء الأصلي. التصريح الفاشل مخزَّن مؤقتًا داخل ذلك الحاقن، لذا أنشئ تطبيقًا جديدًا بعد الإصلاح |
| [`CHO_CORE_UNKNOWN_OVERRIDE`](/ar/reference/error-codes#CHO_CORE_UNKNOWN_OVERRIDE) | استبدال (override) يستبدل رمزًا لا تزوّده أي وحدة | استبدل مزوّدًا موجودًا، واستورد الرمز نفسه المستخدم في تصريحه |
| [`CHO_CORE_DISPOSED`](/ar/reference/error-codes#CHO_CORE_DISPOSED) | شيء ما يطلب من الحاقن قيمة بعد تحريره | تحقق من أن المالك يعيش أطول من كل مستهلك. أنشئ تطبيقًا جديدًا للاختبار التالي |
| `AggregateError` عند الإغلاق، بعناصر [`CHO_CORE_DISPOSE_FAILED`](/ar/reference/error-codes#CHO_CORE_DISPOSE_FAILED) | رمت قيمة واحدة أو أكثر أثناء تحريرها | طابِق رمز الخطأ في كل عنصر من `error.errors` واقرأ `cause` فيه. تُحرَّر الموارد الأخرى مع ذلك |

[شارك المزوّدات بين الوحدات](/ar/di/modules) · [تهيئة التبعيات وتحريرها](/ar/di/lifecycle)

## HTTP {#http}

| رمز الخطأ أو العَرَض | السبب | ما العمل |
| --- | --- | --- |
| [`CHO_WEB_INVALID_ROUTE`](/ar/reference/error-codes#CHO_WEB_INVALID_ROUTE) | مسار يخالف صياغة المسارات | استخدم `""` للجذر، أو مقاطع نسبية مثل `"books/:id"`. احذف الشرطات المائلة في البداية والنهاية وأحرف البدل (wildcards) |
| [`CHO_WEB_DUPLICATE_ROUTE`](/ar/reference/error-codes#CHO_WEB_DUPLICATE_ROUTE) | لمعالجين، أو لمعالج ومسار مركّب، الفعل نفسه والمسار الكامل نفسه | افحص المسارات الكاملة والأفعال. تُتجاهل أسماء المعاملات: `books/:id` و`books/:isbn` مسار واحد |
| [`CHO_WEB_UNKNOWN_PARAM`](/ar/reference/error-codes#CHO_WEB_UNKNOWN_PARAM) | يسمّي `Param("x")` معاملًا غير موجود في مسار معالجه | استخدم الاسم المكتوب بعد `:` في مسار المعالج أو متحكّمه أو وحدته |
| [`CHO_WEB_NO_URL_PATTERN`](/ar/reference/error-codes#CHO_WEB_NO_URL_PATTERN) | يحتاج الموجّه المدمج إلى `URLPattern`، وبيئة التشغيل لا توفّره | تحقق من `typeof URLPattern` في بيئة التشغيل التي تخدم التطبيق، أو أعطِ `ChoWeb.create` رابط محوّل [Hono](/ar/adapters/hono) |
| [`CHO_CORE_MISSING_MIDDLEWARE_RESULT`](/ar/reference/error-codes#CHO_CORE_MISSING_MIDDLEWARE_RESULT)، [`CHO_CORE_NEXT_CALLED_TWICE`](/ar/reference/error-codes#CHO_CORE_NEXT_CALLED_TWICE) | برمجية وسيطة لم تُعِد شيئًا ولم تستدعِ `next()`، أو استدعت `next()` مرتين | أعِد `Response`، أو أعِد `next()` مرة واحدة بالضبط |
| [`CHO_FASTIFY_MOUNT_TOO_LATE`](/ar/reference/error-codes#CHO_FASTIFY_MOUNT_TOO_LATE) | استُدعي `app.mount` بعد أن صار تطبيق Fastify جاهزًا | ركّب قبل `listen()` و`ready()` وأول طلب. مع Hono، ركّب قبل أول طلب: يرمي Hono خطأه الخاص هناك، بلا رمز خطأ |
| [`CHO_OPENAPI_DUPLICATE_OPERATION_ID`](/ar/reference/error-codes#CHO_OPENAPI_DUPLICATE_OPERATION_ID)، [`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`](/ar/reference/error-codes#CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME) | عمليتان تتشاركان `operationId` واحدًا، أو `security` يسمّي نظام أمان غير مصرَّح به | أعطِ كل عملية ظاهرة معرّفًا فريدًا، وصرّح بكل نظام مشار إليه في `securitySchemes`. [صِف HTTP API لتستخدمه الأدوات](/ar/web/api-docs) |
| وسيط خاضع للتحقق يصل نصًّا خامًا | برمجية التحقق الوسيطة لا تغطي المسار | ضع `validate()` على المسار أو متحكّمه أو وحدته. افحص `method.validated` في `app.graph`، أو فعّل `cho:web` |
| `@Catch` يسجّل خطأ لكن العميل يستقبل `500` | لم يُعِد معالج الأخطاء شيئًا، فالخطأ ما زال غير معالَج | أعِد `Response` صريحة لمعالجة الخطأ |
| لاستجابة `404` الجسم الافتراضي للمحوّل | لم يُختَر أي مسار | قارن الفعل المطلوب والمسار الكامل بالجدول الناتج عن `printEndpoints(app, { types: ["http"] })` في [`@chojs/dev`](/ar/advanced/inspect-application) |
| دفق (stream) أحداث ينتهي بالحالة `200` بعد خطأ في المنتِج | أُرسلت الترويسات قبل أن يخفق المنتِج | عالج الإخفاقات المتوقعة قبل إعادة المكرِّر، وتتبّع إخفاقات المنتِج على حدة |

### WebSocket {#websocket}

| رمز الخطأ أو العَرَض | السبب | ما العمل |
| --- | --- | --- |
| [`CHO_WEB_INVALID_SOCKET`](/ar/reference/error-codes#CHO_WEB_INVALID_SOCKET) | صُرّح بمقبس (socket) متحكّم على نحو خاطئ | أعطِ كل متحكّم له أحداث مقبس مسار `@Ws` واحدًا وتابعًا واحدًا على الأكثر لكل حدث. ضع `@Middlewares` و`@Catch` و`@Args` على تابع `@Ws` |
| [`CHO_WEB_INVALID_SOCKET_RESULT`](/ar/reference/error-codes#CHO_WEB_INVALID_SOCKET_RESULT) | أعاد تابع مقبس، أو أُعطيت `socket.send`، قيمة لا يمكن إرسالها | أرسل سلسلة نصية، أو بايتات، أو قيمة يستطيع JSON حملها |
| [`CHO_FASTIFY_NO_SOCKET`](/ar/reference/error-codes#CHO_FASTIFY_NO_SOCKET) | محوّل Fastify لا يرقّي الاتصالات | اختر الرابط المدمج أو رابط Hono لتطبيق فيه مسارات `@Ws` |
| عميل WebSocket يُرفض بـ `426` على Node.js أو Bun | أُعطي الخادم `app.handler`، وهو لا يستطيع ترقية اتصال على بيئتَي التشغيل هاتين | استدعِ `serve(app)` مع التطبيق. [إضافة نقطة نهاية WebSocket](/ar/web/websockets) |

[ربط التوابع بعناوين URL](/ar/web/routing) · [التحقق من المدخلات وتحويلها](/ar/web/validation) · [حوّل إخفاقات المسار إلى استجابات HTTP](/ar/web/error-handling)

## مستهلكو الرسائل ووسطاء الرسائل {#message-consumers-and-brokers}

| رمز الخطأ أو العَرَض | السبب | ما العمل |
| --- | --- | --- |
| [`CHO_MESSAGE_INVALID_TOPIC`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC)، [`CHO_MESSAGE_DUPLICATE_TOPIC`](/ar/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC) | موضوع فارغ أو يخالف صياغة المواضيع، أو لمعالجين الموضوع الكامل نفسه | افحص الموضوع المجمَّع والوحدة المصرِّحة. سجّل كل اشتراك مرة واحدة |
| [`CHO_MESSAGE_NO_LINKER`](/ar/reference/error-codes#CHO_MESSAGE_NO_LINKER) | استُدعي `app.start()` على تطبيق بلا رابط | للتسليم اليدوي استدعِ `app.handle` مباشرة. ولوسيط رسائل، أعطِ `ChoMessage.create` رابطًا |
| [`CHO_MESSAGE_UNKNOWN_TOPIC`](/ar/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) | استُدعي `app.handle` لموضوع ليس له معالج | استخدم `printEndpoints(app, { types: ["message"] })` من `@chojs/dev` لمقارنة الموضوع الكامل، بما فيه بادئة النشر |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) | وسيط لمعالج خاضع للتحقق غير صالح | افحص `error.cause` وقارئ الوسيط أو مدقّق الطلب في العقد. إخفاق التحقق غير المعالَج يذهب مباشرة إلى سياسة الرسائل غير الصالحة في وسيط الرسائل |
| [`CHO_MESSAGE_INVALID_REPLY`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) | ما أعاده معالج لا يصلح ردًّا | تحقق من ترميز الحمولة. إذا أعدت `ChoMessageReply`، فتحقق من الردود المتداخلة، وأسماء الترويسات الفارغة، وقيم الترويسات التي ليست سلاسل نصية. [أعِد ردًّا من اشتراك](/ar/message/replies) |
| [`CHO_MESSAGE_UNEXPECTED_REPLY`](/ar/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) | الردّ على طلب ليس JSON، أو رفضه مدقّق الردّ | تحقق من ترميز JSON في الخدمة المجيبة ومن مدقّق الردّ في العقد المشترك |
| [`CHO_MESSAGE_NO_RESPONDERS`](/ar/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS)، [`CHO_MESSAGE_REQUEST_TIMEOUT`](/ar/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) | لا أحد يستمع إلى موضوع طلب، أو لم يصل جواب في الوقت المحدد | تحقق من أن الخدمة المجيبة مشغَّلة، ومن أن العميل والخدمة يستخدمان البادئة نفسها. ارفع `timeout` لمعالج بطيء |
| [`CHO_MESSAGE_NO_REPLIES`](/ar/reference/error-codes#CHO_MESSAGE_NO_REPLIES) | استُدعي `client.request()` على مرسِل ليس لوسيط الرسائل الخاص به ردود، مثل Kafka | انشر الرسالة، أو استخدم محوّلًا لوسيط رسائل له ردود، مثل NATS |
| [`CHO_KAFKA_NO_DEAD_LETTER`](/ar/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER)، [`CHO_KAFKA_DEAD_LETTER_FAILED`](/ar/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED) في `onFatal` | فشلت رسالة في كل المحاولات وتعذّر نقلها جانبًا. توقف المستهلك، ولم تُثبَّت الإزاحة (offset) | اضبط خيار `deadLetter`، وتحقق من إمكان الكتابة في موضوعه، وقرّر في `onFatal` هل تنتهي العملية. [استهلك أحداث المخزون من Kafka](/ar/message/kafka) |
| [`CHO_KAFKA_NOT_LINKED`](/ar/reference/error-codes#CHO_KAFKA_NOT_LINKED) | استُخدم `linker.sender` قبل إنشاء التطبيق | انشر بعد أن يُحَلّ `ChoMessage.create` |
| [`CHO_NATS_NOT_STARTED`](/ar/reference/error-codes#CHO_NATS_NOT_STARTED) | استُخدم الاتصال قبل بدء التطبيق | انتظر `app.start()` قبل قراءة اتصال NATS من `app.linked.instance` أو الإرسال بـ `linker.sender` |
| [`CHO_NATS_STREAM_NOT_FOUND`](/ar/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) | دفق مسمّى تتعذّر قراءته، أو يتعذّر الوصول إلى JetStream | فعّل JetStream على الخادم وأنشئ كل دفق مسمّى قبل بدء التطبيق. المحوّل لا ينشئ دفوقًا |
| [`CHO_NATS_DUPLICATE_CONSUMER`](/ar/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) | موضوعان يعطيان اسم المستهلك الدائم نفسه | افحص الأسماء المشتقة من الطابور والموضوع. تتحول النقاط إلى شرطات سفلية، فقد تنتج مواضيع مختلفة الاسم نفسه. أعد تسمية أحد الموضوعين |
| [`CHO_NATS_REPLY_FAILED`](/ar/reference/error-codes#CHO_NATS_REPLY_FAILED) | تعذّر إرسال ردّ إلى الطالب | تحقق من حدّ الحمولة في الخادم ومن ترويسات الردّ. استخدم أسماء ترويسات من محارف ASCII القابلة للطباعة بلا مسافات ولا نقطتين، وقيمًا من سطر واحد |
| المستهلك يؤكد استلام سجل توقعت إعادة محاولته | لا شيء أخبر المحوّل بأن التسليم أخفق | ابحث عن معالج يعيد بصورة طبيعية، أو برمجية وسيطة تتخطى `next()`، أو `@Catch` يعيد `true` أو ردًّا بديلًا |
| مجموعة مستهلكين موجودة في Kafka تتجاهل `from: "earliest"` | يستأنف المحوّل من الإزاحات المثبَّتة | ينطبق `from` فقط على موضوع لم تقرأه المجموعة قط. استخدم `groupId` جديدًا للقراءة من البداية |

[قرّر هل يُسوّى التسليم الفاشل](/ar/message/error-handling) · [اطلب ردًّا من خدمة عبر NATS](/ar/message/nats) · [استهلك أحداث المخزون من Kafka](/ar/message/kafka)

## سطر الأوامر {#command-line}

| رمز الخطأ أو العَرَض | السبب | ما العمل |
| --- | --- | --- |
| [`CHO_COMMAND_NO_COMMANDS`](/ar/reference/error-codes#CHO_COMMAND_NO_COMMANDS) | لا متحكّم يمكن الوصول إليه له تابع `@Main` أو `@Action` | أدرج متحكّم التابع المزخرَف في `controllers` لوحدة يستوردها الجذر |
| [`CHO_COMMAND_MIXED_COMMANDS`](/ar/reference/error-codes#CHO_COMMAND_MIXED_COMMANDS)، [`CHO_COMMAND_DUPLICATE_MAIN`](/ar/reference/error-codes#CHO_COMMAND_DUPLICATE_MAIN)، [`CHO_COMMAND_DUPLICATE_ACTION`](/ar/reference/error-codes#CHO_COMMAND_DUPLICATE_ACTION) | يخلط التطبيق `@Main` بـ `@Action`، أو له تابعا `@Main`، أو له إجراءان باسم واحد | اختر نمطًا واحدًا في كامل الرسم البياني للوحدات. أعطِ كل إجراء اسمًا فريدًا |
| [`CHO_COMMAND_RESERVED_FLAG`](/ar/reference/error-codes#CHO_COMMAND_RESERVED_FLAG) | يصرّح أمر بالخيار (flag) `help` أو `version` | أعد تسمية الخيار. يجيب التطبيق عن `--help` و`--version` بنفسه |
| [`CHO_COMMAND_NOT_VISIBLE`](/ar/reference/error-codes#CHO_COMMAND_NOT_VISIBLE) | صنف برمجية وسيطة أو صنف معالج أخطاء غير مزوَّد حيث يُستخدم | زوّد الصنف في الوحدة التي تستخدمه، أو استورد وحدة تصدّره |
| المساعدة تعمل، لكن تشغيل الإجراء يطبع `Error: Failed to create …` ويخرج بـ `1` | يُنشأ المزوّد عند تشغيل أمره، وقد رمى مصنعه أو منشئه خطأ: [`CHO_CORE_CREATE_FAILED`](/ar/reference/error-codes#CHO_CORE_CREATE_FAILED) | اقرأ سطر `Caused by:`، وافحص المزوّد أو صنف البرمجية الوسيطة لذلك الإجراء |
| إجراء غير معروف يخرج بـ `1` | الكلمة الأولى ليست اسم إجراء. لا يُرمى شيء، ولا يوجد رمز خطأ | مرّر إلى `run` كلمات الوسائط فقط. قارن بـ `--help` العام |
| خيار يستهلك اسم الإجراء أو يفقد الأصفار البادئة | لا يعرف المحلّل أن الخيار يأخذ قيمة، أو يقرأ القيمة عددًا | صرّح بالخيارات العامة التي تأخذ قيمة في `parseOptions`، وبالقيم التي هي معرّفات على أنها `string` |
| إخفاق أمر يخرج بـ `2` على غير المتوقع | معالج الأخطاء نفسه رمى، أو أعاد معالج `2` | افحص معالج الأخطاء المختار بحثًا عن استثناء مرميّ، وعن إعادات صريحة لـ `2` |

[اختيار تخطيط الأوامر](/ar/command/commands) · [تحليل الخيارات والوسائط الموضعية](/ar/command/flags) · [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging)

## CLI مساحة العمل {#workspace-cli}

يطبع `cho` العبارة `Error:` متبوعة بالرسالة، ويخرج بـ `1`. لا يطبع رمز الخطأ، لذا اعثر على الصف من سببه.

| رمز الخطأ | السبب | ما العمل |
| --- | --- | --- |
| [`CHO_CLI_NO_WORKSPACE`](/ar/reference/error-codes#CHO_CLI_NO_WORKSPACE) | لا يوجد `cho.json` في المجلد الحالي ولا فوقه | شغّل `cho add` و`cho serve` و`cho generate` تحت المجلد الذي يحتوي على `cho.json` |
| [`CHO_CLI_INVALID_CONFIG`](/ar/reference/error-codes#CHO_CLI_INVALID_CONFIG)، [`CHO_CLI_INVALID_MANIFEST`](/ar/reference/error-codes#CHO_CLI_INVALID_MANIFEST) | `cho.json` أو `package.json` الجذر لا يمكن استخدامه | اقرأ الحقل المسمّى في الرسالة. استخدم JSON صارمًا. يحتاج `cho add` إلى `package.json` جذر فيه `name` ومصفوفة `workspaces` |
| [`CHO_CLI_INVALID_NAME`](/ar/reference/error-codes#CHO_CLI_INVALID_NAME)، [`CHO_CLI_INVALID_OPTION`](/ar/reference/error-codes#CHO_CLI_INVALID_OPTION) | اسم يخالف قاعدته، أو خيار أو قيمة ليس مما يملكه الأمر | تحقق من قواعد التسمية ومن مساعدة الأمر. مرّر خيارات التطبيق بعد `--` عند التشغيل بـ `cho serve` |
| [`CHO_CLI_TARGET_EXISTS`](/ar/reference/error-codes#CHO_CLI_TARGET_EXISTS)، [`CHO_CLI_PROJECT_EXISTS`](/ar/reference/error-codes#CHO_CLI_PROJECT_EXISTS) | المجلد أو الملف أو اسم المشروع محجوز | اختر مجلد مساحة عمل غير مستخدم، أو اسم مشروع ومجلدًا غير مستخدمين |
| [`CHO_CLI_UNKNOWN_PROJECT`](/ar/reference/error-codes#CHO_CLI_UNKNOWN_PROJECT)، [`CHO_CLI_NOT_AN_APPLICATION`](/ar/reference/error-codes#CHO_CLI_NOT_AN_APPLICATION) | المشروع ليس في `cho.json`، أو هو مكتبة | سمِّ تطبيقًا قابلًا للتشغيل من `cho.json`. المكتبة تعرض وحدات لتستوردها مشاريع أخرى |
| [`CHO_CLI_NOT_INSTALLED`](/ar/reference/error-codes#CHO_CLI_NOT_INSTALLED)، [`CHO_CLI_NOT_STARTED`](/ar/reference/error-codes#CHO_CLI_NOT_STARTED) | الحزم غير مثبّتة، أو تعذّر تشغيل برنامج بيئة التشغيل | ثبّت التبعيات في جذر مساحة العمل، وتحقق من توفر الملف التنفيذي لبيئة التشغيل المختارة |
| [`CHO_CLI_WRITE_FAILED`](/ar/reference/error-codes#CHO_CLI_WRITE_FAILED) | تعذّرت كتابة ملف | افحص عملية الملف المبلَّغ عنها، وصحّح المجلد أو أذوناته قبل إعادة المحاولة |

إذا أخفق المثبّت بعد كتابة الملفات، يبقى المشروع المولَّد في مكانه. أعد تنفيذ أمر التثبيت المطبوع في جذر مساحة العمل. [إضافة مشاريع مساحة العمل وتشغيلها](/ar/guide/workspace-projects)
