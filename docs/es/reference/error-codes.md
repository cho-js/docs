---
description: "Todos los códigos de error de los paquetes de chō, una tabla por paquete, con qué falló y cuándo se lanza."
---

# Códigos de error

Cada error que chō detecta es un [`ChoError`](/api/core#symbol-ChoError): un `Error` con un `code` de tipo string. El código forma parte de la API. No se renombra ni se reutiliza para otro error. El mensaje es para una persona y su redacción puede cambiar en cualquier versión, así que compara el código y nunca el texto.

Esta página enumera los 137 códigos de chō 3.9.1, una tabla por paquete. Para partir de un síntoma en lugar de un código, consulta [Diagnosticar un fallo de la aplicación](/es/reference/errors).

## Comparar un código {#match-a-code}

[`isChoError(error, code)`](/api/core#symbol-isChoError) devuelve `true` para un `ChoError` con ese código, y acota el tipo de `error.code`. `isChoError(error)` acepta cualquier código. Úsalo en lugar de `instanceof`: también reconoce un error creado por otra copia del paquete en el mismo proceso. `@chojs/web`, `@chojs/command` y `@chojs/message` exportan `ChoError` e `isChoError`, así que una aplicación los importa del paquete que ya usa.

Guarda este archivo como `codes.ts`. Los dos métodos tienen el mismo verbo y el mismo path, así que `ChoWeb.create` rechaza.

```ts
import { ChoWeb, Controller, Get, isChoError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  find() {
    return { title: "The Odyssey" };
  }

  @Get(":isbn")
  byIsbn() {
    return { title: "The Iliad" };
  }
}

@Module({ controllers: [Books] })
class Library {}

try {
  await ChoWeb.create(Library);
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.error(error.code);
  console.error(error.message);
}
```

::: code-group

```sh [Deno]
deno run --allow-env codes.ts
```

```sh [Node.js]
npx tsx codes.ts
```

```sh [Bun]
bun run codes.ts
```

:::

```text
CHO_WEB_DUPLICATE_ROUTE
Duplicate route "GET /books/:id": declared by Books.find and Books.byIsbn
```

En Deno, `--allow-env` permite que chō lea `CHO_DEBUG` y `CHO_DEBUGLOG` sin pedir permiso. [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging)

Tres cosas no son un `ChoError` y no tienen código:

- Lo que lanza tu propio código. Un error de una factoría, un manejador, un middleware o un validador se propaga tal cual, o se conserva como `cause` de un `ChoError`.
- Un [`HttpError`](/es/web/error-handling). Es lo que un manejador lanza para responder a una petición, y tiene un estado. Un [`ReplyError`](/es/message/contracts) es lo mismo para la réplica de un mensaje.
- El rechazo de `dispose()` y `app.close()`. Es un `AggregateError` nativo cuyos `errors` son `ChoError` con el código [`CHO_CORE_DISPOSE_FAILED`](#CHO_CORE_DISPOSE_FAILED).

## El tipo de cada lista {#the-type-of-each-list}

Cada paquete exporta la unión de sus códigos como un tipo. Úsalo para tipar un `switch` sobre `error.code`, o una tabla de mensajes.

| Paquete | Tipo | Códigos |
| --- | --- | ---: |
| `@chojs/core` | [`ChoCoreErrorCode`](/api/core#symbol-ChoCoreErrorCode), exportado también por `@chojs/web`, `@chojs/command` y `@chojs/message` | [30](#chojs-core) |
| `@chojs/web` | [`ChoWebErrorCode`](/api/web#symbol-ChoWebErrorCode) | [19](#chojs-web) |
| `@chojs/command` | [`ChoCommandErrorCode`](/api/command#symbol-ChoCommandErrorCode) | [12](#chojs-command) |
| `@chojs/message` | [`ChoMessageErrorCode`](/api/message#symbol-ChoMessageErrorCode) | [21](#chojs-message) |
| `@chojs/openapi` | [`ChoOpenApiErrorCode`](/api/openapi#symbol-ChoOpenApiErrorCode) | [4](#chojs-openapi) |
| `@chojs/asyncapi` | [`ChoAsyncApiErrorCode`](/api/asyncapi#symbol-ChoAsyncApiErrorCode) | [2](#chojs-asyncapi) |
| `@chojs/dev` | [`ChoDevErrorCode`](/api/dev#symbol-ChoDevErrorCode) | [3](#chojs-dev) |
| `@chojs/prompt` | [`ChoPromptErrorCode`](/api/prompt#symbol-ChoPromptErrorCode) | [4](#chojs-prompt) |
| `@chojs/vendor-cho` | [`ChoVendorErrorCode`](/api/vendor-cho#symbol-ChoVendorErrorCode) | [2](#chojs-vendor-cho) |
| `@chojs/vendor-hono` | [`ChoHonoErrorCode`](/api/vendor-hono#symbol-ChoHonoErrorCode) | [2](#chojs-vendor-hono) |
| `@chojs/vendor-fastify` | [`ChoFastifyErrorCode`](/api/vendor-fastify#symbol-ChoFastifyErrorCode) | [5](#chojs-vendor-fastify) |
| `@chojs/vendor-kafka` | [`ChoKafkaErrorCode`](/api/vendor-kafka#symbol-ChoKafkaErrorCode) | [8](#chojs-vendor-kafka) |
| `@chojs/vendor-nats` | [`ChoNatsErrorCode`](/api/vendor-nats#symbol-ChoNatsErrorCode) | [13](#chojs-vendor-nats) |
| `@chojs/cli` | `ChoCliErrorCode`, interno de la herramienta y no exportado | [12](#chojs-cli) |

Un código empieza por el paquete que lo lanza. Un error que el núcleo detecta para otro paquete conserva el código del núcleo: una opción desconocida de `@Controller()` es `CHO_CORE_UNKNOWN_OPTION` también en una aplicación web, de comandos o de mensajes.

## Cuándo se lanza un error {#when-an-error-is-thrown}

La tercera columna de cada tabla nombra el paso en el que se detecta el error.

| Paso | Significado |
| --- | --- |
| Decoración | Cuando se define la clase, es decir, cuando se importa su archivo. Lanza un decorador, o una función llamada en una declaración, como `configure()`, `contract()` o `cors()` |
| Creación | `ChoWeb.create`, `ChoMessage.create` y `ChoMessage.from` rechazan. `ChoCommand.create` y `new Injector()` lanzan |
| Inicio | `serve()` y `app.start()` rechazan |
| Llamada | La función nombrada lanza cuando se la llama, después de crear la aplicación |
| Ejecución | Mientras se maneja una petición, un comando o un mensaje. Salvo que la fila diga otra cosa, el error va al manejador de errores de la ruta, del comando o de la suscripción |
| Cierre | `app.close()` e `injector.dispose()` rechazan |

## @chojs/core {#chojs-core}

El motor de inyección de dependencias. Todos los paquetes de aplicación se construyen sobre él, así que estos códigos aparecen en aplicaciones web, de comandos y de mensajes. [Inyectar un servicio en un controlador](/es/di/overview)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_CORE_ALREADY_DECORATED">`CHO_CORE_ALREADY_DECORATED`</span> | Una clase tiene un segundo decorador entre `@Injectable`, `@Module` y `@Controller` | Decoración |
| <span id="CHO_CORE_AMBIGUOUS_TOKEN">`CHO_CORE_AMBIGUOUS_TOKEN`</span> | Un módulo usa un token que dos de sus imports exportan como instancias distintas | Creación. También rechaza `injector.resolve()` para ese token |
| <span id="CHO_CORE_CIRCULAR_DEPENDENCY">`CHO_CORE_CIRCULAR_DEPENDENCY`</span> | Unos módulos se importan entre sí en círculo, o unos proveedores de un módulo dependen unos de otros en círculo. El mensaje muestra la cadena | Creación |
| <span id="CHO_CORE_CREATE_FAILED">`CHO_CORE_CREATE_FAILED`</span> | Una factoría o un constructor lanzó. El error original es la `cause` | Cuando se crea el valor. Creación para una aplicación web o de mensajes, que lo crea todo. Ejecución para un comando, que crea lo que necesita el comando seleccionado. Rechaza `injector.init()` e `injector.resolve()` |
| <span id="CHO_CORE_DISPOSED">`CHO_CORE_DISPOSED`</span> | El inyector fue liberado y se le pide un valor | Rechaza `injector.init()` e `injector.resolve()` después de `dispose()`. Rechaza `ChoMessage.from` sobre un inyector liberado que tiene un controlador por resolver |
| <span id="CHO_CORE_DISPOSE_FAILED">`CHO_CORE_DISPOSE_FAILED`</span> | Un valor no se pudo liberar. El error original es la `cause` | Cierre. El rechazo es un `AggregateError`, y cada entrada de sus `errors` tiene este código. Los demás valores se liberan igualmente |
| <span id="CHO_CORE_DUPLICATE_CATCH">`CHO_CORE_DUPLICATE_CATCH`</span> | Una clase o un método tiene un segundo `@Catch` | Decoración |
| <span id="CHO_CORE_DUPLICATE_OVERRIDE">`CHO_CORE_DUPLICATE_OVERRIDE`</span> | Dos entradas de `overrides` reemplazan el mismo token | Creación |
| <span id="CHO_CORE_DUPLICATE_TOKEN">`CHO_CORE_DUPLICATE_TOKEN`</span> | Un token se declara más de una vez en un módulo | Creación |
| <span id="CHO_CORE_INVALID_ERROR_HANDLER">`CHO_CORE_INVALID_ERROR_HANDLER`</span> | Un manejador de errores no es una función ni una clase con un método `handle` | Decoración para el argumento de `@Catch`. Creación para la opción `onError`, y para una clase sin `handle` |
| <span id="CHO_CORE_INVALID_EXPORT">`CHO_CORE_INVALID_EXPORT`</span> | Un módulo exporta un token que ni provee ni importa, o exporta un módulo importado | Creación |
| <span id="CHO_CORE_INVALID_MIDDLEWARE">`CHO_CORE_INVALID_MIDDLEWARE`</span> | Un middleware no es una función ni una clase con un método `handle` | Decoración para los argumentos de `@Middlewares`. Creación para una clase sin `handle` |
| <span id="CHO_CORE_INVALID_MIDDLEWARE_RESULT">`CHO_CORE_INVALID_MIDDLEWARE_RESULT`</span> | Un middleware devolvió un valor que no es un resultado de su aplicación: una `Response` para HTTP, un código de salida para un comando | Ejecución |
| <span id="CHO_CORE_INVALID_OPTION">`CHO_CORE_INVALID_OPTION`</span> | Una opción de un decorador o de `configure()` tiene un tipo incorrecto: una opción de lista que no es un array, una dependencia o un export que no es una clase, un símbolo ni un token, un import o un controlador que no es una clase, un `name` de `configure()` que no es un string no vacío | Decoración |
| <span id="CHO_CORE_INVALID_OVERRIDE">`CHO_CORE_INVALID_OVERRIDE`</span> | Una entrada de `overrides` no es un objeto proveedor creado con `provider()` | Creación |
| <span id="CHO_CORE_INVALID_PROVIDER">`CHO_CORE_INVALID_PROVIDER`</span> | Un objeto proveedor está mal formado: no es un objeto, no tiene `provide` o no tiene `factory`, o su `deps` no es una lista de tokens | Decoración, por `@Module` y `configure()` |
| <span id="CHO_CORE_INVALID_TARGET">`CHO_CORE_INVALID_TARGET`</span> | Un decorador está sobre algo que no puede decorar: `@Middlewares` o `@Catch` sobre un método estático, privado o con nombre de símbolo, o un decorador sobre algo que no es una clase ni un método | Decoración |
| <span id="CHO_CORE_METADATA_FORMAT">`CHO_CORE_METADATA_FORMAT`</span> | Los metadatos de una clase los escribió una copia de `@chojs/core` con otro formato de metadatos: hay dos versiones del núcleo cargadas en un mismo proceso | Decoración o creación, allí donde se lee o se escribe un registro |
| <span id="CHO_CORE_MISPLACED_PROVIDER">`CHO_CORE_MISPLACED_PROVIDER`</span> | Un controlador o un módulo aparece en `providers` | Creación |
| <span id="CHO_CORE_MISSING_MIDDLEWARE_RESULT">`CHO_CORE_MISSING_MIDDLEWARE_RESULT`</span> | Un middleware de una ruta HTTP o de un comando no devolvió nada y no llamó a `next()` | Ejecución |
| <span id="CHO_CORE_NEXT_CALLED_TWICE">`CHO_CORE_NEXT_CALLED_TWICE`</span> | Un middleware llamó a `next()` más de una vez | Ejecución |
| <span id="CHO_CORE_NOT_A_CLASS">`CHO_CORE_NOT_A_CLASS`</span> | El módulo raíz que se pasa a `create` o a `new Injector()` no es una clase. El mismo código se usa para una entrada de `controllers` que no es una clase cuando se lee el grafo | Creación |
| <span id="CHO_CORE_NOT_A_CONTROLLER">`CHO_CORE_NOT_A_CONTROLLER`</span> | Una clase de `controllers` no tiene `@Controller` | Creación |
| <span id="CHO_CORE_NOT_A_MODULE">`CHO_CORE_NOT_A_MODULE`</span> | La raíz o una clase importada no tiene `@Module`, o `configure()` recibe una clase que no es un módulo | Creación. Decoración para `configure()` |
| <span id="CHO_CORE_NOT_INJECTABLE">`CHO_CORE_NOT_INJECTABLE`</span> | Una clase de `providers` no tiene `@Injectable` | Creación |
| <span id="CHO_CORE_NOT_VISIBLE">`CHO_CORE_NOT_VISIBLE`</span> | `injector.resolve(token, module)` pide un token que no está en el ámbito de ese módulo | Rechaza `injector.resolve()` |
| <span id="CHO_CORE_UNKNOWN_MODULE">`CHO_CORE_UNKNOWN_MODULE`</span> | `injector.resolve(token, module)` nombra un módulo que no forma parte de la aplicación | Rechaza `injector.resolve()` |
| <span id="CHO_CORE_UNKNOWN_OPTION">`CHO_CORE_UNKNOWN_OPTION`</span> | Un decorador o una función que comprueba sus opciones recibe una opción que no existe, por ejemplo `deps` en lugar de `dependencies`. El mensaje enumera las opciones conocidas | Decoración para un decorador. En los demás casos, cuando se llama a la función: `configure()`, `validate()`, `ChoMessage.create`, `app.mount`, `new HttpError()`, `openApi()`, el constructor de un linker y otras |
| <span id="CHO_CORE_UNKNOWN_OVERRIDE">`CHO_CORE_UNKNOWN_OVERRIDE`</span> | Una entrada de `overrides` reemplaza un token que ningún módulo de la aplicación provee | Creación |
| <span id="CHO_CORE_UNRESOLVED_DEPENDENCY">`CHO_CORE_UNRESOLVED_DEPENDENCY`</span> | Una dependencia de un proveedor o de un controlador no se provee en su módulo, y ningún módulo importado la exporta. El mensaje nombra el argumento, el consumidor y el módulo | Creación |

## @chojs/web {#chojs-web}

Aplicaciones HTTP, el router integrado y `serve`. [Traducir los fallos de una ruta en respuestas HTTP](/es/web/error-handling)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_WEB_CLOSED">`CHO_WEB_CLOSED`</span> | Se llama a `app.mount` en una aplicación que ya se cerró | Llamada: `app.mount`. Una petición a una aplicación cerrada recibe un `503`, sin error |
| <span id="CHO_WEB_CREATE_FAILED">`CHO_WEB_CREATE_FAILED`</span> | No se pudo crear una clase de middleware o una clase de manejador de errores. El error del inyector es la `cause` | Creación |
| <span id="CHO_WEB_DUPLICATE_DECORATOR">`CHO_WEB_DUPLICATE_DECORATOR`</span> | Un método tiene un segundo decorador de método HTTP, un segundo `@Args` o un segundo `@Doc`, o tiene a la vez un decorador de petición y un decorador de evento de socket. Una clase tiene un segundo `@Doc` | Decoración |
| <span id="CHO_WEB_DUPLICATE_ROUTE">`CHO_WEB_DUPLICATE_ROUTE`</span> | Dos manejadores tienen el mismo método y el mismo path, dos módulos declaran un mismo controlador, o `app.mount` añade una ruta que ya existe. Dos paths que solo difieren en el nombre de un parámetro son el mismo path | Creación. Llamada: `app.mount` |
| <span id="CHO_WEB_INVALID_ARGUMENT">`CHO_WEB_INVALID_ARGUMENT`</span> | Un argumento de `@Args` no es una función. O `Param`, `Query`, `Header`, `Body` o `Form` recibe una clave que no es un string, un validador que no lo es, o algo después del validador | Decoración |
| <span id="CHO_WEB_INVALID_EVENT">`CHO_WEB_INVALID_EVENT`</span> | Un manejador `@Sse` emitió algo que no es un evento: no es un string ni un objeto con `data`, un `event` o un `id` con un salto de línea, un `retry` que no es un número entero de milisegundos, o un `data` que no se puede serializar como JSON | Ejecución. El stream se corta. No se llama a ningún manejador de errores, porque la respuesta ya empezó |
| <span id="CHO_WEB_INVALID_HANDLER">`CHO_WEB_INVALID_HANDLER`</span> | `app.mount` recibe un manejador que no es una función. O `serve`, `bunOptions` o `nodeUpgrade` recibe algo que no es ni una aplicación ni un manejador de peticiones | Llamada: `app.mount`, `bunOptions`, `nodeUpgrade`. Inicio: `serve` |
| <span id="CHO_WEB_INVALID_METHOD">`CHO_WEB_INVALID_METHOD`</span> | `app.mount` recibe un método que no es `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD` ni `OPTIONS` | Llamada: `app.mount` |
| <span id="CHO_WEB_INVALID_MIDDLEWARE">`CHO_WEB_INVALID_MIDDLEWARE`</span> | Un middleware de las opciones de `app.mount` o de `ChoLinker` no es una función | Llamada: `app.mount`. Creación para `ChoLinker` |
| <span id="CHO_WEB_INVALID_OPTION">`CHO_WEB_INVALID_OPTION`</span> | Una opción tiene un valor que no puede tener. `@Doc`: una opción de manejador en una clase, `operationId`, `security`, un `contentType`. `@Sse`: `method`, `keepAlive`. `new HttpError()`: el mensaje, las opciones, las cabeceras. `serve`: `closeTimeout`, `maxPayload` | Decoración para `@Doc` y `@Sse`. Ejecución para `new HttpError()`, lo lanza el constructor. Inicio para `serve` |
| <span id="CHO_WEB_INVALID_ROUTE">`CHO_WEB_INVALID_ROUTE`</span> | Una ruta no es un string, o incumple una regla de la sintaxis de rutas: un `/` al principio o al final, un segmento vacío, `.` o `..`, un carácter que un segmento de path de URL no admite, un comodín, un parámetro mal formado, un nombre de parámetro usado dos veces | Decoración para la ruta de un manejador. Creación para el prefijo, para la ruta de un módulo o de un controlador, y para el path completo. Llamada: `app.mount` |
| <span id="CHO_WEB_INVALID_SOCKET">`CHO_WEB_INVALID_SOCKET`</span> | El socket de un controlador está mal declarado: dos métodos para un mismo decorador de socket, métodos de evento sin un método `@Ws`, o `@Middlewares`, `@Catch`, `@Args` o `@Doc` sobre un método de evento. También, llamar dos veces al `accept()` de un upgrade | Creación. Llamada para `accept()`, al que solo llama una integración de servidor a medida |
| <span id="CHO_WEB_INVALID_SOCKET_RESULT">`CHO_WEB_INVALID_SOCKET_RESULT`</span> | Un manejador `@Ws` o un método de evento devolvió un valor que no se puede enviar por un socket, o `socket.send` recibió uno. Se aceptan un string, bytes y un valor que JSON pueda contener | Ejecución. Desde el manejador `@Ws`, hace fallar la petición y va al manejador de errores. Desde un método de evento o `socket.send`, el socket se cierra con `1011` |
| <span id="CHO_WEB_INVALID_SSE_RESULT">`CHO_WEB_INVALID_SSE_RESULT`</span> | Un manejador `@Sse` devolvió algo que no es ni un iterable asíncrono ni una `Response` | Ejecución |
| <span id="CHO_WEB_INVALID_STATUS">`CHO_WEB_INVALID_STATUS`</span> | `new HttpError(status)` recibe un estado que no es un número entero de 400 a 599 | Ejecución, lo lanza el constructor |
| <span id="CHO_WEB_INVALID_TARGET">`CHO_WEB_INVALID_TARGET`</span> | Un decorador de método HTTP o un decorador de socket está sobre un método estático, privado o con nombre de símbolo | Decoración |
| <span id="CHO_WEB_NO_SERVER">`CHO_WEB_NO_SERVER`</span> | Se llama a `serve` en un runtime para el que no tiene servidor. Sirve en Deno, Node.js y Bun | Inicio. En otro runtime, pasa `app.handler` al punto de entrada del runtime |
| <span id="CHO_WEB_NO_URL_PATTERN">`CHO_WEB_NO_URL_PATTERN`</span> | El router integrado necesita la API URL Pattern (`URLPattern`), y el runtime no la tiene | Creación, con el linker predeterminado. Otro linker, como `HonoLinker`, no la necesita |
| <span id="CHO_WEB_UNKNOWN_PARAM">`CHO_WEB_UNKNOWN_PARAM`</span> | `Param("x")` en `@Args` nombra un parámetro que no está en el path de su ruta | Creación |

## @chojs/command {#chojs-command}

Aplicaciones de línea de comandos. `ChoCommand.create` es síncrono, así que lanza. [Informa de los fallos y los códigos de salida](/es/command/errors)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_COMMAND_AMBIGUOUS_CLASS">`CHO_COMMAND_AMBIGUOUS_CLASS`</span> | Varios imports del módulo que la usa exportan una misma clase de middleware o de manejador de errores | Creación |
| <span id="CHO_COMMAND_DUPLICATE_ACTION">`CHO_COMMAND_DUPLICATE_ACTION`</span> | Dos métodos `@Action` tienen el mismo nombre, o dos módulos declaran un mismo controlador con una acción | Creación |
| <span id="CHO_COMMAND_DUPLICATE_DECORATOR">`CHO_COMMAND_DUPLICATE_DECORATOR`</span> | Un método tiene un segundo `@Main` o `@Action` | Decoración |
| <span id="CHO_COMMAND_DUPLICATE_MAIN">`CHO_COMMAND_DUPLICATE_MAIN`</span> | La aplicación tiene más de un método `@Main` | Creación |
| <span id="CHO_COMMAND_INVALID_ARGUMENT">`CHO_COMMAND_INVALID_ARGUMENT`</span> | El nombre de un `@Action` está vacío, no es un string, contiene espacios en blanco o empieza por `-`. O el texto de `@Help` está vacío o no es un string | Decoración |
| <span id="CHO_COMMAND_INVALID_FLAGS">`CHO_COMMAND_INVALID_FLAGS`</span> | Los flags de `@Main` o `@Action` no son un objeto, `boolean`, `string`, `collect` o `negatable` no es un array de nombres de flags, o `alias`, `default` o `describe` no es un objeto | Decoración |
| <span id="CHO_COMMAND_INVALID_METHOD">`CHO_COMMAND_INVALID_METHOD`</span> | La instancia del controlador no tiene ninguna función con el nombre del método del comando: algo la reemplazó | Ejecución. Sin un manejador de errores, `run()` imprime `Error:` con el mensaje y resuelve a `1` |
| <span id="CHO_COMMAND_INVALID_TARGET">`CHO_COMMAND_INVALID_TARGET`</span> | `@Main` o `@Action` está sobre un método estático, privado o con nombre de símbolo | Decoración |
| <span id="CHO_COMMAND_MIXED_COMMANDS">`CHO_COMMAND_MIXED_COMMANDS`</span> | La aplicación tiene a la vez un método `@Main` y métodos `@Action` | Creación |
| <span id="CHO_COMMAND_NOT_VISIBLE">`CHO_COMMAND_NOT_VISIBLE`</span> | Una clase de middleware o de manejador de errores no se provee en el módulo que la usa, y ningún import de ese módulo la exporta. Para la opción `onError`, el módulo es la raíz | Creación |
| <span id="CHO_COMMAND_NO_COMMANDS">`CHO_COMMAND_NO_COMMANDS`</span> | Ningún controlador de la aplicación tiene un método `@Main` o `@Action` | Creación |
| <span id="CHO_COMMAND_RESERVED_FLAG">`CHO_COMMAND_RESERVED_FLAG`</span> | Un comando declara el flag `help` o `version`, que la aplicación se reserva | Decoración |

Una acción desconocida no es un error. `run()` imprime un mensaje y resuelve a `1`. No se lanza nada, y no tiene código.

## @chojs/message {#chojs-message}

Consumidores de mensajes, contratos y el cliente tipado. [Decidir si una entrega fallida queda resuelta](/es/message/error-handling)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_MESSAGE_CLOSED">`CHO_MESSAGE_CLOSED`</span> | Se llama a `app.start()` o a `app.handle()` después de `app.close()` | Rechaza `app.start()` y `app.handle()` |
| <span id="CHO_MESSAGE_CREATE_FAILED">`CHO_MESSAGE_CREATE_FAILED`</span> | No se pudo crear una clase de middleware o una clase de manejador de errores. El error del inyector es la `cause` | Creación |
| <span id="CHO_MESSAGE_DUPLICATE_DECORATOR">`CHO_MESSAGE_DUPLICATE_DECORATOR`</span> | Un método tiene un segundo `@Subscribe`, un segundo `@Args` o un segundo `@Doc`, o `@Args` está sobre el manejador de un contrato. Una clase tiene un segundo `@Doc` | Decoración |
| <span id="CHO_MESSAGE_DUPLICATE_TOPIC">`CHO_MESSAGE_DUPLICATE_TOPIC`</span> | Dos manejadores tienen el mismo topic completo | Creación |
| <span id="CHO_MESSAGE_INVALID_ARGUMENT">`CHO_MESSAGE_INVALID_ARGUMENT`</span> | Un argumento de `@Args` no es una función. O `Value`, `Key` o `Header` recibe una clave o un validador que no admite. O `validate()` recibe unas opciones que no son un objeto, o un `onInvalid` que no es una función | Decoración |
| <span id="CHO_MESSAGE_INVALID_CLIENT">`CHO_MESSAGE_INVALID_CLIENT`</span> | `new ChoMessageClient()` recibe algo que no es un emisor, u opciones que no son válidas. O un `timeout` no es un número de milisegundos mayor que 0. O `localSender()` recibe algo que no es una aplicación | Llamada: el constructor y `localSender()` lanzan. Un `timeout` incorrecto en una petición rechaza `client.request()` |
| <span id="CHO_MESSAGE_INVALID_CONTRACT">`CHO_MESSAGE_INVALID_CONTRACT`</span> | `contract()` recibe unas opciones que no son un objeto, o un `request` o un `reply` que no es un validador. O el cliente recibe algo que no es un contrato | Decoración para `contract()`. Ejecución para el cliente: rechaza `client.publish()` y `client.request()` |
| <span id="CHO_MESSAGE_INVALID_INJECTOR">`CHO_MESSAGE_INVALID_INJECTOR`</span> | `ChoMessage.from` recibe algo que no es un inyector | Creación |
| <span id="CHO_MESSAGE_INVALID_MESSAGE">`CHO_MESSAGE_INVALID_MESSAGE`</span> | Un argumento de un manejador validado no es válido, o su valor no es JSON, y `onInvalid` no resolvió el mensaje. Lo que lanzó un método `parse` es la `cause` | Ejecución. Los adaptadores de Kafka y de JetStream no vuelven a entregar ese mensaje |
| <span id="CHO_MESSAGE_INVALID_OPTION">`CHO_MESSAGE_INVALID_OPTION`</span> | Una opción del `@Doc` de mensajes tiene un valor que no puede tener: una opción de manejador en una clase, un `operationId` que no es un string, un `reply` que no es un objeto, un `schema` que no es un validador. O `@Doc` da un esquema de réplica al manejador de un contrato que ya tiene uno | Decoración. Creación para el esquema de réplica del manejador de un contrato |
| <span id="CHO_MESSAGE_INVALID_REPLY">`CHO_MESSAGE_INVALID_REPLY`</span> | Lo que devolvió un manejador no puede ser una réplica: no son bytes, ni un string, ni un valor que JSON pueda contener. O `new ChoMessageReply()` recibe cabeceras que no son strings, una cabecera sin nombre, u otra réplica como valor | Ejecución |
| <span id="CHO_MESSAGE_INVALID_REPLY_ERROR">`CHO_MESSAGE_INVALID_REPLY_ERROR`</span> | `new ReplyError()` recibe un código que no es un número entero igual o mayor que 1, o una descripción u opciones de tipo incorrecto | Ejecución, lo lanza el constructor |
| <span id="CHO_MESSAGE_INVALID_TARGET">`CHO_MESSAGE_INVALID_TARGET`</span> | `@Subscribe` está sobre un método estático, privado o con nombre de símbolo | Decoración |
| <span id="CHO_MESSAGE_INVALID_TOPIC">`CHO_MESSAGE_INVALID_TOPIC`</span> | Un topic no es un string, o incumple una regla de la sintaxis de topics: un comodín, un carácter que no es una letra, un dígito, `_` ni `-` en un segmento, un `.` al principio o al final, un segmento vacío. O un manejador no tiene topic en ningún nivel, o falta el topic de un contrato | Decoración para `@Subscribe` y `contract()`. Creación para el prefijo, para el topic de un módulo o de un controlador, y para el topic completo |
| <span id="CHO_MESSAGE_INVALID_VALUE">`CHO_MESSAGE_INVALID_VALUE`</span> | El valor de una entrega no son ni bytes ni un string. O el cliente recibe un valor que JSON no puede contener | Ejecución. Rechaza `app.handle()`, `client.publish()` y `client.request()` |
| <span id="CHO_MESSAGE_NO_LINKER">`CHO_MESSAGE_NO_LINKER`</span> | Se llama a `app.start()` en una aplicación creada sin linker | Inicio |
| <span id="CHO_MESSAGE_NO_REPLIES">`CHO_MESSAGE_NO_REPLIES`</span> | Se llama a `client.request()` sobre un emisor cuyo broker no tiene réplicas, como el emisor de Kafka | Ejecución. Rechaza `client.request()` |
| <span id="CHO_MESSAGE_NO_RESPONDERS">`CHO_MESSAGE_NO_RESPONDERS`</span> | Nadie escucha el topic de una petición. El error de la biblioteca cliente es la `cause` | Ejecución. Rechaza `client.request()`. Lo crea el emisor del adaptador |
| <span id="CHO_MESSAGE_REQUEST_TIMEOUT">`CHO_MESSAGE_REQUEST_TIMEOUT`</span> | No llegó a tiempo ninguna respuesta a una petición | Ejecución. Rechaza `client.request()`. Lo crea el emisor del adaptador |
| <span id="CHO_MESSAGE_UNEXPECTED_REPLY">`CHO_MESSAGE_UNEXPECTED_REPLY`</span> | La réplica a una petición no es JSON, o el validador de réplica del contrato la rechazó | Ejecución. Rechaza `client.request()` |
| <span id="CHO_MESSAGE_UNKNOWN_TOPIC">`CHO_MESSAGE_UNKNOWN_TOPIC`</span> | Se llama a `app.handle()` para un topic que no tiene manejador | Rechaza `app.handle()` |

## @chojs/openapi {#chojs-openapi}

`openApi` genera el documento cuando se la llama, así que lanza lo que lanza `openApiDocument`. Una ruta que no es válida o que ya está ocupada tiene el código de `app.mount`: [`CHO_WEB_INVALID_ROUTE`](#CHO_WEB_INVALID_ROUTE) o [`CHO_WEB_DUPLICATE_ROUTE`](#CHO_WEB_DUPLICATE_ROUTE). [Publica un documento OpenAPI](/es/web/openapi)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_OPENAPI_DUPLICATE_OPERATION_ID">`CHO_OPENAPI_DUPLICATE_OPERATION_ID`</span> | Dos operaciones tienen el mismo `operationId` | Llamada: `openApiDocument`, `openApi` |
| <span id="CHO_OPENAPI_INVALID_OPTION">`CHO_OPENAPI_INVALID_OPTION`</span> | No hay opciones, o `info` no tiene título o no tiene versión. Para `docsPage`, no hay `url` | Llamada: `openApiDocument`, `openApi`, `docsPage` |
| <span id="CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME">`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`</span> | El `security` de un `@Doc`, o la opción `security`, nombra un esquema que no está en `securitySchemes` | Llamada: `openApiDocument`, `openApi` |
| <span id="CHO_OPENAPI_UNKNOWN_UI">`CHO_OPENAPI_UNKNOWN_UI`</span> | `ui` no es `"redoc"`, `"scalar"`, `"swagger"` ni una función que devuelve el HTML. `openApi` también acepta `false` | Llamada: `openApi`, `docsPage` |

## @chojs/asyncapi {#chojs-asyncapi}

`asyncApi` genera el documento cuando se la llama, así que lanza lo que lanza `asyncApiDocument`. Un error en un `@Doc` de mensajes es [`CHO_MESSAGE_INVALID_OPTION`](#CHO_MESSAGE_INVALID_OPTION). [Publica documentación AsyncAPI para consumidores de mensajes](/es/message/asyncapi)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_ASYNCAPI_DUPLICATE_OPERATION_ID">`CHO_ASYNCAPI_DUPLICATE_OPERATION_ID`</span> | Dos operaciones tienen el mismo id | Llamada: `asyncApiDocument`, `asyncApi` |
| <span id="CHO_ASYNCAPI_INVALID_OPTION">`CHO_ASYNCAPI_INVALID_OPTION`</span> | Un argumento o una opción no es lo que debe ser. `asyncApiDocument`: el primer argumento no es una aplicación de mensajes, no hay opciones, `info` no tiene título o no tiene versión, `servers` no es un objeto de servidores con un `host` y un `protocol`, `sends` no es un objeto de contratos. `asyncApi`: el primer argumento no es una aplicación web, o `ui` no es ni una función ni `false`. `docsPage`: el primer argumento no es un documento AsyncAPI, o `title` o `url` no es un string | Llamada: `asyncApiDocument`, `asyncApi`, `docsPage` |

## @chojs/dev {#chojs-dev}

Las herramientas de desarrollo lanzan cuando se las llama. Una aplicación cuyas dependencias no se pueden enlazar no lanza nada: su error está en `graph.error`. Unos metadatos no válidos tienen el código del núcleo, y una ruta de `devRoutes` que no es válida o que ya está ocupada tiene el código de `app.mount`. [Inspecciona una aplicación](/es/advanced/inspect-application)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_DEV_INVALID_OPTION">`CHO_DEV_INVALID_OPTION`</span> | Las opciones o una regla de un filtro no son lo que deben ser: `title` o `assets` no es un string, `types` o `kinds` no es un array o nombra un valor que no existe, `search` no es un string, `around` no es el id de un nodo, `depth` no es un número entero igual o mayor que 0 | Llamada: todas las funciones que reciben opciones o un filtro |
| <span id="CHO_DEV_INVALID_TARGET">`CHO_DEV_INVALID_TARGET`</span> | El destino no es una clase de módulo raíz, un inyector, una aplicación ni un grafo creado por `inspect` | Llamada: todas las funciones del paquete |
| <span id="CHO_DEV_UNKNOWN_NODE">`CHO_DEV_UNKNOWN_NODE`</span> | `around` nombra un nodo que el grafo no tiene | Llamada: `filterGraph`, y `toMermaid` y `toDot` con un filtro |

## @chojs/prompt {#chojs-prompt}

Preguntas en una terminal. [Haz preguntas en una terminal](/es/command/prompts)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_PROMPT_BUSY">`CHO_PROMPT_BUSY`</span> | Se hace una pregunta mientras otra sigue abierta | Ejecución. Rechaza la pregunta |
| <span id="CHO_PROMPT_CANCELLED">`CHO_PROMPT_CANCELLED`</span> | La pregunta se canceló con Ctrl+C, o con Ctrl+D sobre un texto vacío | Ejecución. Rechaza la pregunta |
| <span id="CHO_PROMPT_INVALID_OPTION">`CHO_PROMPT_INVALID_OPTION`</span> | Una opción de una pregunta no es lo que debe ser: las opciones no son un objeto, `message` está vacío o no es un texto, `choices` está vacío o no es una lista, una opción de `choices` no es un objeto con un `value`, dos de ellas tienen el mismo valor, o el `default` de `select` no es el valor de ninguna | Ejecución. Se lanza, no se rechaza, cuando se hace la pregunta y antes de dibujar nada |
| <span id="CHO_PROMPT_NO_TERMINAL">`CHO_PROMPT_NO_TERMINAL`</span> | La terminal no es interactiva, así que nadie puede responder | Ejecución. Rechaza la pregunta |

## @chojs/vendor-cho {#chojs-vendor-cho}

Los middlewares HTTP integrados. Una petición que un middleware rechaza es una `Response`, no un error. [Middleware integrado (`@chojs/vendor-cho`)](/es/adapters/middlewares)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_VENDOR_BODY_TOO_LARGE">`CHO_VENDOR_BODY_TOO_LARGE`</span> | Un cuerpo que `bodyLimit` cuenta mientras se lee superó `maxSize` | Ejecución. La lectura del cuerpo en el manejador falla con él. Nunca es el resultado de la petición: `bodyLimit` responde con su rechazo, `413` de forma predeterminada |
| <span id="CHO_VENDOR_INVALID_OPTION">`CHO_VENDOR_INVALID_OPTION`</span> | Una opción de `cors`, `bodyLimit`, `secureHeaders`, `timeout`, `basicAuth`, `bearerAuth` o `compress` no pasa su comprobación | Decoración: cuando se crea el middleware, allí donde se declara la aplicación |

## @chojs/vendor-hono {#chojs-vendor-hono}

El adaptador de Hono. El error de Hono por una ruta montada demasiado tarde, y lo que lanza un middleware de Hono, se quedan como son. [Sirve rutas de chō con Hono](/es/adapters/hono)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_HONO_ALREADY_LINKED">`CHO_HONO_ALREADY_LINKED`</span> | Un mismo `HonoLinker` se pasa a una segunda aplicación | Creación |
| <span id="CHO_HONO_WRONG_ADAPTER">`CHO_HONO_WRONG_ADAPTER`</span> | Un middleware creado con `fromHono()` se ejecuta en una aplicación que no se creó con un `HonoLinker` | Ejecución |

## @chojs/vendor-fastify {#chojs-vendor-fastify}

El adaptador de Fastify. [Sirve rutas de chō con Fastify](/es/adapters/fastify)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_FASTIFY_ALREADY_LINKED">`CHO_FASTIFY_ALREADY_LINKED`</span> | Un mismo `FastifyLinker` se pasa a una segunda aplicación | Creación |
| <span id="CHO_FASTIFY_HOOK_FAILED">`CHO_FASTIFY_HOOK_FAILED`</span> | Un hook envuelto con `fromFastify()` lanzó o rechazó sin ningún valor de error | Ejecución |
| <span id="CHO_FASTIFY_MOUNT_TOO_LATE">`CHO_FASTIFY_MOUNT_TOO_LATE`</span> | Se llama a `app.mount` cuando la aplicación de Fastify ya está lista: después de `listen()`, de `ready()` o de la primera petición | Llamada: `app.mount` |
| <span id="CHO_FASTIFY_NO_SOCKET">`CHO_FASTIFY_NO_SOCKET`</span> | Una ruta actualiza su petición a un WebSocket (`@Ws`), y este adaptador no actualiza conexiones | Creación. Llamada: `app.mount` |
| <span id="CHO_FASTIFY_WRONG_ADAPTER">`CHO_FASTIFY_WRONG_ADAPTER`</span> | Un middleware creado con `fromFastify()` se ejecuta en una aplicación que no se creó con un `FastifyLinker` | Ejecución |

## @chojs/vendor-kafka {#chojs-vendor-kafka}

El adaptador de Kafka. Un error de la biblioteca cliente que no es uno de estos llega a `onFatal` tal cual, sin código. [Consumir eventos de inventario desde Kafka](/es/message/kafka)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_KAFKA_ALREADY_LINKED">`CHO_KAFKA_ALREADY_LINKED`</span> | Un mismo `KafkaLinker` se pasa a una segunda aplicación | Creación |
| <span id="CHO_KAFKA_CONSUME_FAILED">`CHO_KAFKA_CONSUME_FAILED`</span> | El stream de mensajes terminó, y el consumidor no pudo volver a suscribirse a los topics. El error original es la `cause` | Ejecución. El consumidor se detiene y el error llega a `onFatal` |
| <span id="CHO_KAFKA_DEAD_LETTER_FAILED">`CHO_KAFKA_DEAD_LETTER_FAILED`</span> | Un mensaje muerto no se pudo enviar al topic de dead letter. El offset no se confirma | Ejecución. El consumidor se detiene y el error llega a `onFatal` |
| <span id="CHO_KAFKA_INVALID_DEAD_LETTER">`CHO_KAFKA_INVALID_DEAD_LETTER`</span> | El topic de dead letter de un topic es el propio topic | Creación |
| <span id="CHO_KAFKA_INVALID_OPTION">`CHO_KAFKA_INVALID_OPTION`</span> | Falta una opción de `KafkaLinker` o es incorrecta, por ejemplo no hay `brokers` | Llamada: `new KafkaLinker()` |
| <span id="CHO_KAFKA_INVALID_TOPIC">`CHO_KAFKA_INVALID_TOPIC`</span> | Un topic supera los 249 caracteres que Kafka acepta | Creación |
| <span id="CHO_KAFKA_NO_DEAD_LETTER">`CHO_KAFKA_NO_DEAD_LETTER`</span> | Un mensaje falló en todos los intentos, y no hay opción `deadLetter`. El offset no se confirma. El error del manejador es la `cause` | Ejecución. El consumidor se detiene y el error llega a `onFatal` |
| <span id="CHO_KAFKA_NOT_LINKED">`CHO_KAFKA_NOT_LINKED`</span> | `linker.sender` se usa antes de crear la aplicación: todavía no hay productor | Ejecución. Rechaza la publicación |

## @chojs/vendor-nats {#chojs-vendor-nats}

El adaptador de NATS, para Core NATS y JetStream. Un error de la opción `connect` rechaza `app.start()` tal cual, sin código. [Pide una réplica a un servicio sobre NATS](/es/message/nats) · [Entregar eventos de inventario con NATS JetStream](/es/message/jetstream)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_NATS_ALREADY_LINKED">`CHO_NATS_ALREADY_LINKED`</span> | Un mismo `NatsLinker` se pasa a una segunda aplicación | Creación |
| <span id="CHO_NATS_CONNECTION_CLOSED">`CHO_NATS_CONNECTION_CLOSED`</span> | La conexión con NATS se cerró, y el cliente no vuelve a conectarse. La aplicación ya no recibe mensajes | Ejecución. El error llega a `onFatal` |
| <span id="CHO_NATS_CONSUMER_FAILED">`CHO_NATS_CONSUMER_FAILED`</span> | No se pudo crear un consumidor de JetStream. El error del cliente es la `cause` | Inicio |
| <span id="CHO_NATS_DEAD_LETTER_FAILED">`CHO_NATS_DEAD_LETTER_FAILED`</span> | Un mensaje muerto no se pudo publicar en su subject de dead letter. El mensaje se entrega de nuevo | Ejecución. Se registra en `cho:nats`, y no detiene nada |
| <span id="CHO_NATS_DUPLICATE_CONSUMER">`CHO_NATS_DUPLICATE_CONSUMER`</span> | Dos topics dan el mismo nombre de consumidor duradero. Un `.` de un topic se convierte en un `_` del nombre, así que `a.b_c` y `a_b.c` chocan | Inicio |
| <span id="CHO_NATS_INVALID_CONNECTION">`CHO_NATS_INVALID_CONNECTION`</span> | La opción `connect` no resolvió a una conexión de NATS | Inicio |
| <span id="CHO_NATS_INVALID_DEAD_LETTER">`CHO_NATS_INVALID_DEAD_LETTER`</span> | El subject de dead letter de un topic es el propio topic | Creación |
| <span id="CHO_NATS_INVALID_JETSTREAM">`CHO_NATS_INVALID_JETSTREAM`</span> | La opción `client` de `jetstream` no devolvió un cliente de JetStream | Inicio |
| <span id="CHO_NATS_INVALID_OPTION">`CHO_NATS_INVALID_OPTION`</span> | Falta una opción de `NatsLinker` o es incorrecta, por ejemplo no hay `queue` | Llamada: `new NatsLinker()` |
| <span id="CHO_NATS_NOT_STARTED">`CHO_NATS_NOT_STARTED`</span> | `app.linked.instance` se lee antes de que `app.start()` haya resuelto, o `linker.sender` se usa antes de llamar a `app.start()` | Ejecución. Leer `instance` lanza. El emisor rechaza |
| <span id="CHO_NATS_REPLY_FAILED">`CHO_NATS_REPLY_FAILED`</span> | Una réplica no se pudo enviar al solicitante, por ejemplo porque es mayor de lo que el servidor acepta. El error del cliente es la `cause` | Ejecución. Se registra y se pasa a `errorReply`, así que el solicitante recibe una réplica de error |
| <span id="CHO_NATS_STREAM_NOT_FOUND">`CHO_NATS_STREAM_NOT_FOUND`</span> | Un stream nombrado en `jetstream.streams` no se puede leer, o no se puede alcanzar JetStream. El adaptador no crea streams | Inicio |
| <span id="CHO_NATS_SUBSCRIPTION_FAILED">`CHO_NATS_SUBSCRIPTION_FAILED`</span> | Una suscripción o un consumidor de JetStream falló, o terminó por sí solo | Ejecución. La aplicación deja de recibir y el error llega a `onFatal` |

## @chojs/cli {#chojs-cli}

La herramienta `cho` imprime un error como `Error:` seguido del mensaje, y sale con `1`. No imprime el código: el código es lo que la herramienta compara por dentro, y lo que nombra su especificación. Una pregunta cancelada ([`CHO_PROMPT_CANCELLED`](#CHO_PROMPT_CANCELLED)) imprime `Cancelled.` y sale con `130`. [Crear un espacio de trabajo con la CLI de chō](/es/guide/create-workspace) · [Añade y ejecuta proyectos del espacio de trabajo](/es/guide/workspace-projects)

| Código | Qué falló | Cuándo se lanza |
| --- | --- | --- |
| <span id="CHO_CLI_INVALID_CONFIG">`CHO_CLI_INVALID_CONFIG`</span> | `cho.json` no es JSON, tiene un campo desconocido o incorrecto, o nombra una entrada que no es un archivo. El mensaje nombra el campo | `cho add`, `cho serve`, `cho generate` |
| <span id="CHO_CLI_INVALID_MANIFEST">`CHO_CLI_INVALID_MANIFEST`</span> | El `package.json` de la raíz del espacio de trabajo falta, no es JSON, o no tiene un `name` o un `workspaces` que la herramienta pueda usar | `cho add` |
| <span id="CHO_CLI_INVALID_NAME">`CHO_CLI_INVALID_NAME`</span> | El nombre de un espacio de trabajo, de un proyecto o de una parte generada no sigue su regla | `cho new`, `cho add`, `cho generate` |
| <span id="CHO_CLI_INVALID_OPTION">`CHO_CLI_INVALID_OPTION`</span> | Un flag que el comando no tiene, un valor que no es una de las opciones de su flag, una palabra de más, o un `--path` que no es una carpeta del proyecto | Todos los comandos, cuando leen sus argumentos |
| <span id="CHO_CLI_NO_WORKSPACE">`CHO_CLI_NO_WORKSPACE`</span> | No hay ningún `cho.json` en la carpeta actual ni en una carpeta superior | `cho add`, `cho serve`, `cho generate` |
| <span id="CHO_CLI_NOT_AN_APPLICATION">`CHO_CLI_NOT_AN_APPLICATION`</span> | El proyecto es una biblioteca: no se ejecuta, y no se genera ninguna parte en él | `cho serve`, `cho generate` |
| <span id="CHO_CLI_NOT_INSTALLED">`CHO_CLI_NOT_INSTALLED`</span> | El espacio de trabajo tiene un `package.json` y no tiene `node_modules`: los paquetes no están instalados | `cho serve` |
| <span id="CHO_CLI_NOT_STARTED">`CHO_CLI_NOT_STARTED`</span> | No se pudo iniciar el programa del runtime, normalmente porque no está instalado | `cho serve` |
| <span id="CHO_CLI_PROJECT_EXISTS">`CHO_CLI_PROJECT_EXISTS`</span> | El espacio de trabajo ya tiene un proyecto con ese nombre | `cho add` |
| <span id="CHO_CLI_TARGET_EXISTS">`CHO_CLI_TARGET_EXISTS`</span> | Una carpeta o un archivo que hay que crear ya existe: la carpeta de un espacio de trabajo o de un proyecto, el archivo de una parte. No se escribe nada | `cho new`, `cho add`, `cho generate` |
| <span id="CHO_CLI_UNKNOWN_PROJECT">`CHO_CLI_UNKNOWN_PROJECT`</span> | El espacio de trabajo no tiene ningún proyecto con ese nombre, o no se dio ningún nombre y nada indica de qué proyecto se trata | `cho serve`, `cho generate` |
| <span id="CHO_CLI_WRITE_FAILED">`CHO_CLI_WRITE_FAILED`</span> | No se pudo escribir un archivo. La `cause` dice por qué. Lo que se escribió antes se deshace | `cho new`, `cho add`, `cho generate` |
