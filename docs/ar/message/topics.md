---
description: "كيف يضمّ chō بادئة وموضوع وحدة وموضوع متحكّم ووسيط @Subscribe في موضوع واحد دقيق، والأخطاء التي يثيرها اسم خاطئ."
---

# سمِّ موضوعًا

المواضيع أسماء دقيقة، حساسة لحالة الأحرف. اختر أسماء يستطيع المنتج والمستهلك الاتفاق عليها كل على حدة. مثلًا، يمكن تركيب الموضوع الكامل `prod.library.books.received` من أربعة أجزاء اختيارية:

| الجزء | يُعرَّف في | مثال |
| --- | --- | --- |
| نطاق أسماء النشر | الخيار `prefix` في `ChoMessage.create` أو `from` | `prod` |
| نطاق أسماء الميزة | `topic` في الوحدة المعرِّفة | `library` |
| نطاق أسماء المتحكّم | `topic` في المتحكّم | `books` |
| الحدث | وسيط `@Subscribe` | `received` |

يضمّ chō الأجزاء غير الفارغة بنقطة. الوحدة التي تستورد ميزة لا تضيف نطاق أسماء إلى اشتراكات تلك الميزة. `@Subscribe("")` يرث الأجزاء المحيطة به، بشرط أن يكون في الموضوع النهائي مقطع واحد على الأقل.

## اعرض الموضوع الكامل {#see-the-complete-topic}

احفظ هذا الملف باسم `topics.ts` في مشروع فيه `@chojs/message`، كمشروع [البداية السريعة](/ar/message/quick-start). يعرّف الأجزاء الأربعة ويطبع حاصل ضمّها.

<<< @/examples/message/topics.ts

::: code-group

```sh [Deno]
deno run --allow-env topics.ts
```

```sh [Node.js]
npx tsx topics.ts
```

```sh [Bun]
bun run topics.ts
```

:::

```text
prod.library.books.received -> Inventory.receive
Received 9780140268867 on prod.library.books.received
```

`app.routes` يسرد كل موضوع كامل مع اسم معالجه. استخدم ذلك الموضوع الكامل في `app.handle` وفي منتجك: `ctx.topic` يبيّن أن المعالج يرى الاسم نفسه. مفتاح التسليم يمكن أن يعرّف كتابًا أو شحنة. ولا دور له في اختيار التابع. لجدول بالمواضيع مع وحداتها وبرمجياتها الوسيطة (middleware)، انظر [افحص اشتراكات الرسائل](/ar/message/graph).

## تحقق من عقد المنتج {#check-the-producer-s-contract}

[عقد الرسالة](/ar/message/contracts) يسمّي موضوع التطبيق كاملًا قبل بادئة النشر. مثلًا، عقد للموضوع `library.books.received` يمكن معالجته تحت الوحدة `library` والمتحكّم `books`. عندئذ يعنون العميل والخادم المضبوطان بـ `prefix: "prod"` الموضوع `prod.library.books.received`. عندما لا يكون موضوع الوحدة أو المتحكّم بدايةَ موضوع العقد، يُرفض `ChoMessage.create` بالرمز `CHO_MESSAGE_INVALID_TOPIC`.

## أصلح أخطاء التعريف {#resolve-declaration-errors}

يقبل المقطع حروف ASCII والأرقام والشرطة السفلية والواصلة. استخدم النقاط بين المقاطع. المقاطع الفارغة، والنقطة في البداية أو النهاية، وأحرف البدل والمعاملات غير صالحة. الاسم الذي يخالف قاعدة يثير [`CHO_MESSAGE_INVALID_TOPIC`](/ar/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC): يرميه `@Subscribe` عند تعريف الصنف، ويُرفض به `ChoMessage.create` في حالة بادئة أو وحدة أو متحكّم.

يقبل chō معالجًا واحدًا لكل موضوع مركّب بالكامل. معالجان على الموضوع نفسه يجعلان `ChoMessage.create` يُرفض بالرمز [`CHO_MESSAGE_DUPLICATE_TOPIC`](/ar/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC). يعني ذلك غالبًا أن متحكّمًا سجّلته وحدتان أو أن ميزتين قدّمتا البادئة نفسها.

عندما تحتاج عدة أنظمة مستقلة إلى الأحداث نفسها، اضبط اشتراكاتها لدى وسيط الرسائل أو مجموعات مستهلكيها. جدول المسارات في chō داخل التطبيق الواحد يبقى يربط كل موضوع بتابع واحد.

## جرّب: اقرأ الخطأين {#try-it-read-the-two-errors}

في `topics.ts`، أضف تابعًا ثانيًا إلى `Inventory` وشغّل الملف من جديد.

```ts
  @Subscribe("received")
  again() {}
```

يتوقف الإنشاء قبل أي تسليم، برسالة `CHO_MESSAGE_DUPLICATE_TOPIC`:

```text
Duplicate topic "prod.library.books.received": declared by Inventory.receive and Inventory.again
```

احذف التابع وغيّر البادئة إلى `"prod.*"`. رسالة `CHO_MESSAGE_INVALID_TOPIC` تسمّي الجزء الخاطئ:

```text
Invalid topic "prod.*" of the global prefix: "*" has a "*": wildcards are not part of the topic syntax
```

صياغة الرسالة قد تتغير بين الإصدارات. طابِق `code` باستخدام `isChoError`، كما يبيّن [تشخيص إخفاق في التطبيق](/ar/reference/errors).
