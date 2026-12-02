---
description: "Encuentra la causa de un fallo de chō a partir de su código de error o de su síntoma, y qué hacer al respecto."
---

# Diagnosticar un fallo de la aplicación

Parte de lo que ves. Un fallo que chō notifica es un [`ChoError`](/api/core#symbol-ChoError) con un `code`: busca el código en la primera columna de las tablas de abajo. Si no se lanzó nada, busca el síntoma. Las tablas recogen los fallos más frecuentes. [Códigos de error](/es/reference/error-codes) enumera todos los códigos de todos los paquetes.

## Encontrar el código {#find-the-code}

Un `ChoError` no capturado termina el proceso, y el runtime lo imprime. Node.js y Bun imprimen el `code` debajo del mensaje. Deno imprime solo el mensaje. Para leer el código en cualquier runtime, captura el error e imprime `error.code`, como en [Comparar un código](/es/reference/error-codes#match-a-code).

Compara el código en las pruebas y en la lógica de recuperación, con [`isChoError(error, code)`](/api/core#symbol-isChoError). Registra el mensaje para la persona que corrige el problema: su redacción puede cambiar en cualquier versión.

Una excepción de tu propio código no tiene código. Te llega tal cual, o como la `cause` de un error del framework. Un [`HttpError`](/es/web/error-handling) lanzado describe una respuesta a un cliente. Un [código de salida de un comando](/es/command/errors) es el estado numérico que se devuelve al proceso.

## Encontrar el paso que falló {#find-the-step-that-failed}

Una llamada a `create` rechazada, una petición HTTP sin ruta coincidente y una entrega de mensaje fallida tienen cada una un responsable distinto. Identifica el paso antes de elegir dónde manejar el fallo.

| El fallo ocurre al… | Qué revisar primero | Recuperación |
| --- | --- | --- |
| Importar un archivo fuente | El destino y las opciones del decorador | Corrige la declaración o la configuración del compilador |
| Crear la aplicación | El ámbito de los módulos, los nombres duplicados, el linker, las factorías que se ejecutan al crear | Corrige el grafo o la configuración y crea una aplicación nueva |
| Ejecutar una ruta, un comando o una suscripción | La entrada, los middlewares y la política de errores seleccionada | Maneja el fallo en el punto de entrada correspondiente |
| Cerrar un recurso | La función de liberación y los errores anidados | Revisa cada causa del error de limpieza |

Captura un fallo esperado en el límite que puede actuar sobre él, y deja que los errores inesperados se propaguen. Conserva la `cause` original en los logs del servidor cuando una respuesta solo expone un mensaje público.

## Inyección de dependencias {#dependency-injection}

| Código o síntoma | Causa | Qué hacer |
| --- | --- | --- |
| [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/es/reference/error-codes#CHO_CORE_UNRESOLVED_DEPENDENCY) | Una dependencia no se provee en el módulo de su consumidor, y ningún módulo importado la exporta | Empieza por el módulo que nombra el mensaje. Comprueba sus proveedores y los exports de sus imports directos. Compara la identidad de los tokens: dos llamadas a `token()` con la misma descripción son dos tokens |
| [`CHO_CORE_AMBIGUOUS_TOKEN`](/es/reference/error-codes#CHO_CORE_AMBIGUOUS_TOKEN) | Dos imports exportan declaraciones distintas del mismo token | Comparte la declaración original, usa tokens separados, o provee el token en el módulo consumidor para elegir una |
| [`CHO_CORE_NOT_INJECTABLE`](/es/reference/error-codes#CHO_CORE_NOT_INJECTABLE), [`CHO_CORE_NOT_A_CONTROLLER`](/es/reference/error-codes#CHO_CORE_NOT_A_CONTROLLER), [`CHO_CORE_NOT_A_MODULE`](/es/reference/error-codes#CHO_CORE_NOT_A_MODULE) | Una clase aparece en un módulo sin su decorador | Pon `@Injectable()` en una clase de `providers`, `@Controller()` en una clase de `controllers` y `@Module()` en una clase de `imports` |
| [`CHO_CORE_MISPLACED_PROVIDER`](/es/reference/error-codes#CHO_CORE_MISPLACED_PROVIDER) | Un controlador o un módulo aparece en `providers` | Mueve un controlador a `controllers` y un módulo a `imports` |
| [`CHO_CORE_CIRCULAR_DEPENDENCY`](/es/reference/error-codes#CHO_CORE_CIRCULAR_DEPENDENCY) | Unos módulos se importan entre sí en círculo, o unos proveedores dependen unos de otros en círculo | Sigue la cadena del mensaje. Mueve los valores compartidos a un módulo que ambos consumidores puedan importar sin depender el uno del otro |
| [`CHO_CORE_UNKNOWN_OPTION`](/es/reference/error-codes#CHO_CORE_UNKNOWN_OPTION) | Un decorador o una función recibe una opción que no existe, a menudo una mal escrita | Usa una de las opciones conocidas que enumera el mensaje |
| [`CHO_CORE_CREATE_FAILED`](/es/reference/error-codes#CHO_CORE_CREATE_FAILED) | Una factoría o un constructor lanzó | Lee `error.cause` para ver la excepción original. La declaración fallida queda en caché dentro de ese inyector, así que crea una aplicación nueva después de la corrección |
| [`CHO_CORE_UNKNOWN_OVERRIDE`](/es/reference/error-codes#CHO_CORE_UNKNOWN_OVERRIDE) | Una sustitución reemplaza un token que ningún módulo provee | Reemplaza un proveedor existente, e importa el token exacto que se usa en su declaración |
| [`CHO_CORE_DISPOSED`](/es/reference/error-codes#CHO_CORE_DISPOSED) | Algo pide un valor al inyector después de que fue liberado | Comprueba que el propietario vive más que todos sus consumidores. Crea una aplicación nueva para la siguiente prueba |
| `AggregateError` al cerrar, con entradas [`CHO_CORE_DISPOSE_FAILED`](/es/reference/error-codes#CHO_CORE_DISPOSE_FAILED) | Uno o más valores lanzaron mientras se liberaban | Compara el código en cada entrada de `error.errors` y lee su `cause`. Los demás recursos se liberan igualmente |

[Comparte proveedores entre módulos](/es/di/modules) · [Inicialización y liberación de dependencias](/es/di/lifecycle)

## HTTP {#http}

| Código o síntoma | Causa | Qué hacer |
| --- | --- | --- |
| [`CHO_WEB_INVALID_ROUTE`](/es/reference/error-codes#CHO_WEB_INVALID_ROUTE) | Una ruta incumple la sintaxis de rutas | Usa `""` para la raíz, o segmentos relativos como `"books/:id"`. Quita las barras del principio y del final y los comodines |
| [`CHO_WEB_DUPLICATE_ROUTE`](/es/reference/error-codes#CHO_WEB_DUPLICATE_ROUTE) | Dos manejadores, o un manejador y una ruta montada, tienen el mismo verbo y el mismo path completo | Revisa los paths completos y los verbos. Los nombres de los parámetros no cuentan: `books/:id` y `books/:isbn` son una sola ruta |
| [`CHO_WEB_UNKNOWN_PARAM`](/es/reference/error-codes#CHO_WEB_UNKNOWN_PARAM) | `Param("x")` nombra un parámetro que no está en el path de su ruta | Usa el nombre escrito después de `:` en la ruta del manejador, de su controlador o de su módulo |
| [`CHO_WEB_NO_URL_PATTERN`](/es/reference/error-codes#CHO_WEB_NO_URL_PATTERN) | El router integrado necesita `URLPattern`, y el runtime no lo tiene | Comprueba `typeof URLPattern` en el runtime que sirve, o pasa a `ChoWeb.create` el linker del adaptador de [Hono](/es/adapters/hono) |
| [`CHO_CORE_MISSING_MIDDLEWARE_RESULT`](/es/reference/error-codes#CHO_CORE_MISSING_MIDDLEWARE_RESULT), [`CHO_CORE_NEXT_CALLED_TWICE`](/es/reference/error-codes#CHO_CORE_NEXT_CALLED_TWICE) | Un middleware no devolvió nada sin llamar a `next()`, o llamó a `next()` dos veces | Devuelve una `Response`, o devuelve `next()` exactamente una vez |
| [`CHO_FASTIFY_MOUNT_TOO_LATE`](/es/reference/error-codes#CHO_FASTIFY_MOUNT_TOO_LATE) | Se llama a `app.mount` cuando la aplicación de Fastify ya está lista | Monta antes de `listen()`, de `ready()` y de la primera petición. Con Hono, monta antes de la primera petición: ahí Hono lanza su propio error, sin código |
| [`CHO_OPENAPI_DUPLICATE_OPERATION_ID`](/es/reference/error-codes#CHO_OPENAPI_DUPLICATE_OPERATION_ID), [`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`](/es/reference/error-codes#CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME) | Dos operaciones comparten un `operationId`, o un `security` nombra un esquema que no está declarado | Da a cada operación visible un ID único, y declara en `securitySchemes` todos los esquemas referenciados. [Describir una API HTTP para las herramientas](/es/web/api-docs) |
| Un argumento validado llega como texto sin procesar | El middleware de validación no cubre la ruta | Pon `validate()` en la ruta, en su controlador o en su módulo. Revisa `method.validated` en `app.graph`, o activa `cho:web` |
| Un `@Catch` registra un error pero el cliente recibe `500` | El manejador de errores no devolvió nada, así que el error sigue sin manejar | Devuelve una `Response` explícita para manejar el error |
| Un `404` tiene el cuerpo predeterminado del adaptador | No se seleccionó ninguna ruta | Compara el verbo y el path completo de la petición con la tabla de `printEndpoints(app, { types: ["http"] })` de [`@chojs/dev`](/es/advanced/inspect-application) |
| Un stream de eventos termina con el estado `200` después de un error del productor | Las cabeceras se enviaron antes de que el productor fallara | Maneja los fallos esperados antes de devolver el iterador, y traza los fallos del productor por separado |

### WebSocket {#websocket}

| Código o síntoma | Causa | Qué hacer |
| --- | --- | --- |
| [`CHO_WEB_INVALID_SOCKET`](/es/reference/error-codes#CHO_WEB_INVALID_SOCKET) | El socket de un controlador está mal declarado | Da a cada controlador con eventos de socket una ruta `@Ws` y como máximo un método por evento. Pon `@Middlewares`, `@Catch` y `@Args` en el método `@Ws` |
| [`CHO_WEB_INVALID_SOCKET_RESULT`](/es/reference/error-codes#CHO_WEB_INVALID_SOCKET_RESULT) | Un método de socket devolvió, o `socket.send` recibió, un valor que no se puede enviar | Envía un string, bytes o un valor que JSON pueda contener |
| [`CHO_FASTIFY_NO_SOCKET`](/es/reference/error-codes#CHO_FASTIFY_NO_SOCKET) | El adaptador de Fastify no actualiza conexiones | Elige el linker integrado o el de Hono para una aplicación con rutas `@Ws` |
| Un cliente WebSocket es rechazado con `426` en Node.js o Bun | El servidor recibió `app.handler`, que no puede actualizar una conexión en estos runtimes | Llama a `serve(app)` con la aplicación. [Añadir un endpoint WebSocket](/es/web/websockets) |

[Asocia métodos a URL](/es/web/routing) · [Validar y transformar la entrada](/es/web/validation) · [Traducir los fallos de una ruta en respuestas HTTP](/es/web/error-handling)

## Consumidores de mensajes y brokers {#message-consumers-and-brokers}

| Código o síntoma | Causa | Qué hacer |
| --- | --- | --- |
| [`CHO_MESSAGE_INVALID_TOPIC`](/es/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC), [`CHO_MESSAGE_DUPLICATE_TOPIC`](/es/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC) | Un topic está vacío o incumple la sintaxis de topics, o dos manejadores tienen el mismo topic completo | Revisa el topic ensamblado y el módulo que lo declara. Registra cada suscripción una sola vez |
| [`CHO_MESSAGE_NO_LINKER`](/es/reference/error-codes#CHO_MESSAGE_NO_LINKER) | Se llama a `app.start()` en una aplicación sin linker | Para la entrega manual, llama directamente a `app.handle`. Para un broker, pasa un linker a `ChoMessage.create` |
| [`CHO_MESSAGE_UNKNOWN_TOPIC`](/es/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) | Se llama a `app.handle` para un topic que no tiene manejador | Usa `printEndpoints(app, { types: ["message"] })` de `@chojs/dev` para comparar el topic completo, incluido su prefijo de despliegue |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/es/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) | Un argumento de un manejador validado no es válido | Revisa `error.cause` y el lector del argumento o el validador de petición del contrato. Un fallo de validación sin manejar va directo a la política de mensajes no válidos del broker |
| [`CHO_MESSAGE_INVALID_REPLY`](/es/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) | Lo que devolvió un manejador no puede ser una réplica | Comprueba la codificación del contenido. Si devolviste un `ChoMessageReply`, busca réplicas anidadas, nombres de cabecera vacíos y valores de cabecera que no sean strings. [Devuelve una réplica desde una suscripción](/es/message/replies) |
| [`CHO_MESSAGE_UNEXPECTED_REPLY`](/es/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) | La réplica a una petición no es JSON, o el validador de réplica la rechazó | Comprueba la codificación JSON del servicio que responde y el validador de réplica del contrato compartido |
| [`CHO_MESSAGE_NO_RESPONDERS`](/es/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS), [`CHO_MESSAGE_REQUEST_TIMEOUT`](/es/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) | Nadie escucha el topic de una petición, o no llegó ninguna respuesta a tiempo | Comprueba que el servicio que responde está iniciado, y que el cliente y el servicio usan el mismo prefijo. Aumenta `timeout` para un manejador lento |
| [`CHO_MESSAGE_NO_REPLIES`](/es/reference/error-codes#CHO_MESSAGE_NO_REPLIES) | Se llama a `client.request()` sobre un emisor cuyo broker no tiene réplicas, como Kafka | Publica el mensaje, o usa un adaptador cuyo broker tenga réplicas, como NATS |
| [`CHO_KAFKA_NO_DEAD_LETTER`](/es/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER), [`CHO_KAFKA_DEAD_LETTER_FAILED`](/es/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED) en `onFatal` | Un mensaje falló en todos los intentos y no se pudo apartar. El consumidor se detuvo, y el offset no se confirma | Define la opción `deadLetter`, comprueba que se puede escribir en su topic, y decide en `onFatal` si el proceso termina. [Consumir eventos de inventario desde Kafka](/es/message/kafka) |
| [`CHO_KAFKA_NOT_LINKED`](/es/reference/error-codes#CHO_KAFKA_NOT_LINKED) | `linker.sender` se usa antes de crear la aplicación | Publica después de que `ChoMessage.create` haya resuelto |
| [`CHO_NATS_NOT_STARTED`](/es/reference/error-codes#CHO_NATS_NOT_STARTED) | La conexión se usa antes de que la aplicación se inicie | Espera a `app.start()` antes de leer la conexión de NATS en `app.linked.instance` o de enviar con `linker.sender` |
| [`CHO_NATS_STREAM_NOT_FOUND`](/es/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) | Un stream nombrado no se puede leer, o no se puede alcanzar JetStream | Activa JetStream en el servidor y crea todos los streams nombrados antes de iniciar la aplicación. El adaptador no crea streams |
| [`CHO_NATS_DUPLICATE_CONSUMER`](/es/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) | Dos topics dan el mismo nombre de consumidor duradero | Revisa los nombres derivados de la cola y del topic. Los puntos se convierten en guiones bajos, así que topics distintos pueden producir el mismo nombre. Cambia el nombre de un topic |
| [`CHO_NATS_REPLY_FAILED`](/es/reference/error-codes#CHO_NATS_REPLY_FAILED) | Una réplica no se pudo enviar al solicitante | Comprueba el límite de tamaño del servidor y las cabeceras de la réplica. Usa nombres de cabecera en ASCII imprimible, sin espacios ni dos puntos, y valores de una sola línea |
| El consumidor confirma un registro que esperabas reintentar | Nada le indicó al adaptador que la entrega falló | Busca un manejador que retorna con normalidad, un middleware que se salta `next()`, o un `@Catch` que devuelve `true` o una réplica alternativa |
| Un grupo de consumidores de Kafka existente ignora `from: "earliest"` | El adaptador continúa desde los offsets confirmados | `from` solo se aplica a un topic que el grupo nunca leyó. Usa un `groupId` nuevo para leer desde el principio |

[Decidir si una entrega fallida queda resuelta](/es/message/error-handling) · [Pide una réplica a un servicio sobre NATS](/es/message/nats) · [Consumir eventos de inventario desde Kafka](/es/message/kafka)

## Línea de comandos {#command-line}

| Código o síntoma | Causa | Qué hacer |
| --- | --- | --- |
| [`CHO_COMMAND_NO_COMMANDS`](/es/reference/error-codes#CHO_COMMAND_NO_COMMANDS) | Ningún controlador alcanzable tiene un método `@Main` o `@Action` | Añade el controlador del método decorado a los `controllers` de un módulo que la raíz importe |
| [`CHO_COMMAND_MIXED_COMMANDS`](/es/reference/error-codes#CHO_COMMAND_MIXED_COMMANDS), [`CHO_COMMAND_DUPLICATE_MAIN`](/es/reference/error-codes#CHO_COMMAND_DUPLICATE_MAIN), [`CHO_COMMAND_DUPLICATE_ACTION`](/es/reference/error-codes#CHO_COMMAND_DUPLICATE_ACTION) | La aplicación mezcla `@Main` con `@Action`, tiene dos métodos `@Main`, o tiene dos acciones con el mismo nombre | Elige un solo modo para todo el grafo de módulos. Da a cada acción un nombre único |
| [`CHO_COMMAND_RESERVED_FLAG`](/es/reference/error-codes#CHO_COMMAND_RESERVED_FLAG) | Un comando declara el flag `help` o `version` | Cambia el nombre del flag. La aplicación responde ella misma a `--help` y `--version` |
| [`CHO_COMMAND_NOT_VISIBLE`](/es/reference/error-codes#CHO_COMMAND_NOT_VISIBLE) | Una clase de middleware o de manejador de errores no se provee donde se usa | Provee la clase en el módulo que la usa, o importa un módulo que la exporte |
| La ayuda funciona, pero al ejecutar la acción se imprime `Error: Failed to create …` y se sale con `1` | Un proveedor se crea cuando se ejecuta su comando, y su factoría o su constructor lanzó: [`CHO_CORE_CREATE_FAILED`](/es/reference/error-codes#CHO_CORE_CREATE_FAILED) | Lee la línea `Caused by:`, y revisa el proveedor o la clase de middleware de esa acción |
| Una acción desconocida sale con `1` | La primera palabra no es el nombre de una acción. No se lanza nada, y no hay código | Pasa a `run` solo las palabras de los argumentos. Compara con el `--help` global |
| Un flag consume el nombre de la acción o pierde los ceros iniciales | El parser no sabe que el flag recibe un valor, o lee el valor como un número | Declara en `parseOptions` los flags globales que reciben un valor, y los valores que son identificadores como `string` |
| El fallo de un comando sale con `2` de forma inesperada | El propio manejador de errores lanzó, o un manejador devolvió `2` | Revisa si el manejador de errores seleccionado lanza una excepción o devuelve `2` de forma explícita |

[Elige una disposición de comandos](/es/command/commands) · [Analiza flags y argumentos posicionales](/es/command/flags) · [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging)

## CLI del espacio de trabajo {#workspace-cli}

`cho` imprime `Error:` seguido del mensaje, y sale con `1`. No imprime el código, así que busca la fila por su causa.

| Código | Causa | Qué hacer |
| --- | --- | --- |
| [`CHO_CLI_NO_WORKSPACE`](/es/reference/error-codes#CHO_CLI_NO_WORKSPACE) | No hay ningún `cho.json` en la carpeta actual ni por encima de ella | Ejecuta `cho add`, `cho serve` y `cho generate` dentro del directorio que contiene `cho.json` |
| [`CHO_CLI_INVALID_CONFIG`](/es/reference/error-codes#CHO_CLI_INVALID_CONFIG), [`CHO_CLI_INVALID_MANIFEST`](/es/reference/error-codes#CHO_CLI_INVALID_MANIFEST) | `cho.json` o el `package.json` de la raíz no se pueden usar | Lee el campo que nombra el mensaje. Usa JSON estricto. `cho add` necesita un `package.json` en la raíz con un `name` y un array `workspaces` |
| [`CHO_CLI_INVALID_NAME`](/es/reference/error-codes#CHO_CLI_INVALID_NAME), [`CHO_CLI_INVALID_OPTION`](/es/reference/error-codes#CHO_CLI_INVALID_OPTION) | Un nombre incumple su regla, o un flag o un valor no es uno de los que tiene el comando | Comprueba las reglas de nombres y la ayuda del comando. Al servir, pasa los flags de la aplicación después de `--` |
| [`CHO_CLI_TARGET_EXISTS`](/es/reference/error-codes#CHO_CLI_TARGET_EXISTS), [`CHO_CLI_PROJECT_EXISTS`](/es/reference/error-codes#CHO_CLI_PROJECT_EXISTS) | La carpeta, el archivo o el nombre del proyecto ya está ocupado | Elige una carpeta de espacio de trabajo sin usar, o un nombre de proyecto y un directorio sin usar |
| [`CHO_CLI_UNKNOWN_PROJECT`](/es/reference/error-codes#CHO_CLI_UNKNOWN_PROJECT), [`CHO_CLI_NOT_AN_APPLICATION`](/es/reference/error-codes#CHO_CLI_NOT_AN_APPLICATION) | El proyecto no está en `cho.json`, o es una biblioteca | Nombra una aplicación ejecutable de `cho.json`. Una biblioteca expone módulos para que otros proyectos los importen |
| [`CHO_CLI_NOT_INSTALLED`](/es/reference/error-codes#CHO_CLI_NOT_INSTALLED), [`CHO_CLI_NOT_STARTED`](/es/reference/error-codes#CHO_CLI_NOT_STARTED) | Los paquetes no están instalados, o no se pudo iniciar el programa del runtime | Instala las dependencias en la raíz del espacio de trabajo, y comprueba que el ejecutable del runtime seleccionado está disponible |
| [`CHO_CLI_WRITE_FAILED`](/es/reference/error-codes#CHO_CLI_WRITE_FAILED) | No se pudo escribir un archivo | Revisa la operación de archivo que se notifica, y corrige el directorio o sus permisos antes de reintentar |

Si el instalador falla después de escribir los archivos, el proyecto generado se queda donde está. Vuelve a ejecutar en la raíz del espacio de trabajo el comando de instalación que se imprimió. [Añade y ejecuta proyectos del espacio de trabajo](/es/guide/workspace-projects)
