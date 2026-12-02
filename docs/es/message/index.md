---
description: "Cómo una aplicación de mensajes de chō lleva una entrega del broker a un método @Subscribe, los términos de estas páginas y qué hace cada paquete."
---

# Cómo se mueven los mensajes por chō

Una aplicación de mensajes despacha cada entrega al método registrado para su topic con `@Subscribe`. Un manejador de eventos puede actualizar el inventario y no devolver nada. Un manejador de petición y réplica puede buscar un estante y devolver su ubicación. El transporte determina si los mensajes sobreviven a una caída y cómo llegan las réplicas a quien llama.

![El adaptador selecciona un topic exacto. Los middleware del módulo de funcionalidad, del controlador y del método envuelven al suscriptor. Los lectores de argumentos se ejecutan antes de la invocación. Una ruta resuelta da al adaptador una réplica opcional, mientras que un fallo no resuelto se rechaza.](/diagrams/delivery.svg)

## Sigue una actualización de inventario {#follow-one-inventory-update}

1. Un productor publica en `books.received`. El broker decide qué suscriptor lo recibe. La pertenencia a un grupo, el historial conservado y el orden dependen del transporte.
2. El adaptador, el paquete que conecta chō con un broker, encuentra la ruta compilada para ese topic exacto. Convierte el registro del broker en un `Delivery` y pasa aparte los detalles nativos. La ruta crea un contexto nuevo para este intento.
3. Los middleware se ejecutan antes que el método. El manejador puede leer los bytes en bruto, decodificar texto o JSON, o recibir argumentos declarados. Esperar con `await` la escritura en el inventario permite que un fallo del almacenamiento llegue a la política de errores de la ruta.
4. Una ruta que termina bien se resuelve con una réplica o con `undefined`. El adaptador puede responder a un solicitante de Core NATS, confirmar una entrega de JetStream o confirmar un offset de Kafka. Una caída entre una escritura correcta y su confirmación puede hacer que el trabajo duradero se ejecute de nuevo. Un ID de evento registrado con la escritura permite que un manejador reconozca un duplicado.

Para la misma ruta en un solo proceso, `app.handle(topic, delivery)` empieza en el paso 2 con una búsqueda local y devuelve directamente el resultado de la ruta. [Recibe un mensaje de inventario](/es/message/quick-start) muestra ese camino, y [Compara el soporte de entrega y de réplicas](/es/message/transports) sirve para elegir un broker.

## Términos usados en esta sección {#terms-used-in-this-section}

Cada palabra de abajo significa una sola cosa en todas las páginas de mensajes. Módulo, controlador, inyector y las demás palabras de toda aplicación chō están en el [glosario de la guía](/es/guide/introduction#glossary).

| Término | Significado |
| --- | --- |
| Topic | El nombre exacto, sensible a mayúsculas y minúsculas, en el que se publica un mensaje y que maneja un método `@Subscribe`, como `books.received`. NATS llama subject a ese mismo nombre. Estas páginas dicen «subject» solo para lo que compara un servidor NATS, como los subjects de un stream |
| Entrega | Un mensaje dado a un manejador, una vez: un valor en bytes, una clave opcional y cabeceras opcionales. Un mensaje que se intenta de nuevo es una entrega nueva |
| Manejador | El método del controlador declarado con `@Subscribe`. Un topic tiene un solo manejador |
| Ruta | Un manejador compilado con su topic completo, sus middleware y su manejador de errores. Un adaptador recibe las rutas de una aplicación |
| Adaptador | Un paquete que conecta chō con un broker: `@chojs/vendor-nats` o `@chojs/vendor-kafka` |
| Linker | El objeto de un adaptador que pasas a `ChoMessage.create`, como `NatsLinker` o `KafkaLinker`. Suscribe las rutas cuando la aplicación arranca. Su `sender` publica mensajes |
| Resolver | Terminar una entrega como manejada o como fallida. Un manejador que retorna la resuelve como manejada. Un manejador que lanza un error la resuelve como fallida, salvo que un manejador de errores devuelva `true` o una réplica |
| Confirmar | Lo que un adaptador comunica a su broker para una entrega manejada, de modo que el broker no la entregue de nuevo: un `ack` en JetStream, la confirmación de un offset en Kafka. Core NATS no tiene nada que confirmar |
| Contrato | Un objeto que contiene el topic de un mensaje y los validadores de su petición y de su réplica. Tanto el manejador como el cliente lo importan |
| Dead letter | Una copia de un mensaje que seguía fallando, publicada en un topic o subject aparte con cabeceras que dicen de dónde vino, para que el consumidor pueda continuar |
| Grupo de cola | NATS: el nombre que comparten las instancias de una aplicación, en la opción `queue`. Cada mensaje va a una de ellas |
| Stream | JetStream: almacenamiento en el servidor NATS que conserva los mensajes de los subjects que enumera |
| Consumidor duradero | JetStream: una posición de lectura con nombre que el servidor conserva para un stream. El adaptador crea uno por cada ruta de un stream, y todas las instancias de la aplicación continúan desde él |
| Grupo de consumidores | Kafka: las instancias que comparten un `groupId`. Kafka reparte entre ellas las particiones de un topic y conserva los offsets que el grupo confirmó |
| Registro | Kafka: su palabra para un mensaje. Las páginas de Kafka dicen «registro» para un mensaje leído de un topic de Kafka o escrito en él |
| Partición | Kafka: una parte ordenada de un topic. Los mensajes de una partición se manejan de uno en uno, en orden |
| Offset | Kafka: la posición de un mensaje en su partición. El adaptador lo confirma después de que la entrega se resuelva |

## Encuentra el paquete o submódulo adecuado {#find-the-right-package-or-submodule}

| Ruta de importación | Responsabilidad | Ejemplo práctico |
| --- | --- | --- |
| [`@chojs/message`](/api/message) | Definir suscripciones, leer y validar entregas, construir réplicas y usar un cliente tipado. `ChoMessage` es dueño de las rutas y del ciclo de vida de la aplicación | [Recibe un mensaje de inventario](/es/message/quick-start) · [Comparte un contrato de mensajes entre servicios](/es/message/contracts) |
| [`@chojs/message/linker`](/api/message-linker) | Conectar las rutas compiladas con un broker. `Linker` y `Linked` cubren la recepción y el cierre. `Sender` cubre la publicación saliente y las peticiones opcionales | [Conecta un broker a las suscripciones compiladas](/es/message/adapters) |
| [`@chojs/message/graph`](/api/message-graph) | Inspeccionar las declaraciones de funcionalidades, controladores y métodos compiladas para una aplicación. Leer los metadatos de las rutas para construir herramientas | [Inspeccionar las suscripciones de mensajes](/es/message/graph) |
| [`@chojs/vendor-nats`](/api/vendor-nats) | Acoplar una conexión NATS. Las suscripciones Core admiten peticiones y eventos en vivo. La opción JetStream añade consumo duradero para los subjects que coinciden | [Pide una réplica a un servicio sobre NATS](/es/message/nats) · [Entregar eventos de inventario con NATS JetStream](/es/message/jetstream) |
| [`@chojs/vendor-kafka`](/api/vendor-kafka) | Consumir como grupo, confirmar offsets, reintentar dentro de una partición y publicar registros | [Consumir eventos de inventario desde Kafka](/es/message/kafka) |
| [`@chojs/asyncapi`](/api/asyncapi) | Convertir el grafo de mensajes y los contratos salientes opcionales en una descripción de API publicable | [Publica documentación AsyncAPI para consumidores de mensajes](/es/message/asyncapi) |

## Construye el suscriptor {#build-the-subscriber}

Empieza con un [topic exacto](/es/message/topics) y elige entre el [acceso por contexto](/es/message/handlers), los [lectores de argumentos](/es/message/arguments) o un [contrato compartido](/es/message/contracts). Para una consulta, especifica la [forma de la réplica](/es/message/replies). Para un evento, decide qué fallos debe resolver un [manejador de errores de entrega](/es/message/error-handling). Después, [arranca el consumidor](/es/message/application) o [acóplalo a un inyector web existente](/es/message/with-web).

## Lo que el paquete deja fuera {#what-the-package-leaves-out}

- Un topic es un nombre: no hay comodines ni parámetros, y un topic tiene un solo manejador. Dos manejadores en un mismo topic completo detienen `ChoMessage.create` con `CHO_MESSAGE_DUPLICATE_TOPIC`.
- `app.close()` no tiene tiempo límite. Espera a las entregas en curso, tarden lo que tarden sus manejadores.
- Un contrato transporta JSON. Un manejador declarado con una cadena de topic lee y devuelve bytes o texto.
- Un manejador no sabe si quien lo llama espera una réplica. Devuelve su valor en cualquier caso, y el adaptador lo envía o lo descarta.

Cuando algo falla, todo error que chō lanza tiene un código. [Diagnosticar un fallo de la aplicación](/es/reference/errors) parte del síntoma, y [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging) activa los logs `cho:message`, `cho:nats` y `cho:kafka`. Las exportaciones de los paquetes se enumeran en [Referencia de la API de mensajes](/es/reference/message).
