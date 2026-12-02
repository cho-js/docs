---
description: "أعد JSON مفصولًا بأسطر من مسار في chō على هيئة ReadableStream، ليقرأ العميل كل سجل بينما يُنتَج السجل التالي."
---

# بثّ الاستجابة مع توفّر السجلات

استخدم JSON المفصول بأسطر عندما يستطيع العميل معالجة كل سجل على حدة. أعد `Response` جسمها `ReadableStream<Uint8Array>`. كل سحب في المثال أدناه يقرأ سجلًا واحدًا، فلا يضطر المنتج إلى بناء مصفوفة JSON كبيرة.

## ترميز مصدر بيانات غير متزامن {#encode-an-async-data-source}

المثال ملف كامل له وحدته ومستمعه. يحتاج فقط إلى مشروع فيه `@chojs/web`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا يستخدم الملف `app.ts` من ذلك المشروع. احفظه باسم `streaming.ts`.

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

function asNdjson(records: AsyncIterable<unknown>): Response {
  const iterator = records[Symbol.asyncIterator]();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const row = await iterator.next();
        if (row.done) controller.close();
        else controller.enqueue(encoder.encode(JSON.stringify(row.value) + "\n"));
      } catch (error) {
        controller.error(error);
        await iterator.return?.();
      }
    },
    async cancel() { await iterator.return?.(); },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8" },
  });
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Controller()
class Exports {
  @Get("export")
  export() {
    async function* books() {
      try {
        yield { id: "41", title: "The Iliad" };
        await pause(2000); // stands for a slow source
        yield { id: "42", title: "The Odyssey" };
      } finally {
        console.log("source released"); // also when the client leaves early
      }
    }
    return asNdjson(books());
  }
}

@Module({ controllers: [Exports] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

تحوّل `asNdjson` أي `AsyncIterable` إلى الاستجابة. تطلب `pull` من المصدر سجلًا واحدًا في كل مرة، فالعميل البطيء يبطّئ المصدر. وتعمل `cancel` عندما يغادر العميل، وتتيح للمصدر أن يحرّر ما يحتفظ به.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env streaming.ts
```

```sh [Node.js]
npx tsx streaming.ts
```

```sh [Bun]
bun run streaming.ts
```

:::

## جرّب: راقب وصول السجلات {#try-it-watch-the-records-arrive}

في طرفية ثانية، يجعل الخيار (flag) `-N` الأمر `curl` يطبع البايتات فور وصولها:

```console
$ curl -N http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
{"id":"42","title":"The Odyssey"}
```

يظهر السطر الأول فورًا والثاني بعد ثانيتين، والطلب ما زال مفتوحًا. وتطبع طرفية الخادم `source released` عندما ينتهي الدفق (stream).

والآن غادر مبكرًا: يغلق `--max-time 1` الاتصال بعد ثانية واحدة.

```console
$ curl -N --max-time 1 http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
curl: (28) Operation timed out after 1006 milliseconds with 32 bytes received
```

يطبع الخادم `source released` مرة أخرى بعد نحو ثانية: أُلغي الدفق، ونُفّذت كتلة `finally` في المولّد عندما انتهت خطوته المعلّقة.

## ما يحتاج إليه العميل والمصدر الحقيقي {#what-a-client-and-a-real-source-need}

كل سطر قابل للتحليل وحده، لكن قطع الشبكة قد تقسم سطرًا أو تحوي عدة أسطر. يخزّن العميل الأسطر غير المكتملة مؤقتًا بين القراءات.

مع مؤشر قاعدة بيانات، مرّر `ctx.req.signal` إلى العمليات التي قد تتوقف منتظرة، وحرّر المؤشر في كتلة `finally` لدى المنتج، كما يفعل المولّد أعلاه. تحقق من الصلاحيات واحصل على الموارد التي قد تفشل **قبل** إعادة الاستجابة المتدفقة إذا كان العميل يحتاج إلى حالة HTTP ذات معنى. ما إن يبدأ الجسم حتى تكون الحالة قد أُرسلت: خطأ المنتج لا يستطيع إلا إنهاء الدفق.

على [Fastify](/ar/adapters/fastify)، تخزّن `app.handler` الجسم كاملًا قبل إرساله. استخدم المستمع الأصلي لترى السجلات تصل واحدًا تلو الآخر.
