---
description: "Da a un controlador HTTP y a un suscriptor de mensajes las mismas instancias de servicio con ChoMessage.from y cierra un listener y un consumidor en orden."
---

# Comparte un almacén entre HTTP y mensajes

Un controlador HTTP y un suscriptor de mensajes pueden usar la misma instancia de inventario. Crea primero la aplicación web y pasa su inyector a `ChoMessage.from`. Una actualización hecha por el suscriptor es entonces visible para el manejador HTTP.

## Ejecuta los dos puntos de entrada en un proceso {#run-both-entry-points-in-one-process}

En un [proyecto configurado para tu runtime](/es/guide/getting-started), añade los dos paquetes.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message
```

:::

Guarda lo siguiente como `main.ts`. No necesita broker ni puerto: entrega un mensaje y envía una petición HTTP en memoria.

<<< @/examples/shared/app.ts

1. `providers: [Inventory]` registra un inventario en `Library`. Los dos controladores lo nombran en las dependencias de su constructor.
2. `ChoWeb.create(Library)` inicializa ese inventario. `ChoMessage.from(web.injector)` resuelve el controlador de mensajes contra la misma declaración.
3. `messages.handle` espera a la inserción de `copy-17`. La llamada posterior a `web.handler` lee esa clave del conjunto compartido.
4. El `finally` interior cierra la entrada de mensajes. El `finally` exterior cierra la aplicación web, que es dueña de las instancias compartidas.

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

```json
{"received":true}
```

En Deno, `--allow-env` deja que chō lea sus dos variables de depuración sin pedir permiso. Repetir la misma clave de envío deja el conjunto sin cambios.

## Pruébalo: dos almacenes por error {#try-it-two-stores-by-mistake}

En `main.ts`, reemplaza `ChoMessage.from(web.injector)` por `ChoMessage.create(Library)` y ejecútalo de nuevo.

```json
{"received":false}
```

`create` construye un segundo inyector con su propio `Inventory`. El suscriptor añadió la clave a ese, y el manejador HTTP leyó el primero. Vuelve a poner `ChoMessage.from(web.injector)`.

## Limita el middleware a su transporte {#scope-middleware-to-its-transport}

Mantén separados los controladores HTTP y los de mensajes. En un módulo que declara los dos tipos, coloca los [`@Middlewares`](/api/message#symbol-Middlewares) y los [`@Catch`](/api/message#symbol-Catch) específicos de un transporte en los controladores o en los métodos. Una declaración a nivel de módulo es visible para los dos pipelines, cuyos contextos y resultados difieren.

## Quién es dueño del inyector {#who-owns-the-injector}

Configura los overrides de proveedores en `ChoWeb.create`. `ChoMessage.from` toma prestado el inyector y acepta sus propios `prefix`, `linker` y `onError`. Darle `overrides` se rechaza con `CHO_CORE_UNKNOWN_OPTION`. Cerrar el consumidor drena sus entregas y deja las dependencias compartidas disponibles para el dueño.

## Ejecuta un listener y un consumidor juntos {#run-a-listener-and-a-consumer-together}

Un servicio desplegado escucha en un puerto y consume de un broker en un solo proceso. En `main.ts`, conserva las clases y reemplaza todo desde `const web` hasta el final por lo siguiente. Añade los imports que usan las líneas nuevas: `process` de `node:process`, `serve` de `@chojs/web/serve` y `KafkaLinker` de `@chojs/vendor-kafka`.

<<< @/examples/message/with-web-server.ts#entry

El orden de `shutdown` importa. El listener se cierra primero, así que no llega ninguna petición nueva, y `closeTimeout` limita la espera por las peticiones en curso. El consumidor se cierra en segundo lugar: detiene la entrada y espera a sus entregas, que todavía pueden escribir en el almacén compartido. La aplicación web se cierra al final, porque es dueña del inyector y libera las instancias compartidas. `messages.close()` nunca las libera.

Este punto de entrada necesita `@chojs/vendor-kafka`, un broker en ejecución y los dos topics `books.received` y `books.received.failed`: [Consumir eventos de inventario desde Kafka](/es/message/kafka) tiene los comandos. Si su `worker.ts` está en ejecución, detenlo primero, porque los dos usan el grupo `inventory` y se repartirían los registros. En Deno el comando de ejecución es `deno run --allow-read --allow-net --allow-env main.ts`. En Node.js y Bun es el de arriba.

Con el servicio en ejecución, `curl http://localhost:3000/shipments/copy-17` responde `{"received":false}`. Publica un registro con la clave `copy-17`, por ejemplo con el `publish.ts` de la [página de Kafka](/es/message/kafka#publish-with-the-linked-producer), y la misma petición responde `{"received":true}`.
