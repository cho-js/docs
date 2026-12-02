---
description: "Cómo convierte chō lo que devuelve un manejador en una Response, y cuándo devolver tú mismo una Response para fijar un estado o una cabecera."
---

# Fija el estado, el cuerpo y las cabeceras de la respuesta

Devuelve un objeto para una respuesta JSON convencional. Devuelve una `Response` de Fetch cuando el cliente necesite un estado o una cabecera concretos.

| Resultado del manejador | Respuesta |
| --- | --- |
| `{ id: "42" }`, un array, un número, un booleano, una fecha o `null` | JSON, estado `200` |
| Una cadena | Texto con `text/plain;charset=UTF-8`, estado `200` |
| `undefined`, incluido un método sin retorno | Cuerpo vacío, estado `204` |
| `Uint8Array`, `ArrayBuffer`, otras vistas de array, `Blob`, `FormData`, `URLSearchParams` o `ReadableStream` | Cuerpo de Fetch con las cabeceras que aplique la plataforma, estado `200` |
| Una `Response` | Su estado, sus cabeceras y su cuerpo |

chō espera una promesa antes de aplicar estas reglas. Un valor que JSON no puede contener (un `BigInt`, un ciclo) hace fallar la petición con el `TypeError` de `JSON.stringify`. Comprueba de forma explícita si falta un registro: devolver `undefined` desde una búsqueda enviaría `204` al cliente.

## Mira cada conversión {#see-each-conversion}

El ejemplo es un archivo completo. Solo necesita un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no cambia su `app.ts`. Guárdalo como `responses.ts`.

```ts
import { Args, ChoWeb, Controller, Delete, Get, Module, Param, Post } from "@chojs/web";

const books = new Map([["42", { id: "42", title: "The Odyssey" }]]);

@Controller({ route: "books" })
class Books {
  @Get("")
  list() { return [...books.values()]; }

  @Get("motto")
  motto() { return "Sing, O muse"; }

  @Get("cover")
  cover() { return new Uint8Array([0x89, 0x50, 0x4e, 0x47]); }

  @Post("")
  create() {
    const book = { id: "43", title: "The Iliad" };
    books.set(book.id, book);
    return Response.json(book, {
      status: 201,
      headers: { location: "/books/" + encodeURIComponent(book.id) },
    });
  }

  @Delete(":id")
  @Args(Param("id"))
  remove(id: string) {
    if (!books.delete(id)) {
      return Response.json({ error: "Book not found" }, { status: 404 });
    }
    // no return: 204
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  const type = response.headers.get("content-type") ?? "(no content type)";
  const location = response.headers.get("location");
  const body = type.includes("json") || type.includes("text")
    ? await response.text()
    : (await response.arrayBuffer()).byteLength + " bytes";
  console.log(method, path, "->", response.status, "|", type, "|", body, location ? "| location: " + location : "");
};
await show("GET", "/books");
await show("GET", "/books/motto");
await show("GET", "/books/cover");
await show("POST", "/books");
await show("DELETE", "/books/43");
await show("DELETE", "/books/43");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env responses.ts
```

```sh [Node.js]
npx tsx responses.ts
```

```sh [Bun]
bun run responses.ts
```

:::

```text
GET /books -> 200 | application/json | [{"id":"42","title":"The Odyssey"}] 
GET /books/motto -> 200 | text/plain;charset=UTF-8 | Sing, O muse 
GET /books/cover -> 200 | (no content type) | 4 bytes 
POST /books -> 201 | application/json | {"id":"43","title":"The Iliad"} | location: /books/43
DELETE /books/43 -> 204 | (no content type) | 0 bytes 
DELETE /books/43 -> 404 | application/json | {"error":"Book not found"} 
```

Bun escribe el tipo de contenido JSON como `application/json;charset=utf-8`; el resto es igual en los tres runtimes.

## Informa de una creación {#report-creation}

El método `create` de arriba devuelve `Response.json` con el estado `201` y una cabecera `Location`, porque un objeto devuelto sin más daría `200`. Pon en `Location` el path público real, incluido cualquier prefijo de la aplicación: el método `create` de [Construir un catálogo de libros con escritura](/es/web/example) escribe `/api/books/…` por ese motivo.

## Devuelve un resultado vacío a propósito {#return-a-deliberate-empty-result}

`remove` no devuelve nada después de un borrado correcto, y el cliente recibe `204` con el cuerpo vacío. Para un libro que no existe devuelve una `Response` con el estado `404`. Las dos últimas líneas de la salida son la misma petición enviada dos veces: la distinción forma parte del contrato del endpoint, así que prueba ambos casos.

## Transmite o descarga un cuerpo {#stream-or-download-a-body}

Envuelve un stream de bytes en `new Response(stream, { headers })` para elegir su tipo de medio. Para una descarga en el navegador, define también `Content-Disposition`. Para los streams de eventos tipados, [`@Sse`](/api/web#symbol-Sse) se encarga del formato de los eventos y de las cabeceras de la respuesta. [Envía una respuesta en stream a medida que hay registros disponibles](/es/recipes/streaming) · [Envía un archivo para descargar](/es/recipes/downloads) · [Enviar eventos del servidor](/es/web/sse)
