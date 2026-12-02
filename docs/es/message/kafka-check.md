---
description: "Comprueba en un broker Kafka local qué hace el adaptador de chō con un registro que falla, lee su dead letter e inspecciona los offsets del grupo."
---

# Verificar la entrega y los reintentos de Kafka

Usa un broker local para comprobar las partes que una prueba de suscripción en memoria no puede cubrir: los reintentos, la dead letter y los offsets confirmados. Este recorrido continúa [Consumir eventos de inventario desde Kafka](/es/message/kafka). Envía un registro que el manejador acepta y otro que rechaza, e inspecciona lo que el adaptador confirmó.

## 1. Parte de la página de Kafka {#_1-start-from-the-kafka-page}

Haz los pasos 1 a 4 de la página de Kafka. Dejan tres cosas en ejecución o preparadas:

- el broker `cho-docs-kafka` en `127.0.0.1:9092`, cuyo log tiene la línea `Kafka Server started`;
- los topics `books.received` y `books.received.failed`, cada uno con una partición, para que los offsets de abajo sean fáciles de seguir;
- `worker.ts`, en ejecución con el grupo `inventory`, `retries: 2` y `deadLetter: (topic) => topic + ".failed"`, después de haber impreso `Reading books.received`.

Los números de esta página son los de un topic recién creado. Si publicaste en el paso 5 de la página de Kafka, cada offset de abajo es mayor en tantos registros como ya se hayan enviado.

## 2. Publica un envío válido y uno no válido {#_2-publish-a-valid-and-an-invalid-shipment}

```sh
printf '%s\n' '{"isbn":"9780140268867"}' '{"isbn":17}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

El worker imprime una línea, para el primer registro.

```text
Received 9780140268867 on books.received
```

El segundo registro no pasa la comprobación del manejador. Con `retries: 2` tiene un primer intento y dos reintentos, separados 500 ms, y no imprime nada. El adaptador lo publica después en `books.received.failed`. Lee esa dead letter:

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server localhost:9092 --topic books.received.failed \
  --from-beginning --max-messages 1 --property print.headers=true
```

Deberías ver el payload original `{"isbn":17}` y las cabeceras de diagnóstico, entre ellas `cho-topic:books.received`, `cho-group:inventory`, `cho-attempts:3` y `cho-error:Expected a string isbn`. El adaptador confirma el registro de origen después de publicar la dead letter.

## 3. Inspecciona el progreso del grupo {#_3-inspect-the-group-s-progress}

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-consumer-groups.sh \
  --bootstrap-server localhost:9092 --describe --group inventory
```

Para un topic recién creado que contiene estos dos registros, espera a que `CURRENT-OFFSET` llegue a `2` y `LAG` a `0`. Detén el worker con Ctrl+C y arráncalo de nuevo con el mismo grupo. Imprime `Reading books.received` y ninguna línea `Received`: los dos registros tienen offsets confirmados, y `from: "earliest"` solo se aplica a un grupo que no tiene ninguno. Un registro válido nuevo se maneja en cuanto llega.

Un offset que avanza te dice que un registro se resolvió, como manejado o como dead letter. No te dice si la escritura del manejador tuvo éxito. Comprueba el efecto secundario, o el topic de dead letter, además de la posición confirmada.

## 4. Cuando la dead letter no llega {#_4-when-the-dead-letter-does-not-arrive}

Si el consumidor de la dead letter espera sin imprimir nada, comprueba esto en orden:

- La dirección `brokers` del worker y su `groupId`.
- Un manejador de errores. Un [`@Catch`](/api/message#symbol-Catch) o un `onError` que resuelve el error con `true` o con una réplica de respaldo evita los reintentos y la dead letter: el registro se confirma como manejado.
- El terminal del worker. Sin una opción `deadLetter`, o cuando la dead letter no se puede enviar, el consumidor se detiene con [`CHO_KAFKA_NO_DEAD_LETTER`](/es/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER) o [`CHO_KAFKA_DEAD_LETTER_FAILED`](/es/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED), y el proceso termina con ese error.

Para ver cada intento, arranca el worker con el log de depuración activado. [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging) tiene la variable.

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:message,cho:kafka deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:message,cho:kafka npx tsx worker.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:message,cho:kafka bun run worker.ts
```

:::

Detén el worker y ejecuta `docker stop cho-docs-kafka` para descartar el broker local y sus datos.

## Comprueba el adaptador en tu runtime {#check-the-adapter-on-your-runtime}

Esta sección es opcional y necesita el repositorio de chō, porque las pruebas del adaptador no forman parte del paquete publicado. Cubren los offsets confirmados, los reintentos, el orden de una partición y el rebalanceo de un grupo, contra un broker real. La CI de chō las ejecuta en Node.js. Ejecútalas tú mismo antes de confiar en el adaptador en Deno o Bun, o después de actualizar la biblioteca cliente.

```sh
git clone https://github.com/cho-js/cho.git
cd cho
deno install
tools/brokers.sh start kafka
```

`tools/brokers.sh` necesita Docker y el puerto 9092 libre. Arranca un broker llamado `cho-kafka` y espera hasta que está listo. Definir `KAFKA_BROKERS` activa las pruebas con broker. El comando de Node.js necesita `tsx` en el path.

::: code-group

```sh [Deno]
KAFKA_BROKERS=localhost:9092 deno test --allow-all vendor/kafka/kafka_test.ts
```

```sh [Node.js]
KAFKA_BROKERS=localhost:9092 npx tsx --test vendor/kafka/kafka_test.ts
```

```sh [Bun]
KAFKA_BROKERS=localhost:9092 bun test --timeout 120000 vendor/kafka/kafka_test.ts
```

:::

Ejecuta `tools/brokers.sh stop` para eliminar el broker de pruebas. Las pruebas que no necesitan broker, y las pruebas de NATS y JetStream contra un servidor real, se ejecutan en CI en Node.js, Deno y Bun. Cloudflare Workers tiene su propio [job de pruebas en workerd](/es/guide/cloudflare-workers#what-runs-in-workerd).
