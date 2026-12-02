---
description: "اكتب رابطًا (linker) يسجّل المسارات المصرَّفة لتطبيق ويب chō على موجّه خاص بك، باستدعاء route.handle عند كل تطابق."
---

# تنفيذ رابط HTTP

**الرابط (linker)** يسجّل المسارات المصرَّفة لتطبيق chō على موجّه؛ وهو ما يأخذه الخيار `linker` في `ChoWeb.create`. لتخديم مسارات chō من موجّه ليس له محوّل، اكتب رابطًا. لا يقوم الرابط بأي توصيل داخلي: كل مسار يستلمه جاهز للاستدعاء. `route.handle` ينشئ سياق الطلب، ويشغّل البرمجيات الوسيطة (middleware)، ويحلّ الوسائط، ويستدعي المتحكّم ويحوّل النتيجة. شيفرتك تطابق الطلب مع مسار وتمرّر معاملات المسار فقط.

## العقد {#the-contract}

الأنواع تأتي من `@chojs/web/linker`.

| عضو `Route` | ما يحمله |
| --- | --- |
| `method` | طريقة HTTP بأحرف كبيرة: `"GET"` |
| `path` | مسار URL الكامل، متضمّنًا بادئة التطبيق، مع معاملات بصيغة `:name`: `"/api/books/:id"` |
| `name` | موضع التصريح بالمسار، للسجلات: `"Books.find"` |
| `handle(req, params?, native?, state?)` | يجيب عن طلب مطابق بـ `Promise<Response>` |
| `socket` | `true` لمسار `@Ws`؛ وغائب في غير ذلك |

لـ `Linker<T>` دالة واحدة، `link(routes)`، تستلم المسارات بترتيب التصريح وتعيد `Linked<T>`:

| عضو `Linked<T>` | ما هو |
| --- | --- |
| `instance` | كائن موجّهك نفسه. يتيحه التطبيق باسم `app.linked.instance` |
| `handler` | دالة `(req: Request) => Promise<Response>`. تصبح `app.handler` |
| `mount(route)` | يسجّل مسارًا إضافيًا بعد `link`. وهو ما يستدعيه `app.mount`، ومعه `openApi` و`devRoutes` |

## وصل موجّه {#connect-a-router}

الموجّه أدناه مكتوب يدويًا، لكي يظهر كل استدعاء في العقد: قائمة مسارات تُقارَن مقطعًا بمقطع. مع مكتبة HTTP موجودة، يصبح `add` استدعاء التسجيل فيها و`fetch` معالج الطلبات فيها. احفظه باسم `table-linker.ts`.

```ts
import type { Linked, Linker, Route } from "@chojs/web/linker";

/** What handlers of an application on this router see as `ctx.native`. */
export type TableNative = { readonly matched: string };

/** A router written by hand: a list of routes, compared segment by segment. */
export class TableRouter {
  readonly #routes: Route[] = [];

  add(route: Route): void {
    this.#routes.push(route);
  }

  #find(method: string, pathname: string) {
    const actual = pathname.split("/");
    for (const route of this.#routes) {
      const expected = route.path.split("/");
      if (route.method !== method || expected.length !== actual.length) continue;
      const params: Record<string, string> = {};
      const matches = expected.every((segment, index) => {
        if (!segment.startsWith(":")) return segment === actual[index];
        if (actual[index] === "") return false;
        params[segment.slice(1)] = decodeURIComponent(actual[index]!);
        return true;
      });
      if (matches) return { route, params };
    }
    return undefined;
  }

  readonly fetch = async (req: Request): Promise<Response> => {
    const { pathname } = new URL(req.url);
    let found;
    try {
      // This router's choice: HEAD is answered by the GET route.
      found = this.#find(req.method, pathname) ??
        (req.method === "HEAD" ? this.#find("GET", pathname) : undefined);
    } catch {
      return new Response("Bad Request", { status: 400 }); // decodeURIComponent threw
    }
    if (!found) return new Response("Not Found", { status: 404 });

    const native: TableNative = { matched: found.route.name };
    const state = new Map<PropertyKey, unknown>([["router", "table"]]);
    try {
      // The contract: the same Request, the decoded parameters, and optionally
      // this router's own context and the state of the request.
      const response = await found.route.handle(req, found.params, native, state);
      return req.method === "HEAD" ? new Response(null, response) : response;
    } catch (error) {
      // The route rejected: it failed and no error handler answered.
      console.error(found.route.name, "failed:", (error as Error).message);
      return new Response("Internal Server Error", { status: 500 });
    }
  };
}

export class TableLinker implements Linker<TableRouter> {
  link(routes: readonly Route[]): Linked<TableRouter> {
    const instance = new TableRouter();
    const mount = (route: Route) => instance.add(route);
    routes.forEach(mount); // the declared routes, in declaration order
    return { instance, handler: instance.fetch, mount }; // mount: for app.mount, later
  }
}
```

الوسائط الأربعة لـ `route.handle`:

1. **`req`**: كائن `Request` الذي أُعطي للموجّه، الكائن نفسه لا نسخة منه.
2. **`params`**: معاملات المسار للتطابق، وقد فُكّ ترميزها. يقرؤها `Param("id")`.
3. **`native`**، اختياري: سياق الطلب الخاص بالموجّه. تراه المعالجات باسم `ctx.native`.
4. **`state`**، اختياري: `Map` خاص بالطلب، حين يكون شيء قد عمل قبل المسار ولديه قيم يمرّرها. تراه المعالجات باسم `ctx.state`. من دونه يبدأ المسار بـ `Map` فارغ.

`handle` يُنجَز بالاستجابة، حتى في حالة `HttpError`: فالمسار يجيب عنه بنفسه. ولا **يُرفَض** إلا حين يفشل المسار ولا يجيب أي معالج أخطاء. عندها يقرّر الموجّه ما يرسله؛ والروابط الجاهزة ترسل `500`.

## التشغيل {#run-it}

احفظ هذا باسم `table-check.ts` بجوار `table-linker.ts`. يحتاج الملفان إلى `@chojs/web` فقط.

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param,
} from "@chojs/web";
import { TableLinker, type TableNative } from "./table-linker.ts";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }

  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    const native = ctx.native as TableNative;
    return { id, matched: native.matched, router: ctx.state.get("router") };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api", linker: new TableLinker() });
app.mount("GET", "health", () => ({ status: "ok" })); // goes through Linked.mount

const send = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  console.log(method, path, "->", response.status, await response.text());
};
await send("GET", "/api/books/featured");
await send("GET", "/api/books/First%20Edition");
await send("GET", "/api/books/%");
await send("HEAD", "/api/books/42");
await send("GET", "/api/shelves");
await send("GET", "/api/books/broken");
await send("GET", "/health");
console.log(app.routes.map((route) => route.method + " " + route.path).join(", "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env table-check.ts
```

```sh [Node.js]
npx tsx table-check.ts
```

```sh [Bun]
bun run table-check.ts
```

:::

```text
GET /api/books/featured -> 200 ["42"]
GET /api/books/First%20Edition -> 200 {"id":"First Edition","matched":"Books.find","router":"table"}
GET /api/books/% -> 400 Bad Request
HEAD /api/books/42 -> 200 
GET /api/shelves -> 404 Not Found
Books.broken failed: shelf index is corrupt
GET /api/books/broken -> 500 Internal Server Error
GET /health -> 200 {"status":"ok"}
GET /api/books/featured, GET /api/books/broken, GET /api/books/:id, GET /health
```

هذه الطلبات السبعة هي الفحوص التي ينبغي أن يجتازها أي رابط جديد: مسار حرفي مصرَّح به قبل مسار شقيق ذي معامل، ومعامل مرمَّز مئويًا، ومعامل مشوَّه، و`HEAD`، ومسار URL غير معروف، ودالة ترمي خطأ بلا معالج أخطاء، ومسار سُجّل متأخرًا عبر `mount`. قرأ المعالج `ctx.native` و`ctx.state` كما زوّده بهما الموجّه. أضف مسارًا للدفق (stream) حين يَعِد الموجّه بدعم الدفق.

## ما يقرّره الموجّه {#what-the-router-decides}

يترك chō هذه الأمور للموجّه، والروابط الثلاثة الجاهزة تختلف في بعضها. اذكر اختياراتك حيث سيقرؤها مستخدمو الرابط. تجد إجابات الروابط الجاهزة في [اختيار محوّل HTTP](/ar/adapters/).

- **أي مسار يفوز** حين يتطابق مسار حرفي ومسار ذو معامل معًا. `TableRouter` يأخذ المصرَّح به أولًا.
- **`HEAD` من دون مسار `@Head`.** الروابط الجاهزة تدع مسار `@Get` يجيب، من دون الجسم.
- **إجابة عدم التطابق**، وإجابة معامل مسار يتعذّر فكّ ترميزه.
- **ما يؤول إليه `handle` المرفوض**، وأين يُسجَّل.
- **صيغة المعاملات.** حين يكتب الموجّه المعاملات بصيغة مختلفة، حوّل مقاطع `:name` الخاصة بـ chō أثناء التسجيل.
- **متى يتوقف `mount` عن العمل.** يجب أن يسجّل `mount` المسار تمامًا كما يفعل `link`: إجابة `HEAD` نفسها، و`ctx.native` نفسه، ويُطابَق بعد المسارات الموجودة. وهو متزامن. إذا لم يعد الموجّه قادرًا على قبول مسار، لأن خادمه جاهز أو لأنه أجاب عن طلب، فارمِ خطأ من `mount`، لكي يبقى `app.routes` دقيقًا.

## المسارات التي تُرقّى إلى WebSocket {#routes-that-upgrade-to-a-websocket}

مسار `@Ws` يصل مع `socket: true`. سجّله كأي مسار `GET`. chō هو من يجري الترقية، في `app.handler` أو `app.upgrade` أو `serve(app)`، وليس على الرابط شيء آخر ما دامت قاعدتان محقّقتين:

- **المسار يستلم كائن `Request` الذي أُعطي للموجّه.** يتعرّف chō على الترقية المقبولة بذلك الكائن. الموجّه الذي يسلّم المسار نسخة من الطلب يرفض كل ترقية.
- **إجابة المسار تخرج بحالتها.** المسار الذي قبِل يجيب بـ `426`، ومن يجري الترقية يستبدل تلك الاستجابة. يجوز نسخ الاستجابة لإضافة ترويسة، ما دامت الحالة باقية.

`TableRouter` يلتزم بالقاعدتين، ومتحكّم `@Ws` يعمل عبره دون تغيير. الموجّه الذي يمسك الخادم بنفسه لا يستطيع ترك الترقية لـ `serve`: فهو يرقّي الاتصال بـ `app.upgrade`، أو يرفض مسارًا كهذا في `link`، كما يفعل `FastifyLinker`. [إضافة نقطة نهاية WebSocket](/ar/web/websockets)
