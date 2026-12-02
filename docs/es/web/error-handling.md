---
description: "Responde a una petición con HttpError, traduce otros fallos con @Catch y onError, y conoce qué único manejador recibe un error."
---

# Traducir los fallos de una ruta en respuestas HTTP

Lanza un [`HttpError`](/api/web#symbol-HttpError) cuando la ruta sabe lo que debe recibir el cliente. En el `app.ts` de [Construir un catálogo de libros con escritura](/es/web/example), añade `HttpError` a la importación de `@chojs/web` y sustituye el cuerpo de `Books.find` por estas tres líneas.

```ts
const book = this.catalog.find(id);
if (book === undefined) throw new HttpError(404, "Book not found");
return book;
```

Arranca el servidor con el `main.ts` y el comando de ejecución de [Sirve un libro como JSON](/es/web/quick-start), y después:

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

Cuando un catálogo no está disponible temporalmente, una ruta o un middleware puede indicar al cliente cuándo reintentar.

```ts
throw new HttpError(503, "Catalog index rebuild in progress", {
  headers: { "Retry-After": "30" },
});
```

| Resultado de la petición | Qué recibe el cliente |
| --- | --- |
| El ejemplar no existe | El estado `404` y `{"error":"Book not found"}` |
| El catálogo se está reconstruyendo | El estado `503`, `Retry-After: 30` y `{"error":"Service Unavailable"}` |

`new HttpError(status, message?, { headers?, cause? })` acepta estados enteros de 400 a 599. Escribe los mensajes 4xx para quien llama. Para una respuesta 5xx, chō envía el texto del estado en el cuerpo y conserva el mensaje y la causa indicados para los logs. Si omites el mensaje, se usa el texto del estado. Hay una sola clase, y no una clase por estado: el código que trata un error mira `error.status`.

## Definir una política para una ruta o para la aplicación {#set-a-policy-for-a-route-or-application}

![Para una ruta coincidente, se selecciona el primer manejador configurado, en este orden: @Catch del método, @Catch del controlador, @Catch del módulo de funcionalidad y, por último, onError de la aplicación. Exactamente uno recibe el error.](/diagrams/http-errors.svg)

Para una ruta de controlador, chō selecciona el [`@Catch`](/api/web#symbol-Catch) más cercano: el del método, si no el del controlador, si no el del módulo de funcionalidad (el módulo que declara el controlador), y si no el `onError` de la aplicación. **Exactamente un manejador recibe el error**, también cuando es un `HttpError`. Un `@Catch` más cercano que no devuelve nada no pasa el error al nivel siguiente.

Un manejador de errores tiene dos formas:

- **Una función** `(error, ctx)`.
- **Una clase** con un método `handle(error, ctx)`. La crea el inyector, así que puede tener dependencias. Márcala con `@Injectable` e inclúyela en los `providers` del módulo que la declara, o de un módulo que la exporte a ese.

Lo que hace el manejador decide la respuesta:

| El manejador | El cliente recibe |
| --- | --- |
| Devuelve una `Response`, o un valor que se convierte como el [resultado](/es/web/responses) de un manejador | Esa respuesta |
| No devuelve nada (`undefined`) | El error no se trata: un `HttpError` responde con su propio estado, y a cualquier otro error el router responde `500` |
| Lanza un `HttpError` | El estado del que lanzó |

Por eso un manejador de errores que solo escribe en el log nunca oculta un fallo. Para responder con un cuerpo vacío, devuelve una `Response`.

El ejemplo es un archivo completo con las dos formas y un `onError`. Solo necesita un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no cambia su `app.ts`. Guárdalo como `errors.ts`.

```ts
import {
  Args, Catch, ChoWeb, type ChoWebContext, Controller, Get, HttpError, Injectable,
  isHttpError, Module, Param, Post,
} from "@chojs/web";

class OnLoan extends Error {}

@Injectable()
class Incidents {
  readonly paths: string[] = [];
}

@Injectable([Incidents])
class LoanErrors {
  constructor(readonly incidents: Incidents) {}

  handle(error: unknown, ctx: ChoWebContext) {
    this.incidents.paths.push(ctx.url.pathname);
    if (error instanceof OnLoan) {
      throw new HttpError(409, "The book is on loan");
    }
    // Returning nothing leaves the error as it is.
  }
}

@Catch(LoanErrors) // class form, on the controller
@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    if (id === "rebuilding") {
      throw new HttpError(503, "Catalog index rebuild in progress", {
        headers: { "Retry-After": "30" },
      });
    }
    if (id !== "42") throw new HttpError(404, "Book not found");
    return { id, title: "The Odyssey" };
  }

  @Post(":id/loans")
  lend() {
    throw new OnLoan();
  }

  @Catch((error, ctx) => // function form, on the method
    Response.json({ error: String(error), book: ctx.params.id }, { status: 502 })
  )
  @Get(":id/cover")
  cover() {
    throw new Error("cover store offline");
  }
}

@Controller({ route: "shelves" })
class Shelves {
  @Get(":id")
  find() {
    throw new Error("shelf index offline");
  }
}

@Module({ providers: [Incidents, LoanErrors], controllers: [Books, Shelves] })
class Library {}

const app = await ChoWeb.create(Library, {
  onError(error, ctx) {
    if (isHttpError(error)) return error.toResponse();
    return Response.json({ error: "Internal error", path: ctx.url.pathname }, { status: 500 });
  },
});
const show = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  const retry = response.headers.get("retry-after");
  console.log(method, path, "->", response.status, await response.text(), retry ? "retry-after: " + retry : "");
};
await show("GET", "/books/42");
await show("GET", "/books/missing");
await show("GET", "/books/rebuilding");
await show("POST", "/books/42/loans");
await show("GET", "/books/42/cover");
await show("GET", "/shelves/B7");
console.log("LoanErrors saw:", (await app.injector.resolve(Incidents)).paths.join(" "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env errors.ts
```

```sh [Node.js]
npx tsx errors.ts
```

```sh [Bun]
bun run errors.ts
```

:::

```text
GET /books/42 -> 200 {"id":"42","title":"The Odyssey"} 
GET /books/missing -> 404 {"error":"Book not found"} 
GET /books/rebuilding -> 503 {"error":"Service Unavailable"} retry-after: 30
POST /books/42/loans -> 409 {"error":"The book is on loan"} 
GET /books/42/cover -> 502 {"error":"Error: cover store offline","book":"42"} 
GET /shelves/B7 -> 500 {"error":"Internal error","path":"/shelves/B7"} 
LoanErrors saw: /books/missing /books/rebuilding /books/42/loans
```

- `LoanErrors` recibió los dos `HttpError` de `find` y no devolvió nada, así que cada uno respondió por sí mismo.
- Convirtió el error de dominio `OnLoan` en un `409` lanzando un `HttpError`.
- El `@Catch` propio del método respondió por `cover`; `LoanErrors` no vio ese error.
- `Shelves` no tiene ningún `@Catch` en ningún nivel, así que respondió el `onError` de la aplicación.

[`isHttpError`](/api/web#symbol-isHttpError) reconoce un `HttpError` lanzado por otra copia del paquete web, cosa que `instanceof` no hace. `toResponse()` construye una respuesta JSON nueva con el estado y las cabeceras del error: llámalo para responder como lo haría chō después de hacer algo por tu cuenta. Sin ningún manejador, chō convierte él mismo un `HttpError` y pasa los demás errores al router, que responde `500`. Con el router integrado, ese error también se escribe con `console.error`.

Una **ruta montada** (una ruta añadida a una aplicación ya creada con [`app.mount`](/es/web/application#mount-a-route), como la página de OpenAPI) no pertenece a ningún controlador: no se le aplica ningún `@Catch`, y solo el `onError` de la aplicación recibe sus errores.

## Qué se registra en el log {#what-is-logged}

chō registra los errores de las rutas en el contexto de depuración `cho:web`, que está desactivado hasta que se define `CHO_DEBUGLOG=cho:web`. Al ejecutar el ejemplo con él, se añaden estas líneas en stderr (sin las trazas de pila):

```text
cho:web GET /books/missing answered 404: Book not found
cho:web ERROR GET /books/rebuilding failed: HttpError: Catalog index rebuild in progress
cho:web ERROR GET /books/rebuilding answered 503: HttpError: Catalog index rebuild in progress
cho:web ERROR POST /books/42/loans failed: OnLoan [Error]
cho:web POST /books/42/loans answered 409: The book is on loan
cho:web ERROR GET /books/42/cover failed: Error: cover store offline
cho:web ERROR GET /shelves/B7 failed: Error: shelf index offline
```

- Un `HttpError` **por debajo de 500** que responde por sí mismo es lo que la aplicación eligió enviar: una línea simple, con su mensaje, y sin `ERROR`.
- Un `HttpError` **a partir de 500** se registra como un `ERROR`, con el objeto del error y su `cause`. El cliente solo recibió `Service Unavailable`.
- Un error entregado a un manejador de errores se registra como `failed` antes de que el manejador se ejecute, con el método y el path de la petición. Un `HttpError` por debajo de 500 es la excepción: no es un fallo, y no se registra ahí.

Con el contexto de depuración desactivado, no se escribe ninguna de estas líneas: registra lo que necesites en `onError`. [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging)

## Tratar los fallos fuera de la ruta {#handle-failures-outside-the-route}

| Fallo | Dónde tratarlo |
| --- | --- |
| Un lector de argumentos integrado rechaza la entrada bajo `validate()` | Personaliza el [`onInvalid` de la validación](/es/web/validation#on-invalid) |
| Ninguna ruta coincide con la URL y el verbo | Configura la respuesta de «no encontrado» del router: [Elige un adaptador HTTP](/es/adapters/) |
| Un iterador de SSE falla después de enviarse las cabeceras | Trata el fallo en el [productor del stream](/es/web/sse) |
| Una declaración de ruta o un proveedor impide el arranque | Captura el fallo de `ChoWeb.create` y examina su código de error del framework: [Diagnosticar un fallo de la aplicación](/es/reference/errors) |
