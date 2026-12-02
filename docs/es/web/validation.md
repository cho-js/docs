---
description: "Dale a un lector de argumentos un Standard Schema o un objeto parse y pon validate() en la ruta: la entrada no válida recibe un 400 antes del manejador."
---

# Validar y transformar la entrada

El cuerpo de una petición o un parámetro de consulta empieza siendo un dato externo. Dale un validador a su lector y luego pon [`validate()`](/api/web#symbol-validate) en la ruta. El valor que devuelve el validador pasa a ser el argumento del método, así que un validador también puede convertir.

Un validador es una de dos cosas:

- **Un Standard Schema**, la forma principal: los esquemas de Zod, Valibot, ArkType y otras bibliotecas que implementan [Standard Schema](https://standardschema.dev/) se pasan tal cual. `@chojs/web` no depende de ninguna de ellas.
- **Un objeto con un método `parse(value)`** que devuelve el valor o lanza un error, para una comprobación que escribes tú.

[Usa un solo esquema en el límite de la aplicación](/es/guide/standard-schema) explica las dos formas y sus tipos, tanto para aplicaciones web como de mensajes.

## Validar un cuerpo con un esquema y una consulta con `parse` {#validate-a-body-with-a-schema-and-a-query-with-parse}

Este ejemplo usa [Zod](https://zod.dev) 4 para el cuerpo y un objeto `parse` escrito a mano para la consulta. Instala Zod en un proyecto que tenga `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start):

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

Guarda este archivo completo como `validation.ts`. No cambia el `app.ts` del proyecto.

```ts
import { z } from "zod";
import {
  Args, Body, ChoWeb, Controller, Get, Middlewares, Module, Post, Query, validate,
} from "@chojs/web";

const NewBook = z.object({
  title: z.string().trim().min(1),
  year: z.number().int().optional(),
});

const pageNumber = {
  parse(value: unknown): number {
    if (value === undefined) return 1;
    if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value) ||
        !Number.isSafeInteger(Number(value))) {
      throw new Error("page must be a positive integer");
    }
    return Number(value);
  },
};

@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Post("")
  @Args(Body(NewBook))
  create(book: z.infer<typeof NewBook>) { return book; }

  @Get("")
  @Args(Query("page", pageNumber))
  list(page: number) { return { page }; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (path: string, body?: unknown) => {
  const response = await app.handler(new Request("http://library" + path, {
    method: body === undefined ? "GET" : "POST",
    body: body === undefined ? null : JSON.stringify(body),
  }));
  console.log(response.status, await response.text());
};
await show("/books", { title: "  The Odyssey ", year: -700 });
await show("/books", { title: " ", year: "old" });
await show("/books");
await show("/books?page=2");
await show("/books?page=zero");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env validation.ts
```

```sh [Node.js]
npx tsx validation.ts
```

```sh [Bun]
bun run validation.ts
```

:::

```text
200 {"title":"The Odyssey","year":-700}
400 {"error":"Invalid request","source":"body","issues":[{"message":"Too small: expected string to have >=1 characters","path":["title"]},{"message":"Invalid input: expected number, received string","path":["year"]}]}
200 {"page":1}
200 {"page":2}
400 {"error":"Invalid request","source":"query","key":"page","issues":[{"message":"page must be a positive integer"}]}
```

| Petición | Estado | Resultado |
| --- | --- | --- |
| `POST /books` con un título con espacios alrededor | 200 | El manejador recibe el título recortado: el esquema lo convirtió |
| `POST /books` con un título en blanco y un año en texto | 400 | Una incidencia por cada campo, con su `path` |
| `GET /books` | 200 | `parse` aportó el valor por defecto, `{"page":1}` |
| `GET /books?page=2` | 200 | El manejador recibe el número `2`, no la cadena |
| `GET /books?page=zero` | 400 | `source` es `"query"` y `key` es `"page"` |

La respuesta por defecto a una entrada no válida es `400` con `error: "Invalid request"`, `source` (`param`, `query`, `header`, `body` o `form`), `key` cuando el lector tiene una, y un array `issues`. Cada incidencia tiene un `message`, y un `path` de claves de texto o numéricas cuando se refiere a una parte del valor. El cuerpo tiene esta forma con cualquier biblioteca: los demás campos que una biblioteca escribe en una incidencia no se envían. Los mensajes de las incidencias son de la biblioteca, y su redacción puede cambiar con la versión.

## Colocar el middleware {#place-the-middleware}

Asocia `validate()` con [`@Middlewares`](/api/web#symbol-Middlewares) a un método, a un controlador o a un módulo de funcionalidad (el módulo que declara el controlador). Cubre los manejadores que tiene debajo. No hay un interruptor para toda la aplicación.

- **La validación se ejecuta en un único momento, se declare donde se declare `validate()`:** después de todos los middlewares de la ruta, justo antes del manejador. Así, un middleware de autenticación puede rechazar una petición antes de que chō lea su cuerpo.
- **Sin `validate()` en la ruta, los validadores no se ejecutan.** El manejador recibe cada valor tal como lo extrae su lector, sin convertir, aunque el tipo TypeScript del parámetro siga viniendo del validador. Una anotación de TypeScript o `Body<T>()` por sí solos tampoco hacen ninguna comprobación en tiempo de ejecución.
- **Un cuerpo que no se puede analizar** (JSON no válido) recibe de `validate()` la respuesta de entrada no válida. Sin el middleware es un error como cualquier otro y pasa por el [manejo de errores de ruta](/es/web/error-handling).
- **Se admiten validadores asíncronos.** Si un validador devuelve una promesa, se espera a que se resuelva.

## Definir el formato del error y distinguir una entrada no válida de un fallo {#on-invalid}

`validate({ onInvalid })` sustituye la respuesta por defecto. La función recibe lo que falló y el contexto de la petición, y lo que devuelve es la respuesta. Devolver `undefined` selecciona la respuesta por defecto.

| Propiedad del primer argumento | Contiene |
| --- | --- |
| `source` | De dónde lee el lector: `"param"`, `"query"`, `"header"`, `"body"` o `"form"` |
| `key` | La clave del lector, cuando tiene una |
| `issues` | Lo que no es válido, como en el cuerpo por defecto |
| `error` | Lo que se lanzó, cuando se lanzó algo: por un método `parse`, o por un cuerpo que no se puede analizar. Un Standard Schema informa de la entrada no válida en su resultado y no lanza nada, así que con él `error` no está presente |

**Un esquema que lanza un error no es un `400`.** Un Standard Schema dice qué no es válido en su resultado. Lo que lanza su función `validate` (una búsqueda que falló, por ejemplo) es un error como cualquier otro: va al manejador de errores de la ruta, responde `500` por defecto, y no se llama a `onInvalid`. Un objeto `parse` solo tiene una forma de rechazar, así que todo lo que lanza es entrada no válida.

Guarda este archivo completo como `invalid.ts`. Su esquema está escrito a mano, para mostrar los dos resultados sin una biblioteca.

```ts
import {
  Args, ChoWeb, Controller, Get, Middlewares, Module, Query, type StandardSchemaV1, validate,
} from "@chojs/web";

const shelf: StandardSchemaV1<unknown, string> = {
  "~standard": {
    version: 1,
    vendor: "library",
    validate(value) {
      if (value === "offline") throw new Error("the shelf index is offline");
      return typeof value === "string" && /^[A-Z][0-9]+$/.test(value)
        ? { value }
        : { issues: [{ message: "a shelf is a letter and a number" }] };
    },
  },
};

@Controller({ route: "shelves" })
class Shelves {
  @Middlewares(validate({
    onInvalid: ({ source, key, issues, error }, ctx) =>
      Response.json({
        field: key ?? source,
        problems: issues.map((issue) => issue.message),
        path: ctx.url.pathname,
        threw: error !== undefined,
      }, { status: 422 }),
  }))
  @Get("")
  @Args(Query("shelf", shelf))
  find(shelf: string) { return { shelf }; }

  @Get("unchecked")
  @Args(Query("shelf", shelf))
  unchecked(shelf: string) { return { shelf }; }
}

@Module({ controllers: [Shelves] })
class Library {}

const app = await ChoWeb.create(Library);
for (const path of ["/shelves?shelf=B7", "/shelves?shelf=7", "/shelves/unchecked?shelf=7", "/shelves?shelf=offline"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(response.status, await response.text());
}
await app.close();
```

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web deno run --allow-env invalid.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web npx tsx invalid.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web bun run invalid.ts
```

:::

```text
15:55:27.230 cho:web Shelves.unchecked has an argument with a validator and no validate() middleware: it is not validated
15:55:27.230 cho:web GET /shelves -> Shelves.find
15:55:27.230 cho:web GET /shelves/unchecked -> Shelves.unchecked
15:55:27.231 cho:web application Library created +2ms
200 {"shelf":"B7"}
422 {"field":"shelf","problems":["a shelf is a letter and a number"],"path":"/shelves","threw":false}
200 {"shelf":"7"}
Error: the shelf index is offline
    at Object.validate (…)
500 Internal Server Error
```

Aquí la traza de la pila está acortada. Lo que muestra la salida:

1. La primera línea es el registro de depuración, que nombra un manejador que tiene un validador y no tiene `validate()`. Ejecuta con `CHO_DEBUGLOG=cho:web` cuando parezca que un validador se ignora. [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging)
2. `shelf=7` es una entrada no válida: `onInvalid` responde `422`.
3. El mismo valor en `unchecked` llega al manejador tal como se envió, porque nada cubre esa ruta.
4. `shelf=offline` hace que el esquema lance un error. No hay ningún manejador de errores declarado, así que el router integrado registra el error y responde `500`.

## Validar un documento entero {#validate-an-entire-document}

Un lector de campo como `Body("title", validator)` sirve para un campo independiente. Usa un validador en el propio [`Body`](/api/web#symbol-Body) cuando varios campos deban concordar. Este ejemplo normaliza los espacios en blanco y valida la relación entre dos cantidades.

```ts
import type { ChoParseValidator } from "@chojs/web";

type Stock = { isbn: string; copies: number; reserved: number };

const stock: ChoParseValidator<Stock> = {
  parse(input) {
    if (typeof input !== "object" || input === null) throw new Error("Expected stock data");
    const { isbn, copies, reserved } = input as Record<string, unknown>;
    if (typeof isbn !== "string" || !isbn.trim()) throw new Error("Supply an ISBN");
    if (typeof copies !== "number" || !Number.isSafeInteger(copies) || copies < 0) {
      throw new Error("copies must be a non-negative integer");
    }
    if (typeof reserved !== "number" || !Number.isSafeInteger(reserved) ||
        reserved < 0 || reserved > copies) {
      throw new Error("reserved must be between zero and copies");
    }
    return { isbn: isbn.trim(), copies, reserved };
  },
};
```

Asocia `@Args(Body(stock))` a un manejador POST bajo `@Middlewares(validate())`. Una petición con dos ejemplares y tres reservas falla ahora antes de la escritura. Una biblioteca de esquemas puede ofrecer el mismo contrato `parse`. Si su API asíncrona se llama `parseAsync`, adáptala como `{ parse: (value) => schema.parseAsync(value) }`.
