---
description: "ما تغيّر بين chō 3.4 و 3.9 ويحتاج مشروع مثبَّت على إصدار 3.x أقدم إلى معرفته قبل اتباع هذا الموقع."
---

# ملاحظات الترقية

يصف هذا الموقع chō 3.9. تتشارك حزم الإطار رقم إصدار واحدًا، والأمر `cho --version` يطبع إصدار CLI. المشروع المثبَّت على إصدار 3.x أقدم يختلف عن الصفحات في المواضع التالية. كل صف يسمّي الإصدار الذي أدخل ما تستخدمه الصفحات.

| منذ | ما تستخدمه الصفحات | في مشروع أقدم |
| --- | --- | --- |
| 3.9.0 | [مستندات AsyncAPI](/ar/message/asyncapi) من `@chojs/asyncapi` | غير متاح. |
| 3.8.0 | `env` و`envBool` و`envNum` و`setEnv` و`engine` مصدَّرة من `@chojs/web` و`@chojs/command` و`@chojs/message` ([قراءة الإعدادات عبر بيئات التشغيل](/ar/guide/environment)) | في 3.7.1، استورد `engine` و`env` و`env_bool` و`env_num` و`set_env` من `@chojs/core/utils`. |
| 3.8.0 | `cho add` و`cho serve` و`cho generate` | في CLI الإصدار 3.7 الأمر `cho new` فقط. |
| 3.6.0 | [مدقّقات Standard Schema](/ar/guide/standard-schema) و[إعداد الوحدات](/ar/di/configured-modules) و[WebSockets](/ar/web/websockets) | غير متاح. |
| 3.5.0 | [`HttpError`](/ar/web/error-handling) ورموز الأخطاء في [`ChoError`](/ar/reference/errors) | غير متاح في 3.4.0. |

## أنواع المدقّقات قبل 3.6.0 {#validator-types-from-before-3-6-0}

استبدل باستيراد `ChoWebValidator<T>` و`ChoMessageValidator<T>` استيراد `ChoValidator<T>` من `@chojs/web` أو `@chojs/message`. استخدم `ChoParseValidator<T>` حين تحتاج شيفرتك تحديدًا إلى استدعاء `parse`. الكائنات الموجودة المعتمدة على parse لا تحتاج إلى غلاف: فالكائن الذي له تابع `parse(value)` ما زال مدقّقًا.

## مساحات العمل التي أنشأها CLI الإصدار 3.7 {#workspaces-created-by-the-3-7-cli}

- **مساحة عمل Deno** التي أنشأها `cho new` 3.7 فيها `deno.json` في الجذر وليس فيها `package.json`. ما زال `cho serve` يشغّل تطبيقاتها. يرفضها `cho add` برسالة تقول ذلك: فمساحة العمل اليوم يصفها ملف `package.json` مسمّى في الجذر فيه `workspaces`، يقرؤه Deno و Node.js و Bun جميعًا. أضف ذلك الملف قبل استخدام `cho add`.
- **مساحة عمل Node.js أو Bun** التي أنشأها 3.7 تعمل كما هي. قائمة `workspaces` فيها تحوي `apps/*` وحده، ويضيف `cho add` القيمة `libs/*` عند إضافة أول مكتبة.
- **مُدخل مشروع بلا `type`** في `cho.json` هو تطبيق. لا حاجة إلى تغيير شيء.
