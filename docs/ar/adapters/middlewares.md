---
description: "البرمجيات الوسيطة العشر في @chojs/vendor-cho، من cors وbodyLimit إلى bearerAuth وcompress، مع خياراتها ونطاقاتها ورموز أخطائها."
---

# البرمجيات الوسيطة المدمجة (`@chojs/vendor-cho`)

توفّر `@chojs/vendor-cho` البرمجيات الوسيطة (middleware) التي كانت ستجلبها مكتبة HTTP، مكتوبة على `Request` و`Response` القياسيين. كل واحدة منها دالة تعيد برمجية وسيطة لـ chō بالشكل `(ctx, next)`.

| البرمجية الوسيطة | الغرض |
| --- | --- |
| [`cors`](#cors) | الطلبات عبر الأصول (cross-origin) من المتصفحات |
| [`bodyLimit`](#bodylimit) | رفض جسم طلب يتجاوز حجمًا معيّنًا |
| [`secureHeaders`](#secureheaders) | ترويسات الاستجابة التي تستخدمها المتصفحات لحماية الموقع |
| [`logger`](#logger) | سطر واحد لكل طلب |
| [`timeout`](#timeout) | الإجابة عن طلب يستغرق وقتًا أطول من اللازم |
| [`requestId`](#requestid) | معرّف لكل طلب، لتتبّعه في السجلات |
| [`etag`](#etag) | `ETag`، و`304 Not Modified` |
| [`basicAuth`](#basicauth) | اسم وكلمة مرور، باستيثاق HTTP Basic |
| [`bearerAuth`](#bearerauth) | رمز (token)، بصيغة `Authorization: Bearer` |
| [`compress`](#compress) | ضغط جسم الاستجابة |

## التثبيت {#install}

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

## تحديد النطاق والترتيب {#scope-and-order}

كل برمجية وسيطة من هذه الحزمة توضع في أحد موضعين.

| النطاق | أين | تعمل لـ | تعمل مع |
| --- | --- | --- | --- |
| **برمجية وسيطة للموجّه** | `new ChoLinker({ middlewares: [...] })` | كل طلب، بما في ذلك ما لا يطابقه أي مسار | الموجّه المدمج |
| **برمجية وسيطة للمسار** | [`@Middlewares`](/api/web#symbol-Middlewares) على وحدة ميزة أو متحكّم أو دالة | الطلبات التي تطابق تلك المسارات | الموجّه المدمج وHono وFastify |

هي برمجيات وسيطة عادية لـ chō، ولذلك تعمل على [Hono](/ar/adapters/hono) وعلى [Fastify](/ar/adapters/fastify) حين يُصرَّح بها بـ `@Middlewares`. ولكل طلب على هذين الموجّهين، استخدم البرمجيات الوسيطة أو الإضافات الخاصة بالموجّه نفسه. يشرح [تشغيل برمجية وسيطة حول مسار](/ar/web/middlewares) نطاق المسار.

أول برمجية وسيطة في القائمة هي الأبعد إلى الخارج. يضع المثال خمسًا على الموجّه وواحدة على متحكّم. وهو ملف كامل يحتاج إلى `@chojs/web` و`@chojs/vendor-cho`، ولا يستخدم ملف `app.ts` الخاص بالدروس. احفظه باسم `vendor.ts`.

```ts
import {
  Args, Body, ChoLinker, ChoWeb, type ChoWebContext, Controller, Get, isChoError, Middlewares,
  Module, Post,
} from "@chojs/web";
import {
  basicAuth, bearerAuth, bodyLimit, cors, logger, REQUEST_ID, requestId, secureHeaders,
} from "@chojs/vendor-cho";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured(ctx: ChoWebContext) {
    return { id: "42", request: ctx.state.get(REQUEST_ID) };
  }

  @Post("")
  @Args(Body("title"))
  create(title: unknown) { return { title }; }
}

@Middlewares(bearerAuth({ token: "desk-token" })) // these routes only
@Controller({ route: "loans" })
class Loans {
  @Get("")
  list() { return []; }
}

@Module({ controllers: [Books, Loans] })
class Library {}

const app = await ChoWeb.create(Library, {
  linker: new ChoLinker({
    middlewares: [ // every request, in this order: the first is the outermost
      logger({ format: ({ method, path, status }) => `log: ${method} ${path} ${status}` }),
      requestId(),
      cors({ origin: "https://catalog.example" }),
      secureHeaders(),
      bodyLimit({ maxSize: 64 }),
    ],
  }),
});

const send = async (label: string, request: Request, ...headers: string[]) => {
  const response = await app.handler(request);
  const seen = headers.map((name) => name + "=" + response.headers.get(name));
  console.log(label, "->", response.status, await response.text(), seen.join(" "));
};
const origin = { origin: "https://catalog.example" };

await send("preflight", new Request("http://library/no/such/path", {
  method: "OPTIONS",
  headers: { ...origin, "access-control-request-method": "POST" },
}), "access-control-allow-origin", "access-control-allow-methods");
await send("read", new Request("http://library/books/featured", {
  headers: { ...origin, "x-request-id": "desk-7" },
}), "x-request-id", "access-control-allow-origin", "x-frame-options", "vary");
const large = JSON.stringify({ title: "A".repeat(100) });
await send("large", new Request("http://library/books", {
  method: "POST",
  headers: { "content-length": String(large.length) },
  body: large,
}));
await send("no token", new Request("http://library/loans"), "www-authenticate");
await send("token", new Request("http://library/loans", {
  headers: { authorization: "Bearer desk-token" },
}));

for (const make of [() => cors({ credentials: true }), () => basicAuth({ username: "desk", password: "" })]) {
  try {
    make();
  } catch (error) {
    if (!isChoError(error)) throw error;
    console.log(error.code + ": " + error.message);
  }
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env vendor.ts
```

```sh [Node.js]
npx tsx vendor.ts
```

```sh [Bun]
bun run vendor.ts
```

:::

```text
log: OPTIONS /no/such/path 204
preflight -> 204  access-control-allow-origin=https://catalog.example access-control-allow-methods=GET, HEAD, PUT, POST, DELETE, PATCH
log: GET /books/featured 200
read -> 200 {"id":"42","request":"desk-7"} x-request-id=desk-7 access-control-allow-origin=https://catalog.example x-frame-options=SAMEORIGIN vary=Origin
log: POST /books 413
large -> 413 Payload Too Large 
log: GET /loans 401
no token -> 401 Unauthorized www-authenticate=Bearer
log: GET /loans 200
token -> 200 [] 
CHO_VENDOR_INVALID_OPTION: cors(): credentials needs an origin that is not "*": list the origins that may send credentials, or give a function
CHO_VENDOR_INVALID_OPTION: basicAuth(): the username and the password must not be empty
```

ما تُظهره الأسطر:

- **`preflight`**: `cors` على الموجّه أجاب عن طلب `OPTIONS` لمسار URL لا يصرّح به أي مسار. و`logger`، الموضوع أولًا، رآه.
- **`read`**: أبقى `requestId` على المعرّف الذي أرسله العميل، وقرأه المعالج من `ctx.state`، والاستجابة تحمل ترويسات `cors` و`secureHeaders`.
- **`large`**: رفض `bodyLimit` جسمًا من 112 بايت قبل أن يعمل المعالج.
- **`no token`** ثم **`token`**: `bearerAuth` يحمي المتحكّم `Loans` فقط.
- السطران الأخيران خطآن في الخيارات، يُرميان عند إنشاء البرمجية الوسيطة.

ما تضعه برمجية وسيطة للموجّه في `ctx.state`، مثل معرّف الطلب أو المستخدم المستوثَق منه، يكون متاحًا للبرمجية الوسيطة وللمعالج الخاصَّين بالمسار.

## `cors` {#cors}

تتيح مشاركة الموارد عبر الأصول (Cross-Origin Resource Sharing) لصفحة من أصل آخر أن تستدعي التطبيق من المتصفح.

```ts
cors({
  origin: ["https://example.com", "https://admin.example.com"],
  credentials: true,
  maxAge: 600,
});
```

| الخيار | الافتراضي | الاستخدام |
| --- | --- | --- |
| `origin` | `"*"` | الأصول المسموح بها: `"*"`، أو سلسلة نصية، أو قائمة، أو دالة `(origin, ctx)` تعيد `true` (ويمكن أن تكون `async`) |
| `methods` | `GET`, `HEAD`, `PUT`, `POST`, `DELETE`, `PATCH` | الطرائق التي يجوز لطلب عبر الأصول أن يستخدمها |
| `allowedHeaders` | الترويسات التي يطلبها الطلب التمهيدي (preflight) | ترويسات الطلب التي يجوز لطلب عبر الأصول أن يرسلها |
| `exposedHeaders` | لا شيء | ترويسات الاستجابة التي يجوز لسكربت أن يقرأها |
| `credentials` | `false` | هل يجوز إرسال الطلبات مع ملفات تعريف الارتباط (cookies) أو بيانات التفويض. يحتاج إلى `origin` غير `"*"` |
| `maxAge` | لا يُرسَل | المدة، بالثواني، التي يجوز للمتصفح أن يحتفظ فيها بإجابة الطلب التمهيدي |

ما تفعله:

- **الطلب التمهيدي** (طلب `OPTIONS` فيه `Access-Control-Request-Method`) تجيب عنه البرمجية الوسيطة نفسها بـ `204`. ولا يعمل المعالج.
- **أي طلب آخر** يعمل كالمعتاد، وتُضاف ترويسات CORS إلى استجابته.
- الطلب الذي ليس فيه ترويسة `Origin` يعمل ولا يحصل على أي ترويسة CORS. والطلب القادم من أصل غير مسموح به يعمل أيضًا، ولا يحصل على أي منها كذلك: المتصفح هو من يرفض إعطاء الاستجابة للصفحة.
- **`credentials: true` يحتاج إلى `origin` غير `"*"`.** `cors({ credentials: true })` يرمي `CHO_VENDOR_INVALID_OPTION` عند إنشاء البرمجية الوسيطة، كما يُظهر المثال. المتصفح يرفض `*` مع بيانات الاعتماد، وتسمية أصل كل طلب بدلًا منها ستسمح لأي موقع بقراءة الإجابات بملفات تعريف الارتباط الخاصة بالمستخدم. اسرد الأصول، أو أعطِ دالة.
- تُضاف `Vary: Origin` كلما كان `origin` غير `"*"`، إلى كل استجابة، بما في ذلك الاستجابة لطلب بلا ترويسة `Origin`. فيفصل المخبأ (cache) عندها بين الإجابات.

**ضعها على الموجّه.** يرسل المتصفح طلبًا تمهيديًا إلى مسار URL الخاص بالطلب الحقيقي، بالطريقة `OPTIONS`. البرمجية الوسيطة للمسار لا تعمل إلا لطلب يطابق مسارًا، فهي هناك لا تجيب عن الطلبات التمهيدية إلا حيث يوجد مسار [`@Options`](/api/web#symbol-Options). أما على الموجّه فتجيب عنها لكل مسار URL.

## `bodyLimit` {#bodylimit}

ترفض طلبًا جسمه أكبر من حدّ معيّن، بـ `413 Payload Too Large`. الخادم المبني على `Request` القياسي ليس له حدّ خاص به: من دونها، المعالج الذي يقرأ الجسم يقرؤه كله.

```ts
bodyLimit({ maxSize: 1024 * 1024 }); // 1 MB
```

| الخيار | الافتراضي | الاستخدام |
| --- | --- | --- |
| `maxSize` | مطلوب | أكبر جسم، بالبايت |
| `onExceeded` | `413`، `Payload Too Large` | دالة `(ctx)` تجيب بدلًا من ذلك |

- الطلب الذي يصرّح بحجمه (`Content-Length`) فوق الحدّ يُرفَض فورًا، ولا يُقرأ شيء.
- الطلب الذي لا يصرّح به (جسم مقطَّع، chunked) يُعَدّ أثناء قراءته. حين يتجاوز الحدّ، تفشل قراءته في المعالج بخطأ `ChoError` رمزه `CHO_VENDOR_BODY_TOO_LARGE`، ويُجاب عن الطلب بـ `413` أيًّا كان ما فعلته بقية السلسلة بذلك الخطأ.
- ضع حدًّا أكبر على معالج واحد بـ `@Middlewares`، مثل معالج رفع ملفات. [قبول رفع ملف multipart](/ar/recipes/uploads)

## `secureHeaders` {#secureheaders}

تضيف ترويسات الاستجابة التي تستخدمها المتصفحات لحماية الموقع.

```ts
secureHeaders({
  "content-security-policy": "default-src 'self'",
  "x-frame-options": "DENY",
  "strict-transport-security": false, // leave this default out
});
```

| الترويسة | الافتراضي |
| --- | --- |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Origin-Agent-Cluster` | `?1` |
| `Referrer-Policy` | `no-referrer` |
| `Strict-Transport-Security` | `max-age=15552000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `X-DNS-Prefetch-Control` | `off` |
| `X-Download-Options` | `noopen` |
| `X-Frame-Options` | `SAMEORIGIN` |
| `X-Permitted-Cross-Domain-Policies` | `none` |
| `X-XSS-Protection` | `0` |

الخيارات ترويسات بأسمائها: السلسلة النصية تعيّن ترويسة (افتراضية أو أي ترويسة أخرى)، و`false` تحذف ترويسة افتراضية. الترويسة الموجودة مسبقًا في الاستجابة تبقى. لا توجد `Content-Security-Policy` افتراضيًا.

## `logger` {#logger}

تكتب سطرًا واحدًا لكل طلب، عند انتهائه: `GET /books/42 200 3ms`. تُحذف سلسلة الاستعلام. الطلب الذي يفشل يُسجَّل أيضًا (`GET /books/42 failed 3ms`)، ويواصل خطؤه طريقه.

```ts
logger({
  log: (line) => log.info(line), // default: console.log
  format: ({ method, path, status, ms }) =>
    JSON.stringify({ method, path, status, ms }),
});
```

`format` تستلم `method` و`path` و`status` (`undefined` حين يفشل الطلب) و`ms` و`error` والسياق.

## `timeout` {#timeout}

تجيب بـ `504 Gateway Timeout` حين تستغرق بقية السلسلة أكثر من حدّ معيّن.

```ts
timeout({ ms: 5000 });
```

| الخيار | الافتراضي | الاستخدام |
| --- | --- | --- |
| `ms` | مطلوب | الحدّ، بالميلي ثانية |
| `onTimeout` | `504`، `Gateway Timeout` | دالة `(ctx)` تجيب بدلًا من ذلك |

يُجاب عن الطلب عند بلوغ الحدّ، لكن ما كان يعمل لا يُوقَف: لا وسيلة في JavaScript لإيقافه. وتُهمَل نتيجته، أو خطؤه.

## `requestId` {#requestid}

تعطي كل طلب معرّفًا. هو المعرّف الذي جاء به الطلب (الترويسة `x-request-id`) حين يكون سلسلة قصيرة وآمنة: حتى 255 من الأحرف والأرقام و`_ - . = + / :`. وإلا فهو UUID جديد. يُحفظ في `ctx.state` ويُعاد في الاستجابة.

```ts
import { REQUEST_ID, requestId } from "@chojs/vendor-cho";

requestId(); // or requestId({ header: "x-trace-id", generate: (ctx) => … })

// later, in a middleware or a handler
ctx.state.get(REQUEST_ID);
```

## `etag` {#etag}

تَسِم كل استجابة ببصمة (hash) لجسمها (`ETag`)، وتجيب بـ `304 Not Modified`، من دون الجسم، عن طلب لديه ذلك الوسم مسبقًا (`If-None-Match`).

```ts
etag(); // or etag({ weak: true })
```

- تنطبق على طلبات `GET` و`HEAD` المُجاب عنها بـ `200`.
- يُقرأ الجسم كاملًا لحساب بصمته: أبعدها عن المسارات التي ترسل دفقًا (stream).
- دفق أحداث الخادم، server-sent events (معالج [`@Sse`](/api/web#symbol-Sse)) يُمرَّر كما هو: لا يُقرأ جسمه.
- الاستجابة التي لديها `ETag` مسبقًا تحتفظ به.

## `basicAuth` {#basicauth}

تطلب اسمًا وكلمة مرور، باستيثاق HTTP Basic. كل ما عدا ذلك يُجاب عنه بـ `401`، مع الترويسة `WWW-Authenticate` التي تجعل المتصفح يطلبهما. استخدمها عبر HTTPS فقط.

```ts
basicAuth({ username: "ada", password: "secret" });

basicAuth({
  realm: "Admin",
  verify: async (username, password, ctx) => {
    const user = await users.login(username, password);
    if (user) ctx.state.set("user", user);
    return user !== undefined;
  },
});
```

| الخيار | الافتراضي | الاستخدام |
| --- | --- | --- |
| `username`، `password` | مطلوبان من دون `verify` | المستخدم الوحيد المقبول. يُقارَنان في زمن ثابت |
| `verify` | لا شيء | دالة `(username, password, ctx)` تعيد هل يُقبل الطلب، بدلًا من الزوج. ويمكن أن تكون `async` |
| `realm` | `Secure Area` | الاسم في التحدّي، `WWW-Authenticate: Basic realm="…"`، ويعرضه المتصفح في نافذة الطلب |

**`username` أو `password` فارغ يرمي** `CHO_VENDOR_INVALID_OPTION` عند إنشاء البرمجية الوسيطة، كما يُظهر السطر الأخير من المثال. وهذا ما يعطيه متغيّر بيئة غير معيَّن حين تُقرأ كلمة المرور بـ `env("ADMIN_PASSWORD") ?? ""`: يتوقف التطبيق عند الإقلاع ولا يخدّم بكلمة مرور فارغة.

## `bearerAuth` {#bearerauth}

تطلب رمزًا، يُرسَل بصيغة `Authorization: Bearer <token>`. الطلب الذي ليس فيه الترويسة يُجاب عنه بـ `401` مع `WWW-Authenticate: Bearer`؛ والطلب الذي فيه رمز غير مقبول، بـ `401` مع `error="invalid_token"`.

```ts
bearerAuth({ token: "s3cret" }); // or a list of tokens

bearerAuth({
  verify: async (token, ctx) => {
    const claims = await tokens.verify(token); // a JWT, say
    if (claims) ctx.state.set("claims", claims);
    return claims !== undefined;
  },
});
```

## `compress` {#compress}

تضغط جسم الاستجابة، بـ `gzip` أو `deflate`، للعميل الذي يقبل ذلك.

```ts
compress(); // or compress({ threshold: 4096 })
```

- يمكن ضغط الاستجابة حين يكون جسمها من نوع نصي (نص، JSON، XML، JavaScript، SVG)، وغير مضغوط مسبقًا، ولا يقول `Cache-Control: no-transform`، ولا يصرّح بطول أصغر من `threshold` (1024 بايت افتراضيًا).
- تُتجاهَل معاملات نوع الوسائط في ذلك الاختبار: `application/ld+json; charset=utf-8` مؤهَّل.
- **جزء من جسم لا يُضغط أبدًا:** استجابة `206`، أو استجابة فيها ترويسة `Content-Range`، تُمرَّر كما هي.
- دفق أحداث الخادم (معالج `@Sse`) لا يُضغط أبدًا: تخرج أحداثه كما تأتي.
- **تُضاف `Vary: Accept-Encoding` إلى كل استجابة يمكن ضغطها،** حتى للعميل الذي يحصل عليها غير مضغوطة، لكي يفصل المخبأ بين الاثنتين.
- **`ETag` القوي يصبح ضعيفًا فقط حين يُضغط الجسم.** الاستجابة غير المضغوطة تحتفظ بوسمها.
- يُضغط الجسم بوصفه دفقًا، فالاستجابة المرسَلة دفقًا تبقى كذلك.
- تستخدم `CompressionStream` القياسي؛ وفي بيئة تشغيل تخلو منه، لا تغيّر البرمجية الوسيطة شيئًا. لا يوجد Brotli.

## الأخطاء {#errors}

| الرمز | متى يُرمى | أين |
| --- | --- | --- |
| `CHO_VENDOR_INVALID_OPTION` | خيار خاطئ في برمجية وسيطة: `cors({ credentials: true })`، أو كلمة مرور فارغة في `basicAuth`، أو `maxSize` ليس عددًا صحيحًا من البايتات | عند إنشاء البرمجية الوسيطة، أي قبل أن يخدّم التطبيق |
| `CHO_VENDOR_BODY_TOO_LARGE` | جسم بلا طول مصرَّح به يتجاوز حدّ `bodyLimit` | في المعالج، حيث يُقرأ الجسم. البرمجية الوسيطة تجيب بـ `413` |

كلاهما `ChoError`؛ طابق الرمز بـ [`isChoError`](/api/core#symbol-isChoError). البرمجية الوسيطة التي ترفض طلبًا تعيد `Response` (`401`، `413`، `504`): لا يُرمى شيء، ولا يُستدعى أي معالج أخطاء.

تجد في [مواصفة `@chojs/vendor-cho`](https://github.com/cho-js/cho/blob/main/vendor/cho/specs.md) كل قواعد كل برمجية وسيطة.
