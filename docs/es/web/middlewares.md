---
description: "Envuelve una ruta con middleware de función o de clase en un módulo, un controlador o un método, y mira en qué orden se ejecutan las capas."
---

# Ejecuta middleware alrededor de una ruta

Un middleware web recibe el contexto de la petición y una función `next`. Llamar a `next()` ejecuta el resto del middleware y, al final, el manejador, y se resuelve con su `Response`. Espérala con `await` para medir el tiempo transcurrido o cambiar la respuesta final.

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

export const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};
```

## Dos ámbitos: la ruta y el router {#two-scopes-the-route-and-the-router}

| Ámbito | Se declara con | Se ejecuta para |
| --- | --- | --- |
| **Ruta** | [`@Middlewares`](/api/web#symbol-Middlewares) en un método, un controlador o un módulo de funcionalidad (un módulo que declara controladores) | Las peticiones que coinciden con una ruta situada bajo él. Nunca para una petición que no coincide con nada |
| **Router** | `new ChoLinker({ middlewares: [...] })`, la opción propia del router integrado | Todas las peticiones, incluidas un preflight de CORS y una sin coincidencia |

Esta página trata del ámbito de la ruta. El ámbito del router, y las funciones ya hechas para ambos (`cors`, `bodyLimit`, `requestId`, `bearerAuth` y otras), están en [Middleware integrado (`@chojs/vendor-cho`)](/es/adapters/middlewares).

## Mira el orden {#see-the-order}

Para una ruta que coincide, el trabajo de entrada avanza en este orden:

1. Middleware del módulo de funcionalidad.
2. Middleware del controlador.
3. Middleware del método.
4. Lectores de argumentos y el método.

Después de `await next()`, la ejecución se deshace en orden inverso. Varios middlewares en un mismo `@Middlewares` se ejecutan de izquierda a derecha. Un módulo raíz que solo importa módulos de funcionalidad no aporta middleware a sus rutas.

El ejemplo es un archivo completo con un middleware de función en cada nivel y un middleware de clase. Solo necesita un proyecto con `@chojs/web`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no cambia su `app.ts`. Guárdalo como `middlewares.ts`.

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, type ChoWebNext, Controller, Get,
  Injectable, Middlewares, Module,
} from "@chojs/web";

const order: string[] = [];
const label = (name: string): ChoWebMiddlewareFn => async (_ctx, next) => {
  order.push(name + " enter");
  const response = await next();
  order.push(name + " leave");
  return response;
};

const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};

@Injectable()
class Desks {
  readonly open = new Set(["desk-1"]);
}

@Injectable([Desks])
class DeskOnly {
  constructor(readonly desks: Desks) {}

  handle(ctx: ChoWebContext, next: ChoWebNext) {
    const desk = ctx.req.headers.get("x-desk") ?? "";
    if (!this.desks.open.has(desk)) {
      return new Response("Unknown desk", { status: 403 }); // answers early
    }
    ctx.state.set("desk", desk); // for the handler
    return next();
  }
}

@Middlewares(label("controller"))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(label("method"))
  @Get("")
  list() {
    order.push("handler");
    return [];
  }

  @Middlewares(DeskOnly)
  @Get("mine")
  mine(ctx: ChoWebContext) {
    return { desk: ctx.state.get("desk") };
  }
}

@Middlewares(timing, label("module"))
@Module({ providers: [Desks, DeskOnly], controllers: [Loans] })
class Library {}

const app = await ChoWeb.create(Library);
await app.handler(new Request("http://library/loans"));
console.log(order.join(" > "));

const refused = await app.handler(new Request("http://library/loans/mine"));
console.log(await refused.text());
const allowed = await app.handler(
  new Request("http://library/loans/mine", { headers: { "x-desk": "desk-1" } }),
);
console.log(await allowed.text(), allowed.headers.has("x-time"));
await app.handler(new Request("http://library/missing"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts
```

```sh [Node.js]
npx tsx middlewares.ts
```

```sh [Bun]
bun run middlewares.ts
```

:::

```text
GET /loans 200
module enter > controller enter > method enter > handler > method leave > controller leave > module leave
GET /loans/mine 403
Unknown desk
GET /loans/mine 200
{"desk":"desk-1"} true
```

La última petición, a `/missing`, no imprime nada: ninguna ruta coincidió, así que `timing` no se ejecutó.

## Cortar o continuar {#short-circuit-or-continue}

Un middleware puede devolver su propia `Response` antes de llamar a `next()`, como hace `DeskOnly` con un mostrador desconocido: las capas internas, los lectores de argumentos y el manejador se omiten, y solo se reanuda el middleware externo que ya llamó a `next()`. Devolver una `Response` después de `next()` sustituye la respuesta de las capas siguientes. No devolver nada después de `next()` deja pasar esa respuesta, así que basta con `await next();`.

Tres errores hacen fallar la petición y van al [manejador de errores](/es/web/error-handling) de la ruta:

| Error | Código |
| --- | --- |
| Llamar a `next()` dos veces | `CHO_CORE_NEXT_CALLED_TWICE` |
| No devolver nada sin llamar a `next()` | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` |
| Devolver algo que no es una `Response` | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` |

## Inyecta un proveedor en un middleware {#inject-a-provider-into-a-middleware}

Un middleware que necesita un proveedor es una clase con un método `handle(ctx, next)`, como `DeskOnly` más arriba. El inyector la crea una sola vez, en el ámbito del módulo de funcionalidad, con sus dependencias. Hacen falta dos cosas:

- Marca la clase con `@Injectable`, con sus dependencias, y ponla en los `providers` del módulo que la declara, o de un módulo que la exporte a ese.
- Pasa a `@Middlewares` la clase misma, no una instancia.

Una clase que no se puede crear detiene `ChoWeb.create` con `CHO_WEB_CREATE_FAILED`; una clase sin `handle`, con `CHO_CORE_INVALID_MIDDLEWARE`. Comparte los datos de cada petición a través de [`ctx.state`](/es/web/context), nunca a través de un campo de la clase: una sola instancia atiende todas las peticiones.

## Usa un middleware escrito para Hono o Fastify {#use-a-middleware-written-for-hono-or-fastify}

El middleware escrito para una biblioteca HTTP tiene la firma de esa biblioteca, no la de chō. Cada paquete adaptador tiene una función que envuelve uno para `@Middlewares`: [`fromHono`](/es/adapters/hono#using-hono-middlewares) y [`fromFastify`](/es/adapters/fastify#adapt-a-request-hook). Un middleware así solo se ejecuta cuando la aplicación se creó con el linker de ese adaptador.
