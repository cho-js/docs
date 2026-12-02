---
description: "جميع رموز الأخطاء في حزم chō، جدول لكل حزمة، مع بيان الخطأ الذي وقع ومتى يُرمى."
---

# رموز الأخطاء

كل خطأ يكتشفه chō هو [`ChoError`](/api/core#symbol-ChoError): كائن `Error` له `code` نصي. رمز الخطأ جزء من الـ API. لا تُعاد تسميته، ولا يُستخدم مرة أخرى لخطأ آخر. أما الرسالة فموجهة إلى إنسان وقد تُعاد صياغتها في أي إصدار، لذا طابِق رمز الخطأ ولا تطابق النص أبدًا.

تسرد هذه الصفحة رموز الأخطاء الـ 137 في chō 3.9.1، جدول لكل حزمة. للبدء من عَرَض بدلًا من رمز خطأ، انظر [تشخيص إخفاق في التطبيق](/ar/reference/errors).

## مطابقة رمز خطأ {#match-a-code}

تعيد [`isChoError(error, code)`](/api/core#symbol-isChoError) القيمة `true` لكل `ChoError` يحمل ذلك الرمز، وتضيّق نوع `error.code`. أما `isChoError(error)` فتقبل أي رمز خطأ. استخدمها بدلًا من `instanceof`: فهي تتعرّف أيضًا على خطأ أنشأته نسخة أخرى من الحزمة في العملية نفسها. تصدّر `@chojs/web` و`@chojs/command` و`@chojs/message` كلًّا من `ChoError` و`isChoError`، فيستوردهما التطبيق من الحزمة التي يستخدمها أصلًا.

احفظ هذا الملف باسم `codes.ts`. للتابعين الفعل نفسه والمسار نفسه، لذلك ترفض `ChoWeb.create`.

```ts
import { ChoWeb, Controller, Get, isChoError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  find() {
    return { title: "The Odyssey" };
  }

  @Get(":isbn")
  byIsbn() {
    return { title: "The Iliad" };
  }
}

@Module({ controllers: [Books] })
class Library {}

try {
  await ChoWeb.create(Library);
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.error(error.code);
  console.error(error.message);
}
```

::: code-group

```sh [Deno]
deno run --allow-env codes.ts
```

```sh [Node.js]
npx tsx codes.ts
```

```sh [Bun]
bun run codes.ts
```

:::

```text
CHO_WEB_DUPLICATE_ROUTE
Duplicate route "GET /books/:id": declared by Books.find and Books.byIsbn
```

على Deno، يسمح `--allow-env` لـ chō بقراءة `CHO_DEBUG` و`CHO_DEBUGLOG` دون طلب إذن. [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging)

ثلاثة أشياء ليست `ChoError` وليس لها رمز خطأ:

- ما ترميه شيفرتك أنت. الخطأ الصادر عن مصنع (factory) أو معالج أو برمجية وسيطة (middleware) أو مدقّق يُمرَّر كما هو، أو يُحفظ بوصفه `cause` لخطأ `ChoError`.
- [`HttpError`](/ar/web/error-handling). هو ما يرميه المعالج ليجيب عن طلب، وله حالة. و[`ReplyError`](/ar/message/contracts) هو نظيره لردّ الرسالة.
- رفض `dispose()` و`app.close()`. هو `AggregateError` أصلي، وعناصر `errors` فيه أخطاء `ChoError` تحمل الرمز [`CHO_CORE_DISPOSE_FAILED`](#CHO_CORE_DISPOSE_FAILED).

## نوع كل قائمة {#the-type-of-each-list}

تصدّر كل حزمة اتحاد رموز أخطائها على هيئة نوع. استخدمه لتحديد نوع `switch` على `error.code`، أو جدول رسائل.

| الحزمة | النوع | رموز الأخطاء |
| --- | --- | ---: |
| `@chojs/core` | [`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode)، وتصدّره أيضًا `@chojs/web` و`@chojs/command` و`@chojs/message` | [30](#chojs-core) |
| `@chojs/web` | [`ChoWebErrorCode`](/api/web#symbol-ChoWebErrorCode) | [19](#chojs-web) |
| `@chojs/command` | [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode) | [12](#chojs-command) |
| `@chojs/message` | [`ChoMessageErrorCode`](/api/message#symbol-ChoMessageErrorCode) | [21](#chojs-message) |
| `@chojs/openapi` | [`ChoOpenApiErrorCode`](/api/openapi#symbol-ChoOpenApiErrorCode) | [4](#chojs-openapi) |
| `@chojs/asyncapi` | [`ChoAsyncApiErrorCode`](/api/asyncapi#symbol-ChoAsyncApiErrorCode) | [2](#chojs-asyncapi) |
| `@chojs/dev` | [`ChoDevErrorCode`](/api/dev#symbol-ChoDevErrorCode) | [3](#chojs-dev) |
| `@chojs/prompt` | [`ChoPromptErrorCode`](/api/prompt#symbol-ChoPromptErrorCode) | [4](#chojs-prompt) |
| `@chojs/vendor-cho` | [`ChoVendorErrorCode`](/api/vendor-cho#symbol-ChoVendorErrorCode) | [2](#chojs-vendor-cho) |
| `@chojs/vendor-hono` | [`ChoHonoErrorCode`](/api/vendor-hono#symbol-ChoHonoErrorCode) | [2](#chojs-vendor-hono) |
| `@chojs/vendor-fastify` | [`ChoFastifyErrorCode`](/api/vendor-fastify#symbol-ChoFastifyErrorCode) | [5](#chojs-vendor-fastify) |
| `@chojs/vendor-kafka` | [`ChoKafkaErrorCode`](/api/vendor-kafka#symbol-ChoKafkaErrorCode) | [8](#chojs-vendor-kafka) |
| `@chojs/vendor-nats` | [`ChoNatsErrorCode`](/api/vendor-nats#symbol-ChoNatsErrorCode) | [13](#chojs-vendor-nats) |
| `@chojs/cli` | `ChoCliErrorCode`، وهو داخلي في الأداة وغير مصدَّر | [12](#chojs-cli) |

يبدأ رمز الخطأ باسم الحزمة التي ترميه. والخطأ الذي تكتشفه النواة لحساب حزمة أخرى يحتفظ برمز النواة: فالخيار غير المعروف في `@Controller()` هو `CHO_CORE_UNKNOWN_OPTION` في تطبيق ويب أو تطبيق أوامر أو تطبيق رسائل كذلك.

## متى يُرمى الخطأ {#when-an-error-is-thrown}

يسمّي العمود الثالث في كل جدول الخطوة التي يُكتشف فيها الخطأ.

| الخطوة | المعنى |
| --- | --- |
| الزخرفة | عند تعريف الصنف، أي عند استيراد ملفه. يرمي مزخرف (decorator)، أو دالة تُستدعى في تصريح مثل `configure()` أو `contract()` أو `cors()` |
| الإنشاء | ترفض `ChoWeb.create` و`ChoMessage.create` و`ChoMessage.from`. وترمي `ChoCommand.create` و`new Injector()` |
| البدء | ترفض `serve()` و`app.start()` |
| الاستدعاء | ترمي الدالة المسمّاة عند استدعائها، بعد إنشاء التطبيق |
| وقت التشغيل | أثناء معالجة طلب أو أمر أو رسالة. ما لم يذكر الصف غير ذلك، يذهب الخطأ إلى معالج الأخطاء الخاص بالمسار أو الأمر أو الاشتراك |
| الإغلاق | ترفض `app.close()` و`injector.dispose()` |

## @chojs/core {#chojs-core}

محرّك حقن التبعيات. كل حزمة تطبيقات تُبنى عليه، لذلك تظهر رموز الأخطاء هذه في تطبيقات الويب والأوامر والرسائل. [حقن خدمة في متحكّم](/ar/di/overview)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_CORE_ALREADY_DECORATED">`CHO_CORE_ALREADY_DECORATED`</span> | لصنف مزخرف ثانٍ من بين `@Injectable` و`@Module` و`@Controller` | الزخرفة |
| <span id="CHO_CORE_AMBIGUOUS_TOKEN">`CHO_CORE_AMBIGUOUS_TOKEN`</span> | تستخدم وحدة رمزًا (token) يصدّره اثنان من استيراداتها كنسختين مختلفتين | الإنشاء. ويُرفض أيضًا استدعاء `injector.resolve()` لرمز كهذا |
| <span id="CHO_CORE_CIRCULAR_DEPENDENCY">`CHO_CORE_CIRCULAR_DEPENDENCY`</span> | وحدات يستورد بعضها بعضًا في حلقة، أو مزوّدات في وحدة واحدة يعتمد بعضها على بعض في حلقة. تعرض الرسالة السلسلة | الإنشاء |
| <span id="CHO_CORE_CREATE_FAILED">`CHO_CORE_CREATE_FAILED`</span> | رمى مصنع أو منشئ (constructor) خطأ. الخطأ الأصلي هو `cause` | عند إنشاء القيمة. الإنشاء لتطبيق ويب أو رسائل، فهو ينشئ كل شيء. وقت التشغيل لأمر، فهو ينشئ ما يحتاجه الأمر المختار. يُرفض استدعاء `injector.init()` و`injector.resolve()` |
| <span id="CHO_CORE_DISPOSED">`CHO_CORE_DISPOSED`</span> | حُرّر الحاقن، ثم طُلبت منه قيمة | يُرفض استدعاء `injector.init()` و`injector.resolve()` بعد `dispose()`. ويُرفض استدعاء `ChoMessage.from` على حاقن محرَّر له متحكّم يجب حلّه |
| <span id="CHO_CORE_DISPOSE_FAILED">`CHO_CORE_DISPOSE_FAILED`</span> | تعذّر تحرير قيمة. الخطأ الأصلي هو `cause` | الإغلاق. الرفض هو `AggregateError`، وكل عنصر في `errors` يحمل هذا الرمز. تُحرَّر القيم الأخرى مع ذلك |
| <span id="CHO_CORE_DUPLICATE_CATCH">`CHO_CORE_DUPLICATE_CATCH`</span> | لصنف أو تابع `@Catch` ثانٍ | الزخرفة |
| <span id="CHO_CORE_DUPLICATE_OVERRIDE">`CHO_CORE_DUPLICATE_OVERRIDE`</span> | عنصران في `overrides` يستبدلان الرمز نفسه | الإنشاء |
| <span id="CHO_CORE_DUPLICATE_TOKEN">`CHO_CORE_DUPLICATE_TOKEN`</span> | صُرّح برمز أكثر من مرة في وحدة واحدة | الإنشاء |
| <span id="CHO_CORE_INVALID_ERROR_HANDLER">`CHO_CORE_INVALID_ERROR_HANDLER`</span> | معالج أخطاء ليس دالة ولا صنفًا له تابع `handle` | الزخرفة لوسيط `@Catch`. الإنشاء لخيار `onError`، ولصنف بلا `handle` |
| <span id="CHO_CORE_INVALID_EXPORT">`CHO_CORE_INVALID_EXPORT`</span> | تصدّر وحدة رمزًا لا تزوّده ولا تستورده، أو تصدّر وحدة مستوردة | الإنشاء |
| <span id="CHO_CORE_INVALID_MIDDLEWARE">`CHO_CORE_INVALID_MIDDLEWARE`</span> | برمجية وسيطة (middleware) ليست دالة ولا صنفًا له تابع `handle` | الزخرفة لوسائط `@Middlewares`. الإنشاء لصنف بلا `handle` |
| <span id="CHO_CORE_INVALID_MIDDLEWARE_RESULT">`CHO_CORE_INVALID_MIDDLEWARE_RESULT`</span> | أعادت برمجية وسيطة قيمة ليست نتيجة صالحة لتطبيقها: `Response` في HTTP، ورمز خروج في أمر | وقت التشغيل |
| <span id="CHO_CORE_INVALID_OPTION">`CHO_CORE_INVALID_OPTION`</span> | خيار لمزخرف أو لـ `configure()` نوعه خاطئ: خيار قائمة ليس مصفوفة، تبعية أو تصدير ليس صنفًا ولا symbol ولا رمزًا، استيراد أو متحكّم ليس صنفًا، `name` في `configure()` ليس سلسلة نصية غير فارغة | الزخرفة |
| <span id="CHO_CORE_INVALID_OVERRIDE">`CHO_CORE_INVALID_OVERRIDE`</span> | عنصر في `overrides` ليس كائن مزوّد مصنوعًا بـ `provider()` | الإنشاء |
| <span id="CHO_CORE_INVALID_PROVIDER">`CHO_CORE_INVALID_PROVIDER`</span> | كائن مزوّد غير سليم البنية: ليس كائنًا، أو ليس له `provide` أو `factory`، أو `deps` فيه ليس قائمة رموز | الزخرفة، من `@Module` و`configure()` |
| <span id="CHO_CORE_INVALID_TARGET">`CHO_CORE_INVALID_TARGET`</span> | مزخرف موضوع على ما لا يستطيع زخرفته: `@Middlewares` أو `@Catch` على تابع ساكن أو خاص أو مسمّى بـ symbol، أو مزخرف على ما ليس صنفًا ولا تابعًا | الزخرفة |
| <span id="CHO_CORE_METADATA_FORMAT">`CHO_CORE_METADATA_FORMAT`</span> | كتبت البيانات الوصفية لصنفٍ نسخةٌ من `@chojs/core` لها تنسيق بيانات وصفية آخر: إصداران من النواة محمَّلان في عملية واحدة | الزخرفة أو الإنشاء، حيثما يُقرأ سجل أو يُكتب |
| <span id="CHO_CORE_MISPLACED_PROVIDER">`CHO_CORE_MISPLACED_PROVIDER`</span> | متحكّم أو وحدة مدرجة في `providers` | الإنشاء |
| <span id="CHO_CORE_MISSING_MIDDLEWARE_RESULT">`CHO_CORE_MISSING_MIDDLEWARE_RESULT`</span> | برمجية وسيطة لمسار HTTP أو لأمر لم تُعِد شيئًا ولم تستدعِ `next()` | وقت التشغيل |
| <span id="CHO_CORE_NEXT_CALLED_TWICE">`CHO_CORE_NEXT_CALLED_TWICE`</span> | استدعت برمجية وسيطة `next()` أكثر من مرة | وقت التشغيل |
| <span id="CHO_CORE_NOT_A_CLASS">`CHO_CORE_NOT_A_CLASS`</span> | الوحدة الجذر المعطاة لـ `create` أو لـ `new Injector()` ليست صنفًا. ويُستخدم رمز الخطأ نفسه لعنصر في `controllers` ليس صنفًا عند قراءة الرسم البياني | الإنشاء |
| <span id="CHO_CORE_NOT_A_CONTROLLER">`CHO_CORE_NOT_A_CONTROLLER`</span> | صنف في `controllers` ليس له `@Controller` | الإنشاء |
| <span id="CHO_CORE_NOT_A_MODULE">`CHO_CORE_NOT_A_MODULE`</span> | الجذر أو صنف مستورد ليس له `@Module`، أو أُعطي `configure()` صنفًا ليس وحدة | الإنشاء. الزخرفة لـ `configure()` |
| <span id="CHO_CORE_NOT_INJECTABLE">`CHO_CORE_NOT_INJECTABLE`</span> | صنف في `providers` ليس له `@Injectable` | الإنشاء |
| <span id="CHO_CORE_NOT_VISIBLE">`CHO_CORE_NOT_VISIBLE`</span> | يطلب `injector.resolve(token, module)` رمزًا ليس في نطاق تلك الوحدة | يُرفض استدعاء `injector.resolve()` |
| <span id="CHO_CORE_UNKNOWN_MODULE">`CHO_CORE_UNKNOWN_MODULE`</span> | يسمّي `injector.resolve(token, module)` وحدة ليست جزءًا من التطبيق | يُرفض استدعاء `injector.resolve()` |
| <span id="CHO_CORE_UNKNOWN_OPTION">`CHO_CORE_UNKNOWN_OPTION`</span> | أُعطي مزخرف، أو دالة تتحقق من خياراتها، خيارًا غير موجود، مثل `deps` بدلًا من `dependencies`. تسرد الرسالة الخيارات المعروفة | الزخرفة لمزخرف. وفي غير ذلك عند استدعاء الدالة: `configure()` و`validate()` و`ChoMessage.create` و`app.mount` و`new HttpError()` و`openApi()` ومنشئ رابط (linker) وغيرها |
| <span id="CHO_CORE_UNKNOWN_OVERRIDE">`CHO_CORE_UNKNOWN_OVERRIDE`</span> | عنصر في `overrides` يستبدل رمزًا لا تزوّده أي وحدة في التطبيق | الإنشاء |
| <span id="CHO_CORE_UNRESOLVED_DEPENDENCY">`CHO_CORE_UNRESOLVED_DEPENDENCY`</span> | تبعية لمزوّد أو لمتحكّم غير مزوَّدة في وحدته، ولا تصدّرها أي وحدة مستوردة. تسمّي الرسالة الوسيط والمستهلك والوحدة | الإنشاء |

## @chojs/web {#chojs-web}

تطبيقات HTTP، والموجّه المدمج و`serve`. [حوّل إخفاقات المسار إلى استجابات HTTP](/ar/web/error-handling)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_WEB_CLOSED">`CHO_WEB_CLOSED`</span> | استُدعي `app.mount` على تطبيق أُغلق | الاستدعاء: `app.mount`. الطلب الموجّه إلى تطبيق مغلق يُجاب بـ `503`، بلا خطأ |
| <span id="CHO_WEB_CREATE_FAILED">`CHO_WEB_CREATE_FAILED`</span> | تعذّر إنشاء صنف برمجية وسيطة أو صنف معالج أخطاء. خطأ الحاقن هو `cause` | الإنشاء |
| <span id="CHO_WEB_DUPLICATE_DECORATOR">`CHO_WEB_DUPLICATE_DECORATOR`</span> | لتابع مزخرف طريقة HTTP ثانٍ، أو `@Args` ثانٍ أو `@Doc` ثانٍ، أو له مزخرف طلب ومزخرف حدث مقبس (socket) معًا. أو لصنف `@Doc` ثانٍ | الزخرفة |
| <span id="CHO_WEB_DUPLICATE_ROUTE">`CHO_WEB_DUPLICATE_ROUTE`</span> | لمعالجين الطريقة نفسها والمسار نفسه، أو صرّحت وحدتان بمتحكّم واحد، أو يضيف `app.mount` مسارًا موجودًا. المساران اللذان لا يختلفان إلا في اسم معامل هما المسار نفسه | الإنشاء. الاستدعاء: `app.mount` |
| <span id="CHO_WEB_INVALID_ARGUMENT">`CHO_WEB_INVALID_ARGUMENT`</span> | وسيط لـ `@Args` ليس دالة. أو أُعطي `Param` أو `Query` أو `Header` أو `Body` أو `Form` مفتاحًا ليس سلسلة نصية، أو مدقّقًا ليس مدقّقًا، أو شيئًا بعد المدقّق | الزخرفة |
| <span id="CHO_WEB_INVALID_EVENT">`CHO_WEB_INVALID_EVENT`</span> | أنتج معالج `@Sse` ما ليس حدثًا: ليس سلسلة نصية ولا كائنًا له `data`، أو `event` أو `id` فيه فاصل أسطر، أو `retry` ليس عددًا صحيحًا من الملّي ثانية، أو `data` لا يمكن تسلسلها إلى JSON | وقت التشغيل. يُقطع الدفق (stream). لا يُستدعى أي معالج أخطاء، لأن الاستجابة قد بدأت |
| <span id="CHO_WEB_INVALID_HANDLER">`CHO_WEB_INVALID_HANDLER`</span> | أُعطي `app.mount` معالجًا ليس دالة. أو أُعطي `serve` أو `bunOptions` أو `nodeUpgrade` ما ليس تطبيقًا ولا معالج طلبات | الاستدعاء: `app.mount` و`bunOptions` و`nodeUpgrade`. البدء: `serve` |
| <span id="CHO_WEB_INVALID_METHOD">`CHO_WEB_INVALID_METHOD`</span> | أُعطي `app.mount` طريقة ليست `GET` أو `POST` أو `PUT` أو `PATCH` أو `DELETE` أو `HEAD` أو `OPTIONS` | الاستدعاء: `app.mount` |
| <span id="CHO_WEB_INVALID_MIDDLEWARE">`CHO_WEB_INVALID_MIDDLEWARE`</span> | برمجية وسيطة في خيارات `app.mount` أو `ChoLinker` ليست دالة | الاستدعاء: `app.mount`. الإنشاء لـ `ChoLinker` |
| <span id="CHO_WEB_INVALID_OPTION">`CHO_WEB_INVALID_OPTION`</span> | لخيار قيمة لا يمكن أن يأخذها. `@Doc`: خيار معالج على صنف، `operationId`، `security`، `contentType`. `@Sse`: `method`، `keepAlive`. `new HttpError()`: الرسالة، الخيارات، الترويسات. `serve`: `closeTimeout`، `maxPayload` | الزخرفة لـ `@Doc` و`@Sse`. وقت التشغيل لـ `new HttpError()`، ويرميه المنشئ. البدء لـ `serve` |
| <span id="CHO_WEB_INVALID_ROUTE">`CHO_WEB_INVALID_ROUTE`</span> | مسار ليس سلسلة نصية، أو يخالف قاعدة من صياغة المسارات: `/` في البداية أو النهاية، مقطع فارغ أو `.` أو `..`، محرف لا يصلح في مقطع من مسار URL، حرف بدل (wildcard)، معامل غير سليم البنية، اسم معامل مستخدم مرتين | الزخرفة لمسار معالج. الإنشاء للبادئة، ولمسار وحدة أو متحكّم، وللمسار الكامل. الاستدعاء: `app.mount` |
| <span id="CHO_WEB_INVALID_SOCKET">`CHO_WEB_INVALID_SOCKET`</span> | صُرّح بمقبس متحكّم على نحو خاطئ: تابعان لمزخرف مقبس واحد، أو توابع أحداث بلا تابع `@Ws`، أو `@Middlewares` أو `@Catch` أو `@Args` أو `@Doc` على تابع حدث. وكذلك استدعاء `accept()` لترقية مرتين | الإنشاء. الاستدعاء لـ `accept()`، ولا يستدعيه إلا تكامل خادم مخصص |
| <span id="CHO_WEB_INVALID_SOCKET_RESULT">`CHO_WEB_INVALID_SOCKET_RESULT`</span> | أعاد معالج `@Ws` أو تابع حدث قيمة لا يمكن إرسالها على مقبس، أو أُعطيت `socket.send` قيمة كهذه. تُقبل سلسلة نصية، وبايتات، وقيمة يستطيع JSON حملها | وقت التشغيل. من معالج `@Ws` يُفشل الطلب ويذهب إلى معالج الأخطاء. ومن تابع حدث أو `socket.send` يُغلق المقبس بـ `1011` |
| <span id="CHO_WEB_INVALID_SSE_RESULT">`CHO_WEB_INVALID_SSE_RESULT`</span> | أعاد معالج `@Sse` ما ليس كائنًا قابلًا للتكرار غير المتزامن ولا `Response` | وقت التشغيل |
| <span id="CHO_WEB_INVALID_STATUS">`CHO_WEB_INVALID_STATUS`</span> | أُعطي `new HttpError(status)` حالة ليست عددًا صحيحًا من 400 إلى 599 | وقت التشغيل، ويرميه المنشئ |
| <span id="CHO_WEB_INVALID_TARGET">`CHO_WEB_INVALID_TARGET`</span> | مزخرف طريقة HTTP أو مزخرف مقبس على تابع ساكن أو خاص أو مسمّى بـ symbol | الزخرفة |
| <span id="CHO_WEB_NO_SERVER">`CHO_WEB_NO_SERVER`</span> | استُدعي `serve` على بيئة تشغيل ليس له خادم لها. وهو يخدم على Deno و Node.js و Bun | البدء. على بيئة تشغيل أخرى، أعطِ `app.handler` لنقطة الدخول الخاصة ببيئة التشغيل |
| <span id="CHO_WEB_NO_URL_PATTERN">`CHO_WEB_NO_URL_PATTERN`</span> | يحتاج الموجّه المدمج إلى URL Pattern API (`URLPattern`)، وبيئة التشغيل لا توفّره | الإنشاء، مع الرابط الافتراضي. رابط آخر، مثل `HonoLinker`، لا يحتاج إليه |
| <span id="CHO_WEB_UNKNOWN_PARAM">`CHO_WEB_UNKNOWN_PARAM`</span> | يسمّي `Param("x")` في `@Args` معاملًا غير موجود في مسار معالجه | الإنشاء |

## @chojs/command {#chojs-command}

تطبيقات سطر الأوامر. `ChoCommand.create` متزامن، لذلك يرمي. [الإبلاغ عن الإخفاقات ورموز الخروج](/ar/command/errors)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_COMMAND_AMBIGUOUS_CLASS">`CHO_COMMAND_AMBIGUOUS_CLASS`</span> | صنف برمجية وسيطة (middleware) أو صنف معالج أخطاء تصدّره عدة استيرادات للوحدة التي تستخدمه | الإنشاء |
| <span id="CHO_COMMAND_DUPLICATE_ACTION">`CHO_COMMAND_DUPLICATE_ACTION`</span> | لتابعَي `@Action` الاسم نفسه، أو صرّحت وحدتان بمتحكّم واحد له إجراء | الإنشاء |
| <span id="CHO_COMMAND_DUPLICATE_DECORATOR">`CHO_COMMAND_DUPLICATE_DECORATOR`</span> | لتابع `@Main` أو `@Action` ثانٍ | الزخرفة |
| <span id="CHO_COMMAND_DUPLICATE_MAIN">`CHO_COMMAND_DUPLICATE_MAIN`</span> | للتطبيق أكثر من تابع `@Main` واحد | الإنشاء |
| <span id="CHO_COMMAND_INVALID_ARGUMENT">`CHO_COMMAND_INVALID_ARGUMENT`</span> | اسم `@Action` فارغ، أو ليس سلسلة نصية، أو يحتوي على مسافات بيضاء أو يبدأ بـ `-`. أو نص `@Help` فارغ أو ليس سلسلة نصية | الزخرفة |
| <span id="CHO_COMMAND_INVALID_FLAGS">`CHO_COMMAND_INVALID_FLAGS`</span> | خيارات (flags) `@Main` أو `@Action` ليست كائنًا، أو `boolean` أو `string` أو `collect` أو `negatable` ليس مصفوفة من أسماء الخيارات، أو `alias` أو `default` أو `describe` ليس كائنًا | الزخرفة |
| <span id="CHO_COMMAND_INVALID_METHOD">`CHO_COMMAND_INVALID_METHOD`</span> | ليس لنسخة المتحكّم دالة باسم تابع الأمر: شيء ما استبدلها | وقت التشغيل. دون معالج أخطاء، يطبع `run()` العبارة `Error:` مع الرسالة ويُحَلّ إلى `1` |
| <span id="CHO_COMMAND_INVALID_TARGET">`CHO_COMMAND_INVALID_TARGET`</span> | `@Main` أو `@Action` على تابع ساكن أو خاص أو مسمّى بـ symbol | الزخرفة |
| <span id="CHO_COMMAND_MIXED_COMMANDS">`CHO_COMMAND_MIXED_COMMANDS`</span> | للتطبيق تابع `@Main` وتوابع `@Action` معًا | الإنشاء |
| <span id="CHO_COMMAND_NOT_VISIBLE">`CHO_COMMAND_NOT_VISIBLE`</span> | صنف برمجية وسيطة أو صنف معالج أخطاء غير مزوَّد في الوحدة التي تستخدمه، ولا يصدّره أي استيراد لتلك الوحدة. في خيار `onError`، الوحدة هي الجذر | الإنشاء |
| <span id="CHO_COMMAND_NO_COMMANDS">`CHO_COMMAND_NO_COMMANDS`</span> | لا متحكّم في التطبيق له تابع `@Main` أو `@Action` | الإنشاء |
| <span id="CHO_COMMAND_RESERVED_FLAG">`CHO_COMMAND_RESERVED_FLAG`</span> | يصرّح أمر بالخيار `help` أو `version`، وهما محجوزان للتطبيق نفسه | الزخرفة |

الإجراء غير المعروف ليس خطأ. يطبع `run()` رسالة ويُحَلّ إلى `1`. لا يُرمى شيء، وليس له رمز خطأ.

## @chojs/message {#chojs-message}

مستهلكو الرسائل، والعقود، والعميل محدَّد الأنواع. [قرّر هل يُسوّى التسليم الفاشل](/ar/message/error-handling)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_MESSAGE_CLOSED">`CHO_MESSAGE_CLOSED`</span> | استُدعي `app.start()` أو `app.handle()` بعد `app.close()` | يُرفض استدعاء `app.start()` و`app.handle()` |
| <span id="CHO_MESSAGE_CREATE_FAILED">`CHO_MESSAGE_CREATE_FAILED`</span> | تعذّر إنشاء صنف برمجية وسيطة أو صنف معالج أخطاء. خطأ الحاقن هو `cause` | الإنشاء |
| <span id="CHO_MESSAGE_DUPLICATE_DECORATOR">`CHO_MESSAGE_DUPLICATE_DECORATOR`</span> | لتابع `@Subscribe` ثانٍ، أو `@Args` ثانٍ أو `@Doc` ثانٍ، أو وُضع `@Args` على معالج عقد. أو لصنف `@Doc` ثانٍ | الزخرفة |
| <span id="CHO_MESSAGE_DUPLICATE_TOPIC">`CHO_MESSAGE_DUPLICATE_TOPIC`</span> | لمعالجين الموضوع الكامل نفسه | الإنشاء |
| <span id="CHO_MESSAGE_INVALID_ARGUMENT">`CHO_MESSAGE_INVALID_ARGUMENT`</span> | وسيط لـ `@Args` ليس دالة. أو أُعطي `Value` أو `Key` أو `Header` مفتاحًا أو مدقّقًا لا يقبله. أو أُعطي `validate()` خيارات ليست كائنًا، أو `onInvalid` ليس دالة | الزخرفة |
| <span id="CHO_MESSAGE_INVALID_CLIENT">`CHO_MESSAGE_INVALID_CLIENT`</span> | أُعطي `new ChoMessageClient()` ما ليس مرسِلًا، أو خيارات غير صالحة. أو `timeout` ليس عددًا من الملّي ثانية أكبر من 0. أو أُعطي `localSender()` ما ليس تطبيقًا | الاستدعاء: يرمي المنشئ و`localSender()`. و`timeout` خاطئ لطلب واحد يُرفض به `client.request()` |
| <span id="CHO_MESSAGE_INVALID_CONTRACT">`CHO_MESSAGE_INVALID_CONTRACT`</span> | أُعطي `contract()` خيارات ليست كائنًا، أو `request` أو `reply` ليس مدقّقًا. أو أُعطي العميل ما ليس عقدًا | الزخرفة لـ `contract()`. وقت التشغيل للعميل: يُرفض استدعاء `client.publish()` و`client.request()` |
| <span id="CHO_MESSAGE_INVALID_INJECTOR">`CHO_MESSAGE_INVALID_INJECTOR`</span> | أُعطي `ChoMessage.from` ما ليس حاقنًا | الإنشاء |
| <span id="CHO_MESSAGE_INVALID_MESSAGE">`CHO_MESSAGE_INVALID_MESSAGE`</span> | وسيط لمعالج خاضع للتحقق غير صالح، أو قيمته ليست JSON، ولم يقم `onInvalid` بتسوية الرسالة. ما رماه تابع `parse` هو `cause` | وقت التشغيل. محوّلا Kafka و JetStream لا يسلّمان رسالة كهذه مرة أخرى |
| <span id="CHO_MESSAGE_INVALID_OPTION">`CHO_MESSAGE_INVALID_OPTION`</span> | لخيار في `@Doc` الخاص بالرسائل قيمة لا يمكن أن يأخذها: خيار معالج على صنف، `operationId` ليس سلسلة نصية، `reply` ليس كائنًا، `schema` ليس مدقّقًا. أو يعطي `@Doc` مخطط (schema) ردّ لمعالج عقد له مخطط ردّ | الزخرفة. الإنشاء لمخطط الردّ الخاص بمعالج عقد |
| <span id="CHO_MESSAGE_INVALID_REPLY">`CHO_MESSAGE_INVALID_REPLY`</span> | ما أعاده معالج لا يصلح ردًّا: ليس بايتات ولا سلسلة نصية ولا قيمة يستطيع JSON حملها. أو أُعطي `new ChoMessageReply()` ترويسات ليست سلاسل نصية، أو ترويسة بلا اسم، أو ردًّا آخر بوصفه قيمته | وقت التشغيل |
| <span id="CHO_MESSAGE_INVALID_REPLY_ERROR">`CHO_MESSAGE_INVALID_REPLY_ERROR`</span> | أُعطي `new ReplyError()` رمزًا ليس عددًا صحيحًا يساوي 1 أو أكثر، أو وصفًا أو خيارات من نوع خاطئ | وقت التشغيل، ويرميه المنشئ |
| <span id="CHO_MESSAGE_INVALID_TARGET">`CHO_MESSAGE_INVALID_TARGET`</span> | `@Subscribe` على تابع ساكن أو خاص أو مسمّى بـ symbol | الزخرفة |
| <span id="CHO_MESSAGE_INVALID_TOPIC">`CHO_MESSAGE_INVALID_TOPIC`</span> | موضوع ليس سلسلة نصية، أو يخالف قاعدة من صياغة المواضيع: حرف بدل (wildcard)، محرف غير الحروف والأرقام و`_` و`-` في مقطع، `.` في البداية أو النهاية، مقطع فارغ. أو معالج ليس له موضوع في أي مستوى، أو موضوع عقد مفقود | الزخرفة لـ `@Subscribe` و`contract()`. الإنشاء للبادئة، ولموضوع وحدة أو متحكّم، وللموضوع الكامل |
| <span id="CHO_MESSAGE_INVALID_VALUE">`CHO_MESSAGE_INVALID_VALUE`</span> | قيمة تسليم ليست بايتات ولا سلسلة نصية. أو أُعطي العميل قيمة لا يستطيع JSON حملها | وقت التشغيل. يُرفض استدعاء `app.handle()` و`client.publish()` و`client.request()` |
| <span id="CHO_MESSAGE_NO_LINKER">`CHO_MESSAGE_NO_LINKER`</span> | استُدعي `app.start()` على تطبيق أُنشئ بلا رابط (linker) | البدء |
| <span id="CHO_MESSAGE_NO_REPLIES">`CHO_MESSAGE_NO_REPLIES`</span> | استُدعي `client.request()` على مرسِل ليس لوسيط الرسائل الخاص به ردود، مثل مرسِل Kafka | وقت التشغيل. يُرفض استدعاء `client.request()` |
| <span id="CHO_MESSAGE_NO_RESPONDERS">`CHO_MESSAGE_NO_RESPONDERS`</span> | لا أحد يستمع إلى موضوع طلب. خطأ مكتبة العميل هو `cause` | وقت التشغيل. يُرفض استدعاء `client.request()`. ينشئه مرسِل المحوّل |
| <span id="CHO_MESSAGE_REQUEST_TIMEOUT">`CHO_MESSAGE_REQUEST_TIMEOUT`</span> | لم يصل جواب عن طلب في الوقت المحدد | وقت التشغيل. يُرفض استدعاء `client.request()`. ينشئه مرسِل المحوّل |
| <span id="CHO_MESSAGE_UNEXPECTED_REPLY">`CHO_MESSAGE_UNEXPECTED_REPLY`</span> | الردّ على طلب ليس JSON، أو رفضه مدقّق الردّ في العقد | وقت التشغيل. يُرفض استدعاء `client.request()` |
| <span id="CHO_MESSAGE_UNKNOWN_TOPIC">`CHO_MESSAGE_UNKNOWN_TOPIC`</span> | استُدعي `app.handle()` لموضوع ليس له معالج | يُرفض استدعاء `app.handle()` |

## @chojs/openapi {#chojs-openapi}

ينشئ `openApi` المستند عند استدعائه، لذلك يرمي ما يرميه `openApiDocument`. المسار غير الصالح أو المحجوز يحمل رمز خطأ `app.mount`: [`CHO_WEB_INVALID_ROUTE`](#CHO_WEB_INVALID_ROUTE) أو [`CHO_WEB_DUPLICATE_ROUTE`](#CHO_WEB_DUPLICATE_ROUTE). [نشر مستند OpenAPI](/ar/web/openapi)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_OPENAPI_DUPLICATE_OPERATION_ID">`CHO_OPENAPI_DUPLICATE_OPERATION_ID`</span> | لعمليتين `operationId` نفسه | الاستدعاء: `openApiDocument` و`openApi` |
| <span id="CHO_OPENAPI_INVALID_OPTION">`CHO_OPENAPI_INVALID_OPTION`</span> | لا توجد خيارات، أو `info` بلا عنوان أو بلا إصدار. وفي `docsPage`، لا يوجد `url` | الاستدعاء: `openApiDocument` و`openApi` و`docsPage` |
| <span id="CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME">`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`</span> | `security` في `@Doc`، أو خيار `security`، يسمّي نظام أمان غير موجود في `securitySchemes` | الاستدعاء: `openApiDocument` و`openApi` |
| <span id="CHO_OPENAPI_UNKNOWN_UI">`CHO_OPENAPI_UNKNOWN_UI`</span> | `ui` ليس `"redoc"` ولا `"scalar"` ولا `"swagger"` ولا دالة تعيد HTML. ويقبل `openApi` أيضًا `false` | الاستدعاء: `openApi` و`docsPage` |

## @chojs/asyncapi {#chojs-asyncapi}

ينشئ `asyncApi` المستند عند استدعائه، لذلك يرمي ما يرميه `asyncApiDocument`. الخطأ في `@Doc` الخاص بالرسائل هو [`CHO_MESSAGE_INVALID_OPTION`](#CHO_MESSAGE_INVALID_OPTION). [نشر توثيق AsyncAPI لمستهلكي الرسائل](/ar/message/asyncapi)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_ASYNCAPI_DUPLICATE_OPERATION_ID">`CHO_ASYNCAPI_DUPLICATE_OPERATION_ID`</span> | لعمليتين المعرّف نفسه | الاستدعاء: `asyncApiDocument` و`asyncApi` |
| <span id="CHO_ASYNCAPI_INVALID_OPTION">`CHO_ASYNCAPI_INVALID_OPTION`</span> | وسيط أو خيار ليس كما يجب أن يكون. `asyncApiDocument`: الوسيط الأول ليس تطبيق رسائل، أو لا توجد خيارات، أو `info` بلا عنوان أو بلا إصدار، أو `servers` ليس كائنًا من خوادم لها `host` و`protocol`، أو `sends` ليس كائنًا من عقود. `asyncApi`: الوسيط الأول ليس تطبيق ويب، أو `ui` ليس دالة ولا `false`. `docsPage`: الوسيط الأول ليس مستند AsyncAPI، أو `title` أو `url` ليس سلسلة نصية | الاستدعاء: `asyncApiDocument` و`asyncApi` و`docsPage` |

## @chojs/dev {#chojs-dev}

ترمي أدوات التطوير عند استدعائها. التطبيق الذي يتعذّر ربط تبعياته لا يرمي شيئًا: خطؤه في `graph.error`. البيانات الوصفية غير الصالحة تحمل رمز خطأ النواة، ومسار `devRoutes` غير الصالح أو المحجوز يحمل رمز خطأ `app.mount`. [فحص تطبيق](/ar/advanced/inspect-application)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_DEV_INVALID_OPTION">`CHO_DEV_INVALID_OPTION`</span> | الخيارات أو قاعدة في مرشّح ليست كما يجب أن تكون: `title` أو `assets` ليس سلسلة نصية، `types` أو `kinds` ليس مصفوفة أو يسمّي قيمة غير موجودة، `search` ليس سلسلة نصية، `around` ليس معرّف عقدة، `depth` ليس عددًا صحيحًا يساوي 0 أو أكثر | الاستدعاء: كل دالة تأخذ خيارات أو مرشّحًا |
| <span id="CHO_DEV_INVALID_TARGET">`CHO_DEV_INVALID_TARGET`</span> | الهدف ليس صنف وحدة جذر ولا حاقنًا ولا تطبيقًا ولا رسمًا بيانيًا أنشأه `inspect` | الاستدعاء: كل دالة في الحزمة |
| <span id="CHO_DEV_UNKNOWN_NODE">`CHO_DEV_UNKNOWN_NODE`</span> | يسمّي `around` عقدة ليست في الرسم البياني | الاستدعاء: `filterGraph`، و`toMermaid` و`toDot` مع مرشّح |

## @chojs/prompt {#chojs-prompt}

أسئلة في الطرفية. [اطرح أسئلة في الطرفية](/ar/command/prompts)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_PROMPT_BUSY">`CHO_PROMPT_BUSY`</span> | طُرح سؤال بينما سؤال آخر مفتوح | وقت التشغيل. يُرفض السؤال |
| <span id="CHO_PROMPT_CANCELLED">`CHO_PROMPT_CANCELLED`</span> | أُلغي السؤال بـ Ctrl+C، أو بـ Ctrl+D على نص فارغ | وقت التشغيل. يُرفض السؤال |
| <span id="CHO_PROMPT_INVALID_OPTION">`CHO_PROMPT_INVALID_OPTION`</span> | خيار لسؤال ليس كما يجب أن يكون: الخيارات ليست كائنًا، `message` فارغ أو ليس نصًّا، `choices` فارغ أو ليس قائمة، اختيار ليس كائنًا له `value`، لاختيارين قيمة واحدة، أو `default` في `select` ليس قيمة اختيار | وقت التشغيل. يُرمى ولا يُرفض، عند طرح السؤال وقبل رسم أي شيء |
| <span id="CHO_PROMPT_NO_TERMINAL">`CHO_PROMPT_NO_TERMINAL`</span> | الطرفية غير تفاعلية، فلا أحد يستطيع الإجابة | وقت التشغيل. يُرفض السؤال |

## @chojs/vendor-cho {#chojs-vendor-cho}

برمجيات HTTP الوسيطة المدمجة. الطلب الذي ترفضه برمجية وسيطة هو `Response`، وليس خطأ. [البرمجيات الوسيطة المدمجة (`@chojs/vendor-cho`)](/ar/adapters/middlewares)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_VENDOR_BODY_TOO_LARGE">`CHO_VENDOR_BODY_TOO_LARGE`</span> | جسم يعدّه `bodyLimit` أثناء قراءته تجاوز `maxSize` | وقت التشغيل. تفشل به قراءة الجسم في المعالج. وهو ليس نتيجة الطلب أبدًا: يجيب `bodyLimit` برفضه، وهو `413` افتراضيًا |
| <span id="CHO_VENDOR_INVALID_OPTION">`CHO_VENDOR_INVALID_OPTION`</span> | خيار لـ `cors` أو `bodyLimit` أو `secureHeaders` أو `timeout` أو `basicAuth` أو `bearerAuth` أو `compress` لم يجتز فحصه | الزخرفة: عند إنشاء البرمجية الوسيطة، حيث يُصرَّح بالتطبيق |

## @chojs/vendor-hono {#chojs-vendor-hono}

محوّل Hono. خطأ Hono لمسار رُكّب بعد فوات الأوان، وما ترميه برمجية وسيطة لـ Hono، يبقيان كما هما. [تخديم مسارات chō عبر Hono](/ar/adapters/hono)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_HONO_ALREADY_LINKED">`CHO_HONO_ALREADY_LINKED`</span> | أُعطي `HonoLinker` واحد لتطبيق ثانٍ | الإنشاء |
| <span id="CHO_HONO_WRONG_ADAPTER">`CHO_HONO_WRONG_ADAPTER`</span> | برمجية وسيطة أنشأها `fromHono()` تعمل في تطبيق لم يُنشأ بـ `HonoLinker` | وقت التشغيل |

## @chojs/vendor-fastify {#chojs-vendor-fastify}

محوّل Fastify. [تخديم مسارات chō عبر Fastify](/ar/adapters/fastify)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_FASTIFY_ALREADY_LINKED">`CHO_FASTIFY_ALREADY_LINKED`</span> | أُعطي `FastifyLinker` واحد لتطبيق ثانٍ | الإنشاء |
| <span id="CHO_FASTIFY_HOOK_FAILED">`CHO_FASTIFY_HOOK_FAILED`</span> | خطّاف (hook) غلّفه `fromFastify()` رمى أو رفض بلا قيمة خطأ | وقت التشغيل |
| <span id="CHO_FASTIFY_MOUNT_TOO_LATE">`CHO_FASTIFY_MOUNT_TOO_LATE`</span> | استُدعي `app.mount` بعد أن صار تطبيق Fastify جاهزًا: بعد `listen()` أو `ready()` أو أول طلب | الاستدعاء: `app.mount` |
| <span id="CHO_FASTIFY_NO_SOCKET">`CHO_FASTIFY_NO_SOCKET`</span> | مسار يرقّي طلبه إلى WebSocket (`@Ws`)، وهذا المحوّل لا يرقّي الاتصالات | الإنشاء. الاستدعاء: `app.mount` |
| <span id="CHO_FASTIFY_WRONG_ADAPTER">`CHO_FASTIFY_WRONG_ADAPTER`</span> | برمجية وسيطة أنشأها `fromFastify()` تعمل في تطبيق لم يُنشأ بـ `FastifyLinker` | وقت التشغيل |

## @chojs/vendor-kafka {#chojs-vendor-kafka}

محوّل Kafka. خطأ مكتبة العميل الذي ليس واحدًا من هذه يصل إلى `onFatal` كما هو، بلا رمز خطأ. [استهلك أحداث المخزون من Kafka](/ar/message/kafka)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_KAFKA_ALREADY_LINKED">`CHO_KAFKA_ALREADY_LINKED`</span> | أُعطي `KafkaLinker` واحد لتطبيق ثانٍ | الإنشاء |
| <span id="CHO_KAFKA_CONSUME_FAILED">`CHO_KAFKA_CONSUME_FAILED`</span> | انتهى دفق (stream) الرسائل، وتعذّر على المستهلك الاشتراك في المواضيع من جديد. الخطأ الأصلي هو `cause` | وقت التشغيل. يتوقف المستهلك ويصل الخطأ إلى `onFatal` |
| <span id="CHO_KAFKA_DEAD_LETTER_FAILED">`CHO_KAFKA_DEAD_LETTER_FAILED`</span> | تعذّر إرسال رسالة ميتة إلى موضوع الرسائل الميتة (dead letter). لا تُثبَّت الإزاحة (offset) | وقت التشغيل. يتوقف المستهلك ويصل الخطأ إلى `onFatal` |
| <span id="CHO_KAFKA_INVALID_DEAD_LETTER">`CHO_KAFKA_INVALID_DEAD_LETTER`</span> | موضوع الرسائل الميتة لموضوعٍ هو الموضوع نفسه | الإنشاء |
| <span id="CHO_KAFKA_INVALID_OPTION">`CHO_KAFKA_INVALID_OPTION`</span> | خيار لـ `KafkaLinker` مفقود أو خاطئ، مثل غياب `brokers` | الاستدعاء: `new KafkaLinker()` |
| <span id="CHO_KAFKA_INVALID_TOPIC">`CHO_KAFKA_INVALID_TOPIC`</span> | موضوع أطول من 249 محرفًا التي يقبلها Kafka | الإنشاء |
| <span id="CHO_KAFKA_NO_DEAD_LETTER">`CHO_KAFKA_NO_DEAD_LETTER`</span> | فشلت رسالة في كل المحاولات، ولا يوجد خيار `deadLetter`. لا تُثبَّت الإزاحة. خطأ المعالج هو `cause` | وقت التشغيل. يتوقف المستهلك ويصل الخطأ إلى `onFatal` |
| <span id="CHO_KAFKA_NOT_LINKED">`CHO_KAFKA_NOT_LINKED`</span> | استُخدم `linker.sender` قبل إنشاء التطبيق: لا يوجد منتِج بعد | وقت التشغيل. يُرفض النشر |

## @chojs/vendor-nats {#chojs-vendor-nats}

محوّل NATS، لـ Core NATS و JetStream. خطأ خيار `connect` يُرفض به `app.start()` كما هو، بلا رمز خطأ. [اطلب ردًّا من خدمة عبر NATS](/ar/message/nats) · [سلّم أحداث المخزون عبر NATS JetStream](/ar/message/jetstream)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_NATS_ALREADY_LINKED">`CHO_NATS_ALREADY_LINKED`</span> | أُعطي `NatsLinker` واحد لتطبيق ثانٍ | الإنشاء |
| <span id="CHO_NATS_CONNECTION_CLOSED">`CHO_NATS_CONNECTION_CLOSED`</span> | أُغلق الاتصال بـ NATS، والعميل لا يتصل من جديد. لا يستقبل التطبيق رسائل بعد ذلك | وقت التشغيل. يصل الخطأ إلى `onFatal` |
| <span id="CHO_NATS_CONSUMER_FAILED">`CHO_NATS_CONSUMER_FAILED`</span> | تعذّر إنشاء مستهلك JetStream. خطأ العميل هو `cause` | البدء |
| <span id="CHO_NATS_DEAD_LETTER_FAILED">`CHO_NATS_DEAD_LETTER_FAILED`</span> | تعذّر نشر رسالة ميتة إلى موضوع (subject) الرسائل الميتة الخاص بها. تُسلَّم الرسالة مرة أخرى | وقت التشغيل. يُسجَّل في `cho:nats`، ولا يوقف شيئًا |
| <span id="CHO_NATS_DUPLICATE_CONSUMER">`CHO_NATS_DUPLICATE_CONSUMER`</span> | موضوعان يعطيان اسم المستهلك الدائم نفسه. تتحول `.` في الموضوع إلى `_` في الاسم، فيتصادم `a.b_c` و`a_b.c` | البدء |
| <span id="CHO_NATS_INVALID_CONNECTION">`CHO_NATS_INVALID_CONNECTION`</span> | لم يُحَلّ خيار `connect` إلى اتصال NATS | البدء |
| <span id="CHO_NATS_INVALID_DEAD_LETTER">`CHO_NATS_INVALID_DEAD_LETTER`</span> | موضوع الرسائل الميتة لموضوعٍ هو الموضوع نفسه | الإنشاء |
| <span id="CHO_NATS_INVALID_JETSTREAM">`CHO_NATS_INVALID_JETSTREAM`</span> | لم يُعِد خيار `client` في `jetstream` عميل JetStream | البدء |
| <span id="CHO_NATS_INVALID_OPTION">`CHO_NATS_INVALID_OPTION`</span> | خيار لـ `NatsLinker` مفقود أو خاطئ، مثل غياب `queue` | الاستدعاء: `new NatsLinker()` |
| <span id="CHO_NATS_NOT_STARTED">`CHO_NATS_NOT_STARTED`</span> | قُرئ `app.linked.instance` قبل أن يُحَلّ `app.start()`، أو استُخدم `linker.sender` قبل استدعاء `app.start()` | وقت التشغيل. قراءة `instance` ترمي. والمرسِل يرفض |
| <span id="CHO_NATS_REPLY_FAILED">`CHO_NATS_REPLY_FAILED`</span> | تعذّر إرسال ردّ إلى الطالب، مثلًا لأنه أكبر مما يقبله الخادم. خطأ العميل هو `cause` | وقت التشغيل. يُسجَّل ويُعطى لـ `errorReply`، فيحصل الطالب على ردّ خطأ |
| <span id="CHO_NATS_STREAM_NOT_FOUND">`CHO_NATS_STREAM_NOT_FOUND`</span> | دفق مسمّى في `jetstream.streams` تتعذّر قراءته، أو يتعذّر الوصول إلى JetStream. المحوّل لا ينشئ دفوقًا | البدء |
| <span id="CHO_NATS_SUBSCRIPTION_FAILED">`CHO_NATS_SUBSCRIPTION_FAILED`</span> | فشل اشتراك أو مستهلك JetStream، أو انتهى من تلقاء نفسه | وقت التشغيل. يتوقف التطبيق عن الاستقبال ويصل الخطأ إلى `onFatal` |

## @chojs/cli {#chojs-cli}

تطبع أداة `cho` الخطأ على هيئة `Error:` متبوعة بالرسالة، وتخرج بـ `1`. لا تطبع رمز الخطأ: فالرمز هو ما تطابقه الأداة داخليًا، وما تسمّيه مواصفتها. السؤال الذي أُلغي ([`CHO_PROMPT_CANCELLED`](#CHO_PROMPT_CANCELLED)) يطبع `Cancelled.` ويخرج بـ `130`. [إنشاء مساحة عمل باستخدام chō CLI](/ar/guide/create-workspace) · [إضافة مشاريع مساحة العمل وتشغيلها](/ar/guide/workspace-projects)

| رمز الخطأ | ما الخطأ الذي وقع | متى يُرمى |
| --- | --- | --- |
| <span id="CHO_CLI_INVALID_CONFIG">`CHO_CLI_INVALID_CONFIG`</span> | `cho.json` ليس JSON، أو فيه حقل غير معروف أو خاطئ، أو يسمّي نقطة دخول ليست ملفًا. تسمّي الرسالة الحقل | `cho add` و`cho serve` و`cho generate` |
| <span id="CHO_CLI_INVALID_MANIFEST">`CHO_CLI_INVALID_MANIFEST`</span> | `package.json` في جذر مساحة العمل مفقود، أو ليس JSON، أو ليس فيه `name` أو `workspaces` تستطيع الأداة استخدامه | `cho add` |
| <span id="CHO_CLI_INVALID_NAME">`CHO_CLI_INVALID_NAME`</span> | اسم مساحة عمل أو مشروع أو جزء مولَّد لا يتبع قاعدته | `cho new` و`cho add` و`cho generate` |
| <span id="CHO_CLI_INVALID_OPTION">`CHO_CLI_INVALID_OPTION`</span> | خيار (flag) ليس للأمر، أو قيمة ليست من اختيارات خيارها، أو كلمة زائدة، أو `--path` ليس مجلدًا في المشروع | كل أمر، عند قراءة وسائطه |
| <span id="CHO_CLI_NO_WORKSPACE">`CHO_CLI_NO_WORKSPACE`</span> | لا يوجد `cho.json` في المجلد الحالي ولا في مجلد أعلى منه | `cho add` و`cho serve` و`cho generate` |
| <span id="CHO_CLI_NOT_AN_APPLICATION">`CHO_CLI_NOT_AN_APPLICATION`</span> | المشروع مكتبة: لا يُشغَّل، ولا يُولَّد فيه أي جزء | `cho serve` و`cho generate` |
| <span id="CHO_CLI_NOT_INSTALLED">`CHO_CLI_NOT_INSTALLED`</span> | لمساحة العمل `package.json` وليس لها `node_modules`: الحزم غير مثبّتة | `cho serve` |
| <span id="CHO_CLI_NOT_STARTED">`CHO_CLI_NOT_STARTED`</span> | تعذّر تشغيل برنامج بيئة التشغيل، وغالبًا لأنه غير مثبّت | `cho serve` |
| <span id="CHO_CLI_PROJECT_EXISTS">`CHO_CLI_PROJECT_EXISTS`</span> | في مساحة العمل مشروع بهذا الاسم أصلًا | `cho add` |
| <span id="CHO_CLI_TARGET_EXISTS">`CHO_CLI_TARGET_EXISTS`</span> | مجلد أو ملف يُراد إنشاؤه موجود أصلًا: مجلد مساحة عمل أو مشروع، أو ملف جزء. لا يُكتب شيء | `cho new` و`cho add` و`cho generate` |
| <span id="CHO_CLI_UNKNOWN_PROJECT">`CHO_CLI_UNKNOWN_PROJECT`</span> | ليس في مساحة العمل مشروع بهذا الاسم، أو لم يُعطَ اسم ولا شيء يدل على المشروع المقصود | `cho serve` و`cho generate` |
| <span id="CHO_CLI_WRITE_FAILED">`CHO_CLI_WRITE_FAILED`</span> | تعذّرت كتابة ملف. يوضح `cause` السبب. يُتراجع عمّا كُتب قبله | `cho new` و`cho add` و`cho generate` |
