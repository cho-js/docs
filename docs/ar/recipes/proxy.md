---
description: "مرّر طلب GET من مسار chō إلى أصل خدمة مصدر (upstream) ثابت باستخدام fetch، وانقل الحالة والجسم، وأجب بـ 502 عندما تخفق الخدمة المصدر."
---

# مرّر بحثًا في الفهرس إلى خدمة مصدر

يستطيع متحكّم HTTP أن يتيح عملية واحدة من خدمة أخرى. التابع أدناه يمرّر طلب GET إلى أصل ثابت لخدمة مصدر (upstream)، ويبثّ جسم الاستجابة ويحافظ على حالة الخدمة المصدر.

المثال ملف كامل له وحدته ومستمعه. يحتاج فقط إلى مشروع فيه `@chojs/web`، كمشروع [تقديم كتاب بصيغة JSON](/ar/web/quick-start)، ولا يستخدم الملف `app.ts` من ذلك المشروع. احفظه باسم `proxy.ts`. في تطبيق الفهرس الخاص بالدروس، هذا المتحكّم **يحلّ محلّ** `Books`: كلاهما يعرّف `GET books/:id`، ومعالجان للطريقة والمسار نفسيهما يوقفان التطبيق بالرمز `CHO_WEB_DUPLICATE_ROUTE`.

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, env, Get, Module, Param,
} from "@chojs/web";
import { serve } from "@chojs/web/serve";

const catalogOrigin = env("CATALOG_ORIGIN") ?? "https://catalog.example";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  async find(id: string, ctx: ChoWebContext) {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) {
      return new Response("Invalid book ID", { status: 400 });
    }
    const target = new URL("/v1/books/" + id, catalogOrigin);
    const edition = ctx.url.searchParams.get("edition");
    if (edition !== null) target.searchParams.set("edition", edition);
    let upstream: Response;
    try {
      upstream = await fetch(target, {
        headers: { accept: "application/json" },
        signal: ctx.req.signal,
        redirect: "error",
      });
    } catch (error) {
      if (ctx.req.signal.aborted) throw error;
      return new Response("Catalog unavailable", { status: 502 });
    }
    const headers = new Headers();
    const type = upstream.headers.get("content-type");
    if (type) headers.set("content-type", type);
    return new Response(upstream.body, { status: upstream.status, headers });
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Proxy on http://127.0.0.1:" + server.port + " -> " + catalogOrigin);
```

يأتي الأصل من متغيّر البيئة `CATALOG_ORIGIN`، ويُقرأ مرة واحدة بـ `env` عند تحميل الملف. المسار وحده يُبنى من الطلب، ومن معرّف اجتاز النمط فقط.

## بديل عن الخدمة المصدر {#a-stand-in-for-the-upstream}

لتجربة الوكيل (proxy) بلا خدمة حقيقية، احفظ هذا الملف الثاني باسم `upstream.ts`. يجيب عن `/v1/books/42` ويجيب بـ `404` لأي معرّف آخر، على المنفذ `3001`.

```ts
import { Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Controller({ route: "v1/books" })
class Records {
  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    console.log("upstream received", ctx.url.pathname + ctx.url.search);
    return id === "42"
      ? { id, title: "The Odyssey", edition: ctx.url.searchParams.get("edition") }
      : Response.json({ error: "No such record" }, { status: 404 });
  }
}

@Module({ controllers: [Records] })
class CatalogService {}

const app = await ChoWeb.create(CatalogService);
await serve(app, { hostname: "127.0.0.1", port: 3001 });
console.log("Catalog service on http://127.0.0.1:3001");
```

شغّله في طرفية:

::: code-group

```sh [Deno]
deno run --allow-net --allow-env upstream.ts
```

```sh [Node.js]
npx tsx upstream.ts
```

```sh [Bun]
bun run upstream.ts
```

:::

وشغّل الوكيل في طرفية ثانية، موجَّهًا إليه:

::: code-group

```sh [Deno]
CATALOG_ORIGIN=http://127.0.0.1:3001 deno run --allow-net --allow-env proxy.ts
```

```sh [Node.js]
CATALOG_ORIGIN=http://127.0.0.1:3001 npx tsx proxy.ts
```

```sh [Bun]
CATALOG_ORIGIN=http://127.0.0.1:3001 bun run proxy.ts
```

:::

```text
Proxy on http://127.0.0.1:3000 -> http://127.0.0.1:3001
```

## تحقق من الحدّ {#check-the-boundary}

في طرفية ثالثة:

```console
$ curl 'http://127.0.0.1:3000/books/42?edition=second&debug=1'
{"id":"42","title":"The Odyssey","edition":"second"}
$ curl -i http://127.0.0.1:3000/books/7
HTTP/1.1 404 Not Found
…
{"error":"No such record"}
$ curl http://127.0.0.1:3000/books/a.b
Invalid book ID
```

طرفية الخدمة المصدر تعرض ما طُلب منها:

```text
upstream received /v1/books/42?edition=second
upstream received /v1/books/7
```

- **لا يُمرَّر إلا حقل الاستعلام المختار.** `debug=1` لم يصل إلى الخدمة المصدر، ولا ترويسات العميل: الوكيل يرسل ترويسة `Accept` خاصة به. إذا كانت الخدمة المصدر تتوقع بيانات اعتماد خدمة، فاقرأها من الإعدادات في مزوّد وأضفها هنا.
- **حالة الخدمة المصدر وجسمها يمرّان كما هما.** `404` أعلاه صادرة عن الخدمة المصدر.
- **المعرّف المرفوض لا يغادر العملية أبدًا.** `a.b` أُجيب عنه بـ `400` وليس في سجل الخدمة المصدر.
- **الجسم يمرّ بصورة دفق (stream).** الوكيل يملك الترويسات الصادرة. إغفال `Content-Length` و`Content-Encoding` الخاصتين بالخدمة المصدر يجنّب وصف تمثيل ربما فكّ `fetch` ترميزه من قبل.

أوقف الآن الخدمة المصدر بـ Ctrl+C واطلب من جديد:

```console
$ curl -i http://127.0.0.1:3000/books/42
HTTP/1.1 502 Bad Gateway
…
Catalog unavailable
```

إخفاق الاتصال أو إعادة توجيه غير متوقعة (`redirect: "error"`) يصبح `502`.

## الإلغاء والمسارات الأكبر {#cancellation-and-larger-routes}

`signal: ctx.req.signal` يربط الطلب الصادر بالطلب الوارد: عندما ينقطع اتصال المستدعي أثناء بحث بطيء، يُلغى `fetch` وتستطيع الخدمة المصدر أن تتوقف أيضًا. في تلك الحالة تعيد كتلة `catch` رمي الخطأ، لأنه لم يبقَ أحد يُجاب.

في مسار يقبل جسم طلب أيضًا، قرّر ما أنواع الوسائط والطرق وحدّ الحجم التي يدعمها قبل تمرير الدفق. [اربط بيانات الطلب بوسائط التابع](/ar/web/arguments) · [البرمجيات الوسيطة المدمجة (`@chojs/vendor-cho`)](/ar/adapters/middlewares)
