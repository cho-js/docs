---
description: "Declara lo que recibe un manejador con @Args y los lectores Param, Query, Header, Body y Form, o con una función lectora propia."
---

# Vincular los datos de la petición a los argumentos del método

[`@Args`](/api/web#symbol-Args) describe las entradas de un método en el orden de sus parámetros. Para `PUT /books/42?notify=yes`, el manejador `update` de abajo recibe `"42"`, `"yes"` y el cuerpo de la petición ya analizado. Un último parámetro opcional de contexto sigue dando acceso a la petición.

El ejemplo es un archivo completo. Solo necesita un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no cambia su `app.ts`. Guárdalo como `arguments.ts`.

```ts
import {
  Args, Body, ChoWeb, type ChoWebContext, Controller, Get, Module, Param, Put, Query,
} from "@chojs/web";

const tags = (ctx: ChoWebContext) => ctx.url.searchParams.getAll("tag");

@Controller({ route: "books" })
class Books {
  @Put(":id")
  @Args(Param("id"), Query("notify"), Body())
  update(id: string, notify: string | undefined, body: unknown, ctx: ChoWebContext) {
    return { id, notify, body, path: ctx.url.pathname };
  }

  @Get("search")
  @Args(tags)
  search(values: string[]) { return { tags: values }; }

  @Put(":id/title")
  @Args(Body("title"), Body("constructor"))
  retitle(title: unknown, inherited: unknown) {
    return { title, inherited: inherited === undefined ? "undefined" : "set" };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (request: Request) => {
  const response = await app.handler(request);
  console.log(response.status, await response.text());
};
await show(new Request("http://library/books/42?notify=yes", {
  method: "PUT",
  body: JSON.stringify({ title: "The Odyssey" }),
}));
await show(new Request("http://library/books/search?tag=epic&tag=greek"));
await show(new Request("http://library/books/42/title", {
  method: "PUT",
  body: JSON.stringify({ title: "The Iliad" }),
}));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env arguments.ts
```

```sh [Node.js]
npx tsx arguments.ts
```

```sh [Bun]
bun run arguments.ts
```

:::

```text
200 {"id":"42","notify":"yes","body":{"title":"The Odyssey"},"path":"/books/42"}
200 {"tags":["epic","greek"]}
200 {"title":"The Iliad","inherited":"undefined"}
```

## Elegir un lector {#choose-a-reader}

| Lector | Fuente entera | Valor con nombre |
| --- | --- | --- |
| `Param` | Los parámetros de ruta decodificados | Un string. chō comprueba el nombre con la ruta completa durante la creación |
| `Query` | Las claves de la query asociadas a su primer valor | El primer valor o `undefined` |
| `Header` | Las cabeceras de la petición con los nombres en minúsculas | Búsqueda sin distinción de mayúsculas, o `undefined` |
| `Body` | El JSON analizado, o `undefined` si la entrada está vacía | Una propiedad del objeto o `undefined` |
| `Form` | Los campos codificados como URL asociados a su primer valor | El primer valor del campo o `undefined` |

Llama a un lector sin argumentos para obtener la fuente entera. Pasa una clave de tipo string para un solo campo. Para transformar el resultado, pasa un validador como último argumento y pon [`validate()`](/es/web/validation) en la ruta.

`Body("key")` y `Form("key")` leen las claves que tiene el propio cuerpo, nunca las heredadas. La tercera petición de arriba lo muestra: `Body("constructor")` es `undefined` para un cuerpo sin esa clave, mientras que `body.constructor` en JavaScript sería la función `Object`.

## Trabajar con valores repetidos y con cuerpos {#work-with-repeated-values-and-bodies}

Usa `ctx.url.searchParams.getAll("tag")` para obtener todos los valores de la query. Para los formularios multipart, usa `await ctx.req.formData()`. [`Form`](/api/web#symbol-Form) analiza texto codificado como URL. El lector de cuerpo elegido determina cómo interpreta chō el cuerpo, con independencia del tipo de contenido de la petición.

Varios argumentos [`Body`](/api/web#symbol-Body) pueden usar el mismo análisis de JSON guardado en caché. `Body` y `Form` comparten la lectura del texto subyacente y guardan en caché su propia representación analizada. Elige el lector que corresponda a la entrada que acepta tu endpoint. Un manejador que declara uno no debe leer `ctx.req` por su cuenta: llamar a `req.json()` después de que `Body()` haya consumido el stream falla.

**El cuerpo se lee entero, sea cual sea su tamaño.** Nada en `@chojs/web` fija un límite. Pon [`bodyLimit`](/es/adapters/middlewares#bodylimit) de `@chojs/vendor-cho` en las rutas que reciben un cuerpo, o confía en el límite del proxy que está delante de la aplicación.

## Definir un lector propio {#define-a-custom-reader}

Un lector es cualquier función `(ctx) => value`. `tags`, en el ejemplo de arriba, es uno: devuelve todos los valores de una clave de query repetida, cosa que `Query("tag")` no hace.

```ts
const tags = (ctx: ChoWebContext) => ctx.url.searchParams.getAll("tag");
```

Los lectores pueden devolver promesas. chō los evalúa en orden, después de que el middleware de la ruta haya dado paso y justo antes del método. Un fallo anterior impide las lecturas posteriores y omite el manejador. TypeScript comprueba cada parámetro con el tipo que da su lector, así que `search(values: number[])`, arriba, no compilaría. Dos parámetros del mismo tipo todavía pueden intercambiarse por accidente.

Un manejador con `@Args` sigue recibiendo el [contexto de la petición](/es/web/context) como último argumento, como hace `update`. Úsalo para lo que ningún lector cubre, como reenviar la petición original.
