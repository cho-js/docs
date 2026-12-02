---
description: "Escribe un adaptador de broker para chō con los tipos Linker, Linked, Route y Sender, y las reglas de inicio, parada, reintentos y peticiones."
---

# Conecta un broker a las suscripciones compiladas

El paquete de mensajes se encarga del análisis, el middleware y el manejo de errores. Un adaptador se encarga de la conexión y de la política de confirmación del broker. Su entrada es una lista de rutas con nombres de topic completos.

## Implementa el ciclo de vida {#implement-the-lifecycle}

| Etapa | Responsabilidad del adaptador |
| --- | --- |
| `link(routes)` | Construye un índice de topics y devuelve un `Linked<T>` con `instance`, `start` y `stop`. Mantén este paso libre de E/S con el broker |
| `start()` | Conecta y suscribe. Se resuelve cuando las suscripciones están listas |
| Registro entrante | Tradúcelo a `Delivery`, llama al `route.handle(delivery, native)` seleccionado y espera su resultado |
| `stop()` | Detén la entrada, resuelve las operaciones en curso y cierra los recursos del cliente |

Importa [`Linker`](/api/message#symbol-Linker), [`Linked`](/api/message#symbol-Linked), [`Route`](/api/message#symbol-Route) y [`Delivery`](/api/message#symbol-Delivery) desde `@chojs/message/linker`. Las claves y las cabeceras son cadenas. Los valores pueden ser bytes, una cadena o `null`. Usa `native` para los detalles específicos del broker que los manejadores portables pueden ignorar.

## Ejecuta un linker completo {#run-a-complete-linker}

Este linker es un broker en memoria. Tiene las cuatro etapas, un emisor, tres intentos para una entrega fallida y ningún reintento para un mensaje que no es válido. Guárdalo como `adapter.ts` junto al `app.ts` del [inicio rápido](/es/message/quick-start).

<<< @/examples/message/adapter.ts

::: code-group

```sh [Deno]
deno run --allow-env adapter.ts
```

```sh [Node.js]
npx tsx adapter.ts
```

```sh [Bun]
bun run adapter.ts
```

:::

```text
Received 9780140268867 on books.received
dead after 3 attempt(s): Expected a string isbn
```

El segundo envío hizo que el manejador lanzara un `TypeError`, un fallo ordinario, así que el linker lo intentó tres veces. En Deno, `--allow-env` permite que chō lea sus dos variables de depuración sin una solicitud de permiso.

## Sigue las reglas de un adaptador {#follow-the-rules-of-an-adapter}

`ChoMessage` depende de cuatro cosas que los tipos no dicen.

- **`stop()` se llama también cuando `start()` no se llamó o falló.** `app.close()` siempre detiene el linker, para que se cierre un cliente abierto antes de tiempo, como un productor que se conectó para una primera publicación. Escribe `stop()` de modo que funcione en cada uno de esos estados.
- **El emisor existe desde la construcción.** Una aplicación construye un [`ChoMessageClient`](/api/message#symbol-ChoMessageClient) sobre `linker.sender` antes de llamar a `ChoMessage.create`, así que `sender` es una propiedad que asigna el constructor. Cuando todavía no puede enviar, rechaza con un código del adaptador: el de NATS con `CHO_NATS_NOT_STARTED`, el de Kafka con `CHO_KAFKA_NOT_LINKED`.
- **Una `request` que no recibe respuesta rechaza con `request_error`.** Impórtalo desde `@chojs/message/linker`. `request_error("CHO_MESSAGE_NO_RESPONDERS", topic)` es el error para un broker que dice que nadie escucha, y `request_error("CHO_MESSAGE_REQUEST_TIMEOUT", topic)` para una respuesta que no llegó a tiempo. Así, quien llama compara los mismos dos códigos en todos los adaptadores.
- **Un mensaje no válido no se vuelve a entregar.** Una entrega que rechaza con [`CHO_MESSAGE_INVALID_MESSAGE`](/es/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) fue rechazada por `validate()` y lo será también la próxima vez. Reconócela con `isChoError(error, "CHO_MESSAGE_INVALID_MESSAGE")` y aplica de inmediato la política para un mensaje muerto.

`link()` se llama una vez, cuando se crea la aplicación. Los dos adaptadores de chō lanzan un error en una segunda llamada, de modo que un linker sirve a una sola aplicación.

## Expón un emisor para los clientes {#expose-a-sender-for-clients}

Las rutas pasadas a `link` manejan las entregas entrantes. Para los [mensajes de contrato](/es/message/contracts) salientes, expón un `sender` que implemente [`Sender`](/api/message#symbol-Sender) de `@chojs/message/linker`. Su `publish(topic, delivery)` envía bytes con clave y cabeceras opcionales. Implementa `request(topic, delivery, options?)` para un broker con réplicas y respeta el timeout de quien llama. Un emisor que solo publica puede omitir ese método. `ChoMessageClient` rechaza entonces las peticiones con [`CHO_MESSAGE_NO_REPLIES`](/es/reference/error-codes#CHO_MESSAGE_NO_REPLIES).

A un solicitante se le comunica un fallo con un [`ReplyError`](/api/message#symbol-ReplyError). Cuando la respuesta del broker dice que el manejador falló, `request` rechaza con `new ReplyError(code, description)` construido a partir de esa respuesta, como hace el emisor de NATS con las dos cabeceras de error.

## Mantén separadas la entrega y la confirmación {#keep-delivery-and-acknowledgment-distinct}

Este callback ilustra la frontera con un cliente que expone las operaciones `ack` y `retry`. Adapta esas operaciones al broker real.

```ts
import type { Delivery, Reply, Route } from "@chojs/message/linker";

interface BrokerRecord {
  delivery: Delivery;
  sendReply?(reply: Reply): Promise<void>;
  ack(): Promise<void>;
  retry(error: unknown): Promise<void>;
}

async function dispatch(route: Route, record: BrokerRecord) {
  try {
    const reply = await route.handle(record.delivery, record);
    if (reply && record.sendReply) await record.sendReply(reply);
  } catch (error) {
    await record.retry(error);
    return;
  }
  await record.ack();
}
```

En `dispatch`, `route.handle(record.delivery, record)` pasa datos portables a la ruta y el registro del broker como `ctx.native`. La réplica opcional ya está codificada. Esperar `sendReply` dentro del `try` incluye un fallo de envío en la política de reintentos de este adaptador. El `return` temprano después de `retry` evita que ese intento también se confirme. El `ack` final se ejecuta solo después de que el procesamiento tenga éxito.

Para una petición con dirección de réplica, vincula `sendReply` a esa dirección, envía `reply.value`, copia `reply.headers` cuando se admita y conserva el ID de correlación del broker. Los adaptadores que solo manejan eventos pueden ignorar el resultado. Este ejemplo trata el fallo al enviar la réplica como reintentable, así que la entrega puede ejecutarse de nuevo. El [adaptador de Core NATS](/es/message/nats) tiene su propia política, que incluye una respuesta vacía cuando un manejador de peticiones no devuelve nada.

Un fallo de confirmación ocurre después de que el manejador pueda haber escrito datos. Ten en cuenta la reentrega al diseñar esa escritura. Especifica el orden, la concurrencia, los límites de reintentos y qué ocurre cuando los reintentos se agotan. El [adaptador de Kafka](/es/message/kafka) documenta estas decisiones para un broker concreto.

## Elige el punto de entrada público {#choose-the-public-entry-point}

Importa `Linker` y `Sender` desde `@chojs/message/linker` para escribir el adaptador: la [API del linker](/api/message-linker) enumera sus exportaciones. Las herramientas que describen las suscripciones importan los tipos del grafo desde `@chojs/message/graph`, como muestra [Inspeccionar las suscripciones de mensajes](/es/message/graph), mientras que una aplicación que usa tu adaptador declara sus controladores mediante `@chojs/message`. Para ver qué decidieron los dos adaptadores existentes, lee [Compara el soporte de entrega y de réplicas](/es/message/transports).
