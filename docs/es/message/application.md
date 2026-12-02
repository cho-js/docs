---
description: "Crea una aplicación ChoMessage, entrégale mensajes a mano o iníciala sobre un broker, y ciérrala de modo que las entregas en curso terminen primero."
---

# Inicia un consumidor, entrégale mensajes y ciérralo

`await ChoMessage.create(Root, options)` valida las declaraciones, resuelve las dependencias y compila las suscripciones. Si se proporciona un linker, la creación prepara el adaptador. La conexión y la suscripción ocurren cuando llamas a `start`.

| Opción | Efecto |
| --- | --- |
| `prefix` | Antepone un espacio de nombres a cada topic |
| `linker` | Conecta un adaptador de broker |
| `onError` | Define el manejador de errores de entrega de último recurso |
| `overrides` | Reemplaza proveedores declarados en una aplicación que es dueña de su inyector |

Una opción que no esté en esta tabla se rechaza con `CHO_CORE_UNKNOWN_OPTION`. Un topic incorrecto o duplicado, un proveedor que falta o un middleware que no se puede crear también hacen que la creación rechace, y lo que se había creado hasta entonces se libera. La aplicación expone `start()`, `handle()` y `close()`, y cuatro propiedades de solo lectura: `routes` (cada topic completo con el nombre de su manejador), `graph` (las mismas suscripciones en forma de árbol), `linked` (el objeto propio del adaptador) e `injector`.

## Entrega un mensaje a mano {#deliver-a-message-by-hand}

El `main.ts` del [inicio rápido](/es/message/quick-start) es el ejemplo completo: importa `createApp` desde `app.ts`, entrega un envío y cierra.

<<< @/examples/message/main.ts

`handle` selecciona el topic exacto y espera su pipeline. Si tiene éxito devuelve una [réplica](/es/message/replies) o `undefined`. Un topic desconocido rechaza con [`CHO_MESSAGE_UNKNOWN_TOPIC`](/es/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) antes de que se ejecute un manejador, y un valor que no es ni bytes ni una cadena, con `CHO_MESSAGE_INVALID_VALUE`. Este camino funciona sin `start` ni broker.

## Cierra, y qué rechaza el cierre {#close-and-what-closing-refuses}

Guarda este archivo como `lifecycle.ts` junto a `app.ts`. Muestra los dos códigos de una aplicación usada fuera de orden.

<<< @/examples/message/lifecycle.ts

::: code-group

```sh [Deno]
deno run --allow-env lifecycle.ts
```

```sh [Node.js]
npx tsx lifecycle.ts
```

```sh [Bun]
bun run lifecycle.ts
```

:::

```text
Received 9780140268867 on books.received
start: CHO_MESSAGE_NO_LINKER
handle after close: CHO_MESSAGE_CLOSED
```

- `start()` en una aplicación sin linker rechaza con [`CHO_MESSAGE_NO_LINKER`](/es/reference/error-codes#CHO_MESSAGE_NO_LINKER). La entrega manual no necesita inicio.
- Una vez llamado `close()`, `start()` y `handle()` rechazan con [`CHO_MESSAGE_CLOSED`](/es/reference/error-codes#CHO_MESSAGE_CLOSED).
- `await using app = …` cierra la aplicación al final del bloque, también cuando el bloque lanza un error. Es la misma llamada que `await app.close()` en un `finally`.

En Deno, `--allow-env` permite que chō lea sus dos variables de depuración sin una solicitud de permiso.

## Gestiona una aplicación conectada {#manage-a-connected-application}

Un worker crea la aplicación con un linker, la inicia y la cierra al recibir una señal. Este es el `worker.ts` del inicio rápido, con el adaptador de Kafka. [Consumir eventos de inventario desde Kafka](/es/message/kafka) lo ejecuta contra un broker.

<<< @/examples/message/worker.ts

Espera `start()` con `await` antes de informar de que el consumidor está listo: se resuelve cuando la aplicación está suscrita, y rechaza cuando no se puede alcanzar el broker. Los mensajes pueden llegar antes de que se resuelva. Los inicios repetidos comparten la promesa del primer inicio, incluido su fallo. Cierra una instancia fallida antes de crear otra para un nuevo intento de conexión.

`close()` espera un inicio pendiente y llama al `stop()` del linker aunque el consumidor nunca se haya iniciado. Un productor de Kafka, por ejemplo, puede haber abierto ya una conexión en su primera publicación. Mientras el linker se detiene, las entregas que todavía pasa se manejan. Después la aplicación rechaza nuevas entregas, espera a que el trabajo registrado se resuelva y libera el inyector si es suyo, en orden inverso al de creación. Los cierres repetidos comparten la promesa de apagado. Si el linker no logra detenerse, las instancias se liberan igualmente y `close()` rechaza con el error del linker.

`close()` no tiene timeout: espera a los manejadores en curso, tarden lo que tarden. Un manejador no recibe ninguna señal de que la aplicación se está cerrando. Limita tú mismo el trabajo de un manejador cuando una plataforma da al proceso un tiempo fijo para detenerse.

`app.linked.instance` es el cliente del adaptador: la conexión de NATS, o el `{ consumer, producer }` de Kafka. Sin linker es `undefined`. En NATS, leerlo antes de que `start()` se haya resuelto lanza [`CHO_NATS_NOT_STARTED`](/es/reference/error-codes#CHO_NATS_NOT_STARTED), porque todavía no hay conexión. Para listar los topics de una aplicación en ejecución, lee `app.routes` o usa [`printEndpoints`](/es/message/graph). Para usar instancias de servicios de otra aplicación, usa [`ChoMessage.from`](/es/message/with-web).

## Acepta entregas que un broker envía por HTTP {#accept-deliveries-a-broker-pushes-over-http}

Algunos brokers llaman a un endpoint HTTP por cada mensaje. Para ellos no hace falta ningún adaptador: una ruta de una aplicación web llama a `messages.handle`, y el estado de la respuesta le indica al broker el resultado. Guarda este archivo como `push.ts` junto a `app.ts`, con `@chojs/web` también instalado.

<<< @/examples/message/push.ts

Se envía a sí mismo dos peticiones en memoria e imprime sus estados, con la línea del manejador entre ellos:

```text
Received 9780140268867 on books.received
204
500
```

Ejecútalo con `deno run --allow-env push.ts`, `npx tsx push.ts` o `bun run push.ts`. Qué estado hace que un broker vuelva a entregar es una regla de ese broker. Para escuchar en un puerto, pasa `web` a `serve` como en [Comparte un almacén entre HTTP y mensajes](/es/message/with-web#run-a-listener-and-a-consumer-together).
