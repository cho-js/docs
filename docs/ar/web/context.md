---
description: "ما يحمله ChoWebContext (req وurl وparams وstate وnative)، وكيف تمرّر برمجية وسيطة قيمة خاصة بالطلب إلى معالج."
---

# اقرأ سياق الطلب

المعالج الذي بلا [`@Args`](/api/web#symbol-Args) يتلقى [`ChoWebContext`](/api/web#symbol-ChoWebContext) واحدًا. السياق نفسه يمرّ عبر البرمجية الوسيطة (middleware) للمسار، والمعالج، ومعالج أخطائه. استخدمه حين يعتمد القرار على عدة أجزاء من الطلب، واستخدم [وسيط معالج](/ar/web/arguments) حين يكفي حقل واحد مسمّى.

| العضو | ما يمكنك قراءته أو تخزينه |
| --- | --- |
| `req` | `Request` القياسي، بما فيه طريقته وترويساته وجسمه وإشارة الإلغاء |
| `url` | `URL` يُبنى عند أول وصول إليه |
| `params` | سلاسل نصية مفكوكة الترميز التقطها مسار العنوان المطابَق |
| `state` | `Map<PropertyKey, unknown>` جديدة للقيم الخاصة بالطلب |
| `native` | سياق مكتبة HTTP التي تحت الموجّه (`Context` في Hono، والطلب والاستجابة في Fastify)، أو `undefined` مع الموجّه المضمّن |

## اقرأ عدة أجزاء من الطلب، ومرّر قيمة من برمجية وسيطة {#read-several-parts-of-a-request-and-pass-a-value-from-middleware}

المثال ملف كامل. يحتاج فقط إلى مشروع فيه `@chojs/web`، مثل مشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا يغيّر ملف `app.ts` فيه. احفظه باسم `context.ts`.

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, Controller, Get, Middlewares, Module,
} from "@chojs/web";

const CORRELATION_ID = Symbol("correlation id");

const correlate: ChoWebMiddlewareFn = async (ctx, next) => {
  ctx.state.set(CORRELATION_ID, ctx.req.headers.get("x-correlation-id") ?? crypto.randomUUID());
  return await next();
};

@Middlewares(correlate)
@Controller()
class Diagnostics {
  @Get("search")
  search(ctx: ChoWebContext) {
    return {
      terms: ctx.url.searchParams.getAll("q"),
      language: ctx.req.headers.get("accept-language") ?? "en",
    };
  }

  @Get("trace/:step")
  async trace(ctx: ChoWebContext) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { step: ctx.params.step, correlationId: ctx.state.get(CORRELATION_ID) };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const app = await ChoWeb.create(Library);
const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers })).then((r) => r.text());

console.log(await get("/search?q=sea&q=travel"));
const both = await Promise.all([
  get("/trace/one", { "x-correlation-id": "desk-1" }),
  get("/trace/two", { "x-correlation-id": "desk-2" }),
]);
console.log(both.join("\n"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env context.ts
```

```sh [Node.js]
npx tsx context.ts
```

```sh [Bun]
bun run context.ts
```

:::

```text
{"terms":["sea","travel"],"language":"en"}
{"step":"one","correlationId":"desk-1"}
{"step":"two","correlationId":"desk-2"}
```

في `GET /search?q=sea&q=travel`، يحتوي `terms` على القيمتين بالترتيب: يقرأ `search` عنوان URL وترويسة من السياق الواحد.

تنسخ البرمجية الوسيطة `correlate` الترويسة `x-correlation-id` إلى `ctx.state`، ويقرؤها `trace` بعد الانتظار. يعمل طلبا `trace` في الوقت نفسه، ويرى كل منهما معرّفه، لأن كل طلب يحصل على خريطة `state` جديدة. حقل على المتحكّم لن ينفع: المتحكّم يُنشأ مرة واحدة، فحقوله مشتركة بين الطلبات المتزامنة.

استخدام symbol مفتاحًا يمنع البرمجيات الوسيطة المكتوبة باستقلال من الكتابة فوق المدخل نفسه. البرمجية الوسيطة [`requestId`](/ar/adapters/middlewares#requestid) من `@chojs/vendor-cho` تفعل ذلك لمعرّف الطلب، وتعيد إرساله في الاستجابة.

## اقرأ الجسم مرة واحدة {#read-a-body-once}

يتبع `ctx.req` قواعد Fetch لاستهلاك الجسم. بعد أن تستهلك برمجية وسيطة `req.text()`، لا يستطيع المعالج أن يقرأ `req.json()` من ذلك الطلب باستقلال. اختر قارئًا واحدًا ومرّر نتيجته عبر `state`، أو استخدم [وسائط الجسم](/ar/web/arguments) المخزَّنة مؤقتًا في chō.
