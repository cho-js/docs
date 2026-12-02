---
description: "Crea una aplicación HTTP de chō con ChoWeb.create, monta una ruta adicional, sírvela con serve(app) y sus opciones, y apágala."
---

# Crear y servir una aplicación HTTP

`ChoWeb.create` inicializa el grafo de dependencias, compila las rutas HTTP y las pasa a un **linker**: el objeto que registra las rutas en un router. Sin la opción `linker`, ese objeto es `ChoLinker`, que usa el router integrado de chō. La aplicación devuelta está lista para aceptar una `Request`. Arrancar un listener de red es una operación aparte.

Los ejemplos de esta página parten del `app.ts` de [Sirve un libro como JSON](/es/web/quick-start), que exporta `Library` y `createApp`. Su `main.ts` es el punto de entrada completo más corto:

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp(); // ChoWeb.create(Library, { prefix: "api" })
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

Guarda cada ejemplo con el nombre indicado, junto a `app.ts`, y ejecútalo como `main.ts`:

::: code-group

```sh [Deno]
deno run --allow-net --allow-env mount.ts
```

```sh [Node.js]
npx tsx mount.ts
```

```sh [Bun]
bun run mount.ts
```

:::

## Opciones {#options}

`ChoWeb.create(Library, options)`:

| Opción | Por defecto | Efecto |
| --- | --- | --- |
| `prefix` | `""` | Antepone segmentos relativos a todas las rutas de los controladores |
| `linker` | `new ChoLinker()` | Registra las rutas compiladas en un router. [Elige un adaptador HTTP](/es/adapters/) |
| `onError` | ninguno | Aporta el manejador de errores de último recurso para las rutas que ningún `@Catch` cubre. [Traducir los fallos de una ruta en respuestas HTTP](/es/web/error-handling) |
| `overrides` | ninguno | Sustituye las declaraciones de proveedores coincidentes antes de la inicialización, para las pruebas |

Si la inicialización o el enlazado fallan, la creación se rechaza y chō intenta liberar las instancias ya creadas. Arranca el listener solo cuando la creación haya terminado bien.

## Qué expone la aplicación {#what-the-application-exposes}

| Miembro | Qué es |
| --- | --- |
| `app.handler` | `(request: Request) => Promise<Response>`. Pásalo a un listener, expórtalo como el `fetch` de un Worker o llámalo en una [prueba](/es/web/testing) |
| `app.upgrade(request)` | Ejecuta la ruta de una petición que pide actualizar la conexión a WebSocket. `serve(app)` lo llama; una prueba también puede hacerlo. [Añadir un endpoint WebSocket](/es/web/websockets#test-a-socket-without-a-connection) |
| `app.routes` | Todas las rutas, declaradas y montadas, con su `method`, su `path` y su `name`: las declaradas en el orden de declaración, y después las montadas |
| `app.mount(…)` | Añade una ruta más a la aplicación ya creada. Consulta más abajo |
| `app.graph` | Las rutas declaradas como un árbol de módulos de funcionalidad, controladores y métodos, con sus argumentos y su `@Doc`. Las herramientas de documentación lo leen. Una ruta montada no está en él |
| `app.linked.instance` | El router en el que el linker registró las rutas: un `ChoRouter`, una aplicación Hono o una aplicación Fastify |
| `app.injector` | El inyector que contiene las instancias de la aplicación. Un [consumidor de mensajes](/es/message/with-web) puede compartirlo |
| `app.close()` | Cierra los sockets abiertos y libera las instancias. Consulta [Apagar el listener](#shut-down-the-listener) |

Durante el desarrollo, `printEndpoints(app)` de `@chojs/dev` imprime las rutas efectivas e identifica los métodos de controlador que las atienden. [Inspecciona las rutas con `@chojs/dev`](/es/web/mounted-routes)

## Montar una ruta {#mount-a-route}

Las rutas de una aplicación las declaran sus controladores. `app.mount` añade una más a una aplicación ya creada: una **ruta montada**. Existe para las rutas que no se pueden declarar porque se construyen a partir de la propia aplicación, como la documentación de sus rutas. `openApi(app, …)` y `devRoutes(app)` lo usan para sus páginas. Declara los endpoints corrientes, incluida una comprobación de estado, en un controlador.

Guarda esto como `mount.ts` junto al `app.ts` del inicio rápido.

```ts
import { ChoWeb, type ChoWebMiddlewareFn, HttpError, isChoError } from "@chojs/web";
import { Library } from "./app.ts";

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });

app.mount("GET", "health", () => ({ status: "ok" }), { name: "health" });
app.mount("GET", "internal/routes", () => app.routes.map((route) => route.method + " " + route.path), {
  middlewares: [staffOnly],
  name: "listRoutes",
});

const show = async (path: string, headers: Record<string, string> = {}) => {
  const response = await app.handler(new Request("http://library" + path, { headers }));
  console.log(path, "->", response.status, await response.text());
};
await show("/health");
await show("/api/health");
await show("/internal/routes");
await show("/internal/routes", { "x-staff": "yes" });

try {
  app.mount("GET", "health", () => "again");
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.log(error.code + ": " + error.message);
}
await app.close();
```

```text
/health -> 200 {"status":"ok"}
/api/health -> 404 Not Found
/internal/routes -> 403 {"error":"Staff only"}
/internal/routes -> 200 ["GET /api/books/:id","GET /health","GET /internal/routes"]
CHO_WEB_DUPLICATE_ROUTE: Duplicate route "GET /health": mounted as health and mounted as mounted
```

`app.mount(method, route, handler, options?)`:

| Argumento | Qué es |
| --- | --- |
| `method` | `"GET"`, `"POST"`, `"PUT"`, `"PATCH"`, `"DELETE"`, `"HEAD"` u `"OPTIONS"` |
| `route` | La ruta entera, escrita como la ruta de un decorador: `"internal/docs"`, `"books/:id"`, `""` |
| `handler` | Una función del contexto. Lo que devuelve se convierte como el resultado de un manejador declarado |
| `options.middlewares` | Funciones de middleware `(ctx, next)`, en orden, alrededor del manejador |
| `options.name` | El nombre de la ruta, para los logs y los errores. Por defecto: el nombre de la función manejadora, o `mounted` |

En qué se diferencia una ruta montada de una declarada:

- **No está bajo el prefijo de la aplicación.** La ruta indica su path entero: `health`, más arriba, responde en `/health`, y `/api/health` no existe.
- **Es la última ruta.** Se añade a `app.routes` después de las demás. Donde gana la primera ruta declarada (el router integrado y Hono), una ruta declarada que coincide con el mismo path responde primero: un `@Get(":slug")` en la raíz respondería a `/health`.
- **Nada de la aplicación se ejecuta para ella.** Ningún middleware de un módulo de funcionalidad o de un controlador, y ningún `@Catch`. Tiene los `middlewares` que se le dieron, y solo funciones: ni clases, ni `@Args`, ni `@Sse`, ni `@Doc`.
- **Sus errores van solo a `onError`.** Sin él, un `HttpError` responde por sí mismo, como el `403` de más arriba, y el router responde `500` a cualquier otra cosa.
- **Una ruta que ya existe lanza** `CHO_WEB_DUPLICATE_ROUTE`: el mismo método y el mismo path que una ruta declarada o montada.
- **Monta antes de servir.** Llámalo entre `ChoWeb.create` y `serve`. Más tarde, decide el router: el router integrado acepta la ruta, Hono lanza un error una vez que ha respondido a una petición, y Fastify una vez que está listo. Después de `app.close()`, `mount` lanza `CHO_WEB_CLOSED`.

## Servir la aplicación {#serve-the-application}

`serve(app, options?)`, importado de `@chojs/web/serve`, ejecuta la aplicación en el servidor del runtime actual: `Deno.serve` en Deno, `Bun.serve` en Bun y el servidor `node:http` en Node.js. Por eso el mismo punto de entrada funciona en los tres.

| Opción | Por defecto | Uso |
| --- | --- | --- |
| `port` | `3000` | El puerto. `0` elige uno libre |
| `hostname` | El valor por defecto del runtime, que escucha en todas las interfaces de red | El nombre de host o la dirección en la que escuchar |
| `signal` | ninguno | Un `AbortSignal` que cierra el servidor cuando se aborta |
| `closeTimeout` | ninguno | Cuánto espera el cierre a las peticiones en curso, en milisegundos, antes de cortar sus conexiones. `0` las corta de inmediato |
| `maxPayload` | 1 MiB | Los bytes que puede contener un mensaje de [WebSocket](/es/web/websockets), en Node.js y Bun. Uno más grande cierra el socket con el código `1009` |

Se resuelve, una vez que el servidor está escuchando, con un objeto de cuatro miembros:

| Miembro | Qué es |
| --- | --- |
| `runtime` | `"deno"`, `"node"` o `"bun"` |
| `port` | El puerto en el que escucha el servidor: el real, cuando se pidió `0` |
| `hostname` | El nombre de host o la dirección en la que escucha |
| `close()` | Deja de aceptar peticiones, cierra los sockets abiertos con el código `1001` y espera a las peticiones en curso |

Guarda esto como `serve.ts` junto a `app.ts` y ejecútalo de la misma manera.

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
const stop = new AbortController();
const server = await serve(app, {
  hostname: "127.0.0.1",
  port: 0, // a free port
  signal: stop.signal,
  closeTimeout: 5_000,
});
console.log(server.runtime, server.hostname, server.port > 0);

const response = await fetch(`http://${server.hostname}:${server.port}/api/books/42`);
console.log(response.status, await response.text());

await server.close(); // or stop.abort()
await app.close();
const late = await app.handler(new Request("http://library/api/books/42"));
console.log(late.status, await late.text());
```

```text
deno 127.0.0.1 true
200 {"id":"42","title":"The Odyssey"}
503 Service Unavailable
```

La primera palabra es `node` o `bun` en esos runtimes.

**`serve(app)` o `serve(app.handler)`.** `serve` también acepta un manejador de peticiones solo. Con el manejador solo, el servidor no actualiza ninguna conexión a WebSocket: en Node.js y Bun una ruta `@Ws` responde entonces `426`. Pasa la aplicación, como hacen todos los ejemplos de este sitio, salvo que lo que sirvas no sea una aplicación chō.

Otras cosas que conviene saber:

- Registra las rutas de desarrollo y de documentación (`devRoutes`, `openApi`) antes de llamar a `serve`, e informa del `port` que devuelve, que difiere del solicitado cuando pediste `0`.
- En Deno, `serve` necesita `--allow-net`.
- En Node.js, la URL de la `Request` se construye a partir de la cabecera `Host`. Un `Host` que no sea un host con un puerto opcional, como `localhost/admin?`, recibe `400 Bad Request` antes de que la aplicación vea la petición.
- Un `closeTimeout` que no sea un número entero de milisegundos, o un `maxPayload` que no sea un número entero positivo, se rechaza con `CHO_WEB_INVALID_OPTION`. En un runtime distinto de los tres, `serve` se rechaza con `CHO_WEB_NO_SERVER`.
- `serve` es un punto de entrada aparte para que una aplicación que no lo llama no cargue nada de él. En Cloudflare Workers no hay ningún listener que abrir: el módulo de entrada es `export default { fetch: app.handler }`. [Servir una aplicación HTTP en Cloudflare Workers](/es/guide/cloudflare-workers)
- Puedes seguir llamando al servidor propio del runtime: `Deno.serve(app.handler)` o `Bun.serve({ fetch: app.handler })`. Para las rutas WebSocket en tu propio servidor de Bun o de Node.js, `@chojs/web/serve` exporta `bunOptions(app)` y `nodeUpgrade(app)`. [`@chojs/web/serve`](/api/web-serve)

## Apagar el listener {#shut-down-the-listener}

Espera a `server.close()` para dejar de aceptar peticiones y vaciar las conexiones activas. Después espera a `app.close()` para liberar los recursos que mantiene el inyector, en orden inverso al de creación. Detén primero el listener, para que una petición que todavía usa un proveedor pueda terminar. Las peticiones pasadas a `app.handler` después de `app.close()` reciben `503`, como muestra la última línea de la salida de `serve.ts`.

Una petición que nunca termina, como un stream de eventos abierto, retiene `server.close()` para siempre. Usa `closeTimeout` para cortar lo que siga en curso pasado ese tiempo. [Drena las peticiones HTTP antes de liberar los recursos](/es/recipes/shutdown)
