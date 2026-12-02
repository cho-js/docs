---
description: "Reenvía un GET desde una ruta de chō a un origen upstream fijo con fetch, transmite el estado y el cuerpo, y responde 502 cuando el upstream falla."
---

# Reenvía una búsqueda de catálogo a un servicio upstream

Un controlador HTTP puede exponer una operación de otro servicio. El método de abajo reenvía un GET a un origen upstream fijo, transmite el cuerpo de la respuesta como stream y conserva el estado del upstream.

El ejemplo es un archivo completo con su propio módulo y su propio listener. Solo necesita un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no usa el `app.ts` de ese proyecto. Guárdalo como `proxy.ts`. En la aplicación de catálogo de los tutoriales, este controlador **reemplaza** a `Books`: los dos declaran `GET books/:id`, y dos manejadores para un mismo método y una misma ruta detienen la aplicación con `CHO_WEB_DUPLICATE_ROUTE`.

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, env, Get, Module, Param,
} from "@chojs/web";
import { serve } from "@chojs/web/serve";

const catalogOrigin = env("CATALOG_ORIGIN") ?? "https://catalog.example";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  async find(id: string, ctx: ChoWebContext) {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) {
      return new Response("Invalid book ID", { status: 400 });
    }
    const target = new URL("/v1/books/" + id, catalogOrigin);
    const edition = ctx.url.searchParams.get("edition");
    if (edition !== null) target.searchParams.set("edition", edition);
    let upstream: Response;
    try {
      upstream = await fetch(target, {
        headers: { accept: "application/json" },
        signal: ctx.req.signal,
        redirect: "error",
      });
    } catch (error) {
      if (ctx.req.signal.aborted) throw error;
      return new Response("Catalog unavailable", { status: 502 });
    }
    const headers = new Headers();
    const type = upstream.headers.get("content-type");
    if (type) headers.set("content-type", type);
    return new Response(upstream.body, { status: upstream.status, headers });
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Proxy on http://127.0.0.1:" + server.port + " -> " + catalogOrigin);
```

El origen viene de la variable de entorno `CATALOG_ORIGIN`, leída una vez con `env` cuando se carga el archivo. Solo la ruta se construye a partir de la petición, y solo a partir de un ID que superó el patrón.

## Un sustituto del upstream {#a-stand-in-for-the-upstream}

Para probar el proxy sin un servicio real, guarda este segundo archivo como `upstream.ts`. Responde a `/v1/books/42`, y con `404` a cualquier otro ID, en el puerto `3001`.

```ts
import { Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Controller({ route: "v1/books" })
class Records {
  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    console.log("upstream received", ctx.url.pathname + ctx.url.search);
    return id === "42"
      ? { id, title: "The Odyssey", edition: ctx.url.searchParams.get("edition") }
      : Response.json({ error: "No such record" }, { status: 404 });
  }
}

@Module({ controllers: [Records] })
class CatalogService {}

const app = await ChoWeb.create(CatalogService);
await serve(app, { hostname: "127.0.0.1", port: 3001 });
console.log("Catalog service on http://127.0.0.1:3001");
```

Inícialo en una terminal:

::: code-group

```sh [Deno]
deno run --allow-net --allow-env upstream.ts
```

```sh [Node.js]
npx tsx upstream.ts
```

```sh [Bun]
bun run upstream.ts
```

:::

y el proxy en una segunda, apuntando a él:

::: code-group

```sh [Deno]
CATALOG_ORIGIN=http://127.0.0.1:3001 deno run --allow-net --allow-env proxy.ts
```

```sh [Node.js]
CATALOG_ORIGIN=http://127.0.0.1:3001 npx tsx proxy.ts
```

```sh [Bun]
CATALOG_ORIGIN=http://127.0.0.1:3001 bun run proxy.ts
```

:::

```text
Proxy on http://127.0.0.1:3000 -> http://127.0.0.1:3001
```

## Comprueba la frontera {#check-the-boundary}

En una tercera terminal:

```console
$ curl 'http://127.0.0.1:3000/books/42?edition=second&debug=1'
{"id":"42","title":"The Odyssey","edition":"second"}
$ curl -i http://127.0.0.1:3000/books/7
HTTP/1.1 404 Not Found
…
{"error":"No such record"}
$ curl http://127.0.0.1:3000/books/a.b
Invalid book ID
```

La terminal del upstream muestra lo que se le pidió:

```text
upstream received /v1/books/42?edition=second
upstream received /v1/books/7
```

- **Solo se reenvía el campo de consulta seleccionado.** `debug=1` no llegó al upstream, y tampoco las cabeceras del cliente: el proxy envía su propio `Accept`. Si el upstream espera credenciales de servicio, léelas de la configuración en un proveedor y añádelas aquí.
- **El estado y el cuerpo del upstream pasan tal cual.** El `404` de arriba es el del upstream.
- **Un ID rechazado nunca sale del proceso.** `a.b` recibió un `400` y no está en el log del upstream.
- **El cuerpo pasa como un stream.** El proxy es dueño de las cabeceras salientes. Omitir el `Content-Length` y el `Content-Encoding` del upstream evita describir una representación que `fetch` quizá ya haya decodificado.

Ahora detén el upstream con Ctrl+C y vuelve a preguntar:

```console
$ curl -i http://127.0.0.1:3000/books/42
HTTP/1.1 502 Bad Gateway
…
Catalog unavailable
```

Un fallo de conexión o una redirección inesperada (`redirect: "error"`) se convierte en `502`.

## Cancelación y rutas más grandes {#cancellation-and-larger-routes}

`signal: ctx.req.signal` vincula la petición saliente a la entrante: cuando quien llama se desconecta durante una búsqueda lenta, el `fetch` se aborta y el upstream también puede detenerse. El `catch` vuelve a lanzar el error en ese caso, porque ya no queda nadie a quien responder.

Para una ruta que también acepta un cuerpo de petición, decide qué tipos de medio, qué métodos y qué límite de tamaño admite antes de reenviar el stream. [Vincular los datos de la petición a los argumentos del método](/es/web/arguments) · [Middleware integrado (`@chojs/vendor-cho`)](/es/adapters/middlewares)
