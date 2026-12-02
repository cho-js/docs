---
description: "ملخّص في شاشة واحدة لواجهة @chojs/command، مع رابط إلى صفحة الدليل ومدخل API لكل جزء."
---

# مرجع API للأوامر

ملخّص في شاشة واحدة للحزمة `@chojs/command`. يسمّي كل صف ما هو موجود ويربط بالصفحة التي تشرحه. للحزمة نقطة دخول واحدة، وكل ما يرد أدناه يُستورد منها. التواقيع والخيارات والأنواع موجودة في صفحة API الخاصة بـ [`@chojs/command`](/api/command).

## التطبيق {#application}

| API | ما تفعله | اقرأ المزيد |
| --- | --- | --- |
| [`ChoCommand.create(Root, options?)`](/api/command#symbol-ChoCommand) | تتحقق من مخطط الوحدات وتعيد التطبيق. وهي متزامنة. [الخيارات](/api/command#symbol-ChoCommandOptions): `name` (القيمة الافتراضية `"chojs"`)، `version`، `parseOptions`، `overrides`، `onError` | [تضمين تطبيق أوامر أو تشغيله](/ar/command/application) |
| `await app.run(argv)` | تنفّذ سطر أوامر واحدًا وتنتهي برمز الخروج. أعطها الكلمات التي تلي الملف التنفيذي والسكربت. لا تُنهي العملية أبدًا | [اختيار تخطيط الأوامر](/ar/command/commands) |
| `await app.close()`, `app[Symbol.asyncDispose]()` | تحرّر ما أنشأته الأوامر | [تضمين تطبيق أوامر أو تشغيله](/ar/command/application) |

يجيب التطبيق بنفسه عن `--help` و `--version`.

## التصريحات {#declarations}

| API | ما يصرّح به | اقرأ المزيد |
| --- | --- | --- |
| [`@Main(flags?)`](/api/command#symbol-Main) | الأمر الضمني الوحيد في التطبيق | [اختيار تخطيط الأوامر](/ar/command/commands) |
| [`@Action(name, flags?)`](/api/command#symbol-Action) | أمر مسمّى. الاسم فريد، لا يحوي مسافات بيضاء ولا يبدأ بـ `-` | [اختيار تخطيط الأوامر](/ar/command/commands) |
| [`@Help(text)`](/api/command#symbol-Help) | نص المساعدة لمتحكّم أو تابع. سطره الأول هو ملخّصه | [اكتب مساعدة تطابق واجهة CLI](/ar/command/help) |
| [`@Middlewares(...items)`](/api/command#symbol-Middlewares) | برمجية وسيطة (middleware) لوحدة أو متحكّم أو تابع | [أحِط استدعاء الأمر ببرمجيات وسيطة](/ar/command/middlewares) |
| [`@Catch(handler)`](/api/command#symbol-Catch) | معالج الأخطاء لوحدة أو متحكّم أو تابع | [الإبلاغ عن الإخفاقات ورموز الخروج](/ar/command/errors) |
| [`@Module`](/api/command#symbol-Module), [`@Controller`](/api/command#symbol-Controller), [`@Injectable`](/api/core#symbol-Injectable), [`token`](/api/core#symbol-token), [`provider`](/api/core#symbol-provider), [`configure`](/api/core#symbol-configure) | الوحدات والمتحكّمات والمزوّدات والوحدات المهيّأة | [حقن خدمة في متحكّم](/ar/di/overview) · [أعدّ وحدة مكتبة لتطبيق](/ar/di/configured-modules) |

## الخيارات والسياق {#flags-and-context}

| API | ما يحويه | اقرأ المزيد |
| --- | --- | --- |
| [`CommandFlags`](/api/command#symbol-CommandFlags) | خيارات (flags) أمر واحد: `boolean` و `string` و `collect` و `negatable` و `alias` و `default` و [`describe`](/api/command#symbol-CommandFlags)، وهو نص المساعدة لكل خيار | [تحليل الخيارات والوسائط الموضعية](/ar/command/flags) |
| [`ParserOptions`](/api/command#symbol-ParserOptions) | خيارات التطبيق كله، تُعطى في `parseOptions`، مع إعدادات المحلّل مثل `stopEarly` و `"--"` | [تحليل الخيارات والوسائط الموضعية](/ar/command/flags) |
| [`ChoCommandContext`](/api/command#symbol-ChoCommandContext) | `args` (من النوع [`ChoArgs`](/api/command#symbol-ChoArgs): `_` للكلمات الموضعية، وحقل لكل خيار)، `argv`، `command` (`"main"` أو اسم الإجراء)، `state` (`Map` لتشغيل واحد) | [اختيار تخطيط الأوامر](/ar/command/commands) |
| [`ChoCommandMiddlewareFn`](/api/command#symbol-ChoCommandMiddlewareFn), [`ChoCommandMiddleware`](/api/command#symbol-ChoCommandMiddleware), [`ChoCommandNext`](/api/command#symbol-ChoCommandNext) | دالة برمجية وسيطة، ودالة أو صنف له `handle`، والاستدعاء التالي في السلسلة | [أحِط استدعاء الأمر ببرمجيات وسيطة](/ar/command/middlewares) |
| [`ChoCommandErrorHandlerFn`](/api/command#symbol-ChoCommandErrorHandlerFn), [`ChoCommandErrorHandler`](/api/command#symbol-ChoCommandErrorHandler) | دالة معالج أخطاء، ودالة أو صنف له `handle` | [الإبلاغ عن الإخفاقات ورموز الخروج](/ar/command/errors) |

## الأخطاء والبيئة {#errors-and-environment}

| API | ما هو | اقرأ المزيد |
| --- | --- | --- |
| [`ChoError`](/api/core#symbol-ChoError), [`isChoError`](/api/core#symbol-isChoError) | خطأ الـ framework، والحارس الذي يطابق رمزه | [رموز الأخطاء](/ar/reference/error-codes#match-a-code) |
| [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode), [`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode) | رموز هذه الحزمة ورموز النواة | [رموز الأخطاء](/ar/reference/error-codes#chojs-command) |
| [`env`](/api/command#symbol-env), [`envNum`](/api/command#symbol-envNum), [`envBool`](/api/command#symbol-envBool), [`setEnv`](/api/command#symbol-setEnv), [`engine`](/api/command#symbol-engine) | متغيرات البيئة واسم بيئة التشغيل، وهي نفسها على كل بيئة تشغيل | [قراءة الإعدادات عبر بيئات التشغيل](/ar/guide/environment) |

## رموز الخروج {#exit-codes}

تنتهي `run` بالقيمة `0` للأمر الذي ينجح، وبالقيمة `1` للأمر الذي يفشل وللإجراء غير المعروف، وبالقيمة `2` عندما يفشل معالج الأخطاء أيضًا. يختار الأمر أو البرمجية الوسيطة أو معالج الأخطاء رمزًا آخر بإعادة عدد صحيح غير سالب، بحد أقصى `255`. الجدول الكامل في [الإبلاغ عن الإخفاقات ورموز الخروج](/ar/command/errors).

للأسئلة في الطرفية، انظر [اطرح أسئلة في الطرفية](/ar/command/prompts) و `@chojs/prompt`.
