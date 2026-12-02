---
description: "رقِّ طلبًا إلى WebSocket باستخدام @Ws، وعالج أحداثه باستخدام @WsOpen و@WsMessage و@WsClose، وقدّمه واختبره دون اتصال."
---

# إضافة نقطة نهاية WebSocket

استخدم WebSocket عندما يحتاج العميل إلى إرسال رسائل واستقبال أحداث عبر اتصال واحد طويل الأمد. لتغذية باتجاه واحد يستهلكها المتصفح باستخدام `EventSource`، استخدم [أحداث الخادم المرسلة](/ar/web/sse).

تستخدم هذه الصفحة أربعة ملفات خاصة بها: `rooms.ts` و`rooms-main.ts` و`rooms-client.ts` و`rooms_test.ts`. لا تحتاج إلا إلى مشروع فيه `@chojs/web`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا تغيّر ملفيه `app.ts` و`main.ts`.

## تعريف غرفة وأحداث اتصالها {#declare-a-room-and-its-connection-events}

احفظ هذا في ملف باسم `rooms.ts`. تختار المصافحة غرفة. بعد الاتصال، يستقبل العميل اسم الغرفة ويستطيع إرسال رسائل نصية أو ثنائية إلى معالج الصدى.

```ts
import {
  Args, ChoWeb, type ChoWebSocket, Controller, HttpError, Module, Param,
  Ws, WsClose, WsMessage, WsOpen,
} from "@chojs/web";

const rooms = new Set(["catalog", "archive"]);

@Controller({ route: "rooms" })
class Rooms {
  @Ws(":room")
  @Args(Param("room"))
  join(room: string) {
    if (!rooms.has(room)) throw new HttpError(404, "No such room"); // refused: no socket
    return { joined: room }; // the first message on the socket
  }

  @WsOpen()
  opened(socket: ChoWebSocket) { console.log("Joined", socket.ctx.params.room); }

  @WsMessage()
  echo(data: string | Uint8Array) { return data; }

  @WsClose()
  left(code: number, reason: string, socket: ChoWebSocket) {
    console.log("Left", socket.ctx.params.room, code, reason);
  }
}

@Module({ controllers: [Rooms] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

| المزخرف (decorator) | التابع | ما يستقبله |
| --- | --- | --- |
| `@Ws(route?)` | يعالج الطلب الذي يُرقّى، مرة واحدة لكل اتصال | كأي معالج: السياق، أو ما تحدده `@Args` |
| `@WsOpen()` | يُنفَّذ عندما يُفتح المقبس | `socket` |
| `@WsMessage()` | يعالج كل رسالة | `data`، `socket` |
| `@WsClose()` | يُنفَّذ مرة واحدة عندما يُغلق المقبس، من أي من الطرفين | `code`، `reason`، `socket` |

يستطيع كل متحكّم أن يعرّف تابع ترقية واحدًا ومعالجًا واحدًا على الأكثر لكل حدث؛ والمقبس الثاني يوضع في متحكّم خاص به. نسخة المتحكّم مشتركة بين الاتصالات. احفظ القيم الخاصة بالاتصال في `socket.ctx.state` أو في مخزن مفتاحه المقبس. يحتفظ السياق بعنوان URL الأصلي والمعاملات والترويسات.

## التقديم والاتصال {#serve-it-and-connect}

مرّر التطبيق نفسه إلى `serve`، لا `app.handler`: في Node.js وBun يحتاج المستمع إلى `app.upgrade` لإتمام الترقية. احفظ هذا في ملف باسم `rooms-main.ts` بجانب `rooms.ts`.

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./rooms.ts";

const app = await createApp();
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env rooms-main.ts
```

```sh [Node.js]
npx tsx rooms-main.ts
```

```sh [Bun]
bun run rooms-main.ts
```

:::

في Deno وNode.js وBun عميل `WebSocket` مدمج، لذلك يستطيع سكربت أن يقوم مقام المتصفح. احفظ هذا في ملف باسم `rooms-client.ts`؛ الأسطر نفسها تعمل في صفحة متصفح.

```ts
const ws = new WebSocket("ws://127.0.0.1:3000/rooms/catalog");
ws.onmessage = ({ data }) => {
  console.log("received", data);
  if (data === "hello") ws.close(1000, "Finished");
};
ws.onopen = () => ws.send("hello");
ws.onclose = ({ code, reason }) => console.log("closed", code, reason);
```

::: code-group

```sh [Deno]
deno run --allow-net rooms-client.ts
```

```sh [Node.js]
npx tsx rooms-client.ts
```

```sh [Bun]
bun run rooms-client.ts
```

:::

يطبع العميل:

```text
received {"joined":"catalog"}
received hello
closed 1000 Finished
```

وتطبع طرفية الخادم:

```text
Joined catalog
Left catalog 1000 Finished
```

تمرّ الترقية عبر سلسلة المعالجة العادية لمسار GET: البرمجيات الوسيطة (middleware) لوحدة الميزة وللمتحكّم ولتابع `@Ws` تُنفَّذ قبلها، ولها `@Args` و`validate()` و`@Catch`. استخدمها لتقرير من يحق له الانضمام. أعد استجابة Fetch أو ارمِ `HttpError` لرفض المصافحة، كما يفعل `join` مع غرفة غير معروفة. طلب GET عادي، بلا ترويسة `Upgrade: websocket`، يستقبل الحالة 426:

```console
$ curl -i http://127.0.0.1:3000/rooms/catalog
HTTP/1.1 426 Upgrade Required
```

لا يطبّق المتصفح CORS على WebSocket: أي صفحة تستطيع أن تفتح اتصالًا بتطبيقك، مع ملفات تعريف الارتباط (cookies) الخاصة بالمستخدم. لنقطة نهاية تعتمد المصادقة بملفات تعريف الارتباط، افحص ترويسة `Origin` في الطلب داخل برمجية وسيطة لتابع `@Ws`.

**توابع الأحداث ليس لها طلب.** وضع `@Middlewares` أو `@Catch` أو `@Args` أو `@Doc` على تابع `@WsOpen` أو `@WsMessage` أو `@WsClose` يوقف `ChoWeb.create` بالخطأ `CHO_WEB_INVALID_SOCKET`. ضعها على تابع `@Ws`. الرمز نفسه يبلّغ عن وجود تابعين لحدث واحد، وعن توابع أحداث في متحكّم ليس فيه تابع `@Ws`.

## الإرسال والإغلاق والتنظيف {#send-close-and-clean-up}

يستطيع التابع أن يعيد نصًّا أو بايتات أو قيمة قابلة للتحويل إلى JSON، وما يعيده يُرسل على المقبس. إعادة لا شيء لا ترسل شيئًا. ما يعيده `@Ws` هو الرسالة الأولى، وتُرسل قبل تنفيذ `@WsOpen`. استدعِ `socket.send(data)` للإرسال بمعزل عن رسالة واردة. يبلّغ `socket.open` عن حالة الاتصال، ويبدأ `socket.close(1000, "Finished")` إغلاقًا منظّمًا؛ السبب الذي يتجاوز 123 بايتًا بترميز UTF-8 يُقصّ إلى هذا الطول، وهو ما يتسع له إطار الإغلاق. يعالج الاتصال أحداثه بالترتيب، بما فيها المعالجات غير المتزامنة.

يُنفَّذ `@WsClose` مرة واحدة لكل مقبس فُتح، أيًّا كان من أغلقه. استخدمه لإزالة الاشتراكات أو عضوية الغرف.

| من أغلق | `code`، `reason` |
| --- | --- |
| العميل | ما قدّمه؛ `1005` إذا لم يقدّم رمزًا |
| التطبيق، باستخدام `socket.close()` | ما قدّمه؛ `1000` وبلا سبب افتراضيًّا |
| تابع حدث رمى خطأ | `1011`، `Internal Error` |
| `app.close()`، أو `close()` الخاص بـ `serve` | `1001`، `Going Away` |
| انقطع الاتصال | `1006` |
| رسالة تتجاوز `maxPayload`، في Node.js وBun | `1009` |

خطأ تابع الحدث لا يمرّ بصمت أبدًا: يُسجَّل في سياق التنقيح `cho:web` عندما يكون مفعّلًا، وباستخدام `console.error` في غير ذلك. إيقاف التطبيق يغلق الاتصالات قبل تحرير المزوّدات.

## اختبار مقبس دون اتصال {#test-a-socket-without-a-connection}

ينفّذ `app.upgrade(request)` المسار لطلب يطلب ترقية. يُحسم بالترقية التي قبلها المسار، أو بالـ `Response` التي ترفضها. يأخذ `upgrade.accept` اتصالًا، وهو هنا اتصال يسجّل ما يُرسل، ويعيد ما تُسلَّم إليه الرسائل والإغلاق. احفظ هذا في ملف باسم `rooms_test.ts` بجانب `rooms.ts`.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./rooms.ts";

const upgradeRequest = (room: string) =>
  new Request("http://library/rooms/" + room, { headers: { upgrade: "websocket" } });

test("a room greets, echoes and closes", async () => {
  const app = await createApp();
  try {
    const upgrade = await app.upgrade(upgradeRequest("catalog"));
    assert.ok(!(upgrade instanceof Response)); // the route accepted

    const sent: unknown[] = [];
    const events = upgrade.accept({
      send: (data) => void sent.push(data),
      close() {},
      native: undefined,
    });
    events.message("hello");
    events.closed(1000, "Finished");
    assert.deepEqual(sent, ['{"joined":"catalog"}', "hello"]);
  } finally {
    await app.close();
  }
});

test("an unknown room refuses the upgrade", async () => {
  const app = await createApp();
  try {
    const refused = await app.upgrade(upgradeRequest("cellar"));
    assert.ok(refused instanceof Response);
    assert.equal(refused.status, 404);
    assert.deepEqual(await refused.json(), { error: "No such room" });
  } finally {
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test rooms_test.ts
```

```sh [Node.js]
npx tsx --test rooms_test.ts
```

```sh [Bun]
bun test rooms_test.ts
```

:::

كل مشغّل اختبارات يبلّغ عن اختبارين ناجحين، ويطبع سطرَي المتحكّم `Joined catalog` و`Left catalog 1000 Finished`.

## اختيار المضيف {#choose-the-host}

| المضيف | نقطة الدخول |
| --- | --- |
| Deno | `serve(app)` أو `Deno.serve(app.handler)` |
| Node.js | `serve(app)` أو أرفق `nodeUpgrade(app)` بحدث `upgrade` لخادم HTTP موجود |
| Bun | `serve(app)` أو `Bun.serve({ ...bunOptions(app) })` |
| Cloudflare Workers | صدّر `{ fetch: app.handler }`. بيئة التشغيل توفّر زوج المقابس |

`serve(app.handler)`، بالمعالج وحده، لا يرقّي شيئًا في Node.js وBun: عندها يستقبل عميل WebSocket الحالة `426`.

الموجّه المدمج وHono يدعمان هذه المسارات. رابط (linker) Fastify يرفض مسار المقبس عند بدء التشغيل بالخطأ `CHO_FASTIFY_NO_SOCKET`. في Node.js وBun، القيمة الافتراضية لـ `maxPayload` هي 1 MiB. خادم Node.js يطبّق البروتوكول دون ضغط الرسائل ودون التفاوض على البروتوكولات الفرعية. تغطية Workers تنطبق على معالجات fetch العادية في Worker؛ أما إسبات Durable Object فخارج المصفوفة. توليد OpenAPI يتجاهل مصافحات WebSocket. [التوافق مع بيئات التشغيل](/ar/reference/compatibility) · [`@chojs/web/serve`](/api/web-serve) · [مثال محادثة كامل](https://github.com/cho-js/cho/blob/main/examples/ws-chat.ts)
