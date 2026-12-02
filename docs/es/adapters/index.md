---
description: "Compara el router integrado, Hono y Fastify para una aplicación web de chō, y elige el linker que pasarás a ChoWeb.create."
---

# Elige un adaptador HTTP

Una aplicación web de chō compila cada ruta en una función que ejecuta su middleware, su manejador y su manejador de errores. Tres palabras nombran lo que conecta esas funciones con las peticiones entrantes:

- Un **router** hace coincidir el verbo y el path de una petición con una ruta. `@chojs/web` tiene uno integrado, `ChoRouter`. Hono y Fastify pueden ocupar su lugar.
- Un **linker** es el objeto que das a la opción `linker` de `ChoWeb.create`. Registra las rutas compiladas en un router: `ChoLinker` en el integrado, `HonoLinker` en Hono, `FastifyLinker` en Fastify.
- Un **adaptador** es un paquete que suministra un linker para una biblioteca HTTP: `@chojs/vendor-hono` y `@chojs/vendor-fastify`. El router integrado no necesita adaptador.

Elige el linker según el entorno que recibirá las peticiones y las integraciones nativas que necesita la aplicación.

## Compara los adaptadores {#compare-the-adapters}

| Caso de uso | Linker | Funciona en | Dónde servir |
| --- | --- | --- | --- |
| Un servicio basado en Fetch, sin biblioteca HTTP | `ChoLinker` integrado, el valor por defecto | Runtimes con `URLPattern`: Deno, Node.js 24, Bun 1.3.4, Cloudflare Workers | `serve(app)`, o el punto de entrada `fetch` de un Worker |
| Middleware de Hono, el contexto de Hono o un host sin `URLPattern` | `HonoLinker` | Deno, Node.js, Bun y los runtimes edge | `serve(app)`, o el punto de entrada `fetch` de un Worker |
| Un servicio de Node.js que usa plugins y hooks de Fastify | `FastifyLinker` | Solo Node.js | `app.linked.instance.listen(...)` |

## Comportamiento {#behavior}

El linker recibe cada ruta con su path completo y su método. chō ya se ocupa de la inyección de dependencias, la evaluación de argumentos, la validación, la conversión de la respuesta y los errores a nivel de ruta, así que todo eso es igual en los tres. El router decide qué ruta coincide y qué enviar cuando ninguna lo hace.

| Comportamiento | Integrado | Hono | Fastify |
| --- | --- | --- | --- |
| Paths estáticos y con parámetro que compiten | El primero declarado | El primero declarado | El path estático primero |
| `ctx.native` | `undefined` | `Context` de Hono | Petición y reply de Fastify |
| Personalizar una petición sin coincidencia | Opción `notFound` | `hono.notFound` | `setNotFoundHandler` |
| Un parámetro de path que no se puede decodificar (`/books/%`) | `400` | Se pasa tal como se envió | `400` |
| Un error sin `@Catch` ni `onError` | Registrado con `console.error`, `500` | Manejador de errores de Hono: registrado, `500` | Manejador de errores de Fastify: `500` |
| Middleware para todas las peticiones, incluidas las que no coinciden | Opción `middlewares` de `ChoLinker` | `hono.use(...)` | Plugins y hooks en la instancia |
| Pruebas de peticiones en memoria | `app.handler` | `app.handler` | `app.handler` o `inject` |
| Stream a través de la red | Manejador Fetch | Manejador Fetch | Listener nativo de Fastify |
| Rutas `@Ws` | Sí | Sí | Rechazadas en la creación |
| Cuándo se puede montar una ruta (`app.mount`, `openApi`, `devRoutes`) | En cualquier momento, también después de una petición | Antes de la primera petición | Antes de `ready()`, de `listen()` o de la primera petición inyectada |

En los tres, pon las rutas literales antes de las rutas con parámetro y usa las API web en los controladores cuando quieras conservar la posibilidad de elegir el host. En Cloudflare Workers, tanto el router integrado como Hono se ejecutan en la suite de pruebas `workerd` de chō. [Servir una aplicación HTTP en Cloudflare Workers](/es/guide/cloudflare-workers) · [Compatibilidad con los runtimes](/es/reference/compatibility)

## Qué leer después {#read-next}

- [Configura el router integrado](/es/adapters/cho): la respuesta de no encontrado y el middleware del router.
- [Middleware integrado (`@chojs/vendor-cho`)](/es/adapters/middlewares): CORS, límite del cuerpo, autenticación y los demás, para el router integrado y para las rutas de cualquier linker.
- [Sirve rutas de chō con Hono](/es/adapters/hono)
- [Sirve rutas de chō con Fastify](/es/adapters/fastify)
- [Implementa un linker HTTP](/es/adapters/custom): registra las rutas en otro router.

## Pruébalo: una petición, dos routers {#try-it-one-request-two-routers}

Con `@chojs/vendor-hono` instalado ([Sirve rutas de chō con Hono](/es/adapters/hono) tiene los comandos), guarda esto como `compare.ts` junto al `app.ts` de [Sirve un libro como JSON](/es/web/quick-start). Crea la aplicación dos veces y envía las mismas tres peticiones a cada manejador.

```ts
import { ChoWeb } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const builtIn = await ChoWeb.create(Library, { prefix: "api" });
const onHono = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });

for (const path of ["/api/books/42", "/api/books/%", "/nowhere"]) {
  const line = [path];
  for (const app of [builtIn, onHono]) {
    const response = await app.handler(new Request("http://library" + path));
    line.push(response.status + " " + await response.text());
  }
  console.log(line.join(" | "));
}
await builtIn.close();
await onHono.close();
```

::: code-group

```sh [Deno]
deno run --allow-env compare.ts
```

```sh [Node.js]
npx tsx compare.ts
```

```sh [Bun]
bun run compare.ts
```

:::

```text
/api/books/42 | 200 {"id":"42","title":"The Odyssey"} | 200 {"id":"42","title":"The Odyssey"}
/api/books/% | 400 {"error":"The path parameter \"id\" cannot be decoded"} | 200 {"id":"%","title":"The Odyssey"}
/nowhere | 404 Not Found | 404 404 Not Found
```

La ruta coincidente responde lo mismo en los dos. Las dos filas de la tabla que dependen del router se ven en las otras líneas: el parámetro mal formado y la respuesta a una petición sin coincidencia.
