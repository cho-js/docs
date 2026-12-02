---
description: "عرّف مسارًا واحدًا بواسطة @chojs/web، وقدّمه على Deno أو Node.js أو Bun، وتحقق من الاستجابة بواسطة curl وفي الذاكرة."
---

# تقديم كتاب بصيغة JSON

ابنِ نقطة نهاية للقراءة فقط على `GET /api/books/:id`. ستعرّف مسارًا وتشغّل الخادم وترسل طلبًا. ابدأ في مجلد مشروع: تنشئ صفحة [إعداد مشروع chō](/ar/guide/getting-started) واحدًا لكل بيئة تشغيل. الحزمة الوحيدة التي يحتاج إليها هذا الدرس هي `@chojs/web`:

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
```

```sh [Node.js]
npx jsr add @chojs/web
```

```sh [Bun]
bunx jsr add @chojs/web
```

:::

على Node.js يجب أيضًا أن يكون المشروع وحدة ES (`"type": "module"` في `package.json`) وأن يكون `tsx` مثبّتًا فيه، كما تفعل صفحة الإعداد: نقاط الدخول في هذا الموقع تستخدم `await` في المستوى الأعلى، و`tsx` يشغّل مزخرفات (decorator) TypeScript.

## 1. تعريف التطبيق {#_1-define-the-application}

احفظ هذا الملف باسم `app.ts`.

<<< @/examples/web/app.ts

1. يوفّر `@Controller({ route: "books" })` مقطع مسار العنوان المشترك بين توابع المتحكّم.
2. يطابق `@Get(":id")` مقطعًا إضافيًا. يقرأ `@Args(Param("id"))` قيمته بعد فكّ ترميزها إلى المعامل الأول للتابع `find`. لذلك يوفّر العنوان `/api/books/42` السلسلة النصية `"42"`.
3. يوفّر `return { id, title: "The Odyssey" }` جسم الاستجابة. يحوّل chō الكائن إلى JSON ويعيّن نوع المحتوى JSON.
4. يسجّل `@Module` المتحكّم. يصرّف `ChoWeb.create(Library, { prefix: "api" })` مساراته تحت البادئة المشتركة.

## 2. تشغيل خادم محلي {#_2-start-a-local-server}

احفظ هذا الملف بجانبه باسم `main.ts`. إبقاء المستمع في ملف منفصل يتيح لاختبار أن يستورد `app.ts` مباشرة.

<<< @/examples/web/main.ts

ينهي `await createApp()` التهيئة قبل أن تفتح العملية منفذًا. يحوّل `serve(app, …)` الطلبات الواردة إلى معالج التطبيق، وهو الدالة نفسها المستخدمة في الذاكرة أدناه. يكشف الخادم المُعاد منفذ الاستماع.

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

يطبع كل منها `Library listening on http://127.0.0.1:3000`. على Deno، يلزم `--allow-env` لأن chō يقرأ المتغيرين `CHO_DEBUG` و`CHO_DEBUGLOG` عند إنشاء التطبيق؛ دون هذا الخيار (flag) يتوقف Deno ويطلب الإذن.

## 3. التحقق من المسار {#_3-check-the-route}

في طرفية ثانية، شغّل:

```console
$ curl -i http://127.0.0.1:3000/api/books/42
HTTP/1.1 200 OK
content-type: application/json
content-length: 33

{"id":"42","title":"The Odyssey"}
```

هذه مخرجات Deno، دون سطر `date`. سطر الحالة والجسم متطابقان على Node.js و Bun؛ وتختلف أسطر الترويسات بحسب بيئة التشغيل (Node.js يرسل `Transfer-Encoding: chunked` بدل الطول، مثلًا). اطلب `/books/42`، دون بادئة التطبيق، لترى `404 Not Found` من الموجّه. أوقف الخادم بـ Ctrl+C.

## 4. إرسال الطلب نفسه في الذاكرة {#_4-send-the-same-request-in-memory}

يقبل `app.handler` كائن `Request` قياسيًا ويعيد `Response`، فيمكن التحقق من المسار دون منفذ. احفظ هذا الملف باسم `check.ts` بجانب `app.ts`.

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  const response = await app.handler(new Request("http://library/api/books/42"));
  console.log(response.status, await response.text());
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

```text
200 {"id":"42","title":"The Odyssey"}
```

## جرّب: انقل كل المسارات دفعة واحدة {#try-it-move-every-route-at-once}

في `app.ts`، غيّر `prefix: "api"` إلى `prefix: "v2"`، وأعد تشغيل الخادم وشغّل:

```console
$ curl http://127.0.0.1:3000/v2/books/42
{"id":"42","title":"The Odyssey"}
$ curl http://127.0.0.1:3000/api/books/42
Not Found
```

البادئة تخص التطبيق، فتنتقل كل المتحكّمات معًا. لنقل نقاط نهاية الكتب فقط، غيّر `route` المتحكّم بدلًا من ذلك. أعد البادئة إلى `api` قبل الصفحة التالية.

## التالي {#next}

- [ابنِ فهرس كتب قابلًا للكتابة](/ar/web/example) تضيف مخزنًا ومسار `POST` إلى هذا التطبيق.
- [اختبار تطبيق HTTP في الذاكرة](/ar/web/testing) تحوّل الفحص أعلاه إلى اختبار.
- [تقديم تطبيق HTTP على Cloudflare Workers](/ar/guide/cloudflare-workers) تصدّر المعالج نفسه على هيئة Worker.
