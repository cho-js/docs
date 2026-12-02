---
description: "Qué lee un método @Subscribe de ChoMessageContext, cómo termina o hace fallar una entrega y cómo publica un evento de seguimiento."
---

# Leer y manejar una entrega

Un método declarado con `@Subscribe("topic")` recibe por defecto un [`ChoMessageContext`](/api/message#symbol-ChoMessageContext). Para recibir campos concretos como parámetros, usa los [lectores de argumentos](/es/message/arguments). Para compartir con quien llama un payload y una réplica tipados, suscríbete a un [contrato](/es/message/contracts). Espera con `await` toda escritura que deba completarse antes de que un consumidor duradero confirme el evento.

| Miembro | Valor para una entrega |
| --- | --- |
| `topic` | El topic suscrito completo, con el prefijo |
| `value` | El `Uint8Array` en bruto. Los valores ausentes y nulos producen cero bytes |
| `key` | Cadena opcional |
| `headers` | Diccionario de cadenas de solo lectura. Si no hay cabeceras, es un objeto vacío |
| `text()` | Texto UTF-8, decodificado de forma diferida y guardado en caché |
| `json<T>()` | JSON analizado. Un cuerpo vacío da `undefined` y un JSON no válido lanza un error |
| `state` | Un mapa nuevo compartido entre los middleware y el manejador |
| `native` | Detalles de la entrega que aporta el adaptador, ausentes en la entrega manual |

El manejador del [inicio rápido](/es/message/quick-start) lee `ctx.json<unknown>()` y `ctx.topic`. Su `app.ts` es el archivo completo donde probar cualquier miembro de esta tabla.

## Elige una representación del cuerpo {#pick-a-body-representation}

Para una imagen o un payload codificado, usa `ctx.value` directamente. Para texto plano, usa `ctx.text()`. Para datos estructurados, empieza con `ctx.json<unknown>()` y valida la forma antes de persistirlos. Indicar un tipo genérico solo le dice a TypeScript lo que esperas. Trata la clave del mensaje como una entrada aparte, aunque su texto se parezca al identificador del registro.

Un JSON no válido hace que `ctx.json()` lance un `SyntaxError`, que hace fallar la entrega como cualquier error del manejador. Un [argumento validado](/es/message/arguments) convierte la misma entrada en `CHO_MESSAGE_INVALID_MESSAGE`, que un adaptador de broker no reintenta.

## Termina, falla o publica {#finish-fail-or-publish}

No devuelvas nada para terminar un evento, o devuelve un valor para responder a quien llama. Por ejemplo, devolver `false` desde una suscripción envía el valor JSON `false`. Lanza un error o rechaza la promesa para comunicar un fallo. Consulta [Devuelve una réplica desde una suscripción](/es/message/replies) para la codificación y [Decidir si una entrega fallida queda resuelta](/es/message/error-handling) para el significado, distinto, de un booleano devuelto por [`@Catch`](/api/message#symbol-Catch).

`app.handle` invoca directamente un manejador local. Para llegar a otra aplicación, publica a través del broker: con un cliente tipado como el de abajo, con la [conexión de NATS](/es/message/nats#use-the-connection-directly) o con el [productor de Kafka](/es/message/kafka#publish-with-the-linked-producer).

## Publica un evento de seguimiento desde un manejador {#publish-a-follow-up-event-from-a-handler}

Un linker tiene un `sender` desde el momento en que se construye, antes de que exista la aplicación. Por eso un proveedor puede construir sobre él un [`ChoMessageClient`](/api/message#symbol-ChoMessageClient), y un controlador puede depender de ese cliente como de cualquier servicio. El archivo siguiente es un worker de Kafka cuyo manejador anuncia dónde se colocó un libro recibido. Guárdalo como `followup.ts`. Está completo y no importa ningún otro archivo del tutorial.

<<< @/examples/message/followup.ts

1. `BookShelved` es un contrato con un tipo y sin validador. `client.publish` codifica su valor como JSON.
2. `linker.sender` se lee dentro de la fábrica del proveedor. En Kafka envía una vez que `ChoMessage.create` se ha resuelto, y en NATS una vez que se ha llamado a `app.start()`. Un manejador se ejecuta después de ambos, así que siempre encuentra el sender listo.
3. `await this.client.publish(...)` hace que una publicación fallida haga fallar la entrega, que Kafka reintenta después.

Necesita `@chojs/vendor-kafka`, un broker y los topics `books.received`, `books.received.failed` y `books.shelved`. Sigue los tres primeros pasos de [Consumir eventos de inventario desde Kafka](/es/message/kafka), crea `books.shelved` con el mismo comando y ejecuta `followup.ts` en lugar de `worker.ts`. Por cada envío válido imprime `Shelved 9780140268867`.

En una prueba no hace falta ningún broker: sustituye el proveedor `ChoMessageClient` mediante `overrides` por un cliente construido sobre un sender que graba, un objeto con un método `publish(topic, delivery)` que guarda lo que recibe. [Prueba una suscripción sin broker](/es/message/testing) muestra la opción `overrides`.
