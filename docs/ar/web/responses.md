---
description: "كيف يحوّل chō ما يعيده المعالج إلى Response، ومتى تعيد Response بنفسك من أجل حالة أو ترويسة."
---

# تعيين حالة الاستجابة وجسمها وترويساتها

أعِد كائنًا للحصول على استجابة JSON اعتيادية. أعِد `Response` من Fetch عندما يحتاج العميل إلى حالة أو ترويسة محددة.

| نتيجة المعالج | الاستجابة |
| --- | --- |
| `{ id: "42" }`، أو مصفوفة أو عدد أو قيمة منطقية أو تاريخ أو `null` | JSON، الحالة `200` |
| سلسلة نصية | نص بنوع `text/plain;charset=UTF-8`، الحالة `200` |
| `undefined`، ويشمل ذلك تابعًا لا يعيد شيئًا | جسم فارغ، الحالة `204` |
| `Uint8Array` أو `ArrayBuffer` أو عروض المصفوفات الأخرى أو `Blob` أو `FormData` أو `URLSearchParams` أو `ReadableStream` | جسم Fetch مع الترويسات التي تطبّقها المنصة، الحالة `200` |
| `Response` | حالته وترويساته وجسمه |

ينتظر chō الوعد قبل تطبيق هذه القواعد. القيمة التي لا يستطيع JSON حملها (`BigInt`، حلقة مرجعية) تُفشل الطلب بخطأ `TypeError` الصادر عن `JSON.stringify`. تحقق صراحةً من السجل المفقود: إعادة `undefined` من عملية بحث سترسل `204` إلى العميل.

## معاينة كل تحويل {#see-each-conversion}

المثال ملف كامل. لا يحتاج إلا إلى مشروع فيه `@chojs/web`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا يغيّر ملف `app.ts` فيه. احفظه باسم `responses.ts`.

```ts
import { Args, ChoWeb, Controller, Delete, Get, Module, Param, Post } from "@chojs/web";

const books = new Map([["42", { id: "42", title: "The Odyssey" }]]);

@Controller({ route: "books" })
class Books {
  @Get("")
  list() { return [...books.values()]; }

  @Get("motto")
  motto() { return "Sing, O muse"; }

  @Get("cover")
  cover() { return new Uint8Array([0x89, 0x50, 0x4e, 0x47]); }

  @Post("")
  create() {
    const book = { id: "43", title: "The Iliad" };
    books.set(book.id, book);
    return Response.json(book, {
      status: 201,
      headers: { location: "/books/" + encodeURIComponent(book.id) },
    });
  }

  @Delete(":id")
  @Args(Param("id"))
  remove(id: string) {
    if (!books.delete(id)) {
      return Response.json({ error: "Book not found" }, { status: 404 });
    }
    // no return: 204
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  const type = response.headers.get("content-type") ?? "(no content type)";
  const location = response.headers.get("location");
  const body = type.includes("json") || type.includes("text")
    ? await response.text()
    : (await response.arrayBuffer()).byteLength + " bytes";
  console.log(method, path, "->", response.status, "|", type, "|", body, location ? "| location: " + location : "");
};
await show("GET", "/books");
await show("GET", "/books/motto");
await show("GET", "/books/cover");
await show("POST", "/books");
await show("DELETE", "/books/43");
await show("DELETE", "/books/43");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env responses.ts
```

```sh [Node.js]
npx tsx responses.ts
```

```sh [Bun]
bun run responses.ts
```

:::

```text
GET /books -> 200 | application/json | [{"id":"42","title":"The Odyssey"}] 
GET /books/motto -> 200 | text/plain;charset=UTF-8 | Sing, O muse 
GET /books/cover -> 200 | (no content type) | 4 bytes 
POST /books -> 201 | application/json | {"id":"43","title":"The Iliad"} | location: /books/43
DELETE /books/43 -> 204 | (no content type) | 0 bytes 
DELETE /books/43 -> 404 | application/json | {"error":"Book not found"} 
```

يكتب Bun نوع المحتوى JSON على الشكل `application/json;charset=utf-8`؛ والباقي متطابق على بيئات التشغيل الثلاث.

## الإبلاغ عن الإنشاء {#report-creation}

يعيد `create` أعلاه `Response.json` بالحالة `201` وترويسة `Location`، لأن الكائن المُعاد وحده كان سيعطي `200`. عيّن `Location` إلى مسار العنوان العام الفعلي، بما فيه أي بادئة للتطبيق: التابع `create` في [ابنِ فهرس كتب قابلًا للكتابة](/ar/web/example) يكتب `/api/books/…` لهذا السبب.

## إعادة نتيجة فارغة مقصودة {#return-a-deliberate-empty-result}

لا يعيد `remove` شيئًا بعد حذف ناجح، فيتلقى العميل `204` بجسم فارغ. ولكتاب غير موجود يعيد `Response` بالحالة `404`. السطران الأخيران من المخرجات هما الطلب نفسه مُرسَلًا مرتين: هذا الفرق جزء من عقد نقطة النهاية، فاختبر الحالتين.

## دفق جسم أو تنزيله {#stream-or-download-a-body}

غلّف دفق (stream) بايتات في `new Response(stream, { headers })` لاختيار نوع الوسائط الخاص به. لتنزيل من المتصفح، عيّن أيضًا `Content-Disposition`. لدفوق الأحداث ذات الأنواع، يتولى [`@Sse`](/api/web#symbol-Sse) تأطير الأحداث وترويسات الاستجابة. [بثّ الاستجابة مع توفّر السجلات](/ar/recipes/streaming) · [أرسل ملفًّا للتنزيل](/ar/recipes/downloads) · [إرسال أحداث الخادم المرسلة (SSE)](/ar/web/sse)
