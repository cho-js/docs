---
description: "Registra las rutas de una aplicación web de chō en Hono con HonoLinker, usa el middleware de Hono y accede al contexto de Hono desde un manejador."
---

# Sirve rutas de chō con Hono

[`HonoLinker`](/api/vendor-hono#symbol-HonoLinker) registra las rutas compiladas de una aplicación chō en una aplicación [Hono](https://hono.dev). `@chojs/vendor-hono` es el **adaptador**: el paquete que suministra este linker. Hono se encarga entonces de la coincidencia, y los controladores obtienen el middleware de Hono y su contexto nativo. Los manejadores, el middleware, los manejadores de errores y la conversión de la respuesta siguen siendo los de chō, así que los controladores de [Sirve un libro como JSON](/es/web/quick-start) funcionan sin cambios.

## Instala y ejecuta {#install-and-run}

Esta sección parte del `app.ts` de [Sirve un libro como JSON](/es/web/quick-start). Añade el adaptador:

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-hono
```

```sh [Node.js]
npx jsr add @chojs/vendor-hono
```

```sh [Bun]
bunx jsr add @chojs/vendor-hono
```

:::

El adaptador trae Hono consigo. Un archivo que importa directamente de `hono`, como hacen los ejemplos posteriores de esta página, necesita Hono entre las dependencias propias del proyecto:

::: code-group

```sh [Deno]
deno add npm:hono
```

```sh [Node.js]
npm install hono
```

```sh [Bun]
bun add hono
```

:::

Sustituye `main.ts` por:

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library on Hono, http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

El controlador recibe el parámetro de path como antes. `app.linked.instance` es la aplicación Hono. Un linker sirve a una sola aplicación: crea un `HonoLinker` nuevo para cada `ChoWeb.create`.

## Usa los middlewares de Hono {#using-hono-middlewares}

Los middlewares de Hono (`cors()`, `basicAuth()`, `etag()` y los demás) están escritos para el contexto de Hono. Hay dos lugares para ellos.

- **En todas las peticiones, incluidas las que no coinciden.** Añade el middleware a una aplicación Hono y da esa aplicación al linker. Las rutas se registran después de él, así que envuelve cada una, y también responde a lo que no coincide con ninguna ruta, como una petición preflight de CORS. La misma aplicación Hono recibe tu manejador `notFound`.
- **En un módulo de funcionalidad, un controlador o un método.** Envuelve el middleware con [`fromHono`](/api/vendor-hono#symbol-fromHono) y pasa el resultado a [`@Middlewares`](/api/web#symbol-Middlewares). Se ejecuta en esa posición entre los middlewares de chō y recibe el contexto propio de Hono.

El ejemplo usa los dos. Es un archivo completo que necesita `@chojs/web`, `@chojs/vendor-hono` y `hono`, y no usa `app.ts`. Guárdalo como `hono-middleware.ts`.

```ts
import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { cors } from "hono/cors";
import { etag } from "hono/etag";
import { ChoWeb, Controller, Get, Middlewares, Module } from "@chojs/web";
import { fromHono, HonoLinker } from "@chojs/vendor-hono";

@Middlewares(fromHono(basicAuth({ username: "desk", password: "s3cret" })))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(fromHono(etag()))
  @Get("report")
  report() { return { open: 3 }; }
}

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }
}

@Module({ controllers: [Loans, Books] })
class Library {}

const hono = new Hono();
hono.use(cors({ origin: "https://catalog.example" })); // every request, matched or not
hono.notFound((c) => c.json({ error: "Unknown route" }, 404));

const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });

const show = async (label: string, request: Request, ...headers: string[]) => {
  const response = await app.handler(request);
  const seen = headers.map((name) => name + "=" + response.headers.get(name));
  console.log(label, "->", response.status, await response.text(), seen.join(" "));
};
const origin = { origin: "https://catalog.example" };
const desk = { authorization: "Basic " + btoa("desk:s3cret") };

await show("books", new Request("http://library/books/featured", { headers: origin }), "access-control-allow-origin");
await show("missing", new Request("http://library/nowhere", { headers: origin }), "access-control-allow-origin");
await show("preflight", new Request("http://library/loans/report", {
  method: "OPTIONS",
  headers: { ...origin, "access-control-request-method": "GET" },
}), "access-control-allow-origin");
await show("no password", new Request("http://library/loans/report"), "www-authenticate");
await show("desk", new Request("http://library/loans/report", { headers: desk }), "etag");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-middleware.ts
```

```sh [Node.js]
npx tsx hono-middleware.ts
```

```sh [Bun]
bun run hono-middleware.ts
```

:::

```text
books -> 200 ["42"] access-control-allow-origin=https://catalog.example
missing -> 404 {"error":"Unknown route"} access-control-allow-origin=https://catalog.example
preflight -> 204  access-control-allow-origin=https://catalog.example
no password -> 401 Unauthorized www-authenticate=Basic realm="Secure Area"
desk -> 200 {"open":3} etag="bf527e2eff1c874d6a34cb96dedb6632a025ce4f"
```

`cors` en la aplicación Hono cubrió la ruta coincidente, el path desconocido y la petición preflight. `basicAuth` protegió solo `Loans`, y `etag` solo `report`.

Dentro de un middleware envuelto con `fromHono`:

| En el middleware de Hono | Qué ocurre |
| --- | --- |
| `await next()` | Se ejecuta el resto de la cadena de chō, y `c.res` es su respuesta |
| Cambiar `c.res`, o `c.header()` | Cambia la respuesta, como en Hono |
| Devolver un `Response` | Responde a la petición |
| Lanzar una `HTTPException` | Responde con la respuesta de la excepción, como hace Hono |
| Lanzar cualquier otra cosa | El error va a los manejadores de errores de chō (`@Catch`, `onError`) |

Los middlewares de `@chojs/vendor-cho`, como `bodyLimit` y `timeout`, son middleware de chō sin más y funcionan con este adaptador mediante `@Middlewares`, sin envoltorio. [Middleware integrado (`@chojs/vendor-cho`)](/es/adapters/middlewares)

## Usa los bindings nativos {#use-native-bindings}

`ctx.native` contiene el `Context` de Hono, incluida su propiedad `env` cuando el host suministra una. Un manejador que lo usa solo funciona con este adaptador; un controlador que solo necesita la petición estándar usa `ctx.req` y sigue siendo portable. Configura las peticiones sin coincidencia en Hono y los fallos de las rutas mediante los [manejadores de errores de chō](/es/web/error-handling).

### Reenvía los bindings del worker {#forward-worker-bindings}

En un Cloudflare Worker los bindings llegan como segundo argumento de `fetch`. Este punto de entrada acepta un binding `BRANCH`, reenvía a Hono los bindings de cada petición y conserva las rutas compiladas en la instancia del Worker. Guárdalo como `worker.ts`.

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Bindings = { BRANCH: string };

@Controller()
class Branch {
  @Get("branch")
  current(ctx: ChoWebContext) {
    const native = ctx.native as Context<{ Bindings: Bindings }>;
    return { branch: native.env.BRANCH };
  }
}

@Module({ controllers: [Branch] })
class Library {}

const router = new Hono();
const ready = ChoWeb.create(Library, { linker: new HonoLinker(router) });

export default {
  async fetch(request: Request, env: Bindings) {
    await ready;
    return router.fetch(request, env);
  },
};
```

Con `BRANCH=central` en el Worker, `GET /branch` devuelve `{"branch":"central"}`. Si un middleware necesita `waitUntil`, reenvía también el contexto de ejecución del Worker como tercer argumento de `router.fetch`.

Con cualquiera de los dos routers, el código de una factoría o de un controlador también puede importar `env` y `waitUntil` de `cloudflare:workers`. Úsalo cuando un servicio necesite un binding con independencia del contexto de Hono. [Servir una aplicación HTTP en Cloudflare Workers](/es/guide/cloudflare-workers#connect-a-binding-to-a-provider)

## Pasa una variable de Hono a un manejador de chō {#pass-a-hono-variable-to-a-cho-handler}

Si un middleware de Hono ya asignó un ID de petición, léelo del contexto de Hono dentro del controlador. `HonoLinker` recibe una aplicación `Hono` sin tipar, así que declara las variables en el tipo del contexto y usa ese tipo en los dos lugares: en el parámetro de contexto del middleware y en la conversión de tipo del controlador. Guarda este archivo completo como `hono-variable.ts`.

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Env = { Variables: { requestId: string } };

@Controller()
class Diagnostics {
  @Get("trace")
  trace(ctx: ChoWebContext) {
    const native = ctx.native as Context<Env>;
    return { id: native.get("requestId") };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const hono = new Hono();
hono.use(async (c: Context<Env>, next) => {
  c.set("requestId", crypto.randomUUID());
  await next();
});
const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });
const first = await app.handler(new Request("http://library/trace"));
const second = await app.handler(new Request("http://library/trace"));
const a = await first.json(), b = await second.json();
console.log(first.status, typeof a.id, a.id.length, a.id !== b.id ? "distinct" : "same");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-variable.ts
```

```sh [Node.js]
npx tsx hono-variable.ts
```

```sh [Bun]
bun run hono-variable.ts
```

:::

```text
200 string 36 distinct
```

Las dos peticiones recibieron ID distintos, porque el middleware asigna la variable para cada contexto de Hono. Para un valor que el middleware de chō comparte entre routers, usa `ctx.state`. [Leer el contexto de la petición](/es/web/context)

## Comportamiento que difiere del router integrado {#behavior-that-differs-from-the-built-in-router}

| Tema | En Hono |
| --- | --- |
| Orden de coincidencia | Orden de declaración, como en el router integrado: declara `@Get("featured")` antes de `@Get(":id")` |
| Parámetros de path | Los decodifica Hono. Una codificación mal formada se pasa tal como se envió: `GET /books/%` da `"%"` al manejador, donde el router integrado y Fastify responden `400`. [Parámetros de path con codificación por porcentaje](/es/web/routing#percent-encoded-path-parameters) |
| Peticiones sin coincidencia | Las responde el `notFound` de Hono |
| Un error sin `@Catch` ni `onError` | Va al manejador de errores de Hono, que lo registra y responde `500` |
| `app.mount`, `openApi`, `devRoutes` | Se aceptan hasta que la aplicación Hono responde su primera petición. Después, Hono lanza su propio error: monta antes de servir |
| WebSockets | Una ruta `@Ws` es una ruta `GET` de Hono, y chō hace el upgrade de la conexión: sirve con `serve(app)` como con cualquier linker |
| Runtimes | Deno, Node.js, Bun y los runtimes edge. Elígelo en un host sin `URLPattern`, que el router integrado necesita |

## Errores {#errors}

Cada uno es un `ChoError` con un `code` estable; compruébalo con [`isChoError`](/api/core#symbol-isChoError).

| Código | Se lanza cuando |
| --- | --- |
| `CHO_HONO_ALREADY_LINKED` | Un mismo `HonoLinker` se da a un segundo `ChoWeb.create`: su aplicación Hono ya contiene las rutas del primero. Se lanza en la creación |
| `CHO_HONO_WRONG_ADAPTER` | Un middleware creado con `fromHono` se ejecuta en una aplicación creada con otro linker. Hace fallar la petición y va a los manejadores de errores de la ruta |

La [especificación del adaptador de Hono](https://github.com/cho-js/cho/blob/main/vendor/hono/specs.md) contiene todas las reglas de coincidencia, del middleware y del contexto nativo.
