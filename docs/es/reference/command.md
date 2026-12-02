---
description: "Resumen en una pantalla de la API de @chojs/command, con un enlace a la página de la guía y a la entrada de la API de cada parte."
---

# Referencia de la API de comandos

Un resumen de `@chojs/command` en una pantalla. Cada fila nombra lo que existe y enlaza a la página que lo explica. El paquete tiene un solo punto de entrada, y todo lo que sigue se importa desde él. Las firmas, las opciones y los tipos están en la página de la API de [`@chojs/command`](/api/command).

## Aplicación {#application}

| API | Qué hace | Más información |
| --- | --- | --- |
| [`ChoCommand.create(Root, options?)`](/api/command#symbol-ChoCommand) | Valida el grafo de módulos y devuelve la aplicación. Es síncrono. [Opciones](/api/command#symbol-ChoCommandOptions): `name` (por defecto `"chojs"`), `version`, `parseOptions`, `overrides`, `onError` | [Incrusta o lanza una aplicación de comandos](/es/command/application) |
| `await app.run(argv)` | Ejecuta una línea de comandos y se resuelve con el código de salida. Dale las palabras que siguen al ejecutable y al script. Nunca termina el proceso | [Elige una disposición de comandos](/es/command/commands) |
| `await app.close()`, `app[Symbol.asyncDispose]()` | Libera lo que crearon los comandos | [Incrusta o lanza una aplicación de comandos](/es/command/application) |

La aplicación responde ella misma a `--help` y `--version`.

## Declaraciones {#declarations}

| API | Declara | Más información |
| --- | --- | --- |
| [`@Main(flags?)`](/api/command#symbol-Main) | El único comando implícito de una aplicación | [Elige una disposición de comandos](/es/command/commands) |
| [`@Action(name, flags?)`](/api/command#symbol-Action) | Un comando con nombre. Un nombre es único, no tiene espacios en blanco y no empieza por `-` | [Elige una disposición de comandos](/es/command/commands) |
| [`@Help(text)`](/api/command#symbol-Help) | La ayuda de un controlador o de un método. La primera línea es su resumen | [Escribe una ayuda que coincida con la CLI](/es/command/help) |
| [`@Middlewares(...items)`](/api/command#symbol-Middlewares) | El middleware de un módulo, de un controlador o de un método | [Envuelve la invocación de un comando](/es/command/middlewares) |
| [`@Catch(handler)`](/api/command#symbol-Catch) | El manejador de errores de un módulo, de un controlador o de un método | [Informa de los fallos y los códigos de salida](/es/command/errors) |
| [`@Module`](/api/command#symbol-Module), [`@Controller`](/api/command#symbol-Controller), [`@Injectable`](/api/core#symbol-Injectable), [`token`](/api/core#symbol-token), [`provider`](/api/core#symbol-provider), [`configure`](/api/core#symbol-configure) | Módulos, controladores, proveedores y módulos configurados | [Inyectar un servicio en un controlador](/es/di/overview) · [Configura un módulo de biblioteca para una aplicación](/es/di/configured-modules) |

## Flags y contexto {#flags-and-context}

| API | Qué contiene | Más información |
| --- | --- | --- |
| [`CommandFlags`](/api/command#symbol-CommandFlags) | Los flags de un comando: `boolean`, `string`, `collect`, `negatable`, `alias`, `default` y [`describe`](/api/command#symbol-CommandFlags), el texto de ayuda de cada flag | [Analiza flags y argumentos posicionales](/es/command/flags) |
| [`ParserOptions`](/api/command#symbol-ParserOptions) | Los flags de toda la aplicación, dados como `parseOptions`, con ajustes del analizador como `stopEarly` y `"--"` | [Analiza flags y argumentos posicionales](/es/command/flags) |
| [`ChoCommandContext`](/api/command#symbol-ChoCommandContext) | `args` (un [`ChoArgs`](/api/command#symbol-ChoArgs): `_` para las palabras posicionales, y un campo por cada flag), `argv`, `command` (`"main"` o el nombre de la acción), `state` (un `Map` para una ejecución) | [Elige una disposición de comandos](/es/command/commands) |
| [`ChoCommandMiddlewareFn`](/api/command#symbol-ChoCommandMiddlewareFn), [`ChoCommandMiddleware`](/api/command#symbol-ChoCommandMiddleware), [`ChoCommandNext`](/api/command#symbol-ChoCommandNext) | Una función de middleware, una función o una clase con `handle`, y la llamada al siguiente eslabón | [Envuelve la invocación de un comando](/es/command/middlewares) |
| [`ChoCommandErrorHandlerFn`](/api/command#symbol-ChoCommandErrorHandlerFn), [`ChoCommandErrorHandler`](/api/command#symbol-ChoCommandErrorHandler) | Una función manejadora de errores, y una función o una clase con `handle` | [Informa de los fallos y los códigos de salida](/es/command/errors) |

## Errores y entorno {#errors-and-environment}

| API | Qué es | Más información |
| --- | --- | --- |
| [`ChoError`](/api/core#symbol-ChoError), [`isChoError`](/api/core#symbol-isChoError) | El error del framework, y la guarda que comprueba su código | [Códigos de error](/es/reference/error-codes#match-a-code) |
| [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode), [`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode) | Los códigos de este paquete y del núcleo | [Códigos de error](/es/reference/error-codes#chojs-command) |
| [`env`](/api/command#symbol-env), [`envNum`](/api/command#symbol-envNum), [`envBool`](/api/command#symbol-envBool), [`setEnv`](/api/command#symbol-setEnv), [`engine`](/api/command#symbol-engine) | Las variables de entorno y el nombre del runtime, iguales en todos los runtimes | [Leer la configuración en distintos runtimes](/es/guide/environment) |

## Códigos de salida {#exit-codes}

`run` se resuelve con `0` para un comando que termina bien, con `1` para un comando que falla y para una acción desconocida, y con `2` cuando el manejador de errores también falla. Un comando, un middleware o un manejador de errores elige otro código devolviendo un entero no negativo, con un máximo de `255`. La tabla completa está en [Informa de los fallos y los códigos de salida](/es/command/errors).

Para hacer preguntas en una terminal, consulta [Haz preguntas en una terminal](/es/command/prompts) y `@chojs/prompt`.
