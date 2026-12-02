---
description: "أوقف خادم HTTP في chō عند SIGINT أو SIGTERM: يصرّف server.close() الطلبات النشطة قبل أن يحرّر app.close() المزوّدات."
---

# تصريف طلبات HTTP قبل تحرير الموارد

يدير مستمع HTTP اتصالات العملاء. ويدير حاقن التطبيق عمر المزوّدات التي أنشأها، مثل مجمّع اتصالات قاعدة البيانات. أوقف المستمع أولًا، حتى يكتمل الطلب الذي ما زال يستخدم مخزنًا قبل أن يُغلق المخزن.

## تثبيت معالج للإيقاف {#install-a-shutdown-handler}

المثال ملف كامل له وحدته ومستمعه. يحتاج فقط إلى مشروع فيه `@chojs/web`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا يستخدم الملف `app.ts` من ذلك المشروع. احفظه باسم `shutdown.ts`. تعمل نقطة الدخول دون تغيير على Deno و Node.js و Bun: فالوحدة `node:process` متاحة على الثلاثة. وهي تعالج كلًّا من Ctrl+C (`SIGINT`) وإشارة الإنهاء التي يرسلها مدير الخدمات (`SIGTERM`). المزوّد `Store` والمسار البطيء موجودان لإظهار الترتيب.

```ts
import process from "node:process";
import { ChoWeb, Controller, Get, Injectable, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Injectable()
class Store {
  open = true;
  read() {
    if (!this.open) throw new Error("the store is closed");
    return { id: "42", title: "The Odyssey" };
  }
  [Symbol.asyncDispose]() {
    this.open = false;
    console.log("store closed");
    return Promise.resolve();
  }
}

@Controller({ route: "books", dependencies: [Store] })
class Books {
  constructor(readonly store: Store) {}

  @Get("slow")
  async slow() {
    await new Promise((resolve) => setTimeout(resolve, 3000)); // a long lookup
    return this.store.read(); // still needs the store
  }
}

@Module({ providers: [Store], controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000, closeTimeout: 10_000 });
console.log("Listening on http://127.0.0.1:" + server.port);
let closing: Promise<void> | undefined;

async function shutdown() {
  console.log("draining");
  try {
    await server.close(); // 1. no new request, and the active ones finish
  } finally {
    await app.close(); //    2. then the providers are disposed of
  }
  console.log("stopped");
}

function stop() {
  closing ??= shutdown().catch((error) => {
    console.error("Shutdown failed", error);
    process.exitCode = 1;
  });
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env shutdown.ts
```

```sh [Node.js]
npx tsx shutdown.ts
```

```sh [Bun]
bun run shutdown.ts
```

:::

## جرّب: أوقف العملية أثناء طلب {#try-it-stop-the-process-during-a-request}

في طرفية ثانية، ابدأ الطلب البطيء. وخلال ثلاث ثوانٍ، اضغط Ctrl+C في الطرفية الأولى.

```console
$ curl http://127.0.0.1:3000/books/slow
{"id":"42","title":"The Odyssey"}
```

يكتمل الطلب، وتعرض الطرفية الأولى الترتيب:

```text
Listening on http://127.0.0.1:3000
draining
store closed
stopped
```

يأتي السطر `store closed` بعد الاستجابة: انتظر `server.close()` الطلب النشط، وبعدها فقط حرّر `app.close()` المخزن. لو جاء الاستدعاءان بالترتيب المعاكس لوجد الطلب البطيء المخزن مغلقًا. ثم تنتهي العملية من تلقاء نفسها، لأنه لم يبقَ شيء مفتوح.

الطلب الجديد المرسل أثناء التصريف لا يُخدَم: يجيب عنه Deno بالحالة `503`، وعلى Node.js و Bun يُرفض الاتصال.

## اختيار مهلة التصريف {#choose-a-drain-timeout}

`closeTimeout` هو الوقت بالمللي ثانية الذي يمنحه الخادم للطلبات النشطة قبل أن يقطع الاتصالات التي ما زالت مفتوحة. من دونه ينتظر `server.close()` ما دام الطلب يعمل، ودفق (stream) أحداث مفتوح يبقيه معلّقًا إلى الأبد. اختر المهلة بحسب أطول طلب تتوقعه، وأبقها أقل من مهلة الإنهاء لدى مستضيفك، واترك وقتًا للاستدعاء `app.close()`: المشرف الذي يقتل العملية قبل ذلك يتخطّى التحرير.

في الاتصالات طويلة العمر، اجعل المعالج يراقب `ctx.req.signal` ويحرّر الاشتراكات أو المؤشرات عندما ينقطع العميل.

## مستمعون آخرون {#other-listeners}

مع Fastify لا توجد `serve`: انتظر `app.linked.instance.close()` لإيقاف مستمعه الأصلي، ثم `app.close()`. إذا استعار مستهلك رسائل حاقن تطبيق الويب، فأغلقه وانتظر عمليات التسليم النشطة لديه قبل استدعاء `app.close()`. [تهيئة التبعيات وتحريرها](/ar/di/lifecycle) · [شارك مخزنًا بين HTTP والرسائل](/ar/message/with-web)
