---
description: "Un resumen en una pantalla de la API de @chojs/message, con un enlace a la página de la guía y a la entrada de la API de cada parte."
---

# Referencia de la API de mensajes

Un resumen en una pantalla de `@chojs/message`. Cada fila nombra lo que existe y enlaza a la página que lo explica. Las firmas, las opciones y los tipos están en las páginas de la API.

| Punto de entrada y su página de la API | Contiene |
| --- | --- |
| [`@chojs/message`](/api/message) | La aplicación, los decoradores, los lectores de argumentos, los contratos, el cliente, los errores |
| [`@chojs/message/linker`](/api/message-linker) | `Linker`, `Linked`, `Route`, `Delivery`, `Reply`, `Sender`: el contrato de un adaptador de broker |
| [`@chojs/message/graph`](/api/message-graph) | Los nodos de `app.graph` |

## Aplicación {#application}

| API | Qué hace | Más información |
| --- | --- | --- |
| [`await ChoMessage.create(Root, options?)`](/api/message#symbol-ChoMessage) | Crea las dependencias y prepara las rutas de los topics. [Opciones](/api/message#symbol-ChoMessageOptions): `prefix`, `linker`, `onError`, `overrides` | [Inicia un consumidor, entrégale mensajes y ciérralo](/es/message/application) |
| [`await ChoMessage.from(injector, options?)`](/api/message#symbol-ChoMessageFromOptions) | Prepara las rutas sobre el inyector de otra aplicación, que sigue siendo su propietaria. Opciones: `prefix`, `linker`, `onError` | [Comparte un almacén entre HTTP y mensajes](/es/message/with-web) |
| `await app.start()` | Se conecta y se suscribe a través del linker. Las llamadas repetidas comparten el primer arranque | [Inicia un consumidor, entrégale mensajes y ciérralo](/es/message/application) |
| `await app.handle(topic, delivery?)` | Entrega un mensaje a una ruta local, sin broker. Se resuelve con la `Reply` codificada o con `undefined`, y se rechaza cuando la entrega falla | [Prueba una suscripción sin broker](/es/message/testing) |
| `await app.close()` | Deja de admitir mensajes, espera las entregas en curso y libera el inyector si es suyo | [Inicia un consumidor, entrégale mensajes y ciérralo](/es/message/application) |
| `app.routes`, `app.graph` | Los topics completos con sus manejadores, y el árbol de módulos, controladores y métodos | [Inspeccionar las suscripciones de mensajes](/es/message/graph) |
| `app.linked.instance`, `app.injector` | El cliente del adaptador (`undefined` sin linker) y el inyector | [Compara el soporte de entrega y de réplicas](/es/message/transports) |

## Declaraciones {#declarations}

| API | Declara | Más información |
| --- | --- | --- |
| [`@Subscribe(topic)`](/api/message#symbol-Subscribe), `topic` en [`@Controller`](/api/message#symbol-Controller) y [`@Module`](/api/message#symbol-Module) | El manejador de un topic, y los segmentos de topic que añaden su controlador y su módulo | [Nombra un topic](/es/message/topics) |
| [`@Args(...readers)`](/api/message#symbol-Args) con `Value`, `Key`, `Header` | Los argumentos ordenados de un manejador, seguidos del contexto opcional | [Lee y valida los argumentos de un mensaje](/es/message/arguments) |
| [`validate({ onInvalid? })`](/api/message#symbol-validate) | El middleware que ejecuta los validadores de los lectores | [Lee y valida los argumentos de un mensaje](/es/message/arguments) |
| [`contract({ topic, request?, reply? })`](/api/message#symbol-contract), `@Subscribe(contract)` | Un contrato JSON compartido, y el manejador ligado a sus tipos de petición y de réplica | [Comparte un contrato de mensajes entre servicios](/es/message/contracts) |
| [`@Middlewares(...items)`](/api/message#symbol-Middlewares) | Middleware de un módulo, de un controlador o de un método | [Envolver el procesamiento de mensajes](/es/message/middlewares) |
| [`@Catch(handler)`](/api/message#symbol-Catch) | El manejador de errores de un ámbito. Devuelve `true` para resolver la entrega, nada o `false` para dejarla fallida, o un valor para una réplica alternativa | [Decidir si una entrega fallida queda resuelta](/es/message/error-handling) |
| [`@Doc(options)`](/api/message#symbol-Doc) | La descripción de una operación para AsyncAPI | [Publica documentación AsyncAPI para consumidores de mensajes](/es/message/asyncapi) |
| [`@Injectable`](/api/core#symbol-Injectable), [`token`](/api/core#symbol-token), [`provider`](/api/core#symbol-provider), [`configure`](/api/core#symbol-configure) | Proveedores y módulos configurados | [Inyectar un servicio en un controlador](/es/di/overview) |

## Contexto, réplicas y clientes {#context-replies-and-clients}

| API | Qué es | Más información |
| --- | --- | --- |
| [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) | `topic`, `key`, `headers`, `value` como bytes, `text()`, `json<T>()`, `state` para una entrega, `native` | [Leer y manejar una entrega](/es/message/handlers) |
| [`ChoMessageReply`](/api/message#symbol-ChoMessageReply) | `new ChoMessageReply(value?, { headers }?)`: una réplica con cabeceras de tipo string. Un manejador que no devuelve nada no envía ninguna réplica | [Devuelve una réplica desde una suscripción](/es/message/replies) |
| [`ReplyError`](/api/message#symbol-ReplyError), [`isReplyError(error, code?)`](/api/message#symbol-isReplyError) | El fallo que un servicio comunica a quien hizo una petición, y su guarda | [Comparte un contrato de mensajes entre servicios](/es/message/contracts) |
| [`new ChoMessageClient(sender, { prefix?, timeout? })`](/api/message#symbol-ChoMessageClient) | `client.publish(contract, value, options?)` envía un evento. `client.request(contract, value, options?)` espera una réplica tipada | [Comparte un contrato de mensajes entre servicios](/es/message/contracts) |
| [`localSender(app)`](/api/message#symbol-localSender) | Un emisor que entrega a las rutas de una aplicación local, para probar un cliente | [Prueba una suscripción sin broker](/es/message/testing) |
| `ChoMessageMiddlewareFn`, `ChoMessageMiddleware`, `ChoMessageNext`, `ChoMessageErrorHandlerFn`, `ChoMessageErrorHandler` | Los tipos de los middleware y de los manejadores de errores | [Envolver el procesamiento de mensajes](/es/message/middlewares) |
| `ChoError`, `isChoError`, `ChoMessageErrorCode`, `ChoCoreErrorCode` | El error del framework y sus códigos | [Códigos de error](/es/reference/error-codes#chojs-message) |
| `env`, `envNum`, `envBool`, `setEnv`, `engine` | Las variables de entorno y el nombre del runtime | [Leer la configuración en distintos runtimes](/es/guide/environment) |

## Brokers {#brokers}

| API | Qué es | Más información |
| --- | --- | --- |
| [`Linker<T>`](/api/message#symbol-Linker), [`Linked<T>`](/api/message#symbol-Linked), [`Route`](/api/message#symbol-Route) | `link(routes)` devuelve un `Linked` con `instance`, `start()` y `stop()`. Una `Route` tiene `topic`, `name` y `handle(delivery, native?)` | [Conecta un broker a las suscripciones compiladas](/es/message/adapters) |
| [`Sender`](/api/message#symbol-Sender) | `publish(topic, delivery)` y un `request(topic, delivery, options?)` opcional. NATS tiene los dos, Kafka tiene `publish` | [Compara el soporte de entrega y de réplicas](/es/message/transports) |
| [`NatsLinker`](/api/vendor-nats#symbol-NatsLinker) de `@chojs/vendor-nats` | NATS básico con petición y réplica. Con su opción `jetstream`, consumidores duraderos | [Pide una réplica a un servicio sobre NATS](/es/message/nats) · [Entregar eventos de inventario con NATS JetStream](/es/message/jetstream) |
| [`KafkaLinker`](/api/vendor-kafka#symbol-KafkaLinker) de `@chojs/vendor-kafka` | Un grupo de consumidores con reintentos y un topic de dead letter | [Consumir eventos de inventario desde Kafka](/es/message/kafka) |
