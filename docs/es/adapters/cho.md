---
description: "Configura el router integrado en @chojs/web con ChoLinker, su respuesta de no encontrado y su middleware, e inspecciona qué ruta coincide con un path."
---

# Configura el router integrado

`ChoWeb.create(Library)` usa [`ChoLinker`](/api/web#symbol-ChoLinker) por defecto: el linker del router integrado en `@chojs/web`. Compila cada ruta en un `URLPattern` cuando se crea la aplicación y no necesita ningún otro paquete. Funciona donde `URLPattern` es global: Deno, Node.js 24, Bun 1.3.4 y Cloudflare Workers. En otro host, la creación falla con `CHO_WEB_NO_URL_PATTERN`; usa [Hono](/es/adapters/hono) en ese caso.

Crea el linker tú mismo para dar opciones al router. Tiene dos: `notFound` y `middlewares`.

## Personaliza las peticiones sin coincidencia, envuelve cada petición, inspecciona una coincidencia {#customize-unmatched-requests-wrap-every-request-inspect-a-match}

El ejemplo parte del `app.ts` de [Sirve un libro como JSON](/es/web/quick-start). Guárdalo como `router.ts` junto a él.

```ts
import { ChoLinker, ChoWeb, type ChoWebMiddlewareFn } from "@chojs/web";
import { Library } from "./app.ts";

const showParams: ChoWebMiddlewareFn = async (ctx, next) => {
  const response = await next();
  response.headers.set("x-route-params", JSON.stringify(ctx.params));
  return response;
};

const app = await ChoWeb.create(Library, {
  prefix: "api",
  linker: new ChoLinker({
    middlewares: [showParams],
    notFound: (request) =>
      Response.json(
        { error: "No route", path: new URL(request.url).pathname },
        { status: 404 },
      ),
  }),
});

const match = app.linked.instance.match("GET", "/api/books/42");
console.log(match?.route.name, JSON.stringify(match?.params));
console.log(app.linked.instance.match("POST", "/api/books/42"));

for (const path of ["/api/books/42", "/missing"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text(), response.headers.get("x-route-params"));
}
const head = await app.handler(new Request("http://library/api/books/42", { method: "HEAD" }));
console.log("HEAD ->", head.status, JSON.stringify(await head.text()));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env router.ts
```

```sh [Node.js]
npx tsx router.ts
```

```sh [Bun]
bun run router.ts
```

:::

```text
Books.find {"id":"42"}
undefined
/api/books/42 -> 200 {"id":"42","title":"The Odyssey"} {"id":"42"}
/missing -> 404 {"error":"No route","path":"/missing"} {}
HEAD -> 200 ""
```

- **`notFound`** responde a toda petición con la que no coincide ninguna ruta, también cuando el path existe con otro verbo. Sin esta opción, una petición sin coincidencia recibe `404 Not Found` como texto plano.
- **`middlewares`** son funciones `(ctx, next)` que envuelven cada petición, incluida la respuesta de no encontrado. El router busca primero la ruta y después las ejecuta alrededor de ella, así que `ctx.params` contiene los parámetros de la ruta coincidente y está vacío cuando no hay coincidencia, como muestra la cabecera. `ctx.state` es el objeto que ven el middleware y el manejador de la propia ruta: lo que un middleware del router pone ahí, como un ID de petición, les llega. Usa este ámbito para el preflight de CORS, los ID de petición y el registro de accesos. [Middleware integrado (`@chojs/vendor-cho`)](/es/adapters/middlewares)
- **`app.linked.instance`** es el `ChoRouter`. Su `match(method, path)` comprueba un verbo y un pathname exactos sin ejecutar el middleware ni el método: el `POST` de arriba no coincide con nada. `router.routes` enumera las rutas en orden de declaración.
- **`HEAD`** sin una ruta `@Head` lo responde el método `@Get`, sin el cuerpo. `match` no aplica esta alternativa; `router.fetch` y `app.handler` sí.

`app.handler` es `router.fetch` más el estado de cierre de la aplicación: después de `app.close()` responde `503`. Usa `app.handler` en las pruebas.

## Una petición sin coincidencia, un `HttpError` y un fallo son tres caminos {#a-miss-an-httperror-and-a-failure-are-three-paths}

El linker decide la respuesta a una petición sin coincidencia. Un error lanzado por una ruta coincidente nunca llega a `notFound`: sigue el [manejo de errores de la ruta](/es/web/error-handling). Guarda este archivo completo como `miss-or-error.ts`; no usa `app.ts`.

```ts
import { ChoLinker, ChoWeb, Controller, Get, HttpError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get("lost")
  lost() { throw new HttpError(410, "Withdrawn from the catalog"); }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, {
  linker: new ChoLinker({ notFound: () => new Response("No such page", { status: 404 }) }),
  onError: (error) =>
    error instanceof Error && error.message.includes("corrupt")
      ? Response.json({ error: "Try again later" }, { status: 503 })
      : undefined,
});
for (const path of ["/books/missing", "/books/lost", "/books/broken"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text());
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env miss-or-error.ts
```

```sh [Node.js]
npx tsx miss-or-error.ts
```

```sh [Bun]
bun run miss-or-error.ts
```

:::

```text
/books/missing -> 404 No such page
/books/lost -> 410 {"error":"Withdrawn from the catalog"}
/books/broken -> 503 {"error":"Try again later"}
```

| Petición | Quién responde |
| --- | --- |
| Ninguna ruta coincide | `notFound` del linker |
| El método lanza un [`HttpError`](/api/web#symbol-HttpError) | El `@Catch` más cercano, o `onError` de la aplicación, cuando existe uno y devuelve un valor. Si no, la ruta responde con el estado y el mensaje del error |
| El método lanza cualquier otra cosa | El `@Catch` más cercano, o `onError` de la aplicación. Sin ninguno de los dos, o cuando ese manejador de errores no devuelve nada, el router registra el error con `console.error` y responde `500` |
| Un middleware del router o `notFound` lanza un error | Un `HttpError` se responde con su estado. Cualquier otra cosa se registra con `console.error` y se responde con `500` |

## Otras reglas de este router {#other-rules-of-this-router}

| Tema | Comportamiento |
| --- | --- |
| Orden de coincidencia | Orden de declaración: declara `@Get("featured")` antes de `@Get(":id")` |
| Paths | Se comparan tal como están escritos: las mayúsculas y una barra final cuentan. Un parámetro coincide con un segmento, nunca con uno vacío |
| Parámetros de path | Se decodifican una vez de su codificación porcentual. Uno que no se puede decodificar (`/books/%`) se responde con `400`, y la ruta no se ejecuta. [Parámetros de path con codificación por porcentaje](/es/web/routing#percent-encoded-path-parameters) |
| `ctx.native` | `undefined`: en este router no hay contexto del runtime |
| Rutas montadas | `app.mount` añade una ruta en cualquier momento, también después de que el router haya respondido peticiones. Se compara después de las demás |
| Varias aplicaciones | Un mismo `ChoLinker` se puede dar a varias llamadas a `ChoWeb.create`: cada una crea un router nuevo |
