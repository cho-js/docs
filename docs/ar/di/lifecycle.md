---
description: "متى ينشئ الحاقن القيم، وكيف يحرّرها بترتيب معاكس عند الإغلاق، وكيف يستبدل اختبار مزوّدًا باستخدام overrides."
---

# تهيئة التبعيات وتحريرها

يخزّن الحاقن نتيجة واحدة لكل تصريح مزوّد. عمليات البحث المتزامنة تتشارك التهيئة نفسها. يحلّ الحاقن التبعيات المصرَّح بها قبل استدعاء دالة مصنع أو باني. ويخزّن أيضًا إخفاقات التهيئة. لإعادة محاولة التهيئة بعد فشل، أنشئ تطبيقًا جديدًا.

| نقطة الدخول | متى يفحص chō المخطط | متى ينشئ الحاقن القيم |
| --- | --- | --- |
| `await ChoWeb.create(App)` | أثناء الإنشاء | أثناء التهيئة، قبل تقديم الخدمة |
| `ChoCommand.create(App)` | أثناء الإنشاء | عند الطلب للأمر المختار |
| `await ChoMessage.create(App)` | أثناء الإنشاء | أثناء التهيئة، قبل الاتصال بوسيط الرسائل |
| `await ChoMessage.from(injector)` | يستخدم المخطط المعطى | يستخدم الحاقن الموجود ونسخه |

## أعطِ الموارد دالة تحرير {#give-resources-a-disposer}

تشارك القيمة في الإيقاف بتنفيذ أحد تابعَي التحرير القياسيين، `[Symbol.asyncDispose]()` أو `[Symbol.dispose]()`. لا توجد واجهة من chō لتنفيذها ولا شيء لتسجيله. عندما يُغلق التطبيق، يستدعي الحاقن التابع على كل قيمة أنشأها ولها واحد. الحالة الشائعة صنف قابل للحقن:

```ts
import { Injectable } from "@chojs/web";

@Injectable()
export class Pool {
  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}
```

استخدم التابع غير المتزامن للتنظيف الذي يجب أن ينتهي قبل الإيقاف. يفضّل chō التابع غير المتزامن عندما تنفّذ القيمة الاثنين.

ما تعيده دالة مصنع يُحرَّر بالطريقة نفسها. هنا تعيد دالة المصنع وعدًا (promise) بملف مفتوح من `node:fs/promises`، وهو متوفّر في Deno و Node.js و Bun. مستهلك `AUDIT` يتلقى مقبض الملف. عندما يُغلق الحاقن، يستدعي `[Symbol.asyncDispose]()` الخاص بالمقبض، فيغلق الملف.

```ts
import { type FileHandle, open } from "node:fs/promises";
import { provider, token } from "@chojs/web";

const AUDIT = token<FileHandle>("audit file");
const auditProvider = provider({
  provide: AUDIT,
  factory: () => open("audit.log", "a"),
});
```

سجّل `auditProvider` في الوحدة المالكة. في Deno، امنح العملية الوصول إلى الملف بـ `--allow-read` و`--allow-write`.

## أغلق بترتيب التبعيات {#close-in-dependency-order}

أوقف المصدر الخارجي للعمل، واسمح للعمليات النشطة بأن تنتهي، ثم حرّر الحاقن. يحرّر chō القيم بعكس ترتيب إنشائها ويحرّر الكائن المشترك مرة واحدة. إذا فشل تحرير يتابع مع القيم الباقية ويبلّغ عن الإخفاقات في `AggregateError`. افحص كل مُدخل في `error.errors` بحثًا عن `CHO_CORE_DISPOSE_FAILED`. يحدّد `cause` الخاص به ما رمته دالة التحرير. [تشخيص إخفاق في التطبيق](/ar/reference/errors) انظر [تصريف طلبات HTTP قبل تحرير الموارد](/ar/recipes/shutdown) و[شارك مخزنًا بين HTTP والرسائل](/ar/message/with-web).

لمراقبة الترتيب، أعطِ خدمة تبعية وأعطِ كلًّا منهما دالة تحرير. في [مشروع ثُبِّت فيه `@chojs/web`](/ar/guide/getting-started)، احفظ هذا الملف باسم `app.ts`.

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
export class Pool {
  constructor() {
    console.log("open pool");
  }

  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}

@Injectable([Pool])
class Loans {
  constructor(readonly pool: Pool) {
    console.log("open loans");
  }

  list() {
    return this.pool.loans();
  }

  async [Symbol.asyncDispose]() {
    console.log("flush loans");
  }
}

@Controller({ route: "loans", dependencies: [Loans] })
class Desk {
  constructor(readonly loans: Loans) {}

  @Get("")
  list() {
    return this.loans.list();
  }
}

@Module({ providers: [Pool, Loans], controllers: [Desk] })
export class Library {}
```

احفظ هذا بجانبه باسم `main.ts`.

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const response = await app.handler(new Request("http://library/loans"));
console.log(await response.text());
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```text
open pool
open loans
["The Odyssey"]
flush loans
close pool
```

`Loans` يعتمد على `Pool`، فيُنشأ الـ pool أولًا ويُحرَّر أخيرًا. يستطيع `Loans` أن يبقى يستخدم الـ pool وهو يفرغ ما لديه. في Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG`. دون هذا الخيار (flag)، يتوقف Deno ويطلب الإذن.

لا يحرّر الحاقن من تلقاء نفسه أبدًا. `app.close()` هو الذي يفعل ذلك، لأنواع التطبيقات الثلاثة. دع الحاقن يتولى تنظيف الموارد التي تنشئها مزوّداته، وأغلق في المشغّل ما أنشأه المشغّل.

## الاستبدالات للاختبارات {#overrides-for-tests}

مرّر `overrides: [provider({ provide: TOKEN, factory: () => fake })]` عند إنشاء التطبيق. يستبدل هذا كل تصريح مزوّد لذلك الرمز (token). تُحَلّ تبعيات الاستبدال في نطاق التصريح الأصلي. الرمز الذي ليس له مزوّد مطابق خطأ في الإعداد، `CHO_CORE_UNKNOWN_OVERRIDE`، فيفشل الاختبار القديم بوضوح. المزوّدات وحدها يمكن استبدالها: المتحكّمات والوحدات لا يمكن. طبّق الاستبدالات على التطبيق المالك عند مشاركة حاقن.

يستبدل هذا الاختبار الـ pool الخاص بـ `app.ts`. احفظه بجانب ذلك الملف باسم `app_test.ts`. يستخدم `node:test` و`node:assert/strict`، وهما يعملان على Deno و Node.js و Bun.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library, Pool } from "./app.ts";

test("lists the loans of a fake pool", async () => {
  const fake = {
    loans: () => ["Ulysses"],
    [Symbol.asyncDispose]: async () => {},
  };
  const app = await ChoWeb.create(Library, {
    overrides: [provider({ provide: Pool, factory: () => fake })],
  });
  try {
    const response = await app.handler(new Request("http://library/loans"));
    assert.deepEqual(await response.json(), ["Ulysses"]);
  } finally {
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test --allow-env
```

```sh [Node.js]
npx tsx --test
```

```sh [Bun]
bun test
```

:::

يبلّغ كل مشغّل اختبارات عن اختبار واحد ناجح. في المخرجات `open loans` و`flush loans` لكن ليس فيها `open pool`: الـ pool الحقيقي لا يُنشأ أبدًا.

تطبيق جديد لكل اختبار يعزل النسخ المخزّنة. أغلقه في `finally` حتى تحرّر التحقّقات الفاشلة الموارد أيضًا.
