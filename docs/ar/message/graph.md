---
description: "اعرض مواضيع تطبيق رسائل chō باستخدام @chojs/dev، واعثر على متحكّم موضوع ما، واقرأ بيانات العقد الوصفية من مخطط الرسائل."
---

# افحص اشتراكات الرسائل

للعثور على متحكّم موضوع ما، مرّر الوحدة الجذرية إلى `@chojs/dev`. يقرأ إعلانات `@Subscribe` دون إنشاء التطبيق، ودون استدعاء دوال المصنع للمزوّدات، ودون الاتصال بوسيط الرسائل.

## اعثر على الاشتراك وصاحبه {#find-the-subscription-and-its-owner}

أضف `@chojs/dev` إلى مشروع [البداية السريعة](/ar/message/quick-start).

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

احفظ هذا الملف باسم `inspect.ts` بجانب `app.ts`.

<<< @/examples/message/inspect.ts

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
MESSAGE
books.received  Inventory.receive  Library
[] null
```

`printEndpoints` يطبع الجدول: الموضوع الكامل، والمعالج، والوحدة التي تعلنه. `endpoints` يعيد الصفوف نفسها ككائنات. البحث يختار اشتراك `books.received` ويقرأ أسماء برمجياته الوسيطة (middleware) وأقرب معالج أخطاء له. معالج البداية السريعة يتحقق من حمولته بنفسه ولا يعلن أيًّا منهما، فيكون السطر الأخير `[] null`. على Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح دون طلب إذن.

الوحدة الجذرية ليس لها بادئة نشر. لرؤية المواضيع كما يراها وسيط الرسائل، مرّر تطبيقًا مُنشأً إلى الدوال نفسها: `printEndpoints(app, { types: ["message"] })` لتطبيق أُنشئ مع `prefix: "prod"` يطبع `prod.books.received`. يشرح [سمِّ موضوعًا](/ar/message/topics) البادئة، ويغطي [فحص تطبيق](/ar/advanced/inspect-application) مسارات HTTP ومخطط التبعيات وصفحة المتصفح الخاصة بـ `@chojs/dev`.

## اقرأ البيانات الوصفية للعقد وللمدقّق {#read-contract-and-validator-metadata}

نقطة الدخول `@chojs/message/graph` تكشف العُقَد (nodes) المصرَّفة التي تستخدمها الإضافات. على `MethodRef`، يحمل `args` القارئات مرتّبةً، ويسجّل `validated` التغطية بواسطة `validate()`، ويحمل `contract` العقد الممرَّر إلى `@Subscribe` إن وُجد. يقرأ مولّد AsyncAPI هذه المعلومات لوصف الحمولات والردود: راجع [نشر توثيق AsyncAPI لمستهلكي الرسائل](/ar/message/asyncapi). الصادرات مدرجة في [واجهة API لـ `@chojs/message/graph`](/api/message-graph).

## اختر التمثيل {#choose-the-representation}

| التمثيل | ما يحتويه | الاستخدام المعتاد |
| --- | --- | --- |
| `app.graph` | `AppRef.features` و `FeatureRef.controllers` و `ControllerRef.methods`، والبرمجيات الوسيطة المحلية وسياسات الأخطاء والتوثيق | نسبة معالج أو سياسة إلى الوحدة أو المتحكّم الذي أعلنه |
| `method.args` و `method.contract` | القارئات مرتّبةً مع `info` الاختياري لكل منها، وعقد مشترك إن أُعلن | وصف حمولة أو مفتاح أو ترويسة أو ردّ. قد لا يكون لقارئ مخصص بيانات وصفية |
| `app.routes` | موضوع كامل واحد، واسم معالج مؤهَّل، وسلسلة تنفيذ قابلة للاستدعاء لكل مسار | سرد مواضيع تطبيق مُنشأ، أو تزويد رابط (linker) لوسيط الرسائل بمسارات قابلة للتنفيذ |
| `@chojs/dev` | إعلانات تُقرأ من وحدة جذرية دون تهيئة المزوّدات | فحص التوصيلات عندما يكون إنشاء عملاء حقيقيين غير مرغوب |

`method.handler` يمثّل الدالة المربوطة وقارئات وسائطها. لتسليم يجب أن يشغّل البرمجيات الوسيطة وسياسة الأخطاء كاملةً، استخدم `app.handle` أو المسار المصرَّف. لنشر فهرس بالوسوم الموروثة والردود المعلنة والمخططات، استخدم تكامل AsyncAPI. لإعطاء المسارات لوسيط الرسائل، راجع [ربط وسيط رسائل بالاشتراكات المُصرَّفة](/ar/message/adapters).
