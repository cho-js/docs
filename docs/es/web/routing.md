---
description: "Cómo construye chō el path de una ruta a partir de cuatro niveles, qué ruta gana cuando dos coinciden, las reglas de las rutas y sus códigos de error."
---

# Asocia métodos a URL

Una ruta identifica un método de instancia público por su verbo HTTP y su path. Usa [`@Get`](/api/web#symbol-Get), [`@Post`](/api/web#symbol-Post), [`@Put`](/api/web#symbol-Put), [`@Patch`](/api/web#symbol-Patch), [`@Delete`](/api/web#symbol-Delete), [`@Head`](/api/web#symbol-Head) u [`@Options`](/api/web#symbol-Options). Pasa `""` para el path actual. Con todos los niveles vacíos, `@Get("")` sirve `/`.

Los ejemplos de esta página son archivos completos. Solo necesitan un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no cambian su `app.ts`. Guarda cada uno con el nombre indicado y ejecútalo:

::: code-group

```sh [Deno]
deno run --allow-env routing.ts
```

```sh [Node.js]
npx tsx routing.ts
```

```sh [Bun]
bun run routing.ts
```

:::

## Compón el path completo {#assemble-the-full-path}

| Nivel | Ejemplo | Resultado hasta aquí |
| --- | --- | --- |
| `prefix` de la aplicación | `"api"` | `/api` |
| `route` del módulo que declara | `"v1"` | `/api/v1` |
| `route` del controlador | `"books"` | `/api/v1/books` |
| Ruta del método | `":id"` | `/api/v1/books/:id` |

El módulo que declara es el que pone el controlador en su `controllers`. chō llama a un módulo así **módulo de funcionalidad**. Solo ese módulo aporta un path: importar `BooksModule` desde otro módulo no anida sus rutas bajo el `route` del que importa. Usa el prefijo de la aplicación para un segmento de path compartido por todas las funcionalidades.

## Orden de coincidencia {#matching-order}

Guarda esto como `routing.ts`. Declara un path fijo y un hermano con parámetro, bajo una ruta de funcionalidad y un prefijo de aplicación, y envía diez peticiones en memoria.

```ts
import { Args, ChoWeb, Controller, Get, Module, Param } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }

  @Get(":id")
  @Args(Param("id"))
  byId(id: string) { return { id }; }
}

@Module({ route: "v1", controllers: [Books] })
class BooksModule {}

@Module({ route: "admin", imports: [BooksModule] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api" });
const send = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  console.log(method, path, "->", response.status, await response.text());
};
await send("GET", "/api/v1/books/featured");
await send("GET", "/api/v1/books/42");
await send("GET", "/api/v1/Books/42");
await send("GET", "/api/v1/books/42/");
await send("POST", "/api/v1/books/42");
await send("HEAD", "/api/v1/books/42");
await send("GET", "/api/v1/books/First%20Edition");
await send("GET", "/api/v1/books/a%2Fb");
await send("GET", "/api/v1/books/%");
await send("GET", "/api/admin/v1/books/42");
await app.close();
```

```text
GET /api/v1/books/featured -> 200 ["42"]
GET /api/v1/books/42 -> 200 {"id":"42"}
GET /api/v1/Books/42 -> 404 Not Found
GET /api/v1/books/42/ -> 404 Not Found
POST /api/v1/books/42 -> 404 Not Found
HEAD /api/v1/books/42 -> 200 
GET /api/v1/books/First%20Edition -> 200 {"id":"First Edition"}
GET /api/v1/books/a%2Fb -> 200 {"id":"a/b"}
GET /api/v1/books/% -> 400 {"error":"The path parameter \"id\" cannot be decoded"}
GET /api/admin/v1/books/42 -> 404 Not Found
```

Declara los paths fijos antes que sus hermanos con parámetro. El router integrado y Hono eligen la primera ruta declarada que coincide. Fastify da prioridad a la ruta estática, se declare donde se declare. Con el orden de arriba, `GET /books/featured` llega a `featured` en los tres.

Lo que muestran las demás líneas, en el router integrado:

- **Las mayúsculas y la barra final cuentan.** `/Books/42` y `/books/42/` no coinciden con nada.
- **Un path conocido con otro verbo es `404`, no `405`.** El router compara el verbo y el path juntos.
- **`HEAD` recurre a `GET`.** Sin una ruta `@Head` explícita, responde el método `GET` y el cuerpo no se envía. Los tres linkers suministrados lo hacen.
- **La ruta del módulo que importa no se añade.** `Library` tiene `route: "admin"` y no declara ningún controlador, así que `/api/admin/v1/…` no existe.

## Reglas de las rutas y sus códigos de error {#route-rules-and-their-error-codes}

Una ruta que incumple una regla detiene la aplicación antes de que sirva: la ruta de un método se comprueba cuando se define su clase, los demás niveles cuando se ejecuta `ChoWeb.create`. Cada fallo es un `ChoError` con un `code` estable.

| Regla | Código cuando se incumple |
| --- | --- |
| Escribe segmentos relativos como `"books/:id"`: sin barra inicial ni final, sin segmentos vacíos, sin `.` ni `..` | `CHO_WEB_INVALID_ROUTE` |
| Un parámetro es un segmento entero, `:name`, con letras, dígitos o guiones bajos. No hay comodines, segmentos opcionales ni patrones | `CHO_WEB_INVALID_ROUTE` |
| Un nombre de parámetro aparece una sola vez en el path completo, entre los cuatro niveles: `:id` en el controlador y `:id` en el método se rechaza | `CHO_WEB_INVALID_ROUTE` |
| Un método y un path pertenecen a un solo manejador. Los nombres de los parámetros no cuentan: `books/:id` y `books/:isbn` son el mismo path | `CHO_WEB_DUPLICATE_ROUTE` |
| `Param("name")` nombra un parámetro del path completo del método | `CHO_WEB_UNKNOWN_PARAM` |

Guarda esto como `route-errors.ts` y ejecútalo de la misma manera para ver tres de ellos:

```ts
import { Args, ChoWeb, Controller, Get, isChoError, Module, Param } from "@chojs/web";

@Controller({ route: "shelves/:id" })
class Twice {
  @Get("books/:id")
  find() { return "never"; }
}
@Module({ controllers: [Twice] })
class TwiceModule {}

@Controller({ route: "books" })
class Same {
  @Get(":id")
  byId() { return "a"; }
  @Get(":isbn")
  byIsbn() { return "b"; }
}
@Module({ controllers: [Same] })
class SameModule {}

@Controller({ route: "books" })
class Unknown {
  @Get(":id")
  @Args(Param("isbn"))
  find(isbn: string) { return isbn; }
}
@Module({ controllers: [Unknown] })
class UnknownModule {}

for (const root of [TwiceModule, SameModule, UnknownModule]) {
  try {
    await ChoWeb.create(root);
  } catch (error) {
    if (!isChoError(error)) throw error;
    console.log(error.code + ": " + error.message);
  }
}
```

```text
CHO_WEB_INVALID_ROUTE: Invalid route "/shelves/:id/books/:id" of Twice.find: the parameter ":id" is there twice, at two levels of the route. Give one of them another name
CHO_WEB_DUPLICATE_ROUTE: Duplicate route "GET /books/:id": declared by Same.byId and Same.byIsbn
CHO_WEB_UNKNOWN_PARAM: @Args() of Unknown.find: Param("isbn") is not a parameter of the route "/books/:id"
```

Compara el código con [`isChoError`](/api/core#symbol-isChoError), no el mensaje: la redacción puede cambiar. [Diagnosticar un fallo de la aplicación](/es/reference/errors)

## Hereda rutas de una clase base {#inherit-routes-from-a-base-class}

Un controlador tiene las rutas de su clase base además de las suyas. La clase base no necesita un decorador propio; cada subclase con `@Controller` recibe los métodos heredados bajo su propio `route`.

- Una redefinición **conserva** la ruta heredada y el `@Args` heredado, salvo que declare los suyos.
- `@Middlewares` en una redefinición **se suma** a los middlewares heredados, que se ejecutan primero.
- Un decorador de método HTTP en una redefinición **sustituye** la ruta heredada.

Guarda esto como `inherit.ts` y ejecútalo de la misma manera.

```ts
import {
  Args, ChoWeb, type ChoWebMiddlewareFn, Controller, Get, Middlewares, Module, Param,
} from "@chojs/web";

const label = (name: string): ChoWebMiddlewareFn => async (_ctx, next) => {
  const response = await next();
  response.headers.append("x-ran", name);
  return response;
};

class Records {
  @Get("")
  list() { return [this.kind()]; }

  @Middlewares(label("base"))
  @Get(":id")
  @Args(Param("id"))
  find(id: string) { return { kind: this.kind(), id }; }

  kind() { return "record"; }
}

@Controller({ route: "books" })
class Books extends Records {
  override kind() { return "book"; }

  @Middlewares(label("books"))
  override find(id: string) { return { kind: "book", id: id.toUpperCase() }; }
}

@Controller({ route: "maps" })
class Maps extends Records {
  override kind() { return "map"; }

  @Get("all")
  override list() { return ["every map"]; }
}

@Module({ controllers: [Books, Maps] })
class Library {}

const app = await ChoWeb.create(Library);
for (const path of ["/books", "/books/a1", "/maps", "/maps/all", "/maps/m7"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text(), response.headers.get("x-ran") ?? "");
}
await app.close();
```

```text
/books -> 200 ["book"] 
/books/a1 -> 200 {"kind":"book","id":"A1"} books, base
/maps -> 404 Not Found 
/maps/all -> 200 ["every map"] 
/maps/m7 -> 200 {"kind":"map","id":"m7"} base
```

`Books.find` conservó la ruta `:id` y `Param("id")`, y se ejecutó dentro de los dos middlewares: `base` envuelve a `books`, así que `books` añade su cabecera primero en el camino de salida. `Maps.list` pasó a `/maps/all`, y `/maps` ya no existe.

## Encuentra una ruta que nunca se ejecuta {#find-a-route-that-never-runs}

Ante un `404`, mira qué se registró antes de depurar el manejador. Dos herramientas lo muestran.

**El log de depuración.** Define `CHO_DEBUGLOG=cho:web` y chō escribe en stderr cada ruta con su método, su path completo y su manejador cuando se crea la aplicación. Para el `routing.ts` de arriba:

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web deno run --allow-env routing.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web npx tsx routing.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web bun run routing.ts
```

:::

```text
15:53:00.719 cho:web GET /api/v1/books/featured -> Books.featured
15:53:00.720 cho:web GET /api/v1/books/:id -> Books.byId
15:53:00.720 cho:web application Library created +3ms
```

Compara el verbo, el prefijo, las mayúsculas y el orden de las rutas fijas y con parámetro con la petición que enviaste. El mismo log informa de cada error que recibe un manejador de errores. [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging)

**La tabla de endpoints.** `printEndpoints(app)` de `@chojs/dev` imprime las mismas rutas con su módulo y sus middlewares. Llámalo sin un filtro `types`, para que también aparezcan las rutas `@Sse` y `@Ws`. [Inspecciona las rutas con `@chojs/dev`](/es/web/mounted-routes) tiene el comando de instalación y un ejemplo completo.

```ts
import { printEndpoints } from "@chojs/dev";

printEndpoints(app);
```

Si el método y el path esperados están presentes, envía la misma petición a través de `app.handler` e inspecciona la respuesta. Con una ruta fija y otra con parámetro que se solapan, comprueba cuál se declara primero: es el router, no chō, quien decide cuál gana.

## Parámetros de path con codificación por porcentaje {#percent-encoded-path-parameters}

Para el manejador `byId` de arriba, `GET /books/First%20Edition` entrega `"First Edition"` a `Param("id")`. El router integrado decodifica una vez el segmento capturado, así que `/books/a%2Fb` entrega un único ID, `"a/b"`. Pasa ese valor directamente a la búsqueda.

Una codificación mal formada depende del router. Con el router integrado, `GET /books/%` produce un HTTP 400 antes de que se ejecute el manejador de la ruta. El middleware a nivel de router todavía puede envolver la respuesta. Llamar directamente a `ChoRouter.match` lanza un `HttpError` con estado 400. Fastify también responde con 400. Hono deja pasar el parámetro mal formado tal como lo recibe.
