---
description: "اقبل رفع ملف multipart في مسار chō باستخدام ctx.req.formData()، وحدّد حجم الطلب باستخدام bodyLimit من @chojs/vendor-cho."
---

# قبول رفع ملف multipart

يستخدم رفع الملفات من المتصفح الصيغة `multipart/form-data`. اقرأها باستخدام `ctx.req.formData()`. أما قارئ الوسائط [`Form`](/api/web#symbol-Form) في chō فهو لحقول النص المرمّزة بصيغة URL.

## تحديد حجم الطلب وفحص الملف {#limit-the-request-and-inspect-the-file}

لا شيء في `@chojs/web` يحدّ حجم جسم الطلب، لذا يحتاج مسار الرفع إلى [`bodyLimit`](/ar/adapters/middlewares#bodylimit) من `@chojs/vendor-cho`. ثبّت الحزمة:

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-cho
```

```sh [Node.js]
npx jsr add @chojs/vendor-cho
```

```sh [Bun]
bunx jsr add @chojs/vendor-cho
```

:::

المثال ملف كامل له وحدته ومستمعه. يحتاج فقط إلى مشروع فيه `@chojs/web` و `@chojs/vendor-cho`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا يستخدم الملف `app.ts` من ذلك المشروع. احفظه باسم `uploads.ts`.

```ts
import { ChoWeb, type ChoWebContext, Controller, Middlewares, Module, Post } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { bodyLimit } from "@chojs/vendor-cho";

@Controller()
class Imports {
  @Middlewares(bodyLimit({ maxSize: 2 * 1024 * 1024 }))
  @Post("imports")
  async upload(ctx: ChoWebContext) {
    let form: FormData;
    try {
      form = await ctx.req.formData();
    } catch {
      return new Response("Expected a multipart form", { status: 400 });
    }
    const file = form.get("catalog");
    if (!(file instanceof File) || file.size === 0) {
      return new Response("Supply a file in the catalog field", { status: 400 });
    }
    return Response.json({ filename: file.name, bytes: file.size });
  }
}

@Module({ controllers: [Imports] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env uploads.ts
```

```sh [Node.js]
npx tsx uploads.ts
```

```sh [Bun]
bun run uploads.ts
```

:::

## جرّب: أرسل ملفًا، ثم ثلاثة طلبات تُرفض {#try-it-send-a-file-then-three-requests-that-are-refused}

```console
$ printf 'id,title\n42,The Odyssey\n' > books.csv
$ curl -F 'catalog=@books.csv' http://127.0.0.1:3000/imports
{"filename":"books.csv","bytes":24}
$ curl -F 'other=@books.csv' http://127.0.0.1:3000/imports
Supply a file in the catalog field
$ curl -H 'content-type: text/plain' -d 'plain text' http://127.0.0.1:3000/imports
Expected a multipart form
$ head -c 3000000 /dev/zero > big.csv
$ curl -s -o /dev/null -w '%{http_code}\n' -F 'catalog=@big.csv' http://127.0.0.1:3000/imports
413
```

الإجابتان الثانية والثالثة هما `400`. يعلن الطلب الأخير طولًا يتجاوز الحد البالغ 2 MiB، فترفضه `bodyLimit` قبل أن يعمل التابع. يحسب الحد جسم الطلب كله، بما فيه تأطير multipart.

الطلب الذي لا يعلن طوله (`curl -H 'Transfer-Encoding: chunked' -F 'catalog=@big.csv' …`) يُحسب حجمه أثناء قراءة `formData()` له. عندها تفشل القراءة داخل التابع، وتجيب البرمجية الوسيطة (middleware) بالحالة `413` مع ذلك، أيًّا كان ما أعاده التابع. لذا ابنِ قرارك على الاستجابة، لا على بلوغ سطر معيّن من التابع، قبل أن تحفظ ملفًا مرفوعًا.

## أبعد من ملف صغير واحد {#beyond-one-small-file}

مع حقل متعدد الملفات، افحص `form.getAll("catalog")` وتحقق من كل عنصر. عامل اسم الملف المرسل على أنه بيانات وصفية للعرض، وولّد مفتاح تخزين إذا حفظت البايتات. تحتفظ `formData()` بالنموذج كله في الذاكرة. مع عمليات الرفع الخام الكبيرة، اختر صيغة متدفقة ومرّر `ctx.req.body` إلى كاتب تخزين يدعم الضغط العكسي (backpressure) والإلغاء.
