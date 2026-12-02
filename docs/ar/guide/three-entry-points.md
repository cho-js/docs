---
description: "خدمة فهرس واحدة تُستدعى من مسار HTTP وإجراء سطر أوامر واشتراك رسائل، يعمل كل منها في الذاكرة على Deno أو Node.js أو Bun."
---

# عرض فهرس واحد عبر HTTP و CLI والرسائل

متحكّمات HTTP والأوامر والرسائل في هذا المثال تستدعي كلها `Catalog.shelf(id)`. يقرأ كل منها المعرّف من صيغة مُدخله ويحوّل النتيجة إلى استجابة HTTP أو حالة خروج في CLI أو ردّ رسالة. الأمثلة الثلاثة كلها تعمل في الذاكرة.

## أعطِ الفهرس وحدة {#give-the-catalog-a-module}

ابدأ في مجلد مشروع: تنشئ صفحة [إعداد مشروع chō](/ar/guide/getting-started) واحدًا لكل بيئة تشغيل. تستخدم هذه الصفحة حزم التطبيقات الثلاث.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
deno add jsr:@chojs/command
deno add jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/web
npx jsr add @chojs/command
npx jsr add @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/web
bunx jsr add @chojs/command
bunx jsr add @chojs/message
```

:::

احفظ هذه الشيفرة المشتركة باسم `catalog.ts`.

```ts
import { Injectable, Module } from "@chojs/web";

@Injectable()
export class Catalog {
  private readonly shelves = new Map([["42", "B2"]]);

  shelf(id: string) {
    return this.shelves.get(id);
  }
}

@Module({ providers: [Catalog], exports: [Catalog] })
export class CatalogModule {}
```

`@Injectable()` يصرّح بفهرس ليست لمُنشئه تبعيات. تسجيله وتصديره تحت رمز (token) الصنف نفسه يتيح لكل وحدة تستورده أن تطلب فهرسًا في متحكّمها. يعيد البحث رفًّا أو `undefined`، فيستطيع كل متحكّم أن يعبّر عن الكتاب المفقود بمفردات مستدعيه.

كل حزمة تطبيق تصدّر `Injectable` و`Module`، والوحدة المصرَّح بها بإحداها يمكن أن يستوردها تطبيق من نوع آخر. يستوردهما الملف هنا من `@chojs/web`؛ و`@chojs/command` أو `@chojs/message` يصلحان كذلك. التطبيق لا يثبّت `@chojs/core`، وهي الحزمة الداخلية التي بُنيت عليها تلك الحزم.

كل جذر في ما يلي يستورد الوحدة ويصرّح بمتحكّمه الخاص. يمكنك نشرها على حدة. كل تطبيق تنشئه بهذه الطريقة يملك نسخه. لمشاركة حالة قابلة للتغيير بين العمليات، استخدم مخزنًا خارجيًا. لنقطتي دخول داخل عملية واحدة، راجع [شارك مخزنًا بين HTTP والرسائل](/ar/message/with-web).

## أعد موردًا إلى متصفح {#return-a-resource-to-a-browser}

احفظ باسم `http.ts`. المعرّف المفقود هنا شأن يخص HTTP. لا يحتاج الفهرس إلى إنشاء خطأ HTTP.

```ts
import { Args, ChoWeb, Controller, Get, HttpError, Module, Param } from "@chojs/web";
import { Catalog, CatalogModule } from "./catalog.ts";

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const shelf = this.catalog.shelf(id);
    if (shelf === undefined) throw new HttpError(404, "Unknown book");
    return { id, shelf };
  }
}

@Module({ imports: [CatalogModule], controllers: [Books] })
class HttpRoot {}

const web = await ChoWeb.create(HttpRoot);
try {
  for (const id of ["42", "99"]) {
    const response = await web.handler(new Request("http://library/books/" + id));
    console.log(response.status, await response.text());
  }
} finally {
  await web.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env http.ts
```

```sh [Node.js]
npx tsx http.ts
```

```sh [Bun]
bun run http.ts
```

:::

```text
200 {"id":"42","shelf":"B2"}
404 {"error":"Unknown book"}
```

على Deno، يسمح `--allow-env` لـ chō بقراءة متغيّرَي التنقيح `CHO_DEBUG` و`CHO_DEBUGLOG`. من دون هذا الخيار (flag)، يتوقف Deno ويطلب الإذن.

`@Args(Param("id"))` يستخرج المعرّف من عنوان URL. `catalog.shelf(id)` ينفّذ البحث المشترك. رمي `HttpError` يعطي النتيجة المفقودة حالة HTTP، أما الكائن الناجح فيصير استجابة JSON.

لعرض المعالج نفسه عبر مقبس أو حدث Fetch، تابع مع [تشغيل chō على منصّتك](/ar/guide/runtimes).

## بلّغ الصدفة بالنتيجة {#report-a-result-to-the-shell}

احفظ باسم `cli.ts`. يحتاج المستدعي إلى سطر نصي وحالة خروج. استخدم خيارًا نصيًا مسمّى للحفاظ على معرّفات مثل `0042` كما هي تمامًا.

```ts
import { Action, ChoCommand, type ChoCommandContext, Controller, Module } from "@chojs/command";
import { Catalog, CatalogModule } from "./catalog.ts";

@Controller({ dependencies: [Catalog] })
class Desk {
  constructor(readonly catalog: Catalog) {}

  @Action("locate", { string: ["id"], describe: { id: "Book identifier" } })
  locate({ args }: ChoCommandContext) {
    const shelf = typeof args.id === "string" ? this.catalog.shelf(args.id) : undefined;
    if (shelf === undefined) {
      console.error("Unknown book");
      return 1;
    }
    console.log(shelf);
    return 0;
  }
}

@Module({ imports: [CatalogModule], controllers: [Desk] })
class CommandRoot {}

const cli = ChoCommand.create(CommandRoot, { name: "library" });
try {
  console.log(await cli.run(["locate", "--id", "42"]));
} finally {
  await cli.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env cli.ts
```

```sh [Node.js]
npx tsx cli.ts
```

```sh [Bun]
bun run cli.ts
```

:::

```text
B2
0
```

`string: ["id"]` يخبر المحلّل كيف يقرأ الخيار. يمرّر الإجراء قيمته النصية إلى البحث نفسه. عند النجاح يطبع الإجراء الرف ويعيد `0`، فتعيده `run` ويطبعه السطر الأخير. الرف المفقود يكتب رسالة تشخيص في stderr ويعيد الحالة `1`: مع `"99"` بدلًا من `"42"`، يكون الخرج `Unknown book` ثم `1`.

مرّر `["locate", "--help"]` لترى الواجهة المبنية من التصريح:

```text
Usage: library locate [options] [args]

Options:
  --id <value>  Book identifier
  --help        Show this help
  --version     Show the version
0
```

في ملف تنفيذي موزَّع، يمرّر المشغّل وسائط العملية إلى `run` وينقل حالة الخروج. [ابنِ واجهة CLI لملصقات الرفوف](/ar/command/quick-start)

## أجب خدمة أخرى {#answer-another-service}

احفظ باسم `subscriber.ts`. ضع الموضوع وأنواع الطلب والردّ في عقد تستطيع الخدمة المستدعية استيراده أيضًا. الكتاب المفقود خطأ في المجال يستطيع الطالب تمييزه برمزه.

```ts
import {
  ChoMessage, ChoMessageClient, contract, Controller, localSender,
  Module, ReplyError, Subscribe,
} from "@chojs/message";
import { Catalog, CatalogModule } from "./catalog.ts";

const Locate = contract<string, string>({ topic: "books.locate" });

@Controller({ dependencies: [Catalog] })
class Lookups {
  constructor(readonly catalog: Catalog) {}

  @Subscribe(Locate)
  locate(id: string) {
    const shelf = this.catalog.shelf(id);
    if (shelf === undefined) throw new ReplyError(404, "Unknown book");
    return shelf;
  }
}

@Module({ imports: [CatalogModule], controllers: [Lookups] })
class MessageRoot {}

const messages = await ChoMessage.create(MessageRoot);
try {
  const client = new ChoMessageClient(localSender(messages));
  console.log(await client.request(Locate, "42"));
} finally {
  await messages.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env subscriber.ts
```

```sh [Node.js]
npx tsx subscriber.ts
```

```sh [Bun]
bun run subscriber.ts
```

:::

يطبع `B2`.

`@Subscribe(Locate)` يربط التابع بالموضوع المشترك ويقدّم له سلسلة JSON بعد فك ترميزها. يعيد التابع رفًّا للطلب الناجح أو يرمي `ReplyError` عامًّا. ينفّذ العميل المحلي تحويلات JSON نفسها التي يستخدمها المستدعي ذو الأنواع عبر NATS. مع `"99"` في الطلب، يرفض `client.request` بذلك الـ `ReplyError`. لا شيء يلتقطه هنا، فتبلّغ بيئة التشغيل عن `ReplyError: Unknown book` مع تتبّع للمكدّس.

حين يصير المستدعي عملية مستقلة، استخدم [مرسل NATS](/ar/message/nats). لحدث بلا ردّ، عرّف عقد حدث وانشره عبر [Kafka](/ar/message/kafka) أو [JetStream](/ar/message/jetstream). لقبول حمولات غير موثوقة، أضف مدقّقات وقت التشغيل إلى [العقد المشترك](/ar/message/contracts).
