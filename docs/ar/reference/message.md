---
description: "ملخّص في صفحة واحدة لواجهة @chojs/message البرمجية، مع رابط إلى صفحة الدليل وإلى مدخل API لكل جزء."
---

# مرجع API الرسائل

ملخّص في صفحة واحدة لـ `@chojs/message`. يسمّي كل صف ما هو موجود ويربطه بالصفحة التي تشرحه. التواقيع والخيارات والأنواع موجودة في صفحات API.

| نقطة الدخول وصفحة API الخاصة بها | ما تحتويه |
| --- | --- |
| [`@chojs/message`](/api/message) | التطبيق، والمزخرفات (decorators)، وقارئات الوسائط، والعقود، والعميل، والأخطاء |
| [`@chojs/message/linker`](/api/message-linker) | `Linker` و`Linked` و`Route` و`Delivery` و`Reply` و`Sender`: عقد محوّل وسيط الرسائل |
| [`@chojs/message/graph`](/api/message-graph) | عُقَد `app.graph` |

## التطبيق {#application}

| API | ما يفعله | اقرأ المزيد |
| --- | --- | --- |
| [`await ChoMessage.create(Root, options?)`](/api/message#symbol-ChoMessage) | ينشئ التبعيات ويجهّز مسارات المواضيع. [الخيارات](/api/message#symbol-ChoMessageOptions): `prefix` و`linker` و`onError` و`overrides` | [بدء مستهلك والتسليم إليه وإغلاقه](/ar/message/application) |
| [`await ChoMessage.from(injector, options?)`](/api/message#symbol-ChoMessageFromOptions) | يجهّز المسارات على حاقن تطبيق آخر يبقى مالكًا له. الخيارات: `prefix` و`linker` و`onError` | [شارك مخزنًا بين HTTP والرسائل](/ar/message/with-web) |
| `await app.start()` | يتصل ويشترك عبر الرابط (linker). الاستدعاءات المتكررة تتشارك البدء الأول | [بدء مستهلك والتسليم إليه وإغلاقه](/ar/message/application) |
| `await app.handle(topic, delivery?)` | يسلّم رسالة واحدة إلى مسار محلي، بلا وسيط رسائل. يعيد وعدًا يُحلّ إلى `Reply` المرمَّز أو `undefined`، ويُرفض عند فشل التسليم | [اختبر اشتراكًا بلا وسيط رسائل](/ar/message/testing) |
| `await app.close()` | يوقف الاستقبال، وينتظر عمليات التسليم الجارية، ويحرّر الحاقن إن كان يملكه | [بدء مستهلك والتسليم إليه وإغلاقه](/ar/message/application) |
| `app.routes`، `app.graph` | المواضيع الكاملة مع معالجاتها، وشجرة الوحدات والمتحكّمات والتوابع | [افحص اشتراكات الرسائل](/ar/message/graph) |
| `app.linked.instance`، `app.injector` | عميل المحوّل (`undefined` من دون رابط)، والحاقن | [قارن دعم التسليم والردّ](/ar/message/transports) |

## التصريحات {#declarations}

| API | ما يصرّح به | اقرأ المزيد |
| --- | --- | --- |
| [`@Subscribe(topic)`](/api/message#symbol-Subscribe)، و`topic` في [`@Controller`](/api/message#symbol-Controller) و[`@Module`](/api/message#symbol-Module) | معالج موضوع، ومقاطع الموضوع التي يضيفها متحكّمه ووحدته | [سمِّ موضوعًا](/ar/message/topics) |
| [`@Args(...readers)`](/api/message#symbol-Args) مع `Value` و`Key` و`Header` | وسائط المعالج بالترتيب، يتبعها السياق الاختياري | [قراءة وسائط الرسائل والتحقق منها](/ar/message/arguments) |
| [`validate({ onInvalid? })`](/api/message#symbol-validate) | البرمجية الوسيطة (middleware) التي تشغّل مدقّقات القارئات | [قراءة وسائط الرسائل والتحقق منها](/ar/message/arguments) |
| [`contract({ topic, request?, reply? })`](/api/message#symbol-contract)، `@Subscribe(contract)` | عقد JSON مشترك، والمعالج المرتبط بنوعَي الطلب والردّ فيه | [مشاركة عقد رسالة بين الخدمات](/ar/message/contracts) |
| [`@Middlewares(...items)`](/api/message#symbol-Middlewares) | برمجية وسيطة لوحدة أو متحكّم أو تابع | [غلّف معالجة الرسائل](/ar/message/middlewares) |
| [`@Catch(handler)`](/api/message#symbol-Catch) | معالج الأخطاء لنطاق. يعيد `true` لتسوية التسليم، أو لا شيء أو `false` لتركه فاشلًا، أو قيمة لردّ بديل | [قرّر هل يُسوّى التسليم الفاشل](/ar/message/error-handling) |
| [`@Doc(options)`](/api/message#symbol-Doc) | وصف عملية لـ AsyncAPI | [نشر توثيق AsyncAPI لمستهلكي الرسائل](/ar/message/asyncapi) |
| [`@Injectable`](/api/core#symbol-Injectable)، [`token`](/api/core#symbol-token)، [`provider`](/api/core#symbol-provider)، [`configure`](/api/core#symbol-configure) | المزوّدات والوحدات المهيّأة | [حقن خدمة في متحكّم](/ar/di/overview) |

## السياق والردود والعملاء {#context-replies-and-clients}

| API | ما هو | اقرأ المزيد |
| --- | --- | --- |
| [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) | `topic` و`key` و`headers`، و`value` بصيغة بايتات، و`text()` و`json<T>()`، و`state` لتسليم واحد، و`native` | [اقرأ التسليم وعالجه](/ar/message/handlers) |
| [`ChoMessageReply`](/api/message#symbol-ChoMessageReply) | `new ChoMessageReply(value?, { headers }?)`: ردّ بترويسات نصية. المعالج الذي لا يعيد شيئًا لا يرسل ردًّا | [أعِد ردًّا من اشتراك](/ar/message/replies) |
| [`ReplyError`](/api/message#symbol-ReplyError)، [`isReplyError(error, code?)`](/api/message#symbol-isReplyError) | الفشل الذي تبلّغ به خدمةٌ مستدعيَ الطلب، ودالة التحقق منه | [مشاركة عقد رسالة بين الخدمات](/ar/message/contracts) |
| [`new ChoMessageClient(sender, { prefix?, timeout? })`](/api/message#symbol-ChoMessageClient) | `client.publish(contract, value, options?)` يرسل حدثًا. `client.request(contract, value, options?)` ينتظر ردًّا محدَّد النوع | [مشاركة عقد رسالة بين الخدمات](/ar/message/contracts) |
| [`localSender(app)`](/api/message#symbol-localSender) | مرسِل يسلّم إلى مسارات تطبيق محلي، لاختبار عميل | [اختبر اشتراكًا بلا وسيط رسائل](/ar/message/testing) |
| `ChoMessageMiddlewareFn`، `ChoMessageMiddleware`، `ChoMessageNext`، `ChoMessageErrorHandlerFn`، `ChoMessageErrorHandler` | أنواع البرمجيات الوسيطة ومعالجات الأخطاء | [غلّف معالجة الرسائل](/ar/message/middlewares) |
| `ChoError`، `isChoError`، `ChoMessageErrorCode`، `ChoCoreErrorCode` | خطأ إطار العمل ورموزه | [رموز الأخطاء](/ar/reference/error-codes#chojs-message) |
| `env`، `envNum`، `envBool`، `setEnv`، `engine` | متغيرات البيئة واسم بيئة التشغيل | [قراءة الإعدادات عبر بيئات التشغيل](/ar/guide/environment) |

## وسطاء الرسائل {#brokers}

| API | ما هو | اقرأ المزيد |
| --- | --- | --- |
| [`Linker<T>`](/api/message#symbol-Linker)، [`Linked<T>`](/api/message#symbol-Linked)، [`Route`](/api/message#symbol-Route) | `link(routes)` يعيد `Linked` فيه `instance` و`start()` و`stop()`. لكل `Route` الأعضاء `topic` و`name` و`handle(delivery, native?)` | [ربط وسيط رسائل بالاشتراكات المُصرَّفة](/ar/message/adapters) |
| [`Sender`](/api/message#symbol-Sender) | `publish(topic, delivery)` و`request(topic, delivery, options?)` الاختياري. NATS يملك الاثنين، وKafka يملك `publish` | [قارن دعم التسليم والردّ](/ar/message/transports) |
| [`NatsLinker`](/api/vendor-nats#symbol-NatsLinker) من `@chojs/vendor-nats` | NATS الأساسي مع الطلب والردّ. ومع خياره `jetstream`، مستهلكون دائمون | [اطلب ردًّا من خدمة عبر NATS](/ar/message/nats) · [سلّم أحداث المخزون عبر NATS JetStream](/ar/message/jetstream) |
| [`KafkaLinker`](/api/vendor-kafka#symbol-KafkaLinker) من `@chojs/vendor-kafka` | مجموعة مستهلكين مع إعادة المحاولات وموضوع للرسائل الميتة (dead letter) | [استهلك أحداث المخزون من Kafka](/ar/message/kafka) |
