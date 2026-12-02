---
description: "انقل ميزة من NestJS إلى chō مسارًا تلو الآخر: المتحكّمات والمزوّدات والوحدات ومسار معالجة الطلب والناقل."
---

# الانتقال من NestJS إلى chō

ابدأ بعملية عامة واحدة. أبقِ عنوان URL والمُدخل والاستجابة الناجحة وسلوك الإخفاق ثابتة وأنت تنقل التنفيذ. خدمة المجال التي تقبل قيمًا عادية وتعيد قيمًا عادية مرشّح أول جيد. المتحكّم وتصريحات التبعيات ونقطة دخول العملية هي المواضع التي يجري فيها معظم التحويل.

## اجرد الميزة قبل أول نقل {#inventory-the-feature-before-the-first-port}

اعمل على شرائح يمكن توجيهها على حدة. في مكتبة، يمكن أن تكون الشريحة الأولى نقطة قراءة واحدة. نقل `BooksModule` كاملة دفعة واحدة ينقل معها أيضًا عمليات الكتابة والأذونات وكل مستهلك يعتمد على مزوّداتها.

- <label><input type="checkbox"> اختر العملية الأولى ومالكها ومفتاح توجيه يستطيع إعادتها إلى تطبيق Nest.</label>
- <label><input type="checkbox"> سجّل حالة نجاح حقيقية وكل إخفاق عام. في HTTP سجّل الطريقة والمسار والبادئة والإصدار والحالة والترويسات والجسم. في الرسالة سجّل الـ subject والبايتات كما هي والترويسات والمفتاح وغلاف الردّ والمهلة.</label>
- <label><input type="checkbox"> تتبّع تبعيات مُنشئ المعالج إلى الوحدات التي تصرّح بها. علّم الموارد الواجب مشاركتها، والبيانات الخاصة بكل طلب، والإعداد الديناميكي، وخطافات التهيئة.</label>
- <label><input type="checkbox"> اسرد السلوك المرتبط من خارج الميزة. ضمّن الـ pipes والـ filters والـ guards والـ interceptors العامة، والتسلسل، والبرمجيات الوسيطة (middleware)، وإضافات المضيف.</label>
- <label><input type="checkbox"> اختر بيئة التشغيل والمحوّل لهذه الشريحة. أبقِ المخزن الحالي وعقود الخدمات التي تعتمد عليها متاحة لعمليتي النشر كلتيهما أثناء التحويل.</label> [إعداد مشروع chō](/ar/guide/getting-started) · [اختيار محوّل HTTP](/ar/adapters/)

## انقل عملية بحث دون تغيير المستدعي {#port-a-lookup-without-changing-the-caller}

نقطة NestJS الحالية تعيد `{"id":"42","shelf":"B2"}` للطلب `GET /books/42`. لمعرّف غير معروف تعيد HTTP 404 مع `{"error":"Unknown book"}`. الاستجابتان كلتاهما جزء من عقد العميل.

```ts
import { Controller, Get, Injectable, Module, NotFoundException, Param } from "@nestjs/common";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller("books")
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  find(@Param("id") id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) throw new NotFoundException({ error: "Unknown book" });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}
```

في chō، يصرّح المسار بقارئات وسائطه على التابع. ويصرّح المتحكّم بتبعياته بترتيب المُنشئ. يعمل هذا مع مزخرفات (decorators) TypeScript القياسية ويعطي الحاقن مفاتيح البحث الفعلية عند بدء التشغيل. تابع الفهرس نفسه يبقى كما هو. [متحكّمات NestJS](https://docs.nestjs.com/controllers) · [إعداد المزخرفات](/ar/guide/decorators)

```ts
import {
  Args, ChoWeb, Controller, Get, Injectable, Module, Param,
} from "@chojs/web";

@Injectable()
class Catalog {
  shelf(id: string) { return id === "42" ? "B2" : undefined; }
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const shelf = this.catalog.shelf(id);
    if (!shelf) return Response.json({ error: "Unknown book" }, { status: 404 });
    return { id, shelf };
  }
}

@Module({ controllers: [Books], providers: [Catalog] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

اقرأ التصريحات التي تغيّرت بالترتيب الذي يستخدمها به البحث.

1. `providers: [Catalog]` يسجّل صنف الفهرس. يصرّح المتحكّم بـ `dependencies: [Catalog]` حتى يمرّر الحاقن نسخة الفهرس إلى مُنشئه. يمحو TypeScript نوع المعامل وقت التشغيل.
2. `route: "books"` و`@Get(":id")` يحافظان على المسار العام. `@Args(Param("id"))` ينقل قارئ المعامل إلى التابع. إذا تعدّدت القارئات، فاسردها بترتيب المعاملات.
3. `shelf(id)` يبقى في خدمة المجال. إعادة كائن من `find` تنتج استجابة JSON الناجحة. أما `Response.json` الصريح فيوفّر جسم الإخفاق القديم وحالته معًا.
4. `createApp` يصدّر دالة مصنع حتى يستطيع كل من المشغّل وفحص العقد المحلي إنشاء نسخته وإغلاقها.

`ChoWeb.create` يجهّز تطبيقًا له معالج Fetch. مرّر `Request` إلى `app.handler` مباشرة، أو مرّر التطبيق إلى `serve` في عملية خادم، أو صدّر المعالج نقطةَ دخول fetch في Worker. إذا كان الإقلاع القديم يعيّن بادئة عامة، فوفّر `{ prefix: "api" }` عند الإنشاء. في نقاط الكتابة، عيّن الحالة `201` المطلوبة صراحةً بـ `Response.json(value, { status: 201 })`. تختلف حالة POST الافتراضية في Nest عن نتيجة JSON العادية في chō. [تعيين حالة الاستجابة وجسمها وترويساتها](/ar/web/responses) · [تشغيل chō على منصّتك](/ar/guide/runtimes)

## انقل ارتباطات التبعيات وأعمارها {#move-dependency-bindings-and-lifetimes}

ينظّم الإطاران كلاهما الميزات في وحدات لها استيرادات ومزوّدات وتصديرات. انقل الوحدة التي **تملك** الخدمة وصدّر رمزها (token) إلى الوحدات التي تستهلكها. يستخدم chō صنفًا أو رمزًا مشتركًا صراحةً مفتاحًا للبحث. استورد كائن الرمز نفسه في الجهتين. [وحدات NestJS](https://docs.nestjs.com/modules) · [شارك المزوّدات بين الوحدات](/ar/di/modules)

| الارتباط الحالي في NestJS | التصريح في chō |
| --- | --- |
| مزوّد صنف | أدرج الصنف في `providers`. صرّح بمُدخلات مُنشئه بـ `@Injectable([A, B])` |
| `{ provide: T, useValue: value }` | `provider({ provide: T, factory: () => value })` |
| `useFactory` مع `inject: [Config]` | `provider({ provide: T, deps: [Config], factory: config => makeClient(config) })` |
| `useExisting: Client` | سجّل `Client`، ثم أنشئ له اسمًا بديلًا بـ `provider({ provide: T, deps: [Client], factory: client => client })` |
| `useClass: Client` | أنشئ التنفيذ في دالة مصنع الرمز، مع التصريح بمُدخلاته في `deps`. استخدم اسمًا بديلًا حين يجب أن يُحلّ الرمزان إلى النسخة نفسها |
| وحدة ديناميكية مثل `forRoot(options)` | اربط رمز الإعدادات عبر `configure(Module, { providers: [...] })` واستورد ثابت الوحدة المُعاد |
| `exports: [SharedModule]`، أي إعادة تصدير وحدة مستوردة كاملة | غير مدعوم: يخفق بدء التشغيل بـ `CHO_CORE_INVALID_EXPORT`. اسرد الرموز بدلًا من ذلك، كما في `exports: [Catalog]`. تستطيع الوحدة إعادة تصدير أي رمز تستورده |
| رمز نصي، `@Inject("CONFIG")` | السلسلة النصية ليست رمزًا. أنشئ رمزًا بـ `token<Config>("config")`، وصدّره واستورد ذلك الكائن في الجهتين |
| `@Optional()` | كل تبعية مطلوبة. وفّر قيمة افتراضية للرمز بدلًا من ذلك |
| وحدة `@Global()` | لا نطاق عام. استورد الوحدة حيثما تُحقن تصديراتها |

كل حاقن في chō يخزّن نتيجة واحدة لكل تصريح مزوّد. انقل بيانات Nest ذات نطاق الطلب، مثل المستخدم الحالي، إلى `ctx.state` الخاص بالاستدعاء ومرّرها إلى تابع الخدمة. للحصول على كائن جديد في كل عملية، احقن دالة مصنع واستدعِها عند ذلك الحد. أبقِ المجمّعات والعملاء المشتركين في ملكية الحاقن. [المزوّدات المخصّصة في NestJS](https://docs.nestjs.com/fundamentals/custom-providers) · [تزويد قيمة أو صنف أو اسم بديل أو مصنع](/ar/di/recipes/bindings) · [مشاركة مثيل أو إنشاء مثيل لكل عملية](/ar/di/recipes/lifetimes) · [أعدّ وحدة مكتبة لتطبيق](/ar/di/configured-modules)

### انقل الإعداد وخطافات بدء التشغيل {#port-configuration-and-startup-hooks}

إذا كان `ConfigService` في Nest يُحلّ داخل دالة مصنع لقاعدة البيانات، فأدخل رمز إعدادات في الوحدة التي تملك الاتصال. اقرأ البيئة وتحقّق منها في دالة مصنع الإعدادات. أدرج ذلك الرمز في `deps` مزوّد الاتصال. تستطيع دالة مصنعه غير المتزامنة أن تنتظر الاتصال قبل إعادته. يستلم المستهلكون الآن اتصالًا جاهزًا. لمكتبة يعدّها عدة مستدعين، أنشئ الوحدة المُعدّة مرة واحدة واستورد ثابت الوحدة نفسه حيثما وجبت مشاركة النسخة. [قراءة الإعدادات عبر بيئات التشغيل](/ar/guide/environment) · [أعدّ وحدة مكتبة لتطبيق](/ar/di/configured-modules)

انقل عمل `onModuleInit` أو `onApplicationBootstrap` إلى الحد الذي يعتمد عليه. الحصول على الموارد مكانه دالة مصنع المزوّد المالك. المهمة التي تحتاج إلى التطبيق كاملًا بعد تهيئته مكانها المشغّل بعد الإنشاء. يصير مستهلك الرسائل جاهزًا بعد أن يُحلّ وعد `start()`. لمورد يملكه الحاقن، نفّذ التحرير على القيمة التي تعيدها دالة المصنع. إذا كان المشغّل يملك المورد، فأغلقه هناك. [أحداث دورة الحياة في Nest](https://docs.nestjs.com/fundamentals/lifecycle-events) · [تهيئة التبعيات وتحريرها](/ar/di/lifecycle)

- <label><input type="checkbox"> أعطِ قيم الواجهات والإعداد كائنات رموز ثابتة ومشتركة. تحقّق من ترتيب `deps` وتبعيات المُنشئ.</label>
- <label><input type="checkbox"> استبدل بظهور المزوّدات الضمني أو العام استيرادات وتصديرات صريحة. إذا اعتمدت وحدتان إحداهما على الأخرى، فاستخرج التبعية المشتركة إلى وحدة ثالثة لها مالك واحد.</label>
- <label><input type="checkbox"> انقل الحقول ذات نطاق الطلب إلى السياق أو إلى وسائط صريحة. حافظ على أي سلوك عابر مقصود بدالة مصنع تنشئ قيمة جديدة في موضع الاستدعاء.</label> [نطاقات الحقن في Nest](https://docs.nestjs.com/fundamentals/injection-scopes) · [مشاركة مثيل أو إنشاء مثيل لكل عملية](/ar/di/recipes/lifetimes)
- <label><input type="checkbox"> حدّد من يصرّف ما يرد ومن يحرّر كل مجمّع أو عميل أو مهمة خلفية عند إخفاق بدء التشغيل وعند الإيقاف.</label>

## حوّل مسار معالجة الطلب بحسب السلوك {#translate-the-request-pipeline-by-behavior}

| ميزة NestJS في المسار الحالي | أين يذهب ذلك السلوك في chō |
| --- | --- |
| `@Body()` و`@Query()` و`@Param()` | ضع القارئات في `@Args(...)` بترتيب معاملات التابع. لمُدخل Fetch الخام، اقرأ `ctx.req` |
| DTO مع pipe للتحقق أو التحويل | ضع مخططًا (schema) على قارئ وطبّق `@Middlewares(validate())`. يستلم المعالج مُخرج المخطط. ضمّن في المخطط قواعد القائمة البيضاء والتحويل القسري والحقول غير المعروفة |
| Guard | تستطيع البرمجية الوسيطة فحص الطلب وإعادة استجابة `401` أو `403` قبل استدعاء `next()`. ضع الهوية الموثَّقة في حالة الطلب |
| Interceptor | انتظر `next()` في البرمجية الوسيطة لرصد التوقيت أو الترويسات أو الاستجابة اللاحقة. حدّد التمثيل العام المطلوب في المعالج عند إعادة JSON |
| Exception filter | طبّق `@Catch` في النطاق المالك أو عيّن `onError` على التطبيق. أعد الحالة والترويسات والجسم التي يتوقعها عملاؤك |
| امتدادات الطلب أو الردّ في Express/Fastify | استخدم واجهات Fetch للمعالجات القابلة للنقل. اختر محوّلًا محدّدًا واقرأ `ctx.native` حيث تعتمد الميزة على إضافة أصلية |

مثلًا، استبدل بـ pipe استعلام رقمي مخططًا على `Query("page", schema)`. قرّر ما يعنيه غياب الحقل، وهل `"02"` صالح، وأي جسم خطأ يستلمه المستدعون. استجابة التحقق الافتراضية في chō تتضمن مصدر الوسيط والمشكلات بعد توحيدها. استخدم `onInvalid` للحفاظ على غلاف استجابة موجود. [التحقق من المدخلات وتحويلها](/ar/web/validation) · [تشغيل برمجية وسيطة حول مسار](/ar/web/middlewares) · [حوّل إخفاقات المسار إلى استجابات HTTP](/ar/web/error-handling)

### مرّر إخفاق تحقق عبر المسار الجديد {#carry-a-validation-failure-through-the-new-pipeline}

الـ pipe في مثال NestJS هذا يقبل أعداد نسخ صحيحة موجبة ويرفض المُدخل غير الصالح بـ HTTP 422 وجسم JSON ثابت. نقطة chō هذه تحافظ على ذلك السلوك وعلى حالة الإنشاء 201. أضف المتحكّم إلى قائمة `controllers` في الوحدة التي تملك الميزة.

```ts
import { Args, Body, Controller, Middlewares, Post, validate } from "@chojs/web";

const copies = {
  parse(value: unknown): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
      throw new Error("Expected a positive copy count");
    }
    return value;
  },
};

@Controller({ route: "shipments" })
class Shipments {
  @Post("")
  @Middlewares(validate({
    onInvalid: () => Response.json({ error: "Invalid copies" }, { status: 422 }),
  }))
  @Args(Body("copies", copies))
  receive(count: number) {
    return Response.json({ accepted: count }, { status: 201 });
  }
}
```

`@Args` يحدّد الخاصية `copies` من جسم JSON. `validate()` يطبّق المحلّل قبل استدعاء `receive`. سلسلة نصية مثل `"2"` تخفق في الفحص الرقمي. استجابة `onInvalid` تحافظ على غلاف الخطأ القديم. مع `{"copies":2}`، يستلم التابع العدد ويعيّن حالة النجاح صراحةً. طلب `POST /shipments` بالجسم `{"copies":2}` يجيب بـ `201 {"accepted":2}`، وبالجسم `{"copies":"2"}` يجيب بـ `422 {"error":"Invalid copies"}`. إذا كان الـ DTO القديم يرفض أيضًا الخصائص غير المعروفة، فألحق المدقّق بـ `Body(schema)` حتى يرى الكائن كاملًا. [التحقق من المدخلات وتحويلها](/ar/web/validation)

- <label><input type="checkbox"> أعد إنتاج ترتيب المصادقة والتخويل وتحليل المُدخل. تحقّق من الاستجابة التي تغلب حين يكون الطلب غير مخوَّل ومشوَّهًا معًا.</label>
- <label><input type="checkbox"> راجع التسلسل التلقائي وإعادات التوجيه وملفات تعريف الارتباط ورموز الحالة والترويسات لكل مسار. عيّنها صراحةً حيثما اعتمد عليها العملاء القدامى.</label>
- <label><input type="checkbox"> ضع البرمجيات الوسيطة اللازمة للطلبات غير المطابقة ولطلبات preflight على مستوى الموجّه. الوحدة الجذر التي تكتفي باستيراد الميزات لا تغلّف مساراتها.</label> [البرمجيات الوسيطة المدمجة (`@chojs/vendor-cho`)](/ar/adapters/middlewares)

## انقل المضيف والناقل في الآخر {#move-the-host-and-transport-last}

تطبيق HTTP في Nest يُقلع عادةً عبر `NestFactory` على Node.js. يقدّم chō نقاط الدخول Web و Command و Message بنموذج مشترك للوحدات وحقن التبعيات. بيئات تشغيله الرسمية الأربع هي Node.js و Deno و Bun و Cloudflare Workers. اختر مضيفًا متوافقًا لكل نقطة دخول. يستخدم Fastify بيئة Node.js، أما الموجّه المدمج وموجّه Hono المبنيان على Fetch فيخدمان Workers أيضًا. عند الإيقاف، صرّف المستمع، ثم أغلق تطبيق chō حتى يستطيع حاقنه تحرير الموارد التي هيّأها. [اختيار محوّل HTTP](/ar/adapters/) · [تصريف طلبات HTTP قبل تحرير الموارد](/ar/recipes/shutdown)

لمعالج أحداث في Nest، انقل عمل المجال أولًا وصرّح بالاشتراك الجديد بـ `@Subscribe`. للطلب والردّ، عرّف عقدًا مشتركًا واختر ناقلًا يدعم الردود، مثل Core NATS. حافظ على ما يستخدمه المنتج فعلًا من subject وترميز وترويسات وسياسة إقرار وتوقعات إعادة المحاولة. العقد ذو الأنواع في chō يستخدم JSON ولا يعني التوافق مع غلاف ناقل Nest موجود. يستهدف Kafka بيئة Node.js، مع توافق مُختبر مع وسيط الرسائل على Deno و Bun. [مشاركة عقد رسالة بين الخدمات](/ar/message/contracts) · [NATS](/ar/message/nats) · [Kafka](/ar/message/kafka)

### حوّل أنماط الخدمات المصغّرة في Nest {#translate-nest-microservice-patterns}

| الحد الحالي | المقابل في chō | قرار التوافق |
| --- | --- | --- |
| `@EventPattern` و`ClientProxy.emit` | `@Subscribe` مع ناشر | اختر موضوعًا حرفيًا. إذا كان نمط Nest كائنًا، فحدّد كيف يعنونه المنتجون الحاليون. أبقِ معرّف الحدث والمفتاح وصيغة الحمولة |
| `@MessagePattern` و`ClientProxy.send` | `contract` مشترك، و`@Subscribe(contract)` و`client.request` على Core NATS | اتفق على ردّ JSON واحد ورموز أخطاء عامة. إذا كان المعالج القديم يبثّ عدة قيم Observable، فأبقِ النقطة القديمة إلى أن يعتمد المستدعون بروتوكولًا آخر |
| سياق أصلي أو مسلسِل مخصّص | اقرأ `ctx.native` في حد خاص بالمحوّل، أو حوّل بمحوّل مخصّص | سجّل طلبًا وردًّا قديمين حقيقيين. طابق الترويسات والحمولة والارتباط والحالة صراحةً |
| طلب وردّ عبر Kafka أو ناقل ليس له محوّل chō مرفق | أبقِ جسرًا، أو [اكتب محوّلًا](/ar/message/adapters)، أو انقل المستدعي والخدمة معًا | مرسل Kafka في chō ينشر أحداثًا. الخدمة التي تحتاج إلى جواب مباشر تستطيع استخدام Core NATS |

يقرن Nest نشر الأحداث والطلب والاستجابة بواجهات عميل مختلفة. معالج الأحداث في chō قد يعيد قيمة حتى على ناقل يتجاهلها. اجعل توقّع المستدعي صريحًا قبل نقل أي من الجهتين. [الخدمات المصغّرة في Nest](https://docs.nestjs.com/microservices/basics) · [قارن دعم التسليم والردّ](/ar/message/transports)

- <label><input type="checkbox"> عيّن الموضوع وبادئة النشر في الطرفين. لاشتراك بعقد، فعّل `validate()` حيث يجب تشغيل مخطط الطلب.</label>
- <label><input type="checkbox"> اختر اسم المجموعة أو الاسم الدائم، وموضع إعادة التشغيل، والتزامن، ووجهة إعادة المحاولة. إعادة استخدام مجموعة قد تقسم العمل بين المستهلكين القدامى والجدد. والمجموعة الجديدة قد تكرّر الآثار الجانبية من السجل المحتفَظ به.</label>
- <label><input type="checkbox"> اختبر منتجًا قديمًا مع المستهلك الجديد، وفي الطلبات اختبر المستدعي القديم مع ردّ ناجح وآخر مخفق. ضمّن حالات غياب المجيب والمهلة والتكرار وإعادة التسليم حيث يدعمها الناقل.</label>
- <label><input type="checkbox"> عيّن مالكًا واحدًا لكل أثر جانبي أثناء التحويل. لتطبيق هجين يجمع HTTP والرسائل، شارك الحاقن بـ `ChoMessage.from(web.injector)` وصرّف المستهلك قبل إغلاق مالك الويب.</label> [شارك مخزنًا بين HTTP والرسائل](/ar/message/with-web)

### انقل الأعمال المجدولة ومهام CLI والتوثيق المولَّد {#move-scheduled-work-cli-jobs-and-generated-documentation}

لتطبيق كان يستخدم سياق Nest المستقل للأعمال الدفعية، ضع تحليل الوسائط وحالة الخروج في متحكّم أوامر في chō. أبقِ خدمة مجاله قابلة للاستدعاء من HTTP أو الرسائل. سجّل المؤقتات أو cron أو مستهلكي الطوابير لدى مجدولها الفعلي وأسند الإيقاف إلى مالك ذلك المورد. لعملاء Swagger الحاليين، قارن مسارات OpenAPI ومعرّفات العمليات ومخططات الطلب ومخططات الاستجابة قبل نشر المستند البديل. استخدم AsyncAPI للعقود في جهة الرسائل. [كيف يعمل الأمر](/ar/command/) · [نشر مستند OpenAPI](/ar/web/openapi) · [نشر توثيق AsyncAPI لمستهلكي الرسائل](/ar/message/asyncapi)

## سلّم مسارًا واحدًا في كل مرة {#hand-off-one-route-at-a-time}

في مثال الفهرس، قارن الحالة ونوع المحتوى وجسم JSON لكل من `/books/42` ومعرّف مفقود. ضمّن طلبًا غير مخوَّل ومُدخلًا غير صالح إذا كان المسار الأصلي يعالجهما. في عمليات الكتابة، قارن أيضًا الآثار الجانبية وترويسات مثل `Location`. وجّه الحركة إلى الميزة المنقولة حالما يتطابق سلوكها المرصود، ثم انقل الميزة التالية التي تستورد الفهرس. [اختبار تطبيق HTTP في الذاكرة](/ar/web/testing)

احفظ بحث chō أعلاه باسم `library.ts`، في مشروع ثُبّتت فيه `@chojs/web`، واحفظ هذا السكربت بجانبه باسم `check.ts`. يفحص النتيجة العامة دون فتح منفذ. يمكن تطبيق التوقّعين نفسيهما على استجابات نقطة Nest العاملة.

```ts
import assert from "node:assert/strict";
import { createApp } from "./library.ts";

const app = await createApp();
try {
  for (const [id, status, body] of [
    ["42", 200, { id: "42", shelf: "B2" }],
    ["99", 404, { error: "Unknown book" }],
  ] as const) {
    const res = await app.handler(new Request("http://library/books/" + id));
    assert.equal(res.status, status);
    assert.match(res.headers.get("content-type") ?? "", /^application\/json\b/);
    assert.deepEqual(await res.json(), body);
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

لا يطبع السكربت شيئًا ويخرج بالحالة 0 حين يتطابق الصفّان. عدم التطابق ينهيه بـ `AssertionError` يعرض القيمة المتوقعة والقيمة الفعلية. على Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG`. من دون هذا الخيار (flag)، يتوقف Deno ويطلب الإذن.

كل صف يفحص جزءًا واحدًا من عقد HTTP الحالي. تمرير طلب Fetch يختبر التوجيه والتسلسل. فحص الحالة قبل تحليل الجسم يميّز الكتاب المفقود من حمولة خطأ JSON ناجحة. الإغلاق في `finally` يحرّر كذلك الموارد المهيّأة حين يخفق فحص.

### قائمة التحقق للتحويل {#cutover-checklist}

- <label><input type="checkbox"> استبدل بتجاوزات وحدة الاختبار في Nest الخيار `overrides` في `create` لتطبيق chō المالك. قارن المخرجات العامة وعمليات الكتابة للبيانات الاختبارية نفسها.</label>
- <label><input type="checkbox"> شغّل الشريحة عبر مستمعها أو وسيط رسائلها الفعلي. تأكّد من الجاهزية والإيقاف السلس وسلوك طلب أو تسليم قيد التنفيذ.</label>
- <label><input type="checkbox"> حوّل المسار أو المستهلك المختار عن قصد. قارن رموز الاستجابة وزمن الاستجابة وأعداد إعادة المحاولة والنتائج المخزّنة بخط الأساس المسجَّل قبل النقل.</label>
- <label><input type="checkbox"> أبقِ مسار Nest أو عامله متاحًا للتراجع. لمستهلك، صرّف العامل النشط قبل استعادة القديم واستخدم نقطة تحقق وصيغة حمولة متوافقتين.</label>
- <label><input type="checkbox"> لا تُزل التسجيل القديم والخطافات العامة وحزم Nest غير المستخدمة إلا بعد انتقال كل المستدعين وانغلاق نافذة التراجع. أبقِ إعدادات بيانات المزخرفات الوصفية ما دامت أي شيفرة Nest متبقية تعتمد عليها.</label>
