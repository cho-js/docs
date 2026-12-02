---
description: "Declara un stream de eventos enviados por el servidor con @Sse, recházalo antes de que empiece, mantenlo vivo y pruébalo en memoria y con curl."
---

# Enviar eventos del servidor

Usa [`@Sse`](/api/web#symbol-Sse) cuando un cliente deba recibir varios eventos en una sola respuesta HTTP. Un generador asíncrono es un productor cómodo. Cada `yield` escribe un evento, y al completarse el iterador termina la respuesta.

Esta página usa tres archivos propios, `sse.ts`, `sse-main.ts` y `sse_test.ts`. Solo necesitan un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no cambian su `app.ts` ni su `main.ts`.

## Declarar tres streams {#declare-three-streams}

Guarda esto como `sse.ts`.

```ts
import {
  Args, Body, ChoWeb, type ChoWebContext, Controller, Header, Module, Param, Sse,
} from "@chojs/web";

const imports = new Set(["7"]);

@Controller({ route: "imports" })
class Imports {
  // A finite stream: every yield is one event.
  @Sse("progress")
  async *progress() {
    yield { event: "progress", id: "1", data: { rows: 25 } };
    yield { event: "complete", id: "2", data: { rows: 50 } };
  }

  // A plain method can refuse before the stream starts.
  @Sse(":id/events")
  @Args(Param("id"), Header("last-event-id"))
  events(id: string, last: string | undefined) {
    if (!imports.has(id)) return new Response("No such import", { status: 404 });
    if (last === "2") return new Response(null, { status: 204 }); // nothing more: stop reconnecting
    return this.progress();
  }

  // A stream that answers a POST, stays open and keeps the connection alive.
  @Sse("watch", { method: "POST", keepAlive: 1000 })
  @Args(Body<{ shelf: string }>())
  async *watch(body: { shelf: string }, ctx: ChoWebContext) {
    try {
      yield { event: "watching", data: body.shelf };
      await new Promise((resolve) => ctx.req.signal.addEventListener("abort", resolve));
    } finally {
      console.log("stopped watching", body.shelf);
    }
  }
}

@Module({ controllers: [Imports] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

Guarda este punto de entrada junto a él como `sse-main.ts` y arráncalo.

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./sse.ts";

const app = await createApp();
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env sse-main.ts
```

```sh [Node.js]
npx tsx sse-main.ts
```

```sh [Bun]
bun run sse-main.ts
```

:::

## Observar el stream de eventos {#observe-the-event-stream}

En una segunda terminal, pide el stream finito. El flag `-N` desactiva el búfer de salida de curl.

```console
$ curl -iN http://127.0.0.1:3000/imports/progress
HTTP/1.1 200 OK
content-type: text/event-stream
cache-control: no-cache, no-transform
x-accel-buffering: no

event: progress
id: 1
data: {"rows":25}

event: complete
id: 2
data: {"rows":50}

```

El runtime añade sus propias líneas, como `date` y `transfer-encoding`. chō establece tres cabeceras en cada stream de eventos:

| Cabecera | Valor | Por qué |
| --- | --- | --- |
| `content-type` | `text/event-stream` | Lo que espera `EventSource` |
| `cache-control` | `no-cache, no-transform` | Nada en el camino guarda ni reescribe los eventos |
| `x-accel-buffering` | `no` | nginx, como proxy inverso, pasa cada evento de inmediato en lugar de acumular la respuesta. Todo lo demás ignora esta cabecera |

Un navegador se suscribe a los eventos con nombre:

```js
const source = new EventSource("/imports/progress");
source.addEventListener("progress", (event) => console.log(JSON.parse(event.data)));
source.addEventListener("complete", () => source.close());
```

**`EventSource` se reconecta después de un final normal.** Cuando el iterador se completa, la respuesta termina y el navegador vuelve a abrir el stream. Para detenerlo, el cliente llama a `source.close()`, como arriba, o el servidor responde a la siguiente petición con el estado `204`, como hace `events` en el ejemplo una vez que el cliente informa del último evento:

```console
$ curl -i -H 'Last-Event-ID: 2' http://127.0.0.1:3000/imports/7/events
HTTP/1.1 204 No Content
```

## Elegir los campos del evento {#choose-the-event-fields}

| Campo | Significado en la transmisión |
| --- | --- |
| `data` | Obligatorio. Las cadenas se escriben directamente y los demás valores se codifican como JSON |
| `event` | Da nombre al evento del navegador. Sin él, el navegador dispara `message` |
| `id` | Identificador del último evento. Un cliente que se reconecta lo devuelve como `Last-Event-ID` |
| `retry` | Retardo de reconexión del cliente en milisegundos |

Producir una cadena simple con `yield` es una forma abreviada de un evento que solo tiene `data`. Para permitir la reanudación, lee `Header("last-event-id")` y reanuda desde la posición correspondiente en tu propia fuente de datos. Cualquier otra cosa que se produzca corta el stream con `CHO_WEB_INVALID_EVENT`.

## Rechazar antes de que empiece el stream {#refuse-before-the-stream-starts}

Todo lo que se ejecuta antes del manejador funciona como en cualquier ruta: el middleware, `@Args` y [`validate()`](/es/web/validation) responden con `401` o `400` a una petición que rechazan.

El cuerpo de un método `async *` es distinto. Empieza con la iteración, después de que chō haya enviado el `200`, así que no puede responder con otro estado. Un manejador que deba poder rechazar es un método normal decorado con `@Sse` que devuelve una `Response` o un iterable asíncrono, como hace `events`:

```console
$ curl -i http://127.0.0.1:3000/imports/9/events
HTTP/1.1 404 Not Found
Content-Type: text/plain;charset=UTF-8

No such import
$ curl -N http://127.0.0.1:3000/imports/7/events
event: progress
id: 1
data: {"rows":25}

event: complete
id: 2
data: {"rows":50}

```

Un fallo durante la iteración termina el stream. No se llama a ningún `@Catch` ni a ningún `onError`, porque la respuesta ya ha empezado: captura el error dentro del generador para registrarlo, o para producir con `yield` un evento que avise al cliente. chō informa del stream cortado en el contexto de depuración `cho:web`. [Traducir los fallos de una ruta en respuestas HTTP](/es/web/error-handling)

## Gestionar conexiones de larga duración {#handle-long-lived-connections}

`@Sse(route, options)` acepta dos opciones:

| Opción | Valor por defecto | Uso |
| --- | --- | --- |
| `method` | `"GET"` | El método HTTP: `GET`, `POST`, `PUT`, `PATCH` o `DELETE`. `EventSource` solo envía `GET`; un stream que responde a una petición con cuerpo se lee con `fetch` |
| `keepAlive` | ninguno | Envía una línea de comentario cuando pasan esos milisegundos sin que se envíe nada, para que un proxy no cierre una conexión inactiva. Los clientes la ignoran |

`watch` en el ejemplo usa las dos. Lee un cuerpo JSON, envía un evento y luego espera hasta que el cliente se va. Detén curl con Ctrl+C al cabo de unos segundos:

```console
$ curl -N -d '{"shelf":"B7"}' http://127.0.0.1:3000/imports/watch
event: watching
data: B7

:

:

^C
```

Cada línea `:` es un comentario de keep-alive, aquí uno por segundo; `15000` es un valor habitual en producción. Cuando curl se detiene, la terminal del servidor imprime:

```text
stopped watching B7
```

Cuando el cliente se desconecta, chō termina la iteración, de modo que se ejecuta el `finally` del generador, y el servidor aborta `ctx.req.signal`. Un método `async *` que está esperando solo termina cuando se resuelve lo que espera, así que conecta las esperas largas a la señal, como hace `watch`, y libera las suscripciones en `finally`. En Deno, la primera lectura de `request.signal` hace que el runtime imprima un aviso único sobre su comportamiento heredado de aborto; es de Deno, no un error.

Dos datos más sobre un stream abierto:

- **Un middleware ve la respuesta cuando el stream se abre, no cuando termina.** Después de `await next()` puede añadir cabeceras, y lo que mide es el tiempo hasta el primer byte. No debe leer el cuerpo, porque esperaría al final del stream. Los middlewares `etag` y `compress` de `@chojs/vendor-cho` dejan pasar un stream de eventos tal cual.
- **Un stream abierto es una petición en curso.** `server.close()` la espera, para siempre cuando el stream no tiene fin. Dale a `serve` un `closeTimeout`. [Drena las peticiones HTTP antes de liberar los recursos](/es/recipes/shutdown)

Para streams de bytes sin formato, consulta [Envía una respuesta en stream a medida que hay registros disponibles](/es/recipes/streaming).

## Probar eventos individuales {#test-individual-events}

Como el stream `progress` termina, una prueba puede leer su cuerpo completo. En un stream que permanece abierto, lee solo los eventos que se prueban y luego cancela el lector; `response.text()` sobre un stream así esperaría para siempre. Guarda esto como `sse_test.ts` junto a `sse.ts`.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "./sse.ts";

test("the import stream sends two events and ends", async () => {
  const app = await createApp();
  try {
    const response = await app.handler(new Request("http://library/imports/progress"));
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^text\/event-stream/);
    const frames = (await response.text()).trimEnd().split("\n\n");
    assert.equal(frames.length, 2);
    assert.ok(frames[0]?.includes("event: progress\n"));
    assert.ok(frames[1]?.includes('data: {"rows":50}'));
  } finally {
    await app.close();
  }
});

test("an open stream is read one event at a time", async () => {
  const app = await createApp();
  const client = new AbortController();
  const response = await app.handler(new Request("http://library/imports/watch", {
    method: "POST",
    body: JSON.stringify({ shelf: "B7" }),
    signal: client.signal,
  }));
  const reader = response.body!.getReader();
  try {
    const { value } = await reader.read();
    assert.equal(new TextDecoder().decode(value), "event: watching\ndata: B7\n\n");
  } finally {
    client.abort(); // the client goes away: the handler's wait ends
    await reader.cancel();
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test sse_test.ts
```

```sh [Node.js]
npx tsx --test sse_test.ts
```

```sh [Bun]
bun test sse_test.ts
```

:::

Cada ejecutor informa de dos pruebas superadas e imprime la línea `stopped watching B7` del manejador. En Deno:

```text
running 2 tests from ./sse_test.ts
the import stream sends two events and ends ... ok (11ms)
an open stream is read one event at a time ...
------- output -------
stopped watching B7
----- output end -----
an open stream is read one event at a time ... ok (1ms)

ok | 2 passed | 0 failed (13ms)
```

En memoria nada aborta la señal de la petición, así que la segunda prueba pasa su propio `AbortSignal` y lo aborta, como hace un servidor cuando un cliente se desconecta. Si usas Fastify, prueba un stream abierto en su listener nativo: `app.handler` pasa por la inyección de Fastify, que acumula la respuesta completa. [Sirve rutas de chō con Fastify](/es/adapters/fastify)
