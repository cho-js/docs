---
description: "Qué registra @Doc sobre una ruta, y cómo las rutas, los lectores de argumentos y los validadores pasan a ser entradas de un documento OpenAPI."
---

# Describir una API HTTP para las herramientas

[`@Doc`](/api/web#symbol-Doc) registra lo que los clientes necesitan saber más allá de la ruta y de sus lectores de argumentos: un resumen, un ID de operación, las respuestas, las credenciales. No cambia nada en la forma de atender una petición. `@chojs/openapi` combina estas declaraciones en un documento: [Publica un documento OpenAPI](/es/web/openapi) instala el paquete y lo sirve. Esta página es la referencia de lo que entra en ese documento.

## Documentar un controlador {#document-a-controller}

El ejemplo es un archivo completo. Necesita un proyecto con `@chojs/web` y `@chojs/openapi`, como el de [Publica un documento OpenAPI](/es/web/openapi), y no cambia su `app.ts`. Guárdalo como `describe.ts`.

```ts
import { openApiDocument } from "@chojs/openapi";
import {
  Args, ChoWeb, Controller, Delete, Doc, Get, Middlewares, Module, Param, Query, validate,
} from "@chojs/web";

const pageNumber = {
  parse(value: unknown): number {
    const page = Number(value ?? 1);
    if (!Number.isInteger(page) || page < 1) throw new Error("page is a positive integer");
    return page;
  },
};

@Doc({ tags: ["catalog"], security: [{ bearer: [] }] })
@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Doc({ summary: "List the books", security: [] })
  @Get("")
  @Args(Query("page", pageNumber))
  list(page: number) { return { page, books: [] }; }

  @Doc({
    operationId: "findBook",
    summary: "Find a book by catalog ID",
    responses: { 200: { description: "Book record" }, 404: { description: "Unknown ID" } },
  })
  @Get(":id")
  @Args(Param("id"))
  find(id: string) { return { id }; }

  @Doc({
    deprecated: true,
    responses: { 200: { description: "The cover", contentType: "image/png" } },
  })
  @Get(":id/cover")
  cover() { return new Response(null, { status: 404 }); }

  @Doc({ hidden: true })
  @Delete(":id")
  remove() { return null; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api" });
const document = openApiDocument(app, {
  info: { title: "Library catalog", version: "1.0.0" },
  securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
  toJsonSchema: (validator) =>
    validator === pageNumber ? { type: "integer", minimum: 1 } : undefined,
});
for (const [path, item] of Object.entries(document.paths)) {
  for (const [method, operation] of Object.entries(item)) {
    console.log(method.toUpperCase(), path, JSON.stringify(operation));
  }
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env describe.ts
```

```sh [Node.js]
npx tsx describe.ts
```

```sh [Bun]
bun run describe.ts
```

:::

```text
GET /api/books {"operationId":"Books.list","tags":["catalog"],"summary":"List the books","security":[],"parameters":[{"name":"page","in":"query","schema":{"type":"integer","minimum":1}}],"responses":{"200":{"description":"OK"},"400":{"description":"The request is not valid"}}}
GET /api/books/{id} {"operationId":"findBook","tags":["catalog"],"summary":"Find a book by catalog ID","security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"Book record"},"404":{"description":"Unknown ID"}}}
GET /api/books/{id}/cover {"operationId":"Books.cover","tags":["catalog"],"deprecated":true,"security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"The cover","content":{"image/png":{}}}}}
```

Se declaran cuatro rutas y se imprimen tres operaciones: `remove` está oculta. `list` tiene el ID de operación por defecto, el nombre de la clase del controlador y el del método, y `security: []` la hace pública frente al requisito `bearer` del controlador. `cover` hereda la etiqueta y el requisito, y está marcada como obsoleta. Todas las rutas siguen atendiendo peticiones, incluida la oculta.

## Qué hace cada campo de `@Doc` {#what-each-doc-field-does}

| Campo de `@Doc` | En | En el documento |
| --- | --- | --- |
| `summary` | Un método | El `summary` de la operación |
| `operationId` | Un método | El `operationId` de la operación. Por defecto: el nombre de la clase y el del método, como `Books.find`. Defínelo cuando un cliente deba conservar el mismo nombre tras una refactorización. Cada operación visible necesita un ID único |
| `responses` | Un método | Por estado. Una entrada acepta `description` (por defecto: la frase de motivo del estado), un validador como `schema` y `contentType` para un tipo de medio como `"text/csv"` (por defecto: `application/json`) |
| `description` | Un método | La `description` de la operación. La descripción de un controlador o de un módulo de funcionalidad no está en el documento |
| `tags` | Un método, un controlador, un módulo de funcionalidad | Las etiquetas de los tres niveles se acumulan, cada una una sola vez. Una operación sin etiqueta recibe el nombre de la clase de su controlador, sin el sufijo `Controller` |
| `hidden` | Un método, un controlador, un módulo de funcionalidad | `true` en cualquier nivel deja fuera la operación |
| `deprecated` | Un método, un controlador, un módulo de funcionalidad | `true` en cualquier nivel marca la operación como obsoleta |
| `security` | Un método, un controlador, un módulo de funcionalidad | La declaración más cercana prevalece sobre el valor por defecto del documento. `security: []` describe una operación pública |

Registra en la opción `securitySchemes` cada esquema que nombre un `security`, como hace el ejemplo con `bearer`. Un esquema ausente o un ID de operación duplicado detiene la generación con `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME` o `CHO_OPENAPI_DUPLICATE_OPERATION_ID`. El `security` de todo el documento, las URL de los servidores (`servers`), las descripciones de las etiquetas (`tags`) y una URL de documentación adicional (`externalDocs`) son opciones del generador, no de `@Doc`.

## Cómo las entradas y las respuestas pasan a ser entradas de OpenAPI {#how-inputs-and-responses-become-openapi-entries}

| Declaración del manejador | Contrato generado |
| --- | --- |
| Segmento de ruta `:id` | Parámetro `in: path` obligatorio llamado `id`, aunque ningún lector lo consuma. Un string, salvo que `Param("id", v)` dé un esquema |
| `Query("page", v)` o `Header("x-branch", v)` | Parámetro con nombre, con el esquema de entrada del validador cuando está disponible, y un string en caso contrario. Un parámetro leído por su clave no se marca como obligatorio |
| `Query(v)`, `Header(v)` o `Param(v)` | Un parámetro por cada propiedad del esquema de objeto del validador, obligatorio cuando el esquema lo exige |
| `Body(v)` o `Form(v)` | Cuerpo de petición obligatorio, como `application/json` o `application/x-www-form-urlencoded` |
| `Body("title", v)` o `Form("title", v)` | Una propiedad del objeto de ese tipo de medio. Ni la propiedad ni el cuerpo se marcan como obligatorios |
| Una función lectora propia | Nada: no lleva ninguna fuente que describir |
| Ninguna respuesta `2xx` declarada | `200` con la descripción `OK`. Documenta de forma explícita un `201` o un `204` devuelto |
| `@Sse` sin ninguna respuesta `2xx` declarada | `200` con `text/event-stream` |
| `validate()` sobre un lector con validador | Una respuesta `400`, salvo que se declare una |
| `@Ws` | La ruta se deja fuera |

Los manejadores cuyas rutas solo difieren en los nombres de los parámetros, como `@Get(":id")` y `@Delete(":isbn")`, comparten un mismo elemento de ruta con los nombres del primero: OpenAPI los trata como una sola ruta.

El JSON Schema de un validador viene del propio validador cuando implementa Standard JSON Schema y, si no, de la opción `toJsonSchema` del generador, como para `pageNumber` más arriba. Las definiciones reutilizables (`$defs`) se mueven a `components.schemas` y sus referencias se reescriben. [De dónde sale un esquema](/es/web/openapi#where-a-schema-comes-from) explica el orden y qué ocurre cuando no hay ninguno.

Para encontrar el controlador, el módulo y el middleware que hay detrás de una URL documentada durante el desarrollo, usa `printEndpoints(app)`. [Inspecciona las rutas con `@chojs/dev`](/es/web/mounted-routes)
