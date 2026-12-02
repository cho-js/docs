---
description: "De qué se compone una aplicación chō, los términos que usa el sitio y dónde empieza cada uno de los tres tipos de aplicación."
---

# Cómo encajan las aplicaciones chō

chō conecta peticiones HTTP, argumentos de línea de comandos y mensajes con métodos decorados de un controlador. Un **controlador** es una clase cuyos métodos son los puntos de entrada de una aplicación. Un **módulo** es una clase que registra controladores y declara qué dependencias tienen disponibles.

Un **token** identifica una dependencia. Un **proveedor** le dice al inyector cómo obtener el valor de ese token. El **inyector** es el objeto que hay detrás de cada aplicación: comprueba estas declaraciones al arrancar y crea cada valor una sola vez. Por ejemplo, `providers: [Catalog]` registra la clase `Catalog` como clave de búsqueda y como constructor a la vez. Un controlador que declara `dependencies: [Catalog]` recibe la instancia en su constructor. El [glosario](#glossary) al final de esta página define cada término en una línea.

![Un método HTTP @Get, una @Action de CLI y un método de mensajes @Subscribe llaman cada uno a Catalog.shelf mediante una dependencia declarada. Cada aplicación creada de forma independiente tiene su propia instancia del catálogo.](/diagrams/catalog.svg)

En el diagrama, cada controlador llama al mismo método del servicio, `catalog.shelf(id)`. El servicio busca el estante. El controlador HTTP devuelve una respuesta HTTP, el comando devuelve un código de salida y el suscriptor devuelve una réplica. Cada aplicación creada de forma independiente tiene su propia instancia del catálogo.

Consulta [Módulos, dependencias y despacho](/es/guide/architecture) para ver el código de registro e inyección.

## Sigue la búsqueda de un libro desde la declaración hasta la respuesta {#follow-a-book-lookup-from-declaration-to-response}

Este es el `app.ts` del primer tutorial de HTTP. [Sirve un libro como JSON](/es/web/quick-start) lo guarda, lo arranca en Deno, Node.js o Bun y envía la petición.

<<< @/examples/web/app.ts

1. `@Controller({ route: "books" })` fija la ruta base. `@Get(":id")` registra `find` para las peticiones GET a una ruta con un segmento adicional.
2. `@Args(Param("id"))` pasa a `find` el segmento coincidente como cadena. El método devuelve un objeto con ese ID y un título fijo.
3. `@Module({ controllers: [Books] })` registra el controlador. La llamada a `createApp()` construye la aplicación HTTP a partir de ese módulo y añade el prefijo `api`.
4. Una petición a `GET /api/books/42` devuelve el cuerpo JSON `{"id":"42","title":"The Odyssey"}`. La aplicación puede atender más peticiones hasta que su propietario [la cierre](/es/recipes/shutdown).

Para buscar el título real, registra un servicio de catálogo en el módulo, declara `Catalog` como dependencia del constructor de `Books` y llama al servicio desde `find`. El catálogo puede compartirse entre peticiones. Pasa el ID del libro como argumento del método para que cada búsqueda use el ID de la petición actual. [Inyectar un servicio en un controlador](/es/di/overview)

## Elige la aplicación según su entrada {#choose-the-application-by-its-input}

| Aplicación | Qué selecciona el manejador | Qué observa quien llama | Primera guía |
| --- | --- | --- | --- |
| Web | El método HTTP y la ruta, declarados con decoradores como `@Get` | Una `Response` de Fetch con estado, cabeceras y cuerpo | [Sirve un libro como JSON](/es/web/quick-start) |
| Command | Una lista de argumentos selecciona `@Main` o una `@Action` con nombre | La salida de la acción y un código de salida numérico que devuelve `run` | [Crea una CLI de etiquetas de estante](/es/command/quick-start) |
| Message | Un topic exacto selecciona un método `@Subscribe` | La finalización, una réplica o un fallo de entrega tratado según el transporte | [Recibe un mensaje de inventario](/es/message/quick-start) |

Sigue [un mismo catálogo a través de los tres puntos de entrada](/es/guide/three-entry-points) para ver cómo un libro que no existe se convierte en un estado HTTP, un código de salida de CLI o una réplica de servicio.

Prueba cada punto de entrada antes de conectar un host. Pasa una `Request` a `web.handler`, un array como `["label", "Odyssey"]` a `command.run`, o un topic y una entrega a `messages.handle`. Estas llamadas pasan por el pipeline de despacho de chō. Para tener HTTP y mensajes en un mismo proceso, crea la aplicación web y conecta el consumidor con `ChoMessage.from(web.injector)`. [Comparte un almacén entre HTTP y mensajes](/es/message/with-web) muestra cómo una entrega cambia el resultado de una petición HTTP.

## Elige de dónde viene la entrada {#choose-where-the-input-comes-from}

Deno, Node.js, Bun y Cloudflare Workers son los cuatro runtimes con soporte oficial. Un proceso servidor abre un listener. Un Worker recibe un evento Fetch de su host. Los argumentos de CLI vienen de un proceso, mientras que un consumidor de un broker necesita un transporte capaz de mantener su conexión. [Ejecuta chō en tu plataforma](/es/guide/runtimes)

- **HTTP.** El router integrado y Hono sirven peticiones Fetch, también en Cloudflare Workers. Elige Hono para reutilizar su middleware. Elige Fastify para un servicio Node.js que necesite sus plugins, sus hooks o su listener nativo. Cada uno de los tres es un adaptador, y el objeto que entrega a `ChoWeb.create` es su linker. [Elige un adaptador HTTP](/es/adapters/)
- **Mensajería.** Empieza en local con la entrega manual o con un cliente tipado respaldado por [`localSender`](/api/message#symbol-localSender). Usa Core NATS para petición/réplica, JetStream para suscripciones duraderas de NATS, o Kafka para eventos particionados y grupos de consumidores. Kafka está pensado para Node.js y también supera las pruebas con broker en Deno y Bun mediante sus capas de compatibilidad con Node. [Comparte un contrato de mensajes entre servicios](/es/message/contracts) · [NATS](/es/message/nats) · [JetStream](/es/message/jetstream) · [Kafka](/es/message/kafka)
- **Línea de comandos.** Pasa a `run` los argumentos que siguen al ejecutable y al script. El lanzador es el dueño del código de salida del proceso. Quien integra el comando en su propio código puede invocarlo igual e inspeccionar el resultado. [Incrusta o lanza una aplicación de comandos](/es/command/application)

Empieza por [Crear un espacio de trabajo con la CLI de chō](/es/guide/create-workspace) para un proyecto nuevo, o por [Configura un proyecto chō](/es/guide/getting-started) para añadir chō a mano a un directorio. Al leer código existente, usa la ruta de importación para encontrar su [API pública y ejemplos de uso](/api/).

Para una aplicación NestJS existente, [Migra de NestJS a chō](/es/guide/migration-from-nestjs) sigue una ruta desde su declaración en NestJS hasta su verificación en chō.

## Glosario {#glossary}

El primer grupo se aplica a todas las aplicaciones.

| Término | Significado |
| --- | --- |
| Módulo | Una clase decorada con `@Module`. Agrupa proveedores y controladores, y puede inyectar lo que declara y lo que exportan los módulos de sus `imports`. |
| Módulo de funcionalidad, funcionalidad | Un módulo que declara controladores. En una aplicación web, su opción `route` antepone un prefijo a sus rutas. En una aplicación de mensajes, su opción `topic` antepone un prefijo a sus topics. |
| Controlador | Una clase decorada con `@Controller` y listada en los `controllers` de un módulo. Sus métodos decorados son puntos de entrada: una ruta HTTP, un comando o una suscripción. |
| Token | Lo que identifica una dependencia: una clase, un valor creado con `token<T>()` o un símbolo. Una cadena no es un token. |
| Proveedor | Cómo se crea el valor de un token: una clase `@Injectable` o un objeto `provider({ provide, deps, factory })`. |
| Inyector | El objeto que cada aplicación crea a partir de su módulo raíz. Comprueba las declaraciones al arrancar, crea un valor por cada declaración de proveedor y los libera cuando la aplicación se cierra. |
| Adaptador | Un paquete que conecta chō con una biblioteca HTTP o con un broker, como `@chojs/vendor-hono` o `@chojs/vendor-kafka`. |
| Linker | El objeto que un adaptador entrega a la opción `linker` de `ChoWeb.create` o `ChoMessage.create`. Sin él, una aplicación web usa el router integrado y una aplicación de mensajes no se conecta a ningún broker. |

Las páginas de mensajes añaden el vocabulario de los brokers.

| Término | Significado |
| --- | --- |
| Topic | El nombre exacto que atiende un método `@Subscribe`. NATS lo llama subject. |
| Resolver | Dar por terminada una entrega, como atendida o como fallida. Un manejador que retorna la resuelve como atendida, y el broker no vuelve a entregarla. Un manejador que lanza una excepción la resuelve como fallida, salvo que un manejador de errores devuelva `true`. |
| Grupo de cola | NATS: el nombre que comparten las instancias de una aplicación. Cada mensaje llega a una sola de ellas. |
| Consumidor duradero | JetStream: una posición de lectura con nombre que el servidor conserva para un stream, de modo que todas las instancias de la aplicación continúan desde el mismo punto. |
| Grupo de consumidores | Kafka: las instancias que comparten un `groupId`. Kafka reparte entre ellas las particiones de un topic. |
| Partición | Kafka: una parte ordenada de un topic. Los mensajes de una partición se procesan de uno en uno y en orden. |
| Offset | Kafka: la posición de un mensaje en su partición. El adaptador lo confirma una vez resuelto el mensaje. |
| Dead letter | Una copia de un mensaje que fallaba una y otra vez, publicada en un topic o subject aparte para que el consumidor pueda continuar. |
