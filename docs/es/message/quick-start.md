---
description: "Suscribe un método a un topic con @chojs/message, entrega un mensaje en memoria en Deno, Node.js o Bun y luego dale un broker a la misma aplicación."
---

# Recibe un mensaje de inventario

Entrega un aviso de envío a un manejador, inspecciona su payload JSON y cierra la aplicación. Los tres primeros pasos se ejecutan en un solo proceso, sin broker. El último le da un broker a la misma aplicación. Empieza en un directorio de proyecto: [Configura un proyecto chō](/es/guide/getting-started) crea uno para cada runtime. El único paquete que necesita este tutorial es `@chojs/message`:

::: code-group

```sh [Deno]
deno add jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/message
```

:::

En Node.js el proyecto también debe ser un módulo ES (`"type": "module"` en `package.json`) y tener `tsx` instalado, como hace la página de configuración: los puntos de entrada de abajo usan `await` de nivel superior, y `tsx` ejecuta los decoradores de TypeScript.

## 1. Suscríbete a un topic {#_1-subscribe-to-a-topic}

Guarda lo siguiente como `app.ts`. Los segmentos de topic de los decoradores se combinan en el topic literal `books.received`. El manejador comprueba los datos entrantes antes de usarlos.

<<< @/examples/message/app.ts

1. `@Controller({ topic: "books" })` y `@Subscribe("received")` se unen para formar `books.received`. El método se puede renombrar sin cambiar esa dirección pública.
2. `ctx.json<unknown>()` decodifica el cuerpo. La comprobación de tipo lo reduce a un objeto con un ISBN de tipo string antes de que el manejador lo registre. Una excepción lanzada hace que esta entrega falle.
3. `@Module({ controllers: [Inventory] })` hace que la suscripción se pueda descubrir. Llamar a la fábrica exportada construye su tabla de rutas.

## 2. Entrega un mensaje {#_2-deliver-a-message}

Guarda el punto de entrada como `main.ts` junto a `app.ts`. El topic selecciona el manejador.

<<< @/examples/message/main.ts

`value` lleva el envío como texto JSON. Una entrega también puede tener `key` y `headers`: este manejador no lee ninguno de los dos. `await app.handle(...)` espera a que el manejador termine. El bloque `finally` libera la aplicación incluso cuando la entrega rechaza.

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

Cada uno imprime:

```text
Received 9780140268867 on books.received
```

En Deno, `--allow-env` es necesario porque chō lee las variables `CHO_DEBUG` y `CHO_DEBUGLOG` cuando crea la aplicación; sin el flag, Deno se detiene y pide el permiso. La promesa que devuelve `handle` se resuelve a `undefined` porque esta suscripción no devuelve nada. Para responder a una búsqueda, [devuelve una réplica desde la suscripción](/es/message/replies).

## 3. Pruébalo: dos fallos {#_3-try-it-two-failures}

Cada cambio de abajo hace que `handle` rechace. `main.ts` no captura el error, así que el runtime lo imprime con una traza de pila y el proceso termina con un estado distinto de cero. Para entonces el bloque `finally` ya ha liberado la aplicación.

| Cambio en `main.ts` | La ejecución termina con |
| --- | --- |
| El valor pasa a ser `'{"isbn":17}'` | `TypeError: Expected a string isbn`, lanzado por el manejador |
| El topic pasa a ser `"books.missing"` | `ChoError: ChoMessage.handle(): no handler for the topic "books.missing"`. Su código es [`CHO_MESSAGE_UNKNOWN_TOPIC`](/es/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC), y no se ejecutó ningún manejador |

Por tanto, quien espera a `handle` sabe si una entrega fue manejada. Un adaptador de broker usa la misma respuesta para confirmar el mensaje o para aplicar su política de fallos. Restaura el envío válido antes del siguiente paso.

## 4. Conecta un broker {#_4-connect-a-broker}

`main.ts` entrega a mano. Un worker le pasa ese trabajo a un linker, el objeto de un adaptador de broker que suscribe los topics de la aplicación. Guarda este archivo como `worker.ts` junto a `app.ts`. Usa el adaptador de Kafka.

<<< @/examples/message/worker.ts

1. `Library` es el módulo de `app.ts`, sin cambios. La opción `linker` es lo único que el broker añade a `ChoMessage.create`, y la creación sigue sin conectarse a nada.
2. `await app.start()` conecta y se suscribe a `books.received`. Si no se puede alcanzar el broker, rechaza, y el bloque `catch` cierra la aplicación antes de que el error termine el proceso.
3. La conexión mantiene el proceso en ejecución. `SIGINT` (Ctrl+C) y `SIGTERM` llaman a `app.close()`, que detiene la entrada, espera a las entregas en curso y desconecta.

Este archivo necesita el paquete del adaptador y un broker en ejecución. [Consumir eventos de inventario desde Kafka](/es/message/kafka) instala `@chojs/vendor-kafka`, inicia un broker, crea los dos topics, ejecuta este `worker.ts` y publica el envío del paso 2. El worker imprime entonces el mismo `Received 9780140268867 on books.received`.

Los otros brokers cambian las líneas de `linker` y nada en `app.ts`:

| Necesito | Sigue |
| --- | --- |
| Elegir entre los brokers | [Compara el soporte de entrega y de réplicas](/es/message/transports) |
| Alguien que llama y espera una respuesta | [Pide una réplica a un servicio sobre NATS](/es/message/nats) |
| Eventos que se conservan mientras el worker está desconectado, en NATS | [Entregar eventos de inventario con NATS JetStream](/es/message/jetstream) |
| Un grupo de consumidores con reintentos y dead letters | [Consumir eventos de inventario desde Kafka](/es/message/kafka) |

En [Cloudflare Workers](/es/guide/cloudflare-workers) no se ejecuta ningún adaptador: entrega con `app.handle`. Para validar cada envío antes de que el manejador se ejecute, continúa con [Lee y valida los argumentos de un mensaje](/es/message/arguments). Para comprobar el manejador en una prueba, consulta [Prueba una suscripción sin broker](/es/message/testing).
