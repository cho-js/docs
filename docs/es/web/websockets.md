---
description: "Actualiza una petición a WebSocket con @Ws, maneja sus eventos con @WsOpen, @WsMessage y @WsClose, sírvelo y pruébalo sin una conexión."
---

# Añadir un endpoint WebSocket

Usa un WebSocket cuando un cliente necesite enviar mensajes y recibir eventos por una sola conexión de larga duración. Para un flujo en un solo sentido que un navegador consume con `EventSource`, usa los [eventos enviados por el servidor](/es/web/sse).

Esta página usa cuatro archivos propios: `rooms.ts`, `rooms-main.ts`, `rooms-client.ts` y `rooms_test.ts`. Solo necesitan un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no cambian su `app.ts` ni su `main.ts`.

## Declarar una sala y sus eventos de conexión {#declare-a-room-and-its-connection-events}

Guarda esto como `rooms.ts`. El handshake selecciona una sala. Una vez conectado, el cliente recibe el nombre de la sala y puede enviar mensajes de texto o binarios al manejador de eco.

```ts
import {
  Args, ChoWeb, type ChoWebSocket, Controller, HttpError, Module, Param,
  Ws, WsClose, WsMessage, WsOpen,
} from "@chojs/web";

const rooms = new Set(["catalog", "archive"]);

@Controller({ route: "rooms" })
class Rooms {
  @Ws(":room")
  @Args(Param("room"))
  join(room: string) {
    if (!rooms.has(room)) throw new HttpError(404, "No such room"); // refused: no socket
    return { joined: room }; // the first message on the socket
  }

  @WsOpen()
  opened(socket: ChoWebSocket) { console.log("Joined", socket.ctx.params.room); }

  @WsMessage()
  echo(data: string | Uint8Array) { return data; }

  @WsClose()
  left(code: number, reason: string, socket: ChoWebSocket) {
    console.log("Left", socket.ctx.params.room, code, reason);
  }
}

@Module({ controllers: [Rooms] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

| Decorador | El método | Recibe |
| --- | --- | --- |
| `@Ws(route?)` | Maneja la petición que se actualiza, una vez por conexión | Como cualquier manejador: el contexto, o sus `@Args` |
| `@WsOpen()` | Se ejecuta cuando el socket se abre | `socket` |
| `@WsMessage()` | Maneja cada mensaje | `data`, `socket` |
| `@WsClose()` | Se ejecuta una vez cuando el socket se cierra, por cualquiera de los dos lados | `code`, `reason`, `socket` |

Cada controlador puede declarar un método de actualización y, como máximo, un manejador por evento; un segundo socket va en un controlador propio. La instancia del controlador se comparte entre conexiones. Guarda los valores propios de una conexión en `socket.ctx.state` o en un almacén indexado por el socket. El contexto conserva la URL, los parámetros y las cabeceras originales.

## Servirlo y conectarse {#serve-it-and-connect}

Pasa a `serve` la aplicación en sí, no `app.handler`: en Node.js y Bun el listener necesita `app.upgrade` para completar la actualización. Guarda esto como `rooms-main.ts` junto a `rooms.ts`.

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./rooms.ts";

const app = await createApp();
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env rooms-main.ts
```

```sh [Node.js]
npx tsx rooms-main.ts
```

```sh [Bun]
bun run rooms-main.ts
```

:::

Deno, Node.js y Bun traen un cliente `WebSocket` integrado, así que un script puede hacer las veces del navegador. Guarda esto como `rooms-client.ts`; las mismas líneas funcionan en una página del navegador.

```ts
const ws = new WebSocket("ws://127.0.0.1:3000/rooms/catalog");
ws.onmessage = ({ data }) => {
  console.log("received", data);
  if (data === "hello") ws.close(1000, "Finished");
};
ws.onopen = () => ws.send("hello");
ws.onclose = ({ code, reason }) => console.log("closed", code, reason);
```

::: code-group

```sh [Deno]
deno run --allow-net rooms-client.ts
```

```sh [Node.js]
npx tsx rooms-client.ts
```

```sh [Bun]
bun run rooms-client.ts
```

:::

El cliente imprime:

```text
received {"joined":"catalog"}
received hello
closed 1000 Finished
```

y la terminal del servidor:

```text
Joined catalog
Left catalog 1000 Finished
```

La actualización pasa por el pipeline normal de una ruta GET: los middlewares del módulo de funcionalidad, del controlador y del método `@Ws` se ejecutan antes, y dispone de `@Args`, `validate()` y `@Catch`. Úsalos para decidir quién puede entrar. Devuelve una respuesta Fetch o lanza un `HttpError` para rechazar el handshake, como hace `join` con una sala desconocida. Un GET normal, sin la cabecera `Upgrade: websocket`, recibe el estado 426:

```console
$ curl -i http://127.0.0.1:3000/rooms/catalog
HTTP/1.1 426 Upgrade Required
```

Un navegador no aplica CORS a un WebSocket: cualquier página puede abrir uno hacia tu aplicación, con las cookies del usuario. En un endpoint autenticado con cookies, comprueba la cabecera `Origin` de la petición en un middleware del método `@Ws`.

**Los métodos de evento no tienen petición.** `@Middlewares`, `@Catch`, `@Args` o `@Doc` en un método `@WsOpen`, `@WsMessage` o `@WsClose` detienen `ChoWeb.create` con `CHO_WEB_INVALID_SOCKET`. Ponlos en el método `@Ws`. El mismo código señala dos métodos para un mismo evento, y métodos de evento en un controlador sin método `@Ws`.

## Enviar, cerrar y limpiar {#send-close-and-clean-up}

Un método puede devolver texto, bytes o un valor serializable como JSON, y lo que devuelve se envía por el socket. Si no devuelve nada, no se envía nada. Lo que devuelve `@Ws` es el primer mensaje, enviado antes de que se ejecute `@WsOpen`. Llama a `socket.send(data)` para enviar sin depender de un mensaje entrante. `socket.open` indica el estado de la conexión y `socket.close(1000, "Finished")` inicia un cierre ordenado; un motivo de más de 123 bytes de UTF-8 se corta a esa longitud, que es lo que cabe en una trama de cierre. Una conexión procesa sus eventos en orden, incluidos los manejadores asíncronos.

`@WsClose` se ejecuta una vez por cada socket que se abrió, lo cierre quien lo cierre. Úsalo para eliminar suscripciones o la pertenencia a una sala.

| Quién cerró | `code`, `reason` |
| --- | --- |
| El cliente | Lo que indicó; `1005` cuando no indicó ningún código |
| La aplicación, con `socket.close()` | Lo que indicó; `1000` y sin motivo por defecto |
| Un método de evento que lanzó un error | `1011`, `Internal Error` |
| `app.close()`, o el `close()` de `serve` | `1001`, `Going Away` |
| La conexión se cortó | `1006` |
| Un mensaje por encima de `maxPayload`, en Node.js y Bun | `1009` |

Un error de un método de evento nunca es silencioso: se registra en el contexto de depuración `cho:web` cuando está activado, y con `console.error` en caso contrario. El apagado de la aplicación cierra las conexiones antes de liberar los proveedores.

## Probar un socket sin una conexión {#test-a-socket-without-a-connection}

`app.upgrade(request)` ejecuta la ruta para una petición que pide una actualización. Se resuelve con la actualización que la ruta aceptó, o con la `Response` que la rechaza. `upgrade.accept` recibe una conexión, aquí una que registra lo que se envía, y devuelve dónde entregar los mensajes y el cierre. Guarda esto como `rooms_test.ts` junto a `rooms.ts`.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./rooms.ts";

const upgradeRequest = (room: string) =>
  new Request("http://library/rooms/" + room, { headers: { upgrade: "websocket" } });

test("a room greets, echoes and closes", async () => {
  const app = await createApp();
  try {
    const upgrade = await app.upgrade(upgradeRequest("catalog"));
    assert.ok(!(upgrade instanceof Response)); // the route accepted

    const sent: unknown[] = [];
    const events = upgrade.accept({
      send: (data) => void sent.push(data),
      close() {},
      native: undefined,
    });
    events.message("hello");
    events.closed(1000, "Finished");
    assert.deepEqual(sent, ['{"joined":"catalog"}', "hello"]);
  } finally {
    await app.close();
  }
});

test("an unknown room refuses the upgrade", async () => {
  const app = await createApp();
  try {
    const refused = await app.upgrade(upgradeRequest("cellar"));
    assert.ok(refused instanceof Response);
    assert.equal(refused.status, 404);
    assert.deepEqual(await refused.json(), { error: "No such room" });
  } finally {
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test rooms_test.ts
```

```sh [Node.js]
npx tsx --test rooms_test.ts
```

```sh [Bun]
bun test rooms_test.ts
```

:::

Cada ejecutor informa de dos pruebas superadas e imprime las líneas `Joined catalog` y `Left catalog 1000 Finished` del controlador.

## Elegir el host {#choose-the-host}

| Host | Punto de entrada |
| --- | --- |
| Deno | `serve(app)` o `Deno.serve(app.handler)` |
| Node.js | `serve(app)`, o asocia `nodeUpgrade(app)` al evento `upgrade` de un servidor HTTP existente |
| Bun | `serve(app)` o `Bun.serve({ ...bunOptions(app) })` |
| Cloudflare Workers | Exporta `{ fetch: app.handler }`. El runtime aporta el par de sockets |

`serve(app.handler)`, solo con el manejador, no actualiza nada en Node.js y Bun: un cliente WebSocket recibe entonces `426`.

El router integrado y Hono admiten estas rutas. El linker de Fastify rechaza una ruta de socket al arrancar con `CHO_FASTIFY_NO_SOCKET`. En Node.js y Bun, `maxPayload` vale 1 MiB por defecto. El servidor de Node.js implementa el protocolo sin compresión de mensajes ni negociación de subprotocolos. La cobertura de Workers se aplica a los manejadores fetch normales de un Worker; la hibernación de Durable Objects queda fuera de la matriz. La generación de OpenAPI omite los handshakes de WebSocket. [Compatibilidad con los runtimes](/es/reference/compatibility) · [`@chojs/web/serve`](/api/web-serve) · [Ejemplo completo de chat](https://github.com/cho-js/cho/blob/main/examples/ws-chat.ts)
