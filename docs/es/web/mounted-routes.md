---
description: "Lista las rutas de una aplicación HTTP de chō en la terminal y explora su grafo de módulos con printEndpoints y devRoutes de @chojs/dev."
---

# Inspecciona las rutas con `@chojs/dev`

`@chojs/dev` lee lo que declararon los decoradores: imprime cada ruta con su método de controlador, su módulo y su middleware, y sirve una página que dibuja la aplicación. Úsalo para responder «¿qué método atiende esta URL?» antes de leer el código.

Esta página parte de los archivos `app.ts`, `catalog.ts` y `main.ts` de [Construir un catálogo de libros con escritura](/es/web/example). Añade dos archivos, `health.ts` y `dev.ts`, y dos líneas a `app.ts`.

## Declara un endpoint que buscar {#declare-an-endpoint-to-look-for}

Una comprobación de salud es un endpoint de la aplicación. Ponla en un controlador, en un módulo propio, para que chō le aplique el prefijo de la aplicación, inyecte las dependencias y ejecute el middleware como con cualquier otra ruta. Guarda esto como `health.ts` junto a `app.ts`.

```ts
import { Controller, Get, Module } from "@chojs/web";

@Controller({ route: "health" })
class Health {
  @Get("")
  status() {
    return { status: "ok" };
  }
}

@Module({ controllers: [Health] })
export class HealthModule {}
```

`@Controller` declara el path compartido. `@Get("")` atiende un GET en ese path. El objeto devuelto se convierte en el cuerpo de la respuesta. `HealthModule` es el dueño del controlador: un módulo que declara controladores es lo que chō llama un **módulo de funcionalidad**.

En `app.ts`, añade el import, y añade `imports: [HealthModule]` al `@Module` existente de `Library`. Conserva todas las demás opciones del módulo: la línea `providers: [Catalog]` es la que permite que `Books` reciba su almacén.

```ts
import { HealthModule } from "./health.ts"; // new

@Module({ imports: [HealthModule], providers: [Catalog], controllers: [Books] }) // imports is new
export class Library {}
```

Si tu `app.ts` sigue siendo el del inicio rápido, su módulo no tiene `providers`; añade `imports: [HealthModule]` de la misma manera.

## Instala `@chojs/dev` {#install-chojs-dev}

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

## Imprime las rutas y sirve el grafo {#print-the-routes-and-serve-the-graph}

Guarda este punto de entrada de desarrollo como `dev.ts` junto a `app.ts`. Sustituye a `main.ts` mientras desarrollas.

```ts
import { devRoutes, printEndpoints } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
printEndpoints(app);
devRoutes(app);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

```text
HTTP
POST  /api/books      Books.create   Library       middleware
GET   /api/books/:id  Books.find     Library       middleware
GET   /api/health     Health.status  HealthModule
Graph on http://127.0.0.1:3000/__cho
```

1. `printEndpoints(app)` imprime una línea por cada endpoint: el método y el path completo, el método del controlador, el módulo que lo declara y los middlewares que se ejecutan para él, por nombre de función (`middleware` es la función que devuelve `validate()`). Las rutas declaradas con `@Sse` y `@Ws` aparecen bajo el mismo encabezado.
2. `devRoutes(app)` añade dos rutas a la aplicación: la página en `/__cho` y su modelo JSON en `/__cho/graph.json`. Abre la página y selecciona `Health` para ver qué módulo lo declara.
3. `serve` abre el listener después de registrar las herramientas.

Comprueba el nuevo endpoint y el modelo desde una segunda terminal:

```console
$ curl http://127.0.0.1:3000/api/health
{"status":"ok"}
$ curl -s http://127.0.0.1:3000/__cho/graph.json | head -c 60
{"root":"Library","nodes":[{"id":"Library","kind":"module","
```

## Elige dónde está la página y quién puede abrirla {#choose-where-the-page-is-and-who-can-open-it}

`devRoutes` añade sus dos rutas con `app.mount`: son **rutas montadas**, añadidas a una aplicación ya creada y no declaradas por un controlador. Una ruta montada no queda bajo el prefijo de la aplicación, y para ella no se ejecuta ningún middleware de un módulo o de un controlador. [Mount a route](/es/web/application#mount-a-route)

| Opción | Valor predeterminado | Qué es |
| --- | --- | --- |
| `route` | `"__cho"` | La ruta base de las dos rutas, escrita como la ruta de un decorador |
| `middlewares` | ninguno | Funciones de middleware `(ctx, next)` que se ejecutan para las dos rutas |
| `title` | el nombre del módulo raíz | El título de la página |
| `assets` | la CDN de jsDelivr | La dirección de una carpeta con los tres archivos de script de la página, para alojarlos tú mismo |

La página muestra la estructura de la aplicación a cualquiera que pueda llegar a la ruta. Es una herramienta de desarrollo: no llames a `devRoutes` en producción, o dale una comprobación de acceso con `middlewares`. Cuando `NODE_ENV` es `production` y no se pasa ningún middleware, `devRoutes` escribe una advertencia con `console.error` y monta las rutas igualmente.

```ts
import { devRoutes } from "@chojs/dev";
import { type ChoWebMiddlewareFn, env } from "@chojs/web";
import { createApp } from "./app.ts";

const withToken: ChoWebMiddlewareFn = (ctx, next) => {
  const token = env("DEV_TOKEN");
  return token !== undefined && ctx.req.headers.get("x-dev-token") === token
    ? next()
    : new Response("Not Found", { status: 404 });
};

const app = await createApp();
devRoutes(app, { route: "internal/graph", title: "Library", middlewares: [withToken] });
```

Con `DEV_TOKEN=s3cret` en el entorno, `GET /internal/graph` responde `404` sin la cabecera `x-dev-token: s3cret` y `200` con ella.

## Lee las declaraciones sin crear la aplicación {#read-the-declarations-without-creating-the-application}

Las herramientas también aceptan la clase del módulo raíz. En ese caso no se crea nada, así que nunca se pide una base de datos a la que la aplicación se conectaría. Guarda esto como `routes.ts` junto a `app.ts`.

```ts
import { printEndpoints } from "@chojs/dev";
import { Library } from "./app.ts";

printEndpoints(Library);
```

::: code-group

```sh [Deno]
deno run --allow-env routes.ts
```

```sh [Node.js]
npx tsx routes.ts
```

```sh [Bun]
bun run routes.ts
```

:::

```text
HTTP
POST  /books      Books.create   Library       middleware
GET   /books/:id  Books.find     Library       middleware
GET   /health     Health.status  HealthModule
```

Los paths no llevan `/api`, porque el prefijo es una opción de `ChoWeb.create` y no forma parte de las declaraciones. Pasa `{ types: ["http"] }` como segundo argumento para ocultar los demás tipos de endpoint (`"sse"`, `"ws"`, `"message"`, `"command"`).

Para una lista legible por máquinas usa `endpoints`. Para generar un archivo de diagrama a partir de las mismas declaraciones usa `graphPage` o `toMermaid`. [Inspecciona una aplicación](/es/advanced/inspect-application)
