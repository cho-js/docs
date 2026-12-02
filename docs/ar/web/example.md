---
description: "وسّع البداية السريعة بمخزن محقون ومسار POST مع تحقق وترويسة Location، ثم افحص كل استجابة بـ curl."
---

# ابنِ فهرس كتب قابلًا للكتابة

وسّع تطبيق [تقديم كتاب بصيغة JSON](/ar/web/quick-start) كي يستطيع العميل إنشاء كتاب، واتباع `Location` الخاص به، واسترجاع السجل المخزَّن. تضيف `catalog.ts`، وتستبدل `app.ts`، وتبقي `main.ts`. يحتفظ هذا المثال بحالته في الذاكرة طوال عمر تطبيق واحد.

## 1. أعطِ المخزن مالكًا {#_1-give-the-store-an-owner}

أنشئ `catalog.ts` بجانب `main.ts`. المخزن يعيّن المعرّفات ويملك السجلات. يمكن اختباره بمعزل عن HTTP.

<<< @/examples/catalog/catalog.ts

## 2. سجّل المخزن والمسارات {#_2-register-the-store-and-routes}

ضع ما يلي مكان `app.ts`، ويبقى `main.ts` كما هو. يستخدم التابعان نسخة `Catalog` المحقونة نفسها. يتلقى معالج POST العنوان المشذَّب بعد نجاح المدقّق فقط. وتصريح [`@Doc`](/api/web#symbol-Doc) فيه يسجّل الاستجابة `201` للأدوات التي تقرأ وصف API.

<<< @/examples/catalog/app.ts

1. `dependencies: [Catalog]` يخبر الحاقن بأن يمرّر المخزن المسجَّل في `Library` إلى مُنشئ المتحكّم. لذلك يمكن لطلب POST وطلب GET لاحق أن يجدا المعرّف المولَّد نفسه.
2. `Body("title", bookTitle)` يختار الحقل. `validate()` يستدعي `bookTitle.parse` ويمرّر السلسلة النصية المشذَّبة إلى `create`. الدخل غير الصالح يتوقف قبل أن تتغيّر الخريطة.
3. `this.catalog.add(title)` ينشئ السجل. `Response.json` يضبط الحالة الفعلية وترويسة `Location`. `@Doc` يصف تلك الاستجابة لـ OpenAPI.
4. `Param("id")` يقرأ المعرّف في GET. البديل `??` يقدّم 404 فقط حين لا يجد البحث سجلًّا.

## 3. أنشئ سجلًّا واسترجعه {#_3-create-and-retrieve-a-record}

شغّل الخادم بملف `main.ts` من البداية السريعة، من دون تغيير:

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

في طرفية أخرى، أنشئ كتابًا:

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" The Odyssey "}'
HTTP/1.1 201 Created
location: /api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
Content-Type: application/json

{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

الخرج هو خرج Deno، من دون سطرَي `date` و`content-length`؛ بيئات التشغيل الأخرى تكتب الحالة و`Location` والجسم أنفسها. معرّفك مختلف: المخزن يولّد واحدًا لكل كتاب. يصل العنوان مشذَّبًا. انسخ المسار من ترويسة `Location` واطلبه من الخادم نفسه:

```console
$ curl http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

## 4. افحص إخفاقين مختلفين {#_4-check-two-distinct-failures}

عنوان من مسافات فقط ترفضه برمجية التحقق الوسيطة (middleware)، قبل أن يعمل `create`:

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" "}'
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":"Invalid request","source":"body","key":"title","issues":[{"message":"Supply a non-empty title"}]}
```

معرّف غير معروف يطابق المسار، فيجيب المتحكّم:

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

| أرسل | الاستجابة المتوقعة | المكوّن الذي أجاب |
| --- | --- | --- |
| `POST /api/books` مع `{"title":" "}` | `400` مع `key: "title"` | برمجية التحقق الوسيطة |
| `GET /api/books/missing` | `404` مع `{"error":"Book not found"}` | المتحكّم بعد مطابقة ناجحة للمسار |

## جرّب: أعد تشغيل العملية {#try-it-restart-the-process}

أوقف الخادم بـ Ctrl+C، وشغّله من جديد، واطلب المسار الذي نسخته في الخطوة 3:

```console
$ curl -i http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

للعملية الجديدة `Catalog` جديد بخريطة فارغة. لإضافة تخزين دائم، سجّل مخزنًا يعتمد على قاعدة بيانات تحت الرمز (token) `Catalog` ونفّذ [التحرير](/ar/di/lifecycle) على الكائن الذي يملك الاتصال.

## التالي {#next}

- [اختبار تطبيق HTTP في الذاكرة](/ar/web/testing) يفحص هذه الكتابة والقراءة من دون منفذ.
- [نشر مستند OpenAPI](/ar/web/openapi) يقدّم صفحة يستكشف فيها العملاء هاتين العمليتين.
