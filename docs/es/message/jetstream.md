---
description: "Consume topics de mensajes de chō desde un stream de NATS JetStream, con eventos almacenados, consumidor duradero, reintentos y un subject de dead letter."
---

# Entregar eventos de inventario con NATS JetStream

Usa un stream cuando un worker debe recibir los eventos publicados mientras estaba desconectado. En la misma aplicación chō, una búsqueda de estante puede seguir respondiendo a peticiones de Core NATS mientras las actualizaciones de inventario pasan por un consumidor duradero de JetStream. Los subjects que capturan tus streams determinan qué ruta usa qué comportamiento.

Esta página continúa [Pide una réplica a un servicio sobre NATS](/es/message/nats). Usa el proyecto de esa página: los paquetes, `transport.ts`, `app.ts`, `contracts.ts` y `shelves.ts`. El worker recibe una opción más, y `books.received` se convierte en un evento almacenado.

## 1. Instala el cliente de JetStream {#_1-install-the-jetstream-client}

El adaptador no importa ningún cliente de JetStream, igual que no importa ningún transporte. Añade el de nats.js a los paquetes de la página de NATS.

::: code-group

```sh [Deno]
deno add jsr:@nats-io/jetstream
```

```sh [Node.js]
npm install @nats-io/jetstream
```

```sh [Bun]
bun add @nats-io/jetstream
```

:::

La importación es `@nats-io/jetstream` en los tres runtimes.

## 2. Arranca un servidor con JetStream {#_2-start-a-server-with-jetstream}

Detén el worker y el servidor de la página de NATS, y después arranca un servidor con el flag `-js`. Está listo cuando su log dice `Server is ready`.

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2 -js
```

## 3. Crea los streams {#_3-create-the-streams}

Los streams son tuyos: el adaptador no crea ninguno. Guarda este archivo como `streams.ts`. Crea `INVENTORY`, que almacena el topic `books.received`, e `INVENTORY_DEAD`, que almacena las dead letters de ese topic.

<<< @/examples/message/jetstream-streams.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env streams.ts
```

```sh [Node.js]
npx tsx streams.ts
```

```sh [Bun]
bun run streams.ts
```

:::

```text
Created INVENTORY and INVENTORY_DEAD
```

`books.locate` no es un subject de ningún stream, así que esa ruta sigue siendo una suscripción de Core NATS y sigue respondiendo a las peticiones.

## 4. Guarda el worker {#_4-save-the-worker}

Sustituye `worker.ts` por este. La opción `jetstream` es el único cambio respecto al worker de la página de NATS.

<<< @/examples/message/jetstream-worker.ts

1. `client` crea el cliente de JetStream a partir de la conexión que abrió el linker.
2. `streams: ["INVENTORY"]` nombra los streams por los que el linker pregunta al servidor. Una ruta cuyo topic es un subject de uno de ellos se consume desde ese stream. Todas las demás rutas son suscripciones de Core NATS.
3. `retries: 2` permite dos entregas más después de una fallida, separadas 200 ms con `retryDelay: 200`.
4. `deadLetter` calcula el subject de un mensaje que agotó sus reintentos: `dead.books.received`, que `INVENTORY_DEAD` almacena.

## 5. Ejecuta el worker {#_5-run-the-worker}

::: code-group

```sh [Deno]
deno run --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Listening on books.received, books.locate
```

En Deno, `--allow-env` permite que chō lea sus dos variables de depuración sin pedir permiso. Si `start()` se rechaza con [`CHO_NATS_STREAM_NOT_FOUND`](/es/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND), un stream de la opción `streams` no existe o el servidor se ejecuta sin JetStream: repite los pasos 2 y 3.

En este primer arranque el adaptador creó un consumidor duradero para la ruta, con un nombre formado por el grupo de cola y el topic: `library_books_received`. Todas las instancias del worker lo comparten, y cada mensaje va a una de ellas.

## 6. Publica un mensaje de prueba {#publish-with-a-storage-acknowledgment}

Un publicador que necesita una prueba del almacenamiento usa el cliente de JetStream, que se resuelve con el stream y la secuencia del mensaje almacenado. Guarda este archivo como `publish.ts`, en lugar del de la página de NATS.

<<< @/examples/message/jetstream-publish.ts

Ejecútalo en un segundo terminal con `deno run --allow-net --allow-env publish.ts`, `npx tsx publish.ts` o `bun run publish.ts`. El publicador imprime la primera línea de abajo, y el terminal del worker la segunda.

```text
Stored in INVENTORY as sequence 1
```

```text
Received 9780140268867 on books.received
```

`linker.sender`, y un `ChoMessageClient` construido sobre él, publican en la conexión. El stream almacena también un mensaje así, y quien llama no recibe ninguna confirmación. Dentro de una aplicación chō, el cliente de JetStream de la misma conexión es `jetstream(app.linked.instance)`, una vez que `start()` se ha resuelto.

::: warning No hagas peticiones a un subject de un stream
Una petición a un subject que un stream captura, con `client.request` o `nc.request`, se resuelve con la confirmación de almacenamiento de JetStream, como `{"stream":"INVENTORY","seq":7}`, y no con lo que devolvió el manejador. El sender no la rechaza. Publica en los topics de un stream, y mantén fuera de todo stream los topics a los que haces peticiones, como `books.locate`.
:::

## 7. Pruébalo: una entrega mientras el worker está caído {#_7-try-it-a-delivery-while-the-worker-is-down}

Detén el worker con Ctrl+C. Publica un envío y después arranca de nuevo el worker.

```text
Stored in INVENTORY as sequence 2
```

```text
Listening on books.received, books.locate
Received 9780140268867 on books.received
```

El stream conservó el mensaje, y el consumidor duradero continuó después del último mensaje que había confirmado. En Core NATS ese mismo mensaje se perdería.

## 8. Pruébalo: un reintento y una dead letter {#_8-try-it-a-retry-and-a-dead-letter}

Publica un envío que el manejador rechaza: añade `'{"isbn":17}'` al comando de publicación, como en `npx tsx publish.ts '{"isbn":17}'`. Se almacena como secuencia 3. El manejador lanza un error en cada una de sus tres entregas, la primera y los dos reintentos, y no imprime nada. El adaptador publica entonces el mensaje en `dead.books.received` y lo da por terminado.

Guarda este archivo como `dead.ts`. Lee el primer mensaje de `INVENTORY_DEAD` con sus cabeceras de diagnóstico.

<<< @/examples/message/jetstream-dead.ts

Ejecútalo con `deno run --allow-net --allow-env dead.ts`, `npx tsx dead.ts` o `bun run dead.ts`.

```text
dead letter: {"isbn":17} after 3 attempts: Expected a string isbn
```

## Configura las opciones del stream {#set-the-stream-options}

| Opción de `jetstream` | Valor por defecto | Qué controla |
| --- | --- | --- |
| `client` | Obligatoria | Crea el cliente de JetStream: `(nc) => jetstream(nc)` |
| `streams` | Obligatoria | Los nombres de los streams de la aplicación, al menos uno. Un subject de un stream puede tener los comodines de NATS, como `books.>` |
| `retries` | `3` | Cuántas veces se entrega de nuevo un mensaje fallido |
| `retryDelay` | `1000` | Milisegundos antes de un reintento: un número, o una función del número de reintento, `1` para el primero |
| `deadLetter` | Ninguno | El subject de las dead letters: un nombre, o una función del topic |
| `ackWait` | `30000` | Milisegundos que tiene un manejador antes de que el servidor entregue su mensaje de nuevo |

Las demás opciones de `NatsLinker` están en [su tabla](/es/message/nats#configure-the-linker). `concurrency` es, para una ruta de un stream, cuántos de sus mensajes están aún sin resolver, incluidos los que esperan un reintento. Con `1`, el valor por defecto, una ruta maneja sus mensajes en orden, también cuando uno falla. Con más, se maneja otro mensaje mientras uno espera su reintento.

## Elige la política de fallos {#choose-the-failure-policy}

| Resultado | Qué hace el consumidor |
| --- | --- |
| El manejador termina o `@Catch` resuelve la entrega | Confirma el mensaje. Una réplica devuelta se descarta: un mensaje de un stream no tiene a quién responder |
| Fallo ordinario del manejador | Pide al servidor que entregue de nuevo tras `retryDelay`, hasta `retries` veces |
| Reintentos agotados, o la validación falló con [`CHO_MESSAGE_INVALID_MESSAGE`](/es/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) | Publica la dead letter y después da por terminada la entrega. Sin `deadLetter`, da por terminada la entrega y lo registra en el log: el mensaje se queda en el stream y la ruta continúa |
| La publicación de la dead letter falla | Registra `CHO_NATS_DEAD_LETTER_FAILED` en el log y deja el mensaje para otra entrega tras `retryDelay`. Esa entrega solo publica la dead letter: no se vuelve a llamar al manejador |

Una dead letter es el mensaje tal como era, payload y cabeceras, con cabeceras que dicen de dónde vino: `cho-topic`, `cho-stream`, `cho-sequence`, `cho-consumer`, `cho-attempts` y `cho-error`. El paquete exporta sus nombres como [`DEAD_LETTER_HEADERS`](/api/vendor-nats#symbol-DEAD_LETTER_HEADERS).

El subject de dead letter debe ser un subject de un stream, para que las dead letters se conserven. Cuando ningún stream lo contiene, el adaptador registra un error en el log al arrancar y la aplicación arranca igualmente. Un `deadLetter` que nombra el propio topic detiene `ChoMessage.create` con `CHO_NATS_INVALID_DEAD_LETTER`, porque un mensaje muerto se manejaría de nuevo sin fin.

En un manejador, `ctx.native` es un [`NatsStreamNative`](/api/vendor-nats#symbol-NatsStreamNative): el mensaje del cliente de JetStream y el número de la entrega.

```ts
import type { NatsStreamNative } from "@chojs/vendor-nats";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as NatsStreamNative;
  attempt; //      1 the first time, 2 on the first retry
  message.seq; //  the sequence of the message in its stream
  message.time; // when the stream stored it
}
```

## Qué recupera un reinicio {#know-what-a-restart-recovers}

- **Un consumidor duradero nuevo lee su stream desde el primer mensaje**, también los mensajes publicados antes de que la ruta existiera. Es el comportamiento por defecto de JetStream, y lo contrario de un grupo nuevo de Kafka, que empieza por el final. Una ruta añadida a un stream con historial, o un worker cuyo `queue` cambió, maneja primero ese historial, porque el nombre del consumidor contiene el grupo de cola.
- **Un reinicio con la misma cola y el mismo topic continúa** desde la posición que el servidor conserva para el consumidor. El adaptador crea el consumidor, o lo cambia a lo que dicen las opciones, en cada arranque.
- **La entrega es al menos una vez.** Un mensaje se maneja dos veces después de una caída, o cuando su manejador tarda más que `ackWait`: el adaptador no amplía ese tiempo, y el servidor entrega el mensaje de nuevo, a esta instancia o a otra, mientras el primer manejador sigue en ejecución. Pon `ackWait` por encima del tiempo de manejo normal más largo, y registra con la escritura un ID de evento estable para que una segunda entrega no cambie nada.
- **`app.close()` espera a los manejadores en curso**, cuyos mensajes se confirman. Un mensaje que se recibió y aún no se manejó se devuelve al servidor y se entrega de nuevo de inmediato.

Tres códigos rechazan `start()` por un consumidor. [`CHO_NATS_STREAM_NOT_FOUND`](/es/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) es un stream que no existe. [`CHO_NATS_DUPLICATE_CONSUMER`](/es/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) son dos topics con un mismo nombre de consumidor, como `a.b_c` y `a_b.c`, porque un `.` del topic se convierte en un `_` del nombre. `CHO_NATS_CONSUMER_FAILED` es un consumidor que el servidor rechazó. Una opción `client` que devuelve algo distinto de un cliente de JetStream se rechaza con `CHO_NATS_INVALID_JETSTREAM`.

Para saber qué significa un código, consulta [Diagnosticar un fallo de la aplicación](/es/reference/errors). `CHO_DEBUGLOG=cho:nats` registra en el log cada mensaje muerto y cada réplica descartada, como describe [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging).
