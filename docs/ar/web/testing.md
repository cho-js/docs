---
description: "اختبر تطبيق HTTP مبنيًّا على chō دون منفذ بإرسال Request إلى app.handler، باستخدام node:test على Deno وNode.js وBun."
---

# اختبار تطبيق HTTP في الذاكرة

أرسل `Request` قياسيًّا مباشرة إلى `app.handler`. يمرّ ذلك بالتوجيه والبرمجيات الوسيطة (middleware) والتحقق من الوسائط وحقن التبعيات وتحويل الاستجابة. يستطيع الاختبار فحص الحالة والترويسات والجسم نفسها التي يستقبلها عميل على الشبكة.

تستخدم اختبارات هذه الصفحة `node:test` و`node:assert/strict`، وكلاهما يعمل على Deno وNode.js وBun. وهي مبنية على الملفين `app.ts` و`catalog.ts` من [ابنِ فهرس كتب قابلًا للكتابة](/ar/web/example).

## اختبار كتابة تليها قراءة {#test-a-write-followed-by-a-read}

احفظ هذا الملف باسم `catalog_test.ts` بجانب `app.ts`.

<<< @/examples/catalog/catalog_test.ts

::: code-group

```sh [Deno]
deno test catalog_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts
```

```sh [Bun]
bun test catalog_test.ts
```

:::

كل مشغّل اختبارات يبلّغ عن اختبار ناجح واحد. في Deno:

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)

ok | 1 passed | 0 failed (12ms)
```

يقرأ الاختبار المورد عبر عنوان URL الذي أعاده الخادم. لذلك يفشل الاختبار إذا كانت قيمة `Location` خاطئة، حتى لو أدرج المخزن الكتاب. جسم الاستجابة يُقرأ مرة واحدة، لذلك يحتفظ الاختبار بالقيمة بعد تحليلها. إنشاء تطبيق جديد لكل اختبار يبقي البيانات معزولة، واستدعاء `app.close()` في `finally` يحرّر مزوّداته عندما يفشل تأكيد.

## استبدال تبعية خارجية {#replace-an-external-dependency}

لاستبدال مخزن أو عميل API، تجاوز المزوّد المسجّل لرمزه (token) عند إنشاء التطبيق. هنا تعيد دالة المصنع في التجاوز فهرسًا يحتوي كتابًا واحدًا مسبقًا. ما زال المتحكّم يطلب `Catalog` ويستقبل تلك البيانات التجريبية. احفظ هذا الملف باسم `fixture_test.ts` بجانب `app.ts`.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library } from "./app.ts";
import { Catalog } from "./catalog.ts";

test("a book of the fixture is found, another is not", async () => {
  const fixture = new Catalog();
  const book = fixture.add("The Iliad");
  const app = await ChoWeb.create(Library, {
    prefix: "api",
    overrides: [provider({ provide: Catalog, factory: () => fixture })],
  });
  try {
    const found = await app.handler(new Request("http://library/api/books/" + book.id));
    assert.equal(found.status, 200);
    assert.deepEqual(await found.json(), book);

    const missing = await app.handler(new Request("http://library/api/books/missing"));
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: "Book not found" });
  } finally {
    await app.close();
  }
});
```

شغّل الملفين معًا:

::: code-group

```sh [Deno]
deno test catalog_test.ts fixture_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts fixture_test.ts
```

```sh [Bun]
bun test catalog_test.ts fixture_test.ts
```

:::

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)
running 1 test from ./fixture_test.ts
a book of the fixture is found, another is not ... ok (10ms)

ok | 2 passed | 0 failed (53ms)
```

يستبدل `overrides` مزوّدًا في أي مكان من مخطط الوحدات، فلا يحتاج الاختبار إلى وحدة خاصة بالاختبار.

## اختيار حدود الاختبار {#select-the-test-boundary}

| للتحقق من | استخدم |
| --- | --- |
| المسارات، والبرمجيات الوسيطة، والتحقق، ومعالجات الأخطاء، وإجابة «غير موجود» | `app.handler`، كما في الأعلى. يمرّ عبر الموجّه الذي أُنشئ به التطبيق |
| مسار WebSocket | `app.upgrade(request)` مع اتصال يسجّل ما يُرسل: [إضافة نقطة نهاية WebSocket](/ar/web/websockets#test-a-socket-without-a-connection) |
| دفق (stream) أحداث منتهٍ | `app.handler`، ثم اقرأ الجسم نصًّا: [إرسال أحداث الخادم المرسلة (SSE)](/ar/web/sse#test-individual-events) |
| إضافات Fastify وخطافاته (hooks) | `inject` في Fastify: [تخديم مسارات chō عبر Fastify](/ar/adapters/fastify#test-without-a-socket) |
| انقطاع اتصال العميل، وتصريف الاتصالات، ودفق أحداث مفتوح | خادم يستمع على المنفذ `0`: [تصريف طلبات HTTP قبل تحرير الموارد](/ar/recipes/shutdown) |

لمعرفة سبب عدم وصول طلب إلى التابع الذي توقعته، شغّل الاختبار مع `CHO_DEBUGLOG=cho:web` في البيئة (في Deno، أضف `--allow-env` إلى `deno test`): عندها يسجّل chō كل مسار مسجّل وكل خطأ مسار في stderr. [تتبّع التوجيه والحقن والتسليم](/ar/reference/debugging)
