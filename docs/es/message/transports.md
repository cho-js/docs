---
description: "Elige entre entrega local, Core NATS, NATS JetStream y Kafka según réplicas, almacenamiento, reintentos, orden y dónde empieza a leer un consumidor nuevo."
---

# Compara el soporte de entrega y de réplicas

Elige un transporte según dos requisitos: si quien llama necesita una réplica y si un consumidor debe recibir los eventos publicados mientras estaba desconectado. Una búsqueda de estante necesita petición/réplica. Un registro de envíos puede requerir almacenamiento duradero y reentrega. Las palabras de las tablas están definidas en [Términos usados en esta sección](/es/message/#terms-used-in-this-section).

## Elige un modo de entrega {#choose-a-delivery-mode}

| Modo | ¿Quién recibe la entrada? | ¿Qué puede esperar quien llama? | Después de una caída del consumidor |
| --- | --- | --- | --- |
| [Entrega local](/es/message/quick-start) | El manejador correspondiente de esta aplicación | `handle` devuelve los bytes de la réplica o `undefined`. Una petición tipada local devuelve la réplica decodificada | Sin almacenamiento ni repetición |
| [Core NATS](/es/message/nats) | Un suscriptor activo en cada grupo de cola correspondiente | Una petición recibe una réplica o un error de servicio. Una publicación envía un evento unidireccional | Como máximo una vez. Un grupo que estaba desconectado se pierde el evento |
| [NATS JetStream](/es/message/jetstream) | Las réplicas del servicio comparten un consumidor duradero por cada ruta correspondiente | Un publicador de JetStream puede esperar la confirmación de almacenamiento. El consumidor procesa un evento | Al menos una vez. Un consumidor duradero continúa desde su posición guardada |
| [Kafka](/es/message/kafka) | Un miembro del grupo que posee en ese momento la partición del registro | La publicación en Kafka. El emisor de Kafka de chō admite eventos unidireccionales | Al menos una vez. El grupo continúa desde los offsets confirmados dentro del log retenido |

Los dos modos de NATS usan `NatsLinker`. Al arrancar, compara cada ruta con los subjects de los streams configurados. Un topic fuera de esos streams usa una suscripción de Core NATS.

::: warning No envíes una petición a un subject que un stream captura
Mantén los topics de búsqueda fuera de los subjects de un stream. Una petición enviada a un subject capturado la responde JetStream con su **confirmación de almacenamiento**, como `{"stream":"INVENTORY","seq":7}`, y no el manejador. El emisor no rechaza la petición. Usa `publish` para esos topics.
:::

## Dónde empieza un consumidor nuevo {#where-a-new-consumer-starts}

Los dos transportes duraderos difieren en el primer arranque, y la diferencia decide si se manejan los mensajes publicados antes de ese arranque.

| Transporte | Un grupo o consumidor que nunca leyó el topic | Un reinicio |
| --- | --- | --- |
| Kafka | Con `from: "latest"`, el valor por defecto, se salta todos los registros publicados antes de unirse por primera vez. Con `from: "earliest"` lee el log retenido desde su comienzo | Continúa después del último offset confirmado. `from` ya no se aplica |
| JetStream | Lee el stream entero desde su primer mensaje, incluido lo que se publicó antes de que existiera la ruta. Es el comportamiento por defecto de JetStream | Continúa desde la posición que el servidor guarda para el consumidor duradero |
| Core NATS | Recibe lo que se publica mientras está suscrito | Lo mismo. No se guarda nada |

En Kafka un `groupId` nuevo es un grupo nuevo. En JetStream el consumidor duradero recibe su nombre de la opción `queue` y del topic, así que cambiar `queue`, o añadir una ruta a un stream que tiene historial, maneja primero ese historial.

## Compara las características de los manejadores {#compare-handler-features}

| Capacidad | Local | Core NATS | JetStream | Kafka |
| --- | --- | --- | --- | --- |
| Argumentos, middleware, validación, contratos | Sí | Sí | Sí | Sí |
| Réplicas del manejador y cabeceras de réplica | `handle` expone ambas | Sí | Se descartan | Se descartan |
| Clave y cabeceras en el contexto | Tal como se proporcionan | Sin clave, primer valor de la cabecera | Sin clave, primer valor de la cabecera | Clave UTF-8 y último valor de la cabecera |
| Trabajo en paralelo | Quien llama controla las llamadas simultáneas | Por topic | Por ruta duradera, incluidos los mensajes pendientes de reintento | Entre particiones, secuencial dentro de cada una |
| Fallo ordinario no manejado | La promesa rechaza | Error de servicio para una petición. Un evento fallido se pierde | Reentrega tras un retraso | Reintento en la misma partición |
| Reintentos agotados | Un intento | Un intento | Publica la dead letter si está configurada y luego termina la entrega. Si la publicación de la dead letter falla, la entrega queda disponible para otro intento | Publica la dead letter y luego confirma. Un destino ausente o una publicación fallida de la dead letter detiene el consumidor |
| Detalles nativos de la entrega | Ninguno con `app.handle` | Mensaje NATS, incluida la dirección de réplica | Mensaje del stream e intento | Partición, offset, registro original e intento |

La concurrencia por defecto es de uno por topic en Core NATS, uno por ruta en JetStream y una partición a la vez en Kafka. Kafka y JetStream omiten los reintentos ordinarios para un [`CHO_MESSAGE_INVALID_MESSAGE`](/es/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) no manejado. Una excepción simple del código de la aplicación sigue la política ordinaria de fallos. [Lee y valida los argumentos de un mensaje](/es/message/arguments) tiene la validación, y [Decidir si una entrega fallida queda resuelta](/es/message/error-handling) las reglas de fallo.

## Compara las llamadas del productor {#compare-the-producer-calls}

Un cliente tipado envía el mensaje de un [contrato](/es/message/contracts). El contrato y las llamadas son los mismos en todos los transportes, y cambia el emisor sobre el que se construye el cliente. El más pequeño se ejecuta en el mismo proceso, con `LocateCopy` del `contracts.ts` de la página de contratos y `app`, una aplicación creada que lo suscribe.

```ts
import { ChoMessageClient, localSender } from "@chojs/message";
import { LocateCopy } from "./contracts.ts";

const client = new ChoMessageClient(localSender(app));
const shelf = await client.request(LocateCopy, "copy-17");
```

`localSender(app)` implementa la interfaz de envío llamando al método `handle` de la aplicación. `request` codifica el ID del ejemplar como JSON y decodifica la réplica usando el contrato. La entrega local espera directamente al manejador y no tiene plazo de transporte. [Comparte un contrato de mensajes entre servicios](/es/message/contracts#try-both-outcomes-in-memory) tiene el archivo completo.

| Transporte | El emisor se puede usar | Qué llamar | Archivo completo |
| --- | --- | --- | --- |
| Core NATS | Después de `await app.start()`. Antes, rechaza con `CHO_NATS_NOT_STARTED` | Usa `new ChoMessageClient(linker.sender)` y llama a `request(LocateCopy, "copy-17", { timeout: 2000 })`. El timeout está en milisegundos. Usa `publish` para un evento unidireccional | [`client.ts`](/es/message/contracts#send-through-a-broker) |
| JetStream | Después de `await app.start()`, ya que es el mismo emisor de NATS | El emisor de NATS publica en la conexión y no informa del almacenamiento. Para tener prueba del almacenamiento, usa `await jetstream(nc).publish(topic, bytes)` y lee el stream y la secuencia de la confirmación | [`publish.ts`](/es/message/jetstream#publish-with-a-storage-acknowledgment) |
| Kafka | Después de `await ChoMessage.create(Root, { linker })`. Antes, rechaza con `CHO_KAFKA_NOT_LINKED` | Usa `client.publish(contract, value, { key })`. El productor se conecta en el primer envío. Una petición rechaza con `CHO_MESSAGE_NO_REPLIES` | [`publish.ts`](/es/message/kafka#publish-with-the-linked-producer) |

Elige la entrega local para ejercitar el enrutamiento y los manejadores en cualquier runtime compatible. Para un consumidor NATS conectado, proporciona el paquete de transporte de Deno, o el que comparten Node.js y Bun. El cliente de Kafka está dirigido a Node.js, y chō ha probado el adaptador contra un broker en Deno y Bun. [Compatibilidad con los runtimes](/es/reference/compatibility) tiene las versiones.
