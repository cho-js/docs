---
description: "ملخّص في صفحة واحدة لواجهة @chojs/web البرمجية، مع رابط إلى صفحة الدليل وإلى مدخل API لكل جزء."
---

# مرجع API لـ HTTP

ملخّص في صفحة واحدة لـ `@chojs/web`. يسمّي كل صف ما هو موجود ويربطه بالصفحة التي تشرحه. التواقيع والخيارات والأنواع موجودة في صفحات API.

| نقطة الدخول وصفحة API الخاصة بها | ما تحتويه |
| --- | --- |
| [`@chojs/web`](/api/web) | التطبيق، والمزخرفات (decorators)، وقارئات الوسائط، والأخطاء |
| [`@chojs/web/serve`](/api/web-serve) | `serve` و`bunOptions` و`nodeUpgrade` |
| [`@chojs/web/linker`](/api/web-linker) | `Linker` و`Linked` و`Route`: عقد محوّل الموجّه |
| [`@chojs/web/graph`](/api/web-graph) | عُقَد `app.graph` |

## التطبيق {#application}

| API | ما يفعله | اقرأ المزيد |
| --- | --- | --- |
| [`await ChoWeb.create(Root, options?)`](/api/web#symbol-ChoWeb) | ينشئ التبعيات ويربط المسارات. الخيارات: `prefix` و`linker` و`onError` و`overrides` | [أنشئ تطبيق HTTP وقدّمه](/ar/web/application) |
| `app.handler(request)` | يجيب عن `Request` من Fetch بوعد يحمل `Response` | [اختبار تطبيق HTTP في الذاكرة](/ar/web/testing) |
| `app.upgrade(request)` | يشغّل مسار طلب يطلب WebSocket. مخصّص لتكامل خادم تكتبه بنفسك | [إضافة نقطة نهاية WebSocket](/ar/web/websockets) |
| [`app.mount(method, route, handler, options?)`](/api/web#symbol-ChoWebMountOptions) | يضيف مسارًا إلى تطبيق منشأ. الخيارات: `name` و`middlewares` | [فحص المسارات بواسطة `@chojs/dev`](/ar/web/mounted-routes) |
| `app.routes`، `app.graph` | المسارات المصرَّفة، وشجرة الوحدات والمتحكّمات والتوابع | [فحص تطبيق](/ar/advanced/inspect-application) |
| `app.linked.instance`، `app.injector` | الموجّه الأصلي ([`ChoRouter`](/api/web#symbol-ChoRouter) افتراضيًا)، والحاقن | [اختيار محوّل HTTP](/ar/adapters/) |
| `await app.close()` | يغلق المقابس المفتوحة ويحرّر التبعيات. الطلبات اللاحقة يُجاب عنها بـ `503` | [أنشئ تطبيق HTTP وقدّمه](/ar/web/application) |

## المستمع {#listener}

استورده من `@chojs/web/serve`. يعمل المستمع على Deno وNode.js وBun.

| API | ما يفعله |
| --- | --- |
| [`await serve(app, options?)`](/api/web-serve#symbol-serve) | يبدأ مستمعًا ويعيد وعدًا يُحلّ إلى `{ runtime, hostname, port, close }`. أعطه التطبيق: هذه الصيغة ترقّي أيضًا اتصالات WebSocket على بيئات التشغيل الثلاث |
| `await serve(app.handler, options?)` | المستمع نفسه لمعالج طلبات مجرّد. لا يرقّي أي WebSocket على Node.js وBun، حيث يجيب مسار `@Ws` عندئذ بـ `426` |
| [`bunOptions(app, options?)`](/api/web-serve#symbol-bunOptions) | الخياران `fetch` و`websocket` لـ `Bun.serve` تديره بنفسك |
| [`nodeUpgrade(app, options?)`](/api/web-serve#symbol-nodeUpgrade) | مستمع الحدث `"upgrade"` لخادم `node:http` تديره بنفسك |

[`ServeOptions`](/api/web-serve#symbol-ServeOptions): `port` (الافتراضي `3000`، و`0` لمنفذ حر)، و`hostname`، و`signal`، و`closeTimeout` بالميلي ثانية، و`maxPayload` وهو عدد البايتات التي يمكن أن تحملها رسالة WebSocket (الافتراضي 1 MiB، على Node.js وBun). انتظر اكتمال `server.close()` قبل `app.close()`. على Cloudflare Workers، صدّر `app.handler` بدلًا من ذلك: انظر [تقديم تطبيق HTTP على Cloudflare Workers](/ar/guide/cloudflare-workers).

## التصريحات {#declarations}

| API | ما يصرّح به | اقرأ المزيد |
| --- | --- | --- |
| [`@Module`](/api/web#symbol-Module)، [`@Controller`](/api/web#symbol-Controller)، [`@Injectable`](/api/core#symbol-Injectable)، [`token`](/api/core#symbol-token)، [`provider`](/api/core#symbol-provider)، [`configure`](/api/core#symbol-configure) | الوحدات والمتحكّمات والمزوّدات والوحدات المهيّأة. `route` على وحدة أو متحكّم يضيف مقطعًا إلى مسار العنوان | [حقن خدمة في متحكّم](/ar/di/overview) |
| [`@Get`](/api/web#symbol-Get)، `@Post`، `@Put`، `@Patch`، `@Delete`، `@Head`، `@Options` | طريقة HTTP واحدة ومسار نسبي لمعالج | [ربط التوابع بعناوين URL](/ar/web/routing) |
| [`@Args(...readers)`](/api/web#symbol-Args) مع `Param` و`Query` و`Header` و`Body` و`Form` | وسائط المعالج بالترتيب، يتبعها السياق الاختياري | [اربط بيانات الطلب بوسائط التابع](/ar/web/arguments) |
| [`validate({ onInvalid? })`](/api/web#symbol-validate) | البرمجية الوسيطة (middleware) التي تشغّل مدقّقات القارئات | [التحقق من المدخلات وتحويلها](/ar/web/validation) |
| [`@Middlewares(...items)`](/api/web#symbol-Middlewares) | برمجية وسيطة لوحدة أو متحكّم أو تابع | [تشغيل برمجية وسيطة حول مسار](/ar/web/middlewares) |
| [`@Catch(handler)`](/api/web#symbol-Catch)، [`HttpError`](/api/web#symbol-HttpError)، `isHttpError` | معالج الأخطاء لنطاق، والخطأ الذي يجيب بحالة HTTP | [حوّل إخفاقات المسار إلى استجابات HTTP](/ar/web/error-handling) |
| [`@Sse(route, options?)`](/api/web#symbol-Sse) | دفق (stream) من الأحداث التي يرسلها الخادم (server-sent events). الخيارات: `method` و`keepAlive` | [إرسال أحداث الخادم المرسلة (SSE)](/ar/web/sse) |
| [`@Doc(options)`](/api/web#symbol-Doc) | وصف عملية لـ OpenAPI | [صِف HTTP API لتستخدمه الأدوات](/ar/web/api-docs) |

## WebSocket {#websocket}

للمتحكّم مقبس واحد: تابع `@Ws` واحد، وتابع واحد على الأكثر لكل حدث. [إضافة نقطة نهاية WebSocket](/ar/web/websockets)

| API | توقيع التابع | ما يفعله |
| --- | --- | --- |
| [`@Ws(route)`](/api/web#symbol-Ws) | معالج `GET` عادي، مع `@Args` و`@Middlewares` و`@Catch` | يقبل الترقية. ما يعيده هو الرسالة الأولى. ارمِ `HttpError` لرفض الاتصال |
| [`@WsOpen()`](/api/web#symbol-WsOpen) | `(socket)` | يعمل عند فتح المقبس |
| [`@WsMessage()`](/api/web#symbol-WsMessage) | `(data, socket)`، حيث `data` سلسلة نصية أو `Uint8Array` | يعمل لكل رسالة. ما يعيده يُرسَل إلى الطرف الآخر |
| [`@WsClose()`](/api/web#symbol-WsClose) | `(code, reason, socket)` | يعمل مرة واحدة عند إغلاق المقبس |
| [`ChoWebSocket`](/api/web#symbol-ChoWebSocket) | `send(data)` و`close(code?, reason?)` و`open` و`ctx` و`native` | مقبس اتصال واحد. `ctx` هو سياق الطلب الذي جرت ترقيته |

تُرسَل السلسلة النصية نصًّا، والبايتات رسالةً ثنائية، وأي قيمة أخرى بصيغة JSON. محوّل Fastify لا يرقّي الاتصالات.

## السياق والنتائج والأنواع {#context-results-and-types}

| الجانب | الأسماء | اقرأ المزيد |
| --- | --- | --- |
| سياق الطلب | [`ChoWebContext`](/api/web#symbol-ChoWebContext): `req` و`url` و`params` و`state` و`native` | [اقرأ سياق الطلب](/ar/web/context) |
| النتائج | يُرسَل `Response` كما هو. لا شيء يعني `204`، والسلسلة النصية نص، والكائن أو المصفوفة أو العدد JSON. تابع `@Sse` يعيد كائنًا قابلًا للتكرار غير المتزامن (async iterable) أو `Response` | [تعيين حالة الاستجابة وجسمها وترويساتها](/ar/web/responses) |
| أنواع البرمجيات الوسيطة ومعالجات الأخطاء | `ChoWebMiddlewareFn`، `ChoWebMiddleware`، `ChoWebNext`، `ChoWebErrorHandlerFn`، `ChoWebErrorHandler` | [تشغيل برمجية وسيطة حول مسار](/ar/web/middlewares) |
| المدقّقات | Standard Schema، أو كائن له تابع `parse` | [استخدام مخطط واحد عند حدود التطبيق](/ar/guide/standard-schema) |
| أخطاء إطار العمل | `ChoError`، `isChoError`، `ChoWebErrorCode`، `ChoCoreErrorCode` | [رموز الأخطاء](/ar/reference/error-codes#chojs-web) |
| البيئة | `env`، `envNum`، `envBool`، `setEnv`، `engine` | [قراءة الإعدادات عبر بيئات التشغيل](/ar/guide/environment) |
| الموجّه | [`ChoLinker`](/api/web#symbol-ChoLinker) مع `notFound` و`middlewares`، و`ChoRouter` الخاص به | [اختيار محوّل HTTP](/ar/adapters/) · [تنفيذ رابط HTTP](/ar/adapters/custom) |

## OpenAPI {#openapi}

استورد `openApi(app, options)` من `@chojs/openapi` لتقديم المستند وواجهة مستخدم اختيارية. `openApiDocument(app, options)` يعيد المستند المجرّد، و`docsPage(options)` يعيد HTML لصفحة مستقلة. [نشر مستند OpenAPI](/ar/web/openapi) · [`@chojs/openapi`](/api/openapi)
