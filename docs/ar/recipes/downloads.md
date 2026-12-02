---
description: "أرسل تقريرًا مولَّدًا أو ملفًّا من القرص كتنزيل من مسار chō، مع Content-Disposition، على Deno وNode.js وBun."
---

# أرسل ملفًّا للتنزيل

اضبط `Content-Disposition` على `attachment` واختر `Content-Type` مناسبًا للبايتات. جسم الاستجابة يمكن أن يأتي من الذاكرة أو من دفق (stream) ملف.

المثال ملف كامل له وحدته ومستمعه. يحتاج فقط إلى مشروع فيه `@chojs/web`، كمشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا يستخدم الملف `app.ts` من ذلك المشروع. احفظه باسم `downloads.ts`. فيه مساران: تقرير صغير يُولَّد في الذاكرة، وملف موجود يُبثّ من القرص باستخدام `node:fs`، وهو متوفر في Deno وNode.js وBun كلها.

```ts
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

const archivePath = "./exports/catalog.zip"; // a fixed path the application owns

@Controller()
class Downloads {
  @Get("inventory.csv")
  inventory() {
    const report = "id,title\r\n41,The Iliad\r\n42,The Odyssey\r\n";
    return new Response(report, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="inventory.csv"',
      },
    });
  }

  @Get("archive")
  async archive() {
    let size: number;
    try {
      size = (await stat(archivePath)).size;
    } catch (error) {
      if ((error as { code?: string }).code === "ENOENT") {
        return new Response("Export unavailable", { status: 404 });
      }
      throw error;
    }
    const body = Readable.toWeb(createReadStream(archivePath)) as ReadableStream<Uint8Array>;
    return new Response(body, {
      headers: {
        "content-type": "application/zip",
        "content-length": String(size),
        "content-disposition": 'attachment; filename="catalog 2026.zip"',
      },
    });
  }
}

@Module({ controllers: [Downloads] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

أنشئ ملفًّا للمسار الثاني، ثم شغّل الخادم. على Deno تحتاج العملية إلى إذن قراءة للمجلد.

```sh
mkdir -p exports
head -c 300000 /dev/urandom > exports/catalog.zip
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env --allow-read=exports downloads.ts
```

```sh [Node.js]
npx tsx downloads.ts
```

```sh [Bun]
bun run downloads.ts
```

:::

## تحقق من التقرير المولَّد {#check-the-generated-report}

```console
$ curl -D - -o inventory.csv http://127.0.0.1:3000/inventory.csv
HTTP/1.1 200 OK
content-type: text/csv; charset=utf-8
content-disposition: attachment; filename="inventory.csv"
content-length: 40

$ cat inventory.csv
id,title
41,The Iliad
42,The Odyssey
```

هذه مخرجات Deno، من دون سطر `date`. الترويستان اللتان يضبطهما المسار هما نفسهما على Node.js وBun؛ وأسطر الترويسات الأخرى تختلف بحسب بيئة التشغيل. في CSV المولَّد ديناميكيًّا، ضع قيم الحقول بين علامات اقتباس وهرّبها بكاتب CSV.

## تحقق من الملف المقروء من القرص {#check-the-file-from-disk}

```console
$ curl -s -D - -o got.zip http://127.0.0.1:3000/archive
HTTP/1.1 200 OK
content-type: application/zip
content-disposition: attachment; filename="catalog 2026.zip"
content-length: 300000

$ cmp got.zip exports/catalog.zip && echo identical
identical
$ mv exports/catalog.zip exports/away.zip
$ curl -i http://127.0.0.1:3000/archive
HTTP/1.1 404 Not Found
```

- `stat` يعمل قبل إنشاء الاستجابة، فيصبح الملف المفقود `404`. بعد أن يبدأ الجسم، لا يستطيع الخطأ إلا قطع التنزيل.
- `Readable.toWeb(createReadStream(path))` يعطي `ReadableStream` الذي يقبله `Response`. يُقرأ الملف بقدر ما يستهلكه العميل، ولا يُحمَّل كاملًا.
- المسار يصرّح بـ `content-length` من `stat`. يرسله Deno وNode.js؛ أما Bun فيرسل الدفق مقطّعًا (chunked)، بلا الطول.
- اسم التنزيل يُختار بمعزل عن مسار التخزين. الاسم الذي فيه مسافة، كما هنا، يجب أن يكون بين علامتَي اقتباس مزدوجتين. لتصدير يختاره المستخدم، ابحث بمعرّف عن مسار يملكه التطبيق؛ ولا تبنِ المسار من الطلب أبدًا.
- إذا عرض المتصفح الملف داخل الصفحة، فتحقق من `Content-Disposition` قبل تغيير الدفق.

استخدم المستمع الأصلي عند اختبار تنزيل على [Fastify](/ar/adapters/fastify): `app.handler` يخزّن الجسم كاملًا في الذاكرة هناك.
