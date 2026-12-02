---
description: "Detén un servidor HTTP de chō con SIGINT o SIGTERM: server.close() drena las peticiones activas antes de que app.close() libere los proveedores."
---

# Drena las peticiones HTTP antes de liberar los recursos

El listener HTTP gestiona las conexiones de los clientes. El inyector de la aplicación gestiona la vida de los proveedores que creó, como un pool de base de datos. Detén primero el listener, para que una petición que todavía usa un almacén pueda terminar antes de que el almacén se cierre.

## Instala un manejador de apagado {#install-a-shutdown-handler}

El ejemplo es un archivo completo, con su propio módulo y su propio listener. Solo necesita un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no usa el `app.ts` de ese proyecto. Guárdalo como `shutdown.ts`. El punto de entrada se ejecuta sin cambios en Deno, Node.js y Bun: `node:process` está disponible en los tres. Maneja tanto Ctrl+C (`SIGINT`) como la señal de terminación de un gestor de servicios (`SIGTERM`). El proveedor `Store` y la ruta lenta están ahí para hacer visible el orden.

```ts
import process from "node:process";
import { ChoWeb, Controller, Get, Injectable, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Injectable()
class Store {
  open = true;
  read() {
    if (!this.open) throw new Error("the store is closed");
    return { id: "42", title: "The Odyssey" };
  }
  [Symbol.asyncDispose]() {
    this.open = false;
    console.log("store closed");
    return Promise.resolve();
  }
}

@Controller({ route: "books", dependencies: [Store] })
class Books {
  constructor(readonly store: Store) {}

  @Get("slow")
  async slow() {
    await new Promise((resolve) => setTimeout(resolve, 3000)); // a long lookup
    return this.store.read(); // still needs the store
  }
}

@Module({ providers: [Store], controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000, closeTimeout: 10_000 });
console.log("Listening on http://127.0.0.1:" + server.port);
let closing: Promise<void> | undefined;

async function shutdown() {
  console.log("draining");
  try {
    await server.close(); // 1. no new request, and the active ones finish
  } finally {
    await app.close(); //    2. then the providers are disposed of
  }
  console.log("stopped");
}

function stop() {
  closing ??= shutdown().catch((error) => {
    console.error("Shutdown failed", error);
    process.exitCode = 1;
  });
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env shutdown.ts
```

```sh [Node.js]
npx tsx shutdown.ts
```

```sh [Bun]
bun run shutdown.ts
```

:::

## Pruébalo: detén el proceso durante una petición {#try-it-stop-the-process-during-a-request}

En una segunda terminal, lanza la petición lenta. Antes de que pasen tres segundos, pulsa Ctrl+C en la primera terminal.

```console
$ curl http://127.0.0.1:3000/books/slow
{"id":"42","title":"The Odyssey"}
```

La petición termina, y la primera terminal muestra el orden:

```text
Listening on http://127.0.0.1:3000
draining
store closed
stopped
```

`store closed` llega después de la respuesta: `server.close()` esperó a la petición activa, y solo entonces `app.close()` liberó el almacén. Con las dos llamadas en el orden inverso, la petición lenta habría encontrado el almacén cerrado. Después el proceso termina por sí solo, porque no queda nada abierto.

Una petición nueva enviada durante el drenaje no se atiende: Deno le responde `503`, y en Node.js y Bun la conexión se rechaza.

## Elige un tiempo límite de drenaje {#choose-a-drain-timeout}

`closeTimeout` es el tiempo, en milisegundos, que el servidor da a las peticiones activas antes de cortar las conexiones que siguen abiertas. Sin él, `server.close()` espera tanto como dure una petición, y un stream de eventos abierto lo deja pendiente para siempre. Elígelo a partir de la petición más larga que esperas, y mantenlo por debajo del plazo de terminación de tu host, dejando tiempo para `app.close()`: un supervisor que mata el proceso antes se salta la liberación.

Para las conexiones de larga duración, haz que el manejador observe `ctx.req.signal` y libere las suscripciones o los cursores cuando el cliente se desconecte.

## Otros listeners {#other-listeners}

Con Fastify no hay `serve`: espera con `await` a `app.linked.instance.close()` para detener su listener nativo, y después a `app.close()`. Si un consumidor de mensajes toma prestado el inyector de la aplicación web, ciérralo y espera a sus entregas activas antes de llamar a `app.close()`. [Inicialización y liberación de dependencias](/es/di/lifecycle) · [Comparte un almacén entre HTTP y mensajes](/es/message/with-web)
