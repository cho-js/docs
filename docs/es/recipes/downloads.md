---
description: "Envía un informe generado o un archivo del disco como descarga desde una ruta de chō, con Content-Disposition, en Deno, Node.js y Bun."
---

# Envía un archivo para descargar

Define `Content-Disposition` como `attachment` y elige un `Content-Type` adecuado para los bytes. El cuerpo de la respuesta puede venir de la memoria o de un stream de archivo.

El ejemplo es un archivo completo con su propio módulo y su propio listener. Solo necesita un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no usa el `app.ts` de ese proyecto. Guárdalo como `downloads.ts`. Tiene dos rutas: un informe pequeño generado en memoria, y un archivo existente transmitido desde el disco con `node:fs`, que Deno, Node.js y Bun proporcionan.

```ts
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

const archivePath = "./exports/catalog.zip"; // a fixed path the application owns

@Controller()
class Downloads {
  @Get("inventory.csv")
  inventory() {
    const report = "id,title\r\n41,The Iliad\r\n42,The Odyssey\r\n";
    return new Response(report, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="inventory.csv"',
      },
    });
  }

  @Get("archive")
  async archive() {
    let size: number;
    try {
      size = (await stat(archivePath)).size;
    } catch (error) {
      if ((error as { code?: string }).code === "ENOENT") {
        return new Response("Export unavailable", { status: 404 });
      }
      throw error;
    }
    const body = Readable.toWeb(createReadStream(archivePath)) as ReadableStream<Uint8Array>;
    return new Response(body, {
      headers: {
        "content-type": "application/zip",
        "content-length": String(size),
        "content-disposition": 'attachment; filename="catalog 2026.zip"',
      },
    });
  }
}

@Module({ controllers: [Downloads] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

Crea un archivo para la segunda ruta y luego inicia el servidor. En Deno el proceso necesita acceso de lectura a la carpeta.

```sh
mkdir -p exports
head -c 300000 /dev/urandom > exports/catalog.zip
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env --allow-read=exports downloads.ts
```

```sh [Node.js]
npx tsx downloads.ts
```

```sh [Bun]
bun run downloads.ts
```

:::

## Comprueba el informe generado {#check-the-generated-report}

```console
$ curl -D - -o inventory.csv http://127.0.0.1:3000/inventory.csv
HTTP/1.1 200 OK
content-type: text/csv; charset=utf-8
content-disposition: attachment; filename="inventory.csv"
content-length: 40

$ cat inventory.csv
id,title
41,The Iliad
42,The Odyssey
```

Esta es la salida de Deno, sin su línea `date`. Las dos cabeceras que define la ruta son las mismas en Node.js y Bun; las demás líneas de cabecera varían según el runtime. Para un CSV generado dinámicamente, entrecomilla y escapa los valores de los campos con un escritor de CSV.

## Comprueba el archivo del disco {#check-the-file-from-disk}

```console
$ curl -s -D - -o got.zip http://127.0.0.1:3000/archive
HTTP/1.1 200 OK
content-type: application/zip
content-disposition: attachment; filename="catalog 2026.zip"
content-length: 300000

$ cmp got.zip exports/catalog.zip && echo identical
identical
$ mv exports/catalog.zip exports/away.zip
$ curl -i http://127.0.0.1:3000/archive
HTTP/1.1 404 Not Found
```

- `stat` se ejecuta antes de que se cree la respuesta, así que un archivo ausente se convierte en un `404`. Una vez que el cuerpo ha empezado, un error solo puede cortar la descarga.
- `Readable.toWeb(createReadStream(path))` da el `ReadableStream` que acepta un `Response`. El archivo se lee a medida que el cliente lo consume, no se carga entero.
- La ruta declara `content-length` a partir de `stat`. Deno y Node.js lo envían; Bun envía un stream en fragmentos (chunked), sin la longitud.
- El nombre de la descarga se elige con independencia de la ruta de almacenamiento. Un nombre con un espacio, como aquí, debe ir entre comillas dobles. Para una exportación seleccionada por el usuario, busca por un identificador una ruta que pertenezca a la aplicación; nunca construyas la ruta a partir de la petición.
- Si un navegador muestra el archivo en línea, comprueba `Content-Disposition` antes de cambiar el stream.

Usa el listener nativo cuando pruebes una descarga en [Fastify](/es/adapters/fastify): allí `app.handler` almacena el cuerpo en un búfer.
