---
description: "عرّف دفقًا من أحداث الخادم المرسلة باستخدام @Sse، وارفض الطلب قبل بدئه، وأبقِ الاتصال حيًّا، واختبره في الذاكرة وباستخدام curl."
---

# إرسال أحداث الخادم المرسلة (SSE)

استخدم [`@Sse`](/api/web#symbol-Sse) عندما ينبغي أن يستقبل العميل عدة أحداث عبر استجابة HTTP واحدة. المولّد غير المتزامن (async generator) وسيلة مناسبة لإنتاج الأحداث. كل `yield` يكتب حدثًا واحدًا، واكتمال المكرِّر ينهي الاستجابة.

تستخدم هذه الصفحة ثلاثة ملفات خاصة بها، هي `sse.ts` و`sse-main.ts` و`sse_test.ts`. لا تحتاج إلا إلى مشروع فيه `@chojs/web`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا تغيّر ملفيه `app.ts` و`main.ts`.

## تعريف ثلاثة دفوق {#declare-three-streams}

احفظ هذا في ملف باسم `sse.ts`.

```ts
import {
  Args, Body, ChoWeb, type ChoWebContext, Controller, Header, Module, Param, Sse,
} from "@chojs/web";

const imports = new Set(["7"]);

@Controller({ route: "imports" })
class Imports {
  // A finite stream: every yield is one event.
  @Sse("progress")
  async *progress() {
    yield { event: "progress", id: "1", data: { rows: 25 } };
    yield { event: "complete", id: "2", data: { rows: 50 } };
  }

  // A plain method can refuse before the stream starts.
  @Sse(":id/events")
  @Args(Param("id"), Header("last-event-id"))
  events(id: string, last: string | undefined) {
    if (!imports.has(id)) return new Response("No such import", { status: 404 });
    if (last === "2") return new Response(null, { status: 204 }); // nothing more: stop reconnecting
    return this.progress();
  }

  // A stream that answers a POST, stays open and keeps the connection alive.
  @Sse("watch", { method: "POST", keepAlive: 1000 })
  @Args(Body<{ shelf: string }>())
  async *watch(body: { shelf: string }, ctx: ChoWebContext) {
    try {
      yield { event: "watching", data: body.shelf };
      await new Promise((resolve) => ctx.req.signal.addEventListener("abort", resolve));
    } finally {
      console.log("stopped watching", body.shelf);
    }
  }
}

@Module({ controllers: [Imports] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

احفظ نقطة الدخول هذه بجانبه باسم `sse-main.ts`، ثم شغّلها.

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./sse.ts";

const app = await createApp();
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env sse-main.ts
```

```sh [Node.js]
npx tsx sse-main.ts
```

```sh [Bun]
bun run sse-main.ts
```

:::

## مراقبة دفق الأحداث {#observe-the-event-stream}

في طرفية ثانية، اطلب الدفق المنتهي. الخيار (flag) `-N` يعطّل التخزين المؤقت لمخرجات curl.

```console
$ curl -iN http://127.0.0.1:3000/imports/progress
HTTP/1.1 200 OK
content-type: text/event-stream
cache-control: no-cache, no-transform
x-accel-buffering: no

event: progress
id: 1
data: {"rows":25}

event: complete
id: 2
data: {"rows":50}

```

تضيف بيئة التشغيل أسطرها الخاصة، مثل `date` و`transfer-encoding`. يضبط chō ثلاث ترويسات في كل دفق أحداث:

| الترويسة | القيمة | السبب |
| --- | --- | --- |
| `content-type` | `text/event-stream` | ما يتوقعه `EventSource` |
| `cache-control` | `no-cache, no-transform` | لا شيء في الطريق يحتفظ بالأحداث أو يعيد كتابتها |
| `x-accel-buffering` | `no` | يمرّر nginx، بصفته وكيلًا عكسيًّا، كل حدث فورًا بدلًا من تجميع الاستجابة. كل ما عداه يتجاهل هذه الترويسة |

يشترك المتصفح في الأحداث المسمّاة:

```js
const source = new EventSource("/imports/progress");
source.addEventListener("progress", (event) => console.log(JSON.parse(event.data)));
source.addEventListener("complete", () => source.close());
```

**يعيد `EventSource` الاتصال بعد نهاية عادية.** عندما يكتمل المكرِّر تنتهي الاستجابة، فيفتح المتصفح الدفق من جديد. لإيقافه، يستدعي العميل `source.close()` كما في الأعلى، أو يجيب الخادم عن الطلب التالي بالحالة `204`، كما يفعل `events` في المثال حين يبلّغ العميل عن الحدث الأخير:

```console
$ curl -i -H 'Last-Event-ID: 2' http://127.0.0.1:3000/imports/7/events
HTTP/1.1 204 No Content
```

## اختيار حقول الحدث {#choose-the-event-fields}

| الحقل | معناه على الشبكة |
| --- | --- |
| `data` | مطلوب. تُكتب السلاسل النصية مباشرة، وتُرمَّز القيم الأخرى بصيغة JSON |
| `event` | يسمّي حدث المتصفح. بدونه يطلق المتصفح الحدث `message` |
| `id` | معرّف الحدث الأخير. العميل الذي يعيد الاتصال يرسله في `Last-Event-ID` |
| `retry` | مهلة إعادة اتصال العميل بالميلي ثانية |

إعادة سلسلة نصية مجردة عبر `yield` اختصار لحدث فيه `data` فقط. لدعم الاستئناف، اقرأ `Header("last-event-id")` واستأنف من الموضع المقابل في مصدر بياناتك. أي شيء آخر يُعاد عبر `yield` يقطع الدفق بالخطأ `CHO_WEB_INVALID_EVENT`.

## الرفض قبل بدء الدفق {#refuse-before-the-stream-starts}

كل ما يعمل قبل المعالج يعمل كما في أي مسار: البرمجيات الوسيطة (middleware) و`@Args` و[`validate()`](/ar/web/validation) تجيب عن الطلب الذي ترفضه بالحالة `401` أو `400`.

جسم التابع `async *` مختلف. يبدأ عند التكرار، بعد أن يكون chō قد أرسل `200`، فلا يستطيع أن يجيب بحالة أخرى. المعالج الذي يجب أن يتمكن من الرفض تابع عادي مزيَّن بـ `@Sse` يعيد إما `Response` أو كائنًا قابلًا للتكرار غير المتزامن، كما يفعل `events`:

```console
$ curl -i http://127.0.0.1:3000/imports/9/events
HTTP/1.1 404 Not Found
Content-Type: text/plain;charset=UTF-8

No such import
$ curl -N http://127.0.0.1:3000/imports/7/events
event: progress
id: 1
data: {"rows":25}

event: complete
id: 2
data: {"rows":50}

```

أي إخفاق أثناء التكرار ينهي الدفق. لا يُستدعى أي `@Catch` ولا أي `onError`، لأن الاستجابة قد بدأت: التقط الخطأ داخل المولّد لتسجيله، أو لإرسال حدث عبر `yield` يُعلم العميل. يبلّغ chō عن الدفق المقطوع في سياق التنقيح `cho:web`. [حوّل إخفاقات المسار إلى استجابات HTTP](/ar/web/error-handling)

## التعامل مع الاتصالات الطويلة الأمد {#handle-long-lived-connections}

يقبل `@Sse(route, options)` خيارين:

| الخيار | القيمة الافتراضية | الاستخدام |
| --- | --- | --- |
| `method` | `"GET"` | طريقة HTTP: `GET` أو `POST` أو `PUT` أو `PATCH` أو `DELETE`. `EventSource` يرسل `GET` فقط؛ والدفق الذي يجيب عن طلب له جسم يُقرأ باستخدام `fetch` |
| `keepAlive` | لا شيء | يرسل سطر تعليق عندما يمرّ هذا العدد من الميلي ثانية دون إرسال شيء، كي لا يغلق الوكيل اتصالًا خاملًا. يتجاهله العملاء |

يستخدم `watch` في المثال الخيارين معًا. يقرأ جسمًا بصيغة JSON، ويرسل حدثًا واحدًا، ثم ينتظر حتى يغادر العميل. أوقف curl بالضغط على Ctrl+C بعد بضع ثوانٍ:

```console
$ curl -N -d '{"shelf":"B7"}' http://127.0.0.1:3000/imports/watch
event: watching
data: B7

:

:

^C
```

كل سطر `:` هو تعليق لإبقاء الاتصال حيًّا، بمعدل واحد في الثانية هنا؛ والقيمة `15000` معتادة في بيئة الإنتاج. عندما يتوقف curl، تطبع طرفية الخادم:

```text
stopped watching B7
```

عندما ينقطع اتصال العميل، ينهي chō التكرار، فيُنفَّذ `finally` في المولّد، ويُلغي الخادم `ctx.req.signal`. التابع `async *` الذي ينتظر لا ينتهي إلا حين يُحسم ما ينتظره، فاربط فترات الانتظار الطويلة بالإشارة، كما يفعل `watch`، وحرّر الاشتراكات في `finally`. في Deno، تجعل القراءة الأولى لـ `request.signal` بيئة التشغيل تطبع إشعارًا لمرة واحدة عن سلوك الإلغاء القديم فيها؛ هذا إشعار من Deno وليس خطأ.

حقيقتان أخريان عن الدفق المفتوح:

- **البرمجية الوسيطة ترى الاستجابة عند فتح الدفق، لا عند انتهائه.** بعد `await next()` تستطيع إضافة ترويسات، وما تقيسه هو الزمن حتى البايت الأول. يجب ألا تقرأ الجسم، لأن ذلك ينتظر نهاية الدفق. البرمجيتان الوسيطتان `etag` و`compress` في `@chojs/vendor-cho` تمرّران دفق الأحداث كما هو.
- **الدفق المفتوح طلب قيد التنفيذ.** ينتظره `server.close()`، وإلى الأبد إذا لم تكن للدفق نهاية. أعطِ `serve` قيمة `closeTimeout`. [تصريف طلبات HTTP قبل تحرير الموارد](/ar/recipes/shutdown)

لدفوق البايتات الخام، انظر [بثّ الاستجابة مع توفّر السجلات](/ar/recipes/streaming).

## اختبار أحداث منفردة {#test-individual-events}

لأن الدفق `progress` ينتهي، يستطيع الاختبار قراءة جسمه كاملًا. أما الدفق الذي يبقى مفتوحًا، فاقرأ منه الأحداث قيد الاختبار فقط ثم ألغِ القارئ؛ فاستدعاء `response.text()` على دفق كهذا ينتظر إلى الأبد. احفظ هذا في ملف باسم `sse_test.ts` بجانب `sse.ts`.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./sse.ts";

test("the import stream sends two events and ends", async () => {
  const app = await createApp();
  try {
    const response = await app.handler(new Request("http://library/imports/progress"));
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^text\/event-stream/);
    const frames = (await response.text()).trimEnd().split("\n\n");
    assert.equal(frames.length, 2);
    assert.ok(frames[0]?.includes("event: progress\n"));
    assert.ok(frames[1]?.includes('data: {"rows":50}'));
  } finally {
    await app.close();
  }
});

test("an open stream is read one event at a time", async () => {
  const app = await createApp();
  const client = new AbortController();
  const response = await app.handler(new Request("http://library/imports/watch", {
    method: "POST",
    body: JSON.stringify({ shelf: "B7" }),
    signal: client.signal,
  }));
  const reader = response.body!.getReader();
  try {
    const { value } = await reader.read();
    assert.equal(new TextDecoder().decode(value), "event: watching\ndata: B7\n\n");
  } finally {
    client.abort(); // the client goes away: the handler's wait ends
    await reader.cancel();
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test sse_test.ts
```

```sh [Node.js]
npx tsx --test sse_test.ts
```

```sh [Bun]
bun test sse_test.ts
```

:::

كل مشغّل اختبارات يبلّغ عن اختبارين ناجحين، ويطبع سطر المعالج `stopped watching B7`. في Deno:

```text
running 2 tests from ./sse_test.ts
the import stream sends two events and ends ... ok (11ms)
an open stream is read one event at a time ...
------- output -------
stopped watching B7
----- output end -----
an open stream is read one event at a time ... ok (1ms)

ok | 2 passed | 0 failed (13ms)
```

في الذاكرة لا شيء يُلغي إشارة الطلب، لذلك يمرّر الاختبار الثاني `AbortSignal` خاصًّا به ويُلغيه، كما يفعل الخادم عندما ينقطع اتصال العميل. عند استخدام Fastify، اختبر الدفق المفتوح على مستمعه الأصلي: `app.handler` يمرّ عبر آلية الحقن في Fastify، وهي تجمع الاستجابة كاملة. [تخديم مسارات chō عبر Fastify](/ar/adapters/fastify)
