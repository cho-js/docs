---
description: "Qué contiene ChoWebContext (req, url, params, state, native) y cómo un middleware pasa a un manejador un valor propio de cada petición."
---

# Leer el contexto de la petición

Un manejador sin [`@Args`](/api/web#symbol-Args) recibe un [`ChoWebContext`](/api/web#symbol-ChoWebContext). El mismo contexto recorre el middleware de la ruta, el manejador y su manejador de errores. Úsalo cuando la decisión dependa de varias partes de la petición; usa un [argumento del manejador](/es/web/arguments) cuando baste con un campo con nombre.

| Miembro | Qué puedes leer o guardar |
| --- | --- |
| `req` | La `Request` estándar, con su método, sus cabeceras, su cuerpo y su señal de aborto |
| `url` | Una `URL` construida en el primer acceso |
| `params` | Los strings decodificados que captura el path coincidente |
| `state` | Un `Map<PropertyKey, unknown>` nuevo para los valores locales de la petición |
| `native` | El contexto de la biblioteca HTTP que hay bajo el router (el `Context` de Hono, la petición y la respuesta de Fastify), o `undefined` con el router integrado |

## Leer varias partes de una petición y pasar un valor desde un middleware {#read-several-parts-of-a-request-and-pass-a-value-from-middleware}

El ejemplo es un archivo completo. Solo necesita un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no cambia su `app.ts`. Guárdalo como `context.ts`.

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, Controller, Get, Middlewares, Module,
} from "@chojs/web";

const CORRELATION_ID = Symbol("correlation id");

const correlate: ChoWebMiddlewareFn = async (ctx, next) => {
  ctx.state.set(CORRELATION_ID, ctx.req.headers.get("x-correlation-id") ?? crypto.randomUUID());
  return await next();
};

@Middlewares(correlate)
@Controller()
class Diagnostics {
  @Get("search")
  search(ctx: ChoWebContext) {
    return {
      terms: ctx.url.searchParams.getAll("q"),
      language: ctx.req.headers.get("accept-language") ?? "en",
    };
  }

  @Get("trace/:step")
  async trace(ctx: ChoWebContext) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { step: ctx.params.step, correlationId: ctx.state.get(CORRELATION_ID) };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const app = await ChoWeb.create(Library);
const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers })).then((r) => r.text());

console.log(await get("/search?q=sea&q=travel"));
const both = await Promise.all([
  get("/trace/one", { "x-correlation-id": "desk-1" }),
  get("/trace/two", { "x-correlation-id": "desk-2" }),
]);
console.log(both.join("\n"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env context.ts
```

```sh [Node.js]
npx tsx context.ts
```

```sh [Bun]
bun run context.ts
```

:::

```text
{"terms":["sea","travel"],"language":"en"}
{"step":"one","correlationId":"desk-1"}
{"step":"two","correlationId":"desk-2"}
```

Para `GET /search?q=sea&q=travel`, `terms` contiene los dos valores en orden: `search` lee la URL y una cabecera del mismo contexto.

El middleware `correlate` copia la cabecera `x-correlation-id` en `ctx.state`, y `trace` la lee después de esperar. Las dos peticiones a `trace` se ejecutan a la vez, y cada una ve su propio ID, porque cada petición recibe un mapa `state` nuevo. Un campo en el controlador no serviría: un controlador se crea una sola vez, así que las peticiones concurrentes comparten sus campos.

La clave de tipo símbolo evita que middleware escritos por separado sobrescriban la misma entrada. El middleware [`requestId`](/es/adapters/middlewares#requestid) de `@chojs/vendor-cho` hace esto con un ID de petición, y lo devuelve en la respuesta.

## Leer un cuerpo una sola vez {#read-a-body-once}

`ctx.req` sigue las reglas de consumo del cuerpo de Fetch. Después de que un middleware consuma `req.text()`, un manejador no puede leer por su cuenta `req.json()` de esa petición. Elige un lector y pasa su resultado a través de `state`, o usa los [argumentos de cuerpo](/es/web/arguments) de chō, que se guardan en caché.
