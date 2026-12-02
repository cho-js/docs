---
description: "Sirve un documento OpenAPI 3.1.1 y una página de documentación para una aplicación HTTP de chō con openApi de @chojs/openapi."
---

# Publica un documento OpenAPI

Dale al catálogo una página donde un cliente pueda explorar sus endpoints y descargar un documento OpenAPI 3.1.1. El catálogo ya declara sus paths, sus argumentos, sus validadores y los estados de sus respuestas. `@chojs/openapi` los lee de la aplicación creada.

Esta página parte de los archivos `app.ts` y `catalog.ts` de [Construir un catálogo de libros con escritura](/es/web/example). Añade un archivo, `openapi.ts`, que sustituye a `main.ts` como punto de entrada.

## 1. Añade el paquete {#_1-add-the-package}

::: code-group

```sh [Deno]
deno add jsr:@chojs/openapi
```

```sh [Node.js]
npx jsr add @chojs/openapi
```

```sh [Bun]
bunx jsr add @chojs/openapi
```

:::

## 2. Sirve el catálogo y su documentación {#_2-serve-the-catalog-and-its-documentation}

Guarda este punto de entrada como `openapi.ts` junto a `app.ts`. Llama a [`openApi`](/api/openapi#symbol-openApi) después de crear la aplicación y antes de arrancar el listener. El valor de `info.version` identifica la API de tu catálogo.

<<< @/examples/catalog/openapi.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env openapi.ts
```

```sh [Node.js]
npx tsx openapi.ts
```

```sh [Bun]
bun run openapi.ts
```

:::

```text
Documentation on http://127.0.0.1:3000/docs
```

Abre `http://127.0.0.1:3000/docs` para ver Swagger UI. El prefijo del catálogo sitúa sus operaciones bajo `/api/books`. `openApi` sirve la página en `/docs` y el documento en `/docs/openapi.json`.

## 3. Comprueba lo que reciben los clientes {#_3-check-what-clients-receive}

En una segunda terminal:

```console
$ curl -s http://127.0.0.1:3000/docs/openapi.json
{"openapi":"3.1.1","info":{"title":"Library catalog","version":"1.0.0"},"paths":{"/api/books":{"post":{"operationId":"createBook","tags":["Books"],"summary":"Add a book to the catalog","requestBody":{"content":{"application/json":{"schema":{"type":"object","properties":{"title":{"type":"string","pattern":"\\S"}}}}}},"responses":{"201":{"description":"Book created","content":{"application/json":{}}},"400":{"description":"The request is not valid"}}}},"/api/books/{id}":{"get":{"operationId":"findBook","tags":["Books"],"summary":"Find a book by ID","parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"OK"},"404":{"description":"Book not found"}}}}}}
```

| En el documento | Para este catálogo | Origen |
| --- | --- | --- |
| `paths["/api/books/{id}"].get` | La operación `findBook` con un parámetro de path `id` obligatorio | `@Get(":id")` y `@Doc` |
| `paths["/api/books"].post.requestBody` | Un objeto `application/json` con una propiedad `title` de tipo cadena | `Body("title", bookTitle)` y la opción `toJsonSchema` |
| `paths["/api/books"].post.responses` | `201` para la creación y `400` para una entrada no válida | La respuesta de `@Doc`, y `validate()` cubriendo un argumento con un validador |
| `tags` | `Books` | El nombre de la clase del controlador, porque ningún `@Doc` define `tags` |

`openApi` construye el documento una sola vez, cuando se lo llama. [Describir una API HTTP para las herramientas](/es/web/api-docs) enumera lo que aporta cada decorador y lo que añade `@Doc`.

## Elige la página y quién puede abrirla {#choose-the-page-and-who-can-open-it}

`openApi` añade sus dos rutas con `app.mount`. Son **rutas montadas**: rutas añadidas a una aplicación ya creada, no declaradas por un controlador. [Montar una ruta](/es/web/application#mount-a-route)

| Opción | Valor predeterminado | Qué es |
| --- | --- | --- |
| `route` | `"docs"` | La ruta base de las dos rutas, escrita como la ruta de un decorador. `route: "internal/api-docs"` pone el documento en `/internal/api-docs/openapi.json` |
| `ui` | `"swagger"` | El cliente que carga la página: `"swagger"`, `"scalar"`, `"redoc"`, o una función que recibe `{ url, title }` y devuelve el HTML. `false` sirve solo el documento |
| `assets` | la CDN de jsDelivr | La URL base de una copia de los archivos del cliente que alojas tú mismo |
| `middlewares` | ninguno | Funciones de middleware `(ctx, next)` que se ejecutan para las dos rutas |

Lo que se deriva del montaje:

- **Las rutas no quedan bajo el prefijo de la aplicación.** Con `prefix: "api"` la página sigue siendo `/docs`. `route` es el path entero.
- **Para ellas no se ejecuta ningún middleware de un módulo o de un controlador, ni ningún manejador `@Catch`.** Para restringir la página y el documento, pasa tu comprobación de acceso en `middlewares`; las dos rutas la ejecutan. `securitySchemes` y `security` solo describen las credenciales a los clientes de la API. Hacerlas cumplir corresponde al middleware de las peticiones.
- **No están en el documento,** y tampoco ninguna otra ruta montada: el documento se hace a partir de las declaraciones.
- **Se registran las últimas.** En el router integrado y en Hono responde la primera ruta declarada que coincide, así que un controlador con `@Get(":slug")` en la raíz responde él mismo a `GET /docs` y nunca se llega a la página. El documento en `/docs/openapi.json` sigue respondiendo, porque tiene dos segmentos. Elige un `route` con el que no coincida ninguna ruta declarada.
- **La página encuentra el documento por su propia dirección:** el path de la petición de la página, con `/openapi.json` añadido. Detrás de un proxy que reescribe los paths, define `servers` para que los clientes conozcan la dirección pública de la API.
- **Para no tener documentación en un entorno,** no llames a `openApi` en él.

**Con una política de seguridad de contenido.** La página carga un script desde `cdn.jsdelivr.net`, o desde `assets`. La página de Swagger UI carga además una hoja de estilos del mismo sitio y tiene un script en línea corto; la página de Scalar también tiene un script en línea. Una política sobre estas dos rutas tiene que permitirlos. Swagger UI, Scalar y Redoc tienen además necesidades propias (estilos en línea, fuentes, workers), descritas en su documentación.

## Publica un segundo documento, con opciones de un proveedor {#publish-a-second-document-with-options-from-a-provider}

Cada llamada a `openApi` con un `route` distinto da a la aplicación una documentación más, con sus propias opciones. La aplicación ya existe cuando se ejecuta `openApi`, así que una opción puede venir de un proveedor: pídeselo al inyector.

El ejemplo es un archivo completo. Solo necesita un proyecto con `@chojs/web` y `@chojs/openapi`, y no usa el `app.ts` del catálogo. Guárdalo como `two-docs.ts`.

```ts
import { openApi } from "@chojs/openapi";
import {
  ChoWeb, type ChoWebMiddlewareFn, Controller, env, Get, HttpError, Injectable, isChoError, Module,
} from "@chojs/web";

@Injectable()
class Release {
  readonly version = env("RELEASE") ?? "1.0.0";
  readonly publicUrl = env("PUBLIC_URL") ?? "https://library.example";
}

@Controller({ route: "books" })
class Books {
  @Get("")
  list() { return []; }
}

@Module({ providers: [Release], controllers: [Books] })
class Library {}

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });
const release = await app.injector.resolve(Release); // the application exists: ask a provider

const info = { title: "Library catalog", version: release.version };
openApi(app, { info, servers: [{ url: release.publicUrl }] }); // /docs
openApi(app, { info, route: "internal/docs", ui: "redoc", middlewares: [staffOnly] });

const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers }));

const document = await (await get("/docs/openapi.json")).json();
console.log(document.info.version, JSON.stringify(document.servers), Object.keys(document.paths).join(" "));
console.log((await get("/internal/docs")).status);
console.log((await get("/internal/docs", { "x-staff": "yes" })).headers.get("content-type"));
console.log(app.routes.map((route) => route.path).join(" "));

try {
  openApi(app, { info, ui: "rapidoc" as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info: { title: "Library catalog" } as never, route: "third" });
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
try {
  openApi(app, { info }); // /docs again
} catch (error) {
  if (!isChoError(error)) throw error;
  console.log(error.code);
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env two-docs.ts
```

```sh [Node.js]
npx tsx two-docs.ts
```

```sh [Bun]
bun run two-docs.ts
```

:::

```text
1.0.0 [{"url":"https://library.example"}] /api/books
403
text/html; charset=utf-8
/api/books /docs /docs/openapi.json /internal/docs /internal/docs/openapi.json
CHO_OPENAPI_UNKNOWN_UI
CHO_OPENAPI_INVALID_OPTION
CHO_WEB_DUPLICATE_ROUTE
```

Línea por línea: el documento público lleva la versión y la URL del servidor que el proveedor `Release` leyó del entorno (ejecútalo con `RELEASE=2.3.0` para ver cambiar el primer valor). La página del personal responde `403` sin la cabecera y HTML con ella. `app.routes` enumera las cuatro rutas montadas después de la declarada. Las tres últimas líneas son los errores de más abajo.

## Errores de las opciones {#errors-of-the-options}

`openApi` comprueba sus opciones y genera el documento cuando se lo llama, así que un error detiene el proceso antes de que escuche. Cada fallo es un `ChoError` con un `code` estable; compáralo con [`isChoError`](/api/core#symbol-isChoError).

| Código | Se lanza cuando |
| --- | --- |
| `CHO_OPENAPI_INVALID_OPTION` | No hay opciones, o `info`, su `title` o su `version` faltan o están vacíos |
| `CHO_OPENAPI_UNKNOWN_UI` | `ui` no es `"swagger"`, `"scalar"`, `"redoc"`, `false` ni una función |
| `CHO_OPENAPI_DUPLICATE_OPERATION_ID` | Dos operaciones visibles tienen el mismo `operationId`. Compara el `@Doc` de los dos manejadores |
| `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME` | Un requisito `security`, de un `@Doc` o de las opciones, nombra un esquema que `securitySchemes` no tiene |
| `CHO_CORE_UNKNOWN_OPTION` | Una opción no es de las conocidas. El mensaje nombra las opciones conocidas |
| `CHO_WEB_DUPLICATE_ROUTE` | Se llama a `openApi` dos veces con el mismo `route`: las dos rutas ya existen |

[Diagnosticar un fallo de la aplicación](/es/reference/errors) recoge todos los códigos del framework.

## Exporta un documento sin abrir un puerto {#export-a-document-without-opening-a-port}

[`openApiDocument`](/api/openapi#symbol-openApiDocument) devuelve el documento como un objeto plano, uno nuevo en cada llamada. Acepta las mismas opciones que `openApi` salvo `route`, `ui`, `assets` y `middlewares`. Guarda esto como `export.ts` junto a `app.ts`.

```ts
import { openApiDocument } from "@chojs/openapi";
import { bookTitle, createApp } from "./app.ts";

const app = await createApp();
try {
  const document = openApiDocument(app, {
    info: { title: "Library catalog", version: "1.0.0" },
    toJsonSchema: (validator) =>
      validator === bookTitle ? { type: "string", pattern: "\\S" } : undefined,
  });
  console.log(JSON.stringify(document, null, 2));
} finally {
  await app.close();
}
```

Redirige la salida a un archivo para un generador de clientes o una comprobación de contrato en CI:

::: code-group

```sh [Deno]
deno run --allow-env export.ts > openapi.json
```

```sh [Node.js]
npx tsx export.ts > openapi.json
```

```sh [Bun]
bun run export.ts > openapi.json
```

:::

El archivo empieza así:

```json
{
  "openapi": "3.1.1",
  "info": {
    "title": "Library catalog",
    "version": "1.0.0"
  },
  "paths": {
    "/api/books": {
```

Para generar la página HTML de un documento que ya está alojado en otro sitio, usa `docsPage({ url: "/openapi.json", title: "Library catalog", ui: "redoc" })`.

## De dónde sale un esquema {#where-a-schema-comes-from}

El `bookTitle` del catálogo es un objeto con un método `parse`. Un validador así no puede describirse a sí mismo, y por eso `openapi.ts` y `export.ts` pasan `toJsonSchema`. Para cada validador el generador busca en este orden:

1. **El validador.** A uno que implementa Standard JSON Schema (`~standard.jsonSchema`) se le pregunta, con el destino `draft-2020-12`. Zod 4.2 y posteriores y ArkType 2.1.28 y posteriores lo hacen, así que no necesitan ninguna opción.
2. **La opción `toJsonSchema(validator, io)`.** Devuelve un JSON Schema para los validadores que reconozcas y `undefined` para el resto. `io` es `"input"` para un argumento y `"output"` para una respuesta.
3. **Ninguno de los dos.** El argumento o la respuesta está en el documento sin esquema, y la operación sigue documentada. Ejecuta con `CHO_DEBUGLOG=cho:openapi` para que se registre en el log cada esquema que falta.

Con un esquema que transforma, lo que envía un cliente puede diferir del valor que recibe el manejador. El generador pide el esquema de entrada en los argumentos y el de salida en las respuestas. La validación en tiempo de ejecución usa en ambos casos el validador que asociaste. [Usa un solo esquema en el límite de la aplicación](/es/guide/standard-schema)

## Otros tipos de endpoint, y Workers {#other-kinds-of-endpoint-and-workers}

- **Las rutas `@Ws` quedan fuera.** OpenAPI describe peticiones y respuestas, no los mensajes de un socket. Documenta por separado la URL de conexión, los eventos y los códigos de cierre. [Añadir un endpoint WebSocket](/es/web/websockets)
- **Las suscripciones a mensajes tienen su propio documento.** Un servicio con rutas HTTP y manejadores de mensajes puede publicar ambos en una misma aplicación web: `openApi` para las rutas y [`asyncApi`](/es/message/asyncapi) para los canales. Ambos usan el [conversor de esquemas compartido](/api/core-utils#shared-json-schema-conversion).
- **Cloudflare Workers.** El generador se ejecuta en `workerd` igual que en los runtimes de servidor. Para un bundle de Worker minificado, define `keep_names = true` en `wrangler.toml`; si no, las etiquetas y los ID de operación predeterminados, que salen de los nombres de las clases, cambian con el renombrado del minificador. [Servir una aplicación HTTP en Cloudflare Workers](/es/guide/cloudflare-workers)
