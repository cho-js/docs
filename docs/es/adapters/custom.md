---
description: "Escribe un linker que registra las rutas compiladas de una aplicación web de chō en un router propio, llamando a route.handle en cada coincidencia."
---

# Implementa un linker HTTP

Un **linker** registra las rutas compiladas de una aplicación chō en un router; es lo que recibe la opción `linker` de `ChoWeb.create`. Para servir rutas de chō desde un router que no tiene adaptador, escribe uno. El linker no hace trabajo de fontanería: cada ruta que recibe está lista para llamarse. `route.handle` crea el contexto de la petición, ejecuta el middleware, resuelve los argumentos, llama al controlador y convierte el resultado. Tu código solo hace coincidir una petición con una ruta y pasa los parámetros de path.

## El contrato {#the-contract}

Los tipos vienen de `@chojs/web/linker`.

| Miembro de `Route` | Contiene |
| --- | --- |
| `method` | El método HTTP, en mayúsculas: `"GET"` |
| `path` | El path completo, incluido el prefijo de la aplicación, con parámetros `:name`: `"/api/books/:id"` |
| `name` | Dónde está declarada la ruta, para los logs: `"Books.find"` |
| `handle(req, params?, native?, state?)` | Responde a una petición coincidente con un `Promise<Response>` |
| `socket` | `true` para una ruta `@Ws`; ausente en los demás casos |

`Linker<T>` tiene un método, `link(routes)`, que recibe las rutas en orden de declaración y devuelve un `Linked<T>`:

| Miembro de `Linked<T>` | Qué es |
| --- | --- |
| `instance` | El objeto propio de tu router. La aplicación lo expone como `app.linked.instance` |
| `handler` | Una función `(req: Request) => Promise<Response>`. Se convierte en `app.handler` |
| `mount(route)` | Registra una ruta más después de `link`. Es lo que llama `app.mount`, y con él `openApi` y `devRoutes` |

## Conecta un router {#connect-a-router}

El router siguiente está escrito a mano, para que cada llamada del contrato sea visible: una lista de rutas, comparadas segmento a segmento. Con una biblioteca HTTP existente, `add` pasa a ser su llamada de registro y `fetch` su manejador de peticiones. Guárdalo como `table-linker.ts`.

```ts
import type { Linked, Linker, Route } from "@chojs/web/linker";

/** What handlers of an application on this router see as `ctx.native`. */
export type TableNative = { readonly matched: string };

/** A router written by hand: a list of routes, compared segment by segment. */
export class TableRouter {
  readonly #routes: Route[] = [];

  add(route: Route): void {
    this.#routes.push(route);
  }

  #find(method: string, pathname: string) {
    const actual = pathname.split("/");
    for (const route of this.#routes) {
      const expected = route.path.split("/");
      if (route.method !== method || expected.length !== actual.length) continue;
      const params: Record<string, string> = {};
      const matches = expected.every((segment, index) => {
        if (!segment.startsWith(":")) return segment === actual[index];
        if (actual[index] === "") return false;
        params[segment.slice(1)] = decodeURIComponent(actual[index]!);
        return true;
      });
      if (matches) return { route, params };
    }
    return undefined;
  }

  readonly fetch = async (req: Request): Promise<Response> => {
    const { pathname } = new URL(req.url);
    let found;
    try {
      // This router's choice: HEAD is answered by the GET route.
      found = this.#find(req.method, pathname) ??
        (req.method === "HEAD" ? this.#find("GET", pathname) : undefined);
    } catch {
      return new Response("Bad Request", { status: 400 }); // decodeURIComponent threw
    }
    if (!found) return new Response("Not Found", { status: 404 });

    const native: TableNative = { matched: found.route.name };
    const state = new Map<PropertyKey, unknown>([["router", "table"]]);
    try {
      // The contract: the same Request, the decoded parameters, and optionally
      // this router's own context and the state of the request.
      const response = await found.route.handle(req, found.params, native, state);
      return req.method === "HEAD" ? new Response(null, response) : response;
    } catch (error) {
      // The route rejected: it failed and no error handler answered.
      console.error(found.route.name, "failed:", (error as Error).message);
      return new Response("Internal Server Error", { status: 500 });
    }
  };
}

export class TableLinker implements Linker<TableRouter> {
  link(routes: readonly Route[]): Linked<TableRouter> {
    const instance = new TableRouter();
    const mount = (route: Route) => instance.add(route);
    routes.forEach(mount); // the declared routes, in declaration order
    return { instance, handler: instance.fetch, mount }; // mount: for app.mount, later
  }
}
```

Los cuatro argumentos de `route.handle`:

1. **`req`**: el `Request` que recibió el router, el mismo objeto y no una copia.
2. **`params`**: los parámetros de path de la coincidencia, ya decodificados. `Param("id")` los lee.
3. **`native`**, opcional: el contexto de petición propio del router. Los manejadores lo ven como `ctx.native`.
4. **`state`**, opcional: un `Map` para la petición, cuando algo se ejecutó antes de la ruta y tiene valores que pasar. Los manejadores lo ven como `ctx.state`. Sin él, la ruta empieza con uno vacío.

`handle` se resuelve con la respuesta, también para un `HttpError`: la ruta lo responde ella misma. Solo **se rechaza** cuando la ruta falló y ningún manejador de errores respondió. El router decide entonces qué enviar; `500` es lo que envían los linkers suministrados.

## Ejecútalo {#run-it}

Guárdalo como `table-check.ts` junto a `table-linker.ts`. Los dos archivos solo necesitan `@chojs/web`.

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param,
} from "@chojs/web";
import { TableLinker, type TableNative } from "./table-linker.ts";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }

  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    const native = ctx.native as TableNative;
    return { id, matched: native.matched, router: ctx.state.get("router") };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api", linker: new TableLinker() });
app.mount("GET", "health", () => ({ status: "ok" })); // goes through Linked.mount

const send = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  console.log(method, path, "->", response.status, await response.text());
};
await send("GET", "/api/books/featured");
await send("GET", "/api/books/First%20Edition");
await send("GET", "/api/books/%");
await send("HEAD", "/api/books/42");
await send("GET", "/api/shelves");
await send("GET", "/api/books/broken");
await send("GET", "/health");
console.log(app.routes.map((route) => route.method + " " + route.path).join(", "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env table-check.ts
```

```sh [Node.js]
npx tsx table-check.ts
```

```sh [Bun]
bun run table-check.ts
```

:::

```text
GET /api/books/featured -> 200 ["42"]
GET /api/books/First%20Edition -> 200 {"id":"First Edition","matched":"Books.find","router":"table"}
GET /api/books/% -> 400 Bad Request
HEAD /api/books/42 -> 200 
GET /api/shelves -> 404 Not Found
Books.broken failed: shelf index is corrupt
GET /api/books/broken -> 500 Internal Server Error
GET /health -> 200 {"status":"ok"}
GET /api/books/featured, GET /api/books/broken, GET /api/books/:id, GET /health
```

Estas siete peticiones son las comprobaciones que todo linker nuevo debería superar: una ruta literal declarada antes de una hermana con parámetro, un parámetro con codificación porcentual, uno mal formado, `HEAD`, un path desconocido, un método que lanza un error sin manejador de errores y una ruta registrada tarde mediante `mount`. El manejador leyó `ctx.native` y `ctx.state` tal como los suministró el router. Añade una ruta con streaming cuando el router prometa streaming.

## Lo que decide el router {#what-the-router-decides}

chō deja estas decisiones al router, y los tres linkers suministrados difieren en algunas. Indica tus elecciones donde los usuarios del linker las vayan a leer. [Elige un adaptador HTTP](/es/adapters/) tiene las respuestas de los suministrados.

- **Qué ruta gana** cuando un path literal y uno con parámetro coinciden a la vez. `TableRouter` toma la primera declarada.
- **`HEAD` sin una ruta `@Head`.** Los linkers suministrados dejan que responda la ruta `@Get`, sin el cuerpo.
- **La respuesta a una petición sin coincidencia**, y a un parámetro de path que no se puede decodificar.
- **En qué se convierte un `handle` rechazado**, y dónde se registra.
- **La sintaxis de los parámetros.** Cuando el router escribe los parámetros de otra forma, traduce los segmentos `:name` de chō durante el registro.
- **Cuándo deja de funcionar `mount`.** `mount` debe registrar una ruta exactamente como lo hace `link`: la misma respuesta a `HEAD`, el mismo `ctx.native`, comparada después de las rutas que ya están. Es síncrono. Si el router ya no puede aceptar una ruta, porque su servidor está listo o ya respondió una petición, lanza un error desde `mount`, para que `app.routes` siga siendo exacto.

## Rutas que se actualizan a un WebSocket {#routes-that-upgrade-to-a-websocket}

Una ruta `@Ws` llega con `socket: true`. Regístrala como cualquier ruta `GET`. chō realiza el upgrade, en `app.handler`, `app.upgrade` o `serve(app)`, y el linker no tiene nada más que hacer mientras se cumplan dos reglas:

- **La ruta recibe el `Request` que recibió el router.** chō reconoce un upgrade aceptado por ese objeto. Un router que entrega a la ruta una copia de la petición rechaza todos los upgrades.
- **La respuesta de la ruta sale con su estado.** Una ruta que aceptó responde `426`, y quien hace el upgrade reemplaza esa respuesta. La respuesta se puede copiar para añadir una cabecera, siempre que el estado se mantenga.

`TableRouter` cumple las dos, y un controlador `@Ws` funciona a través de él sin cambios. Un router que posee el servidor no puede dejar el upgrade a `serve`: hace el upgrade de la conexión con `app.upgrade`, o rechaza esa ruta en `link`, como hace `FastifyLinker`. [Añadir un endpoint WebSocket](/es/web/websockets)
