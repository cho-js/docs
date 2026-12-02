---
description: "Ejecuta un worker de mensajes de chō como grupo de consumidores de Kafka: topics que crear, reintentos en la partición, dead letter y productor tipado."
---

# Consumir eventos de inventario desde Kafka

`@chojs/vendor-kafka` suscribe los topics de una aplicación de mensajes de chō a Apache Kafka, como un solo grupo de consumidores. Confirma un offset después de cada entrega resuelta, intenta de nuevo en su partición un registro fallido y publica en un topic de dead letter un registro que sigue fallando.

El adaptador funciona con Apache Kafka 3.5 a 4.2. Su biblioteca cliente, `@platformatic/kafka`, está escrita para Node.js 22.22, o 24.6 y posteriores. En Deno 2.9 y Bun 1.4 el adaptador está probado contra un broker, pero no garantizado: [Verificar la entrega y los reintentos de Kafka](/es/message/kafka-check#check-the-adapter-on-your-runtime) ejecuta esas pruebas en tu runtime. [Cloudflare Workers](/es/guide/cloudflare-workers) no ejecuta ningún consumidor de Kafka.

Esta página ejecuta el manejador de inventario del [inicio rápido](/es/message/quick-start) en un broker local. Los pasos necesitan Docker, o un broker propio en el puerto 9092.

## Empieza con la plantilla de la CLI {#start-with-the-cli-template}

Con el [comando `cho`](/es/guide/create-workspace) instalado, un proyecto generado es el camino más corto hasta un consumidor en marcha. Los pasos 1 a 5 de abajo construyen lo mismo a mano.

```sh
cho new inventory --kind message --yes
cd inventory
```

El proyecto por defecto es `apps/worker`. Arranca un broker como en el paso 2 y crea el topic `worker.hello`, o define `KAFKA_BROKERS` con una lista de direcciones de brokers separadas por comas. Después ejecuta `cho serve worker`. Cuando el worker diga que está leyendo, publica `{"name":"Ada"}` en `worker.hello` y escribirá `Hello, Ada!` en el log.

Dos valores por defecto de la plantilla importan en la primera ejecución:

- Su linker no tiene opción `from`, así que el grupo empieza en `"latest"`. Un mensaje publicado antes de que el worker arrancara por primera vez se omite. Publica cuando el worker ya esté leyendo.
- Su linker no tiene topic `deadLetter`. Un mensaje que sigue fallando detiene el consumidor después de sus reintentos, y el proceso termina. Añade `deadLetter` como en el `worker.ts` de abajo antes de que el worker se encuentre con datos reales.

Para un espacio de trabajo existente, usa `cho add events --kind message --yes` y `cho serve events`. El nombre del proyecto determina tanto el grupo de consumidores (`events`) como el topic de ejemplo (`events.hello`). La suscripción está en `app.ts`. El punto de entrada, en `main.ts`, crea el linker de Kafka, arranca el consumidor y lo cierra con SIGINT o SIGTERM. Esta separación permite que la prueba generada entregue mensajes en local sin un broker. Para añadir otra suscripción, [genera un controlador](/es/guide/generate) en el proyecto de mensajes.

## 1. Instala el adaptador {#_1-install-the-adapter}

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-kafka
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-kafka
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-kafka
```

:::

La biblioteca cliente viene con el adaptador.

## 2. Arranca un broker y crea los topics {#_2-start-a-broker-and-create-the-topics}

Arranca un broker de un solo nodo, asociado a la interfaz local.

```sh
docker run -d --rm --name cho-docs-kafka -p 127.0.0.1:9092:9092 apache/kafka:4.1.0
```

Está listo cuando `docker logs cho-docs-kafka` contiene la línea `Kafka Server started`. El adaptador no crea ningún topic. Crea el topic del manejador y el topic de sus dead letters, desde un shell POSIX:

```sh
for topic in books.received books.received.failed; do
  docker exec cho-docs-kafka /opt/kafka/bin/kafka-topics.sh \
    --bootstrap-server localhost:9092 --create --if-not-exists \
    --topic "$topic" --partitions 1 --replication-factor 1
done
```

## 3. Guarda el worker {#_3-save-the-worker}

Guarda este archivo como `worker.ts` junto al `app.ts` del inicio rápido. Es el archivo con el que termina el inicio rápido.

<<< @/examples/message/worker.ts

1. `brokers` enumera las direcciones a las que conectarse primero. `groupId: "inventory"` es el grupo de consumidores: todas las instancias del worker tienen el mismo, y Kafka reparte las particiones entre ellas.
2. `from: "earliest"` hace que un grupo sin ningún offset confirmado empiece en el primer registro conservado. Un reinicio continúa después del último offset confirmado.
3. `retries: 2` y `retryDelay: 500` mantienen un registro fallido en su partición durante dos intentos más, separados 500 ms. `deadLetter` nombra el topic que recibe un registro que los agotó.
4. `await app.start()` se conecta y se une al grupo. Si ningún broker responde, se rechaza, y el bloque `catch` cierra la aplicación.

::: details `app.ts`, del inicio rápido
<<< @/examples/message/app.ts
:::

## 4. Ejecuta el worker {#start-the-consumer}

::: code-group

```sh [Deno]
deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Reading books.received
```

En Deno la biblioteca cliente lee un archivo al cargarse, así que el worker necesita `--allow-read` junto con `--allow-net`. `--allow-env` permite que chō lea sus dos variables de depuración sin pedir permiso. La conexión mantiene el proceso en ejecución hasta Ctrl+C.

## 5. Publica un mensaje de prueba {#_5-publish-a-test-message}

En un segundo terminal, envía el envío del inicio rápido con el productor que viene con el broker.

```sh
printf '%s\n' '{"isbn":"9780140268867"}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

El terminal del worker imprime la línea que `main.ts` imprimía sin un broker.

```text
Received 9780140268867 on books.received
```

El adaptador confirma entonces el offset del registro. [Verificar la entrega y los reintentos de Kafka](/es/message/kafka-check) continúa desde aquí: publica un registro que el manejador rechaza, lee su dead letter e inspecciona los offsets del grupo. Cuando termines, detén el worker y ejecuta `docker stop cho-docs-kafka`.

## Configura las opciones del linker {#set-the-linker-options}

| Opción | Valor por defecto | Efecto |
| --- | --- | --- |
| `brokers` | Obligatoria | Los brokers a los que conectarse primero, como `host:port` |
| `groupId` | Obligatoria | El grupo de consumidores, el nombre de la aplicación para Kafka |
| `clientId` | El `groupId` | El nombre de este cliente en los logs de los brokers |
| `from` | `"latest"` | Dónde empieza el grupo en un topic que nunca leyó: `"earliest"` o `"latest"` |
| `retries` | `3` | Cuántas veces se intenta de nuevo un registro fallido |
| `retryDelay` | `1000` | Milisegundos antes de un reintento: un número, o una función del número de reintento, `1` para el primero |
| `deadLetter` | Ninguno | El topic de las dead letters: un nombre, o una función del topic de origen |
| `concurrency` | `1` | Cuántas particiones tienen un registro en ejecución a la vez |
| `onFatal` | Lanza el error | Se llama después de que el consumidor se detuviera por sí mismo |
| `client` | Ninguno | Opciones de conexión de la biblioteca cliente: `tls`, `sasl`, `connectTimeout` y otras |
| `consume` | Ninguno | Más opciones de consumidor de la biblioteca cliente: `sessionTimeout`, `maxBytes`, `maxWaitTime` y otras |

Una opción ausente o incorrecta lanza [`CHO_KAFKA_INVALID_OPTION`](/es/reference/error-codes#CHO_KAFKA_INVALID_OPTION) desde el constructor, y una desconocida, `CHO_CORE_UNKNOWN_OPTION`. Con `from: "latest"`, un grupo nuevo no lee los registros enviados antes de su primer arranque.

TLS y SASL se configuran en `client`. Las pruebas de chō usan una conexión sin cifrar, así que TLS, SASL y la compresión no están probados en ningún runtime.

```ts
new KafkaLinker({
  brokers: ["kafka-1:9093", "kafka-2:9093"],
  groupId: "inventory",
  retryDelay: (retry) => 500 * 2 ** retry, // 1 s, 2 s, 4 s
  deadLetter: (topic) => topic + ".failed",
  concurrency: 8,
  client: {
    tls: {},
    sasl: { mechanism: "SCRAM-SHA-512", username: "inventory", password },
  },
  consume: { sessionTimeout: 30_000 },
});
```

## Elige la política de fallos {#choose-the-failure-policy}

Una entrega ha fallado cuando su manejador lanzó un error y ningún manejador de errores la resolvió. Kafka no puede rechazar un solo registro: un consumidor confirma una posición en una partición, y todo lo anterior está hecho. Así que el adaptador decide, en este orden.

1. **Intenta el registro de nuevo, en el mismo sitio**, `retries` veces y con `retryDelay` de separación. La partición espera mientras tanto, lo que conserva su orden.
2. **Después el registro está muerto.** Se publica en el topic `deadLetter` y su offset se confirma. La partición continúa.
3. **Sin `deadLetter`, el consumidor se detiene** con [`CHO_KAFKA_NO_DEAD_LETTER`](/es/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER). El offset no se confirma, así que el registro se entrega de nuevo cuando la aplicación vuelve a arrancar. Lo mismo ocurre cuando la dead letter no se puede enviar: [`CHO_KAFKA_DEAD_LETTER_FAILED`](/es/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED).

Un registro que [`validate()`](/es/message/arguments) rechazó, una entrega que se rechaza con [`CHO_MESSAGE_INVALID_MESSAGE`](/es/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE), se salta el paso 1 y está muerto de inmediato. El manejador de inventario de esta página lanza su propio `TypeError`, así que pasa por los reintentos.

Un manejador de errores resuelve un registro antes de que el adaptador vea un fallo. Un [`@Catch`](/api/message#symbol-Catch) que devuelve `true` o una réplica de respaldo termina la entrega como manejada: el offset se confirma, sin reintento y sin dead letter. [Decidir si una entrega fallida queda resuelta](/es/message/error-handling) tiene las reglas.

Una dead letter es el registro tal como era, clave, valor y cabeceras, con estas cabeceras añadidas: `cho-topic`, `cho-partition`, `cho-offset`, `cho-group`, `cho-attempts` y `cho-error`. Sus nombres se exportan como `DEAD_LETTER_HEADERS`. El topic de dead letter no puede ser el topic del propio registro: eso detiene `ChoMessage.create` con `CHO_KAFKA_INVALID_DEAD_LETTER`.

## Publica con el productor enlazado {#publish-with-the-linked-producer}

Kafka no tiene réplicas. Lo que devuelve un manejador se descarta, y `client.request` se rechaza con [`CHO_MESSAGE_NO_REPLIES`](/es/reference/error-codes#CHO_MESSAGE_NO_REPLIES). Un resultado que otro servicio necesita es un registro propio.

Para un [evento tipado](/es/message/contracts), guarda el `KafkaLinker` en una constante y construye un `ChoMessageClient` sobre `linker.sender`. Guarda este archivo como `publish.ts`. Es un proceso que solo envía.

<<< @/examples/message/kafka-publish.ts

Ejecútalo como el worker, con `publish.ts` en lugar de `worker.ts`. Imprime la primera línea de abajo, y el worker en ejecución la segunda.

```text
Published copy-17
```

```text
Received 9780140268867 on books.received
```

- El sender existe en cuanto se construye el linker, y envía una vez creada la aplicación. Antes de eso se rechaza con [`CHO_KAFKA_NOT_LINKED`](/es/reference/error-codes#CHO_KAFKA_NOT_LINKED).
- El productor se conecta con su primer registro. `app.close()` lo cierra, se haya arrancado o no la aplicación, así que un proceso que solo envía debe llamar igualmente a `close()` para desconectarse.
- `key: "copy-17"` es la clave de Kafka. Los registros con una misma clave van a una misma partición, así que las actualizaciones de un ejemplar se mantienen en orden.

Para publicar desde un manejador del worker, da el cliente a la aplicación como proveedor: [Leer y manejar una entrega](/es/message/handlers#publish-a-follow-up-event-from-a-handler) tiene ese archivo. El productor de la biblioteca cliente también está disponible como `app.linked.instance.producer`. Escribe bytes: las claves, los valores y las cabeceras son `Buffer`s.

```ts
import { Buffer } from "node:buffer";

await app.linked.instance.producer.send({
  messages: [{
    topic: "books.received",
    key: Buffer.from("copy-17"),
    value: Buffer.from(JSON.stringify({ isbn: "9780140268867" })),
  }],
});
```

Un `send` resuelto informa de la publicación. No dice que un consumidor haya manejado el registro.

## Diseña para la reentrega {#design-for-redelivery}

La entrega es al menos una vez. Un registro se maneja de nuevo cuando la aplicación se detuvo antes de su confirmación, o cuando su partición pasó a otra instancia mientras tanto. Una confirmación que falla se registra en el log y el consumidor continúa, así que el registro puede entregarse de nuevo. Usa un ID de evento estable para las escrituras que deban tolerar una segunda entrega.

Los registros de una partición se manejan de uno en uno, en el orden de la partición, sea cual sea `concurrency`. `concurrency` es cuántos registros de particiones distintas se ejecutan a la vez. Con `1`, el valor por defecto, la aplicación maneja un registro cada vez, y un registro que espera su reintento retiene a los demás. Kafka da juntos los registros de una partición, así que con más de `1` el adaptador lee por adelantado, hasta 1024 registros, para encontrar la partición siguiente.

## Maneja un fallo fatal del consumidor {#handle-a-fatal-consumer-failure}

El consumidor se detiene por sí mismo en tres casos: un registro muerto sin topic `deadLetter`, una dead letter que no se puede enviar y una conexión que la biblioteca cliente no pudo restablecer. Entonces termina los registros en curso, cierra sus clientes y llama a `onFatal` con el error. El error de los dos primeros casos, y el de un consumidor que no puede volver a leer sus topics, es un [`ChoError`](/api/core#symbol-ChoError) con un código: `CHO_KAFKA_NO_DEAD_LETTER`, `CHO_KAFKA_DEAD_LETTER_FAILED` o `CHO_KAFKA_CONSUME_FAILED`. Su `cause` es el error del manejador o del cliente.

Sin `onFatal` el error se lanza como una excepción no capturada, que termina el proceso, para que lo que ejecute el worker lo arranque de nuevo. Para hacer otra cosa, da `onFatal` al linker de `worker.ts`.

```ts
new KafkaLinker({
  brokers: ["localhost:9092"],
  groupId: "inventory",
  onFatal: async (error) => {
    console.error("The Kafka consumer stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

## Inspecciona la partición y el offset actuales {#inspect-the-current-partition-and-offset}

En un manejador, `ctx.key` y `ctx.headers` son cadenas. Una clave o una cabecera que no es UTF-8 válido se decodifica con caracteres de sustitución, y cuando una cabecera se repite gana la última. Los bytes, y todas las cabeceras, están en `ctx.native`, un [`KafkaNative`](/api/vendor-kafka#symbol-KafkaNative): el registro de la biblioteca cliente y el número del intento.

```ts
import type { KafkaNative } from "@chojs/vendor-kafka";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as KafkaNative;
  attempt; //               1 the first time, 2 on the first retry
  message.partition; //     number
  message.offset; //        bigint
  message.timestamp; //     bigint, in milliseconds
  message.key; //           the bytes of the key
  message.headerEntries; // every header, as bytes, repeated ones included
}
```

Un manejador que lee `ctx.native` solo funciona con este adaptador. Con `app.handle` no hay registro nativo.

## Cosas que conviene saber {#things-to-know}

- **El adaptador no crea ningún topic**, tampoco el de dead letter. Créalos, o deja que lo haga el broker con su ajuste `auto.create.topics.enable`.
- **Un topic conserva su nombre.** El topic `books.received` de chō es el topic `books.received` de Kafka. Un topic de más de 249 caracteres, el límite de Kafka, detiene `ChoMessage.create` con `CHO_KAFKA_INVALID_TOPIC`.
- **Un tombstone llega como un valor vacío.** Para un registro sin valor, `ctx.value` no tiene bytes, `ctx.text()` es `""` y `ctx.json()` es `undefined`.
- **Un solo grupo de consumidores lee todos los topics** de la aplicación, y un linker sirve a una sola aplicación. Pasar el mismo `KafkaLinker` a un segundo `ChoMessage.create` lanza `CHO_KAFKA_ALREADY_LINKED`.
- **`app.close()`** deja de leer, espera a los registros en curso, abandona el grupo y se desconecta. Un registro que no terminó no se confirma, y Kafka lo entrega de nuevo.

Para saber qué significa un código, consulta [Diagnosticar un fallo de la aplicación](/es/reference/errors). `CHO_DEBUGLOG=cho:kafka,cho:message` traza el consumidor y cada entrega, como describe [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging). El [informe de compatibilidad](/es/reference/compatibility#note-16) separa el soporte oficial de Node.js del funcionamiento probado con broker en Deno y Bun.
