---
description: "Ejecuta un worker de mensajes de chō sobre Core NATS, publícale un evento, pídele una réplica con un cliente tipado y mapea un fallo para el solicitante."
---

# Pide una réplica a un servicio sobre NATS

Usa `@chojs/vendor-nats` cuando quien llama necesita una respuesta de un servicio de mensajes en ejecución. Cada topic completo de chō se convierte en un subject de NATS con el mismo nombre. Si varias instancias se suscriben en el mismo grupo de cola, NATS elige una para manejar cada mensaje.

Esta página ejecuta en un solo worker el manejador de inventario del [inicio rápido](/es/message/quick-start) y la búsqueda de estante de [Comparte un contrato de mensajes entre servicios](/es/message/contracts). Después publica un envío para el worker y le pide un estante. Los pasos necesitan Docker, o un servidor NATS propio en el puerto 4222.

## 1. Instala el adaptador y un transporte {#_1-install-the-adapter-and-a-transport}

El adaptador no importa ningún transporte. La aplicación le da una conexión, creada por el paquete de transporte de su runtime: `@nats-io/transport-deno` en Deno, y `@nats-io/transport-node` en Node.js y en Bun.

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-nats jsr:@nats-io/transport-deno
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-nats
npm install @nats-io/transport-node
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-nats
bun add @nats-io/transport-node
```

:::

## 2. Inicia un servidor NATS {#_2-start-a-nats-server}

Ejecuta un servidor en su propia terminal y déjalo en marcha. Este comando lo enlaza a la interfaz local. Está listo cuando su log dice `Server is ready`.

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2
```

Core NATS no tiene ningún stream ni ningún topic que crear antes de que el worker arranque.

## 3. Guarda el worker {#_3-save-the-worker}

El transporte es la única línea que cambia entre los runtimes. Guárdalo como `transport.ts`, y todos los demás archivos de esta página importan `connect` desde él.

::: code-group

<<< @/examples/message/transport.deno.ts [Deno]

<<< @/examples/message/transport.ts [Node.js]

<<< @/examples/message/transport.ts [Bun]

:::

Guarda el worker como `worker.ts`. Si el proyecto tiene el `worker.ts` del inicio rápido, que usa Kafka, este archivo lo reemplaza.

<<< @/examples/message/nats-worker.ts

1. `Worker` importa los dos módulos de funcionalidad, así que la aplicación tiene dos topics: `books.received`, un evento, y `books.locate`, una petición con réplica.
2. `connect` es una función que el adaptador llama una vez, en `start()`. Los servidores, las credenciales, TLS y la política de reconexión son opciones del `connect` del transporte.
3. `queue: "library"` es el grupo de cola. Da el mismo nombre a todas las instancias de este worker y NATS entrega cada mensaje a una de ellas.
4. `await app.start()` conecta y se resuelve cuando el servidor tiene las suscripciones. Si no se puede alcanzar el servidor, rechaza con el error del transporte, y el bloque `catch` cierra la aplicación.

::: details Los tres archivos que importa `worker.ts`
`app.ts`, del inicio rápido:

<<< @/examples/message/app.ts

`contracts.ts` y `shelves.ts`, de la página de contratos:

<<< @/examples/message/contracts.ts

<<< @/examples/message/shelves.ts
:::

## 4. Ejecuta el worker {#_4-run-the-worker}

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

La conexión mantiene el proceso en ejecución hasta Ctrl+C. En Deno, `--allow-net` permite la conexión, y `--allow-env` deja que chō lea sus dos variables de depuración sin pedir permiso.

## 5. Publica un mensaje de prueba {#_5-publish-a-test-message}

Guarda este archivo como `publish.ts`. Es un cliente NATS simple, sin nada de chō, como lo sería un publicador en otro lenguaje.

<<< @/examples/message/nats-publish.ts

Ejecútalo en una segunda terminal.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env publish.ts
```

```sh [Node.js]
npx tsx publish.ts
```

```sh [Bun]
bun run publish.ts
```

:::

El publicador imprime la primera línea de abajo, y la terminal del worker la segunda.

```text
Published {"isbn":"9780140268867"}
```

```text
Received 9780140268867 on books.received
```

Con la herramienta de línea de comandos `nats` instalada, `nats pub books.received '{"isbn":"9780140268867"}'` publica el mismo mensaje.

Ahora publica un envío que el manejador rechaza: añade `'{"isbn":17}'` al comando, como en `npx tsx publish.ts '{"isbn":17}'`. El publicador imprime su línea y el worker no imprime nada. El manejador lanzó un error, nadie pidió una réplica y Core NATS no tiene nada que volver a entregar: el mensaje se pierde. Inicia el worker con `CHO_DEBUGLOG=cho:nats` para ver un fallo así en su log. Para los eventos que no deben perderse, continúa con [Entregar eventos de inventario con NATS JetStream](/es/message/jetstream).

## 6. Pide una réplica {#_6-ask-for-a-reply}

Guarda este archivo como `client.ts`. Es una segunda aplicación, sin manejador propio, que posee una conexión y envía a través de `linker.sender`.

<<< @/examples/message/nats-client.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env client.ts
```

```sh [Node.js]
npx tsx client.ts
```

```sh [Bun]
bun run client.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

El manejador de `shelves.ts` devolvió `"B2"` para la primera petición y lanzó `new ReplyError(404, "Unknown copy")` para la segunda. El adaptador envió ese código y esa descripción, y el cliente rechazó con el mismo `ReplyError`. [Comparte un contrato de mensajes entre servicios](/es/message/contracts#send-through-a-broker) enumera todo lo demás que un solicitante puede observar.

### Pruébalo: nadie responde {#try-it-nobody-answers}

Detén el worker con Ctrl+C y ejecuta `client.ts` de nuevo.

```text
copy-17 CHO_MESSAGE_NO_RESPONDERS
copy-99 CHO_MESSAGE_NO_RESPONDERS
```

NATS le dice de inmediato al solicitante que ninguna suscripción escucha en el subject, y el emisor rechaza con [`CHO_MESSAGE_NO_RESPONDERS`](/es/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS). Cuando existe un suscriptor y no responde a tiempo, el código es [`CHO_MESSAGE_REQUEST_TIMEOUT`](/es/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT). Una petición espera 1000 ms, salvo que la petición o el cliente definan `timeout`. Inicia el worker de nuevo para el resto de la página.

## Elige entre una petición y un evento {#choose-between-a-request-and-an-event}

Un manejador no sabe si quien lo llama espera. El mismo manejador atiende `publish` y `request`.

| Resultado de la suscripción | El mensaje pide una réplica | El mensaje no pide ninguna |
| --- | --- | --- |
| Devuelve un valor | El solicitante recibe el payload codificado y las [cabeceras de la réplica](/es/message/replies#attach-headers-to-a-reply), si las hay | El adaptador descarta el valor. El log `cho:nats` lo dice una vez para ese manejador |
| No devuelve nada | El solicitante recibe una réplica vacía, así que no espera a su timeout | El procesamiento termina |
| Falla después del manejo de errores de chō | El solicitante recibe una réplica de error | El evento se pierde. El fallo queda en el log `cho:nats` |

Core NATS entrega como máximo una vez. Un mensaje publicado mientras ninguna instancia escucha, o mientras la conexión está perdida, no se recibe. Usa una petición cuando quien llama necesita conocer el resultado.

## Configura el linker {#configure-the-linker}

| Opción | Valor por defecto | Qué controla |
| --- | --- | --- |
| `connect` | Obligatoria | Una función que abre la conexión en `start()`. El linker es dueño de esa conexión y la cierra cuando la aplicación se cierra |
| `queue` | Obligatoria | El grupo de cola. Da el mismo nombre a las instancias de un servicio para repartir el trabajo |
| `concurrency` | `1` | Manejadores en curso **para un topic**. `1` mantiene el orden dentro de un topic. Los topics no se esperan entre sí |
| `errorReply` | `500 Internal Error` | Lo que se le dice a un solicitante ante un error que no es un `ReplyError`: `(error, message) => ({ code, description, value? })` |
| `onFatal` | Lanza el error | Se llama después de que el adaptador se detuvo por sí mismo |
| `jetstream` | Ninguno | Los streams de la aplicación. [Entregar eventos de inventario con NATS JetStream](/es/message/jetstream) tiene sus opciones |

Una opción ausente o incorrecta lanza [`CHO_NATS_INVALID_OPTION`](/es/reference/error-codes#CHO_NATS_INVALID_OPTION) desde el constructor, y una desconocida `CHO_CORE_UNKNOWN_OPTION`. Un `connect` que devuelve algo distinto de una conexión NATS rechaza `start()` con `CHO_NATS_INVALID_CONNECTION`.

`@nats-io/nats-core` también tiene `wsconnect`, que conecta mediante WebSockets en cualquier runtime. El adaptador acepta su conexión, y las pruebas de chō no la cubren.

## Mapea un fallo para quien llama {#map-a-failure-for-the-caller}

Una petición que falló se responde con una réplica de error: un payload vacío y las dos cabeceras con las que responde un servicio NATS, `Nats-Service-Error-Code` y `Nats-Service-Error`. Lo que contienen depende del error.

| La entrega falló con | Código | Descripción |
| --- | --- | --- |
| Un [`ReplyError`](/api/message#symbol-ReplyError) lanzado por el manejador | Su `code` | Su `description` |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/es/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE), una petición que `validate()` rechazó | `400` | `Bad Request` |
| Cualquier otro error | `500` | `Internal Error` |

El mensaje del error original se registra en el log y nunca se envía, porque puede revelar a un solicitante lo que no debería saber. La regla para un manejador está en [Devuelve una réplica desde una suscripción](/es/message/replies#tell-the-requester-what-failed): lanza `ReplyError` donde el manejador sabe qué decir. `errorReply` es para todos los demás errores. No se le consulta por un `ReplyError`. Recibe el error y el mensaje NATS, y devuelve un código, una descripción y un payload opcional. Cuando no devuelve nada, se envía el valor por defecto de la tabla.

```ts
class IndexOffline extends Error {}

new NatsLinker({
  connect: () => connect({ servers: "127.0.0.1:4222" }),
  queue: "library",
  errorReply: (error) =>
    error instanceof IndexOffline
      ? { code: 503, description: "Shelf index offline" }
      : undefined, // the default answer
});
```

Un [`@Catch`](/api/message#symbol-Catch) que devuelve un valor no es una réplica de error. Su valor se envía como una réplica correcta ordinaria, sin cabeceras de error. Una réplica que no se puede enviar, como una más grande de lo que acepta el servidor o una con una cabecera que NATS rechaza, se registra como `CHO_NATS_REPLY_FAILED`, y el solicitante recibe una réplica de error por ella.

## Usa la conexión directamente {#use-the-connection-directly}

Un solicitante no necesita chō. Cualquier cliente NATS puede preguntar al worker, y lee el error de las dos cabeceras, cuyos nombres exporta `@chojs/vendor-nats` como `ERROR_HEADERS`. Guarda este archivo como `request.ts` y ejecútalo con el comando de `publish.ts`, con el nuevo nombre de archivo.

<<< @/examples/message/nats-request.ts

```text
copy-17 B2
copy-99 404 Unknown copy
```

La petición lleva `"copy-17"` como JSON, con las comillas, porque el suscriptor está declarado con un contrato. Con la herramienta `nats` la misma petición es `nats request books.locate '"copy-17"'`. Lee la cabecera de error antes de decodificar el payload: una réplica de error tiene uno vacío.

Dentro de una aplicación chō, la misma conexión es `app.linked.instance` una vez que `start()` se ha resuelto. Tiene el tipo de lo que devuelve tu `connect`.

```ts
await app.start();
const nc = app.linked.instance;

nc.publish("books.received", JSON.stringify({ isbn: "9780140268867" }));
const reply = await nc.request("books.locate", JSON.stringify("copy-17"));
```

Leer `app.linked.instance` antes de que `start()` se haya resuelto lanza [`CHO_NATS_NOT_STARTED`](/es/reference/error-codes#CHO_NATS_NOT_STARTED). `linker.sender` rechaza con el mismo código cuando se usa antes de llamar a `start()`.

## Lee el mensaje nativo de NATS {#read-the-native-nats-message}

En un manejador, `ctx.headers` tiene el primer valor de cada cabecera y `ctx.key` es `undefined`, porque NATS no tiene clave. Una clave dada a `client.publish` no se envía. Para las cabeceras repetidas o la dirección de réplica, lee el mensaje de la biblioteca cliente desde `ctx.native`.

```ts
import type { NatsNative } from "@chojs/vendor-nats";

@Subscribe("audited")
audited(ctx: ChoMessageContext) {
  const { message } = ctx.native as NatsNative;
  message.subject; //                   "books.audited"
  message.reply; //                     where a reply goes, when one was asked
  message.headers?.values("Branch"); // every value of a repeated header
}
```

Un manejador que lee `ctx.native` solo funciona con este adaptador. Con `app.handle` no hay mensaje nativo.

## Maneja una conexión cerrada o una suscripción rechazada {#handle-a-closed-connection-or-a-refused-subscription}

El adaptador se detiene por sí mismo en dos casos. La conexión se cerró y el cliente no vuelve a conectar: `CHO_NATS_CONNECTION_CLOSED`. O una suscripción falló, como ocurre con una que el servidor rechaza: `CHO_NATS_SUBSCRIPTION_FAILED`. Entonces termina los mensajes en curso, cierra lo que sigue abierto y llama a `onFatal` con el error, cuyo `cause` es el error del cliente.

Sin `onFatal` el error se lanza como una excepción no capturada, que termina el proceso, para que lo que ejecute el worker lo inicie de nuevo. Para hacer otra cosa, da `onFatal` al linker de `worker.ts`.

```ts
new NatsLinker({
  connect: () =>
    connect({ servers: "127.0.0.1:4222", maxReconnectAttempts: -1 }),
  queue: "library",
  onFatal: async (error) => {
    console.error("The NATS adapter stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

nats.js vuelve a conectar por sí mismo, 10 veces por defecto y con 2 segundos de separación. `maxReconnectAttempts: -1` hace que nunca se rinda. Lo que se publica mientras la conexión está perdida no se recibe.

## Cosas que conviene saber {#things-to-know}

- **Una petición a un subject de un stream no la responde el manejador.** Con la opción `jetstream`, una petición enviada a un subject que un stream captura se resuelve con la confirmación de almacenamiento de JetStream, como `{"stream":"INVENTORY","seq":7}`. El emisor no la rechaza. Mantén fuera de los streams los topics a los que haces peticiones, y usa `publish` para los demás.
- **Un linker sirve a una sola aplicación.** Pasar el mismo `NatsLinker` a un segundo `ChoMessage.create` lanza `CHO_NATS_ALREADY_LINKED`.
- **Un manejador lento acumula en memoria.** NATS envía los mensajes tan rápido como se publican, y el cliente guarda los que esperan en la memoria del worker. Un manejador que sigue siendo más lento que sus publicadores necesita un [stream](/es/message/jetstream), que los guarda en el servidor.
- **El cierre responde a lo que se recibió.** `app.close()` le dice al servidor que no envíe nada más, maneja y responde cada mensaje ya recibido, y luego cierra la conexión. Una petición enviada después va a otra instancia del grupo de cola, o falla de inmediato sin nadie que responda.
- **Un mensaje sin payload** llega a su manejador con un valor vacío: `ctx.text()` es `""` y `ctx.json()` es `undefined`.

Para saber qué significa un código, consulta [Diagnosticar un fallo de la aplicación](/es/reference/errors). `CHO_DEBUGLOG=cho:nats,cho:message` traza las suscripciones y las entregas, como describe [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging).
