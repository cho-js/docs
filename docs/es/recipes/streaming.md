---
description: "Devuelve JSON delimitado por líneas desde una ruta de chō como ReadableStream: el cliente lee cada registro mientras se produce el siguiente."
---

# Envía una respuesta en stream a medida que hay registros disponibles

Usa JSON delimitado por saltos de línea cuando un cliente puede procesar cada registro de forma independiente. Devuelve una `Response` cuyo cuerpo sea un `ReadableStream<Uint8Array>`. Cada `pull` del ejemplo lee un registro, de modo que el productor no tiene que construir un array JSON grande.

## Codifica una fuente de datos asíncrona {#encode-an-async-data-source}

El ejemplo es un archivo completo, con su propio módulo y su propio listener. Solo necesita un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no usa el `app.ts` de ese proyecto. Guárdalo como `streaming.ts`.

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

function asNdjson(records: AsyncIterable<unknown>): Response {
  const iterator = records[Symbol.asyncIterator]();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const row = await iterator.next();
        if (row.done) controller.close();
        else controller.enqueue(encoder.encode(JSON.stringify(row.value) + "\n"));
      } catch (error) {
        controller.error(error);
        await iterator.return?.();
      }
    },
    async cancel() { await iterator.return?.(); },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8" },
  });
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Controller()
class Exports {
  @Get("export")
  export() {
    async function* books() {
      try {
        yield { id: "41", title: "The Iliad" };
        await pause(2000); // stands for a slow source
        yield { id: "42", title: "The Odyssey" };
      } finally {
        console.log("source released"); // also when the client leaves early
      }
    }
    return asNdjson(books());
  }
}

@Module({ controllers: [Exports] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

`asNdjson` convierte cualquier `AsyncIterable` en la respuesta. `pull` pide a la fuente un registro cada vez, de modo que un cliente lento frena la fuente. `cancel` se ejecuta cuando el cliente se va, y da a la fuente la oportunidad de liberar lo que retiene.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env streaming.ts
```

```sh [Node.js]
npx tsx streaming.ts
```

```sh [Bun]
bun run streaming.ts
```

:::

## Pruébalo: observa cómo llegan los registros {#try-it-watch-the-records-arrive}

En una segunda terminal, `-N` hace que `curl` imprima los bytes a medida que llegan:

```console
$ curl -N http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
{"id":"42","title":"The Odyssey"}
```

La primera línea aparece de inmediato y la segunda dos segundos después, mientras la petición sigue abierta. La terminal del servidor imprime `source released` cuando el stream termina.

Ahora vete antes de tiempo: `--max-time 1` cierra la conexión al cabo de un segundo.

```console
$ curl -N --max-time 1 http://127.0.0.1:3000/export
{"id":"41","title":"The Iliad"}
curl: (28) Operation timed out after 1006 milliseconds with 32 bytes received
```

El servidor vuelve a imprimir `source released` cerca de un segundo después: el stream se canceló, y el `finally` del generador se ejecutó cuando terminó su paso pendiente.

## Qué necesitan un cliente y una fuente real {#what-a-client-and-a-real-source-need}

Cada línea se puede analizar por sí sola, pero los fragmentos de red pueden partir una línea o contener varias. Un cliente guarda en un búfer las líneas incompletas entre lecturas.

Para un cursor de base de datos, pasa `ctx.req.signal` a las operaciones que pueden bloquearse, y libera el cursor en el `finally` del productor, como hace el generador de arriba. Comprueba los permisos y adquiere los recursos que pueden fallar **antes** de devolver la respuesta en stream si el cliente necesita un estado HTTP con significado. Una vez que empieza el cuerpo, el estado ya está enviado: un error del productor solo puede terminar el stream.

En [Fastify](/es/adapters/fastify), `app.handler` guarda el cuerpo en un búfer. Usa el listener nativo para ver llegar los registros uno a uno.
