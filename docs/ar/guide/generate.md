---
description: "أنشئ هيكل متحكّم أو خدمة أو وحدة بـ cho generate، واقرأ ما يطبعه الأمر، وسجّل الصنف الجديد بنفسك."
---

# توليد متحكّم أو خدمة أو وحدة

في [مساحة عمل أنشأها `cho new`](/ar/guide/create-workspace)، استخدم `cho generate` لإنشاء هيكل جزء لتطبيق ويب أو CLI أو رسائل. يحدّد نوع المشروع المزخرفات (decorators) والاستيرادات. يكتب الأمر ملفات جديدة ولا يغيّر أي ملف: يطبع ما يجب إضافته إلى وحدة، وأنت تقرّر أي وحدة تملك الصنف الجديد.

## إضافة نقطة نهاية HTTP إلى القالب الابتدائي {#add-an-http-endpoint-to-the-starter}

من مساحة عمل فيها تطبيق ويب اسمه `api`، عاين متحكّمًا ثم أنشئه:

```console
$ cho generate controller books --project api --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  apps/api/books.ts
  create  apps/api/books_test.ts

$ cho generate controller books --project api --yes
Created apps/api/books.ts, apps/api/books_test.ts

Nothing uses it yet. Add it to a module, as the one of apps/api/app.ts:

  import { Books } from "./books.ts";

  @Module({ controllers: [Books] })

Its test runs with the tests of the project, in apps/api:

  deno test --allow-env
```

النص الذي يلي `Created` هو التعليمات. يسمّي ملف الوحدة في المشروع، والاستيراد الذي يُضاف هناك، والخيار الذي يأخذ الصنف. السطر الأخير هو أمر الاختبار لبيئة تشغيل مساحة العمل: `npx tsx --test` على Node.js، و`bun test` على Bun. في `apps/api/app.ts`، أضف الاستيراد وألحق الصنف بقائمة المتحكّمات الموجودة:

```ts
import { Books } from "./books.ts";

// Keep the starter's HelloController declaration here.
@Module({ controllers: [HelloController, Books] })
export class AppModule {}
```

شغّل التطبيق بـ `cho serve api`. ما زال المتحكّم الأصلي يعالج `GET /`، ويعيد `curl http://localhost:3000/books` الآن `{"message":"Hello from books"}`. في مشروع CLI ينشئ المولّد نفسه إجراءً اسمه `books`. وفي مشروع رسائل ينشئ اشتراكًا في `books.hello`.

## اختيار الجزء ومالكه {#choose-the-part-and-its-owner}

| الجزء | ما الذي يكتبه CLI | ما الذي يطلب منك إضافته |
| --- | --- | --- |
| `controller` | `<name>.ts` فيه متحكّم ونقطة نهاية واحدة، و`<name>_test.ts` | `controllers: [Name]` في وحدة |
| `service` | `<name>.ts` فيه صنف قابل للحقن وتابع واحد، و`<name>_test.ts` | `providers: [Name]` في وحدة، و`dependencies: [Name]` على كل صنف يستخدمه |
| `module` | `<name>.ts` فيه صنف مزخرف بـ `@Module({})` | `imports: [Name]` في الوحدة المستهلِكة |

مثلًا، اجمع خدمة ووحدتها تحت مجلد الميزة نفسه:

```sh
cho generate service bookStore --project api --path apps/api/catalog --yes
cho generate module catalogModule --project api --path apps/api/catalog --yes
```

يكتب الأمر الأول الصنف `BookStore` في `apps/api/catalog/book-store.ts`، مع اختباره. ويكتب الثاني `CatalogModule` في `apps/api/catalog/catalog-module.ts`. سجّل `BookStore` في `providers` الخاصة بـ `CatalogModule`. إذا احتاجت وحدات أخرى إلى حقنه، فأدرجه أيضًا في `exports`، ثم استورد `CatalogModule` في تلك الوحدات، كما يقترح الأمر لـ `apps/api/app.ts`:

```text
  import { CatalogModule } from "./catalog/catalog-module.ts";

  @Module({ imports: [CatalogModule] })
```

[شارك المزوّدات بين الوحدات](/ar/di/modules)

## الأسماء والمجلدات والاستخدام غير التفاعلي {#names-folders-and-unattended-use}

شغّل `cho generate` للإجابة عن الأسئلة تفاعليًا، أو `cho help generate` لمعرفة صيغة الأمر. مع `--yes` (أو `-y`)، زوّد الجزء واسمه معًا. مساحة العمل التي فيها تطبيق واحد تختاره تلقائيًا. إذا كانت فيها عدة تطبيقات، فشغّل الأمر داخل التطبيق المقصود أو مرّر `--project`. المكتبات ليست أهدافًا للتوليد.

تبدأ الأسماء بحرف ويمكن أن تحتوي أحرفًا وأرقامًا وكلمات تفصل بينها شرطات، حتى 64 حرفًا. مثلًا، `userProfile` و`UserProfile` و`user-profile` تنتج الصنف `UserProfile` في `user-profile.ts`. لا تُضاف لاحقة متحكّم أو خدمة تلقائيًا. الوجهة الافتراضية هي جذر التطبيق. أعطِ `--path` نسبةً إلى جذر مساحة العمل، داخل التطبيق المختار. ينشئ CLI المجلدات الناقصة ويرفض الكتابة فوق ملف موجود.

## ما الذي يرفضه الأمر {#what-the-command-refuses}

كل رفض يطبع سطرًا واحدًا يبدأ بـ `Error:`، ولا يكتب شيئًا، وينتهي بالحالة 1.

| ما كتبته | سبب الرفض |
| --- | --- |
| `cho generate module module` | سيكون اسم الصنف `Module`، وهو اسم يستورده الملف المولّد من إطار العمل. ينطبق الأمر نفسه على `Action` و`Controller` و`Get` و`Help` و`Injectable` و`Subscribe`. اختر اسمًا أطول، مثل `catalogModule`. |
| `cho generate service books` بعد `cho generate controller books`، في مجلد واحد | سيكون الجزءان كلاهما `books.ts`. يحتاج متحكّم وخدمة للميزة نفسها إلى اسمين، أو مجلدين. |
| `cho generate controller 9lives` | الاسم يبدأ بحرف. |
| `--path libs` لجزء من `api` | يجب أن يكون المجلد مجلد المشروع أو مجلدًا تحته. |
| `--project shared`، حيث `shared` مكتبة | ليس للمكتبة حزمة chō، فلا توجد مزخرفات لاستيرادها. |
| أمر فيه سؤال مفتوح ومن دون طرفية | أعطِ كل إجابة في سطر الأوامر، أو `--yes` للقيم الافتراضية. ليس للجزء ولا للاسم قيمة افتراضية. |

مثلًا:

```console
$ cho generate module module --yes
Error: The name "module": The class would be Module, a name its file imports from the framework: another name, such as usersModule

$ cho generate service books --project api --yes
Error: apps/api/books.ts exists already. Nothing was written.
```
