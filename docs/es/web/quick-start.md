---
description: "Define una ruta con @chojs/web, sírvela en Deno, Node.js o Bun, y comprueba la respuesta con curl y en memoria."
---

# Sirve un libro como JSON

Construye un endpoint de solo lectura en `GET /api/books/:id`. Vas a definir una ruta, arrancar el servidor y enviar una petición. Empieza en un directorio de proyecto: [Configura un proyecto chō](/es/guide/getting-started) crea uno para cada runtime. El único paquete que necesita este tutorial es `@chojs/web`:

::: code-group

```sh [Deno]
deno add jsr:@chojs/web
```

```sh [Node.js]
npx jsr add @chojs/web
```

```sh [Bun]
bunx jsr add @chojs/web
```

:::

En Node.js el proyecto también debe ser un módulo ES (`"type": "module"` en `package.json`) y tener `tsx` instalado, como hace la página de preparación: los puntos de entrada de este sitio usan `await` de nivel superior, y `tsx` ejecuta los decoradores de TypeScript.

## 1. Define la aplicación {#_1-define-the-application}

Guarda este archivo como `app.ts`.

<<< @/examples/web/app.ts

1. `@Controller({ route: "books" })` aporta el segmento de path que comparten los métodos del controlador.
2. `@Get(":id")` coincide con un segmento más. `@Args(Param("id"))` lee su valor decodificado y lo pasa al primer parámetro de `find`. La URL `/api/books/42` entrega, por tanto, la cadena `"42"`.
3. `return { id, title: "The Odyssey" }` aporta el cuerpo de la respuesta. chō serializa el objeto y pone el tipo de contenido JSON.
4. `@Module` registra el controlador. `ChoWeb.create(Library, { prefix: "api" })` compila sus rutas bajo el prefijo común.

## 2. Arranca un servidor local {#_2-start-a-local-server}

Guarda este archivo junto al anterior como `main.ts`. Dejar el listener en un archivo aparte permite que un test importe `app.ts` directamente.

<<< @/examples/web/main.ts

`await createApp()` termina la inicialización antes de que el proceso abra un puerto. `serve(app, …)` reenvía las peticiones entrantes al manejador de la aplicación, la misma función que se usa en memoria más abajo. El servidor devuelto expone el puerto en el que escucha.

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

Cada uno imprime `Library listening on http://127.0.0.1:3000`. En Deno hace falta `--allow-env` porque chō lee las variables `CHO_DEBUG` y `CHO_DEBUGLOG` cuando crea la aplicación; sin el flag, Deno se detiene y pide el permiso.

## 3. Comprueba la ruta {#_3-check-the-route}

En una segunda terminal, ejecuta:

```console
$ curl -i http://127.0.0.1:3000/api/books/42
HTTP/1.1 200 OK
content-type: application/json
content-length: 33

{"id":"42","title":"The Odyssey"}
```

Esta es la salida de Deno, sin su línea `date`. La línea de estado y el cuerpo son iguales en Node.js y Bun; las líneas de cabecera varían según el runtime (Node.js envía `Transfer-Encoding: chunked` en lugar de una longitud, por ejemplo). Pide `/books/42`, sin el prefijo de la aplicación, para ver el `404 Not Found` del router. Detén el servidor con Ctrl+C.

## 4. Envía la misma petición en memoria {#_4-send-the-same-request-in-memory}

`app.handler` recibe una `Request` estándar y devuelve una `Response`, así que la ruta se puede comprobar sin un puerto. Guarda este archivo como `check.ts` junto a `app.ts`.

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  const response = await app.handler(new Request("http://library/api/books/42"));
  console.log(response.status, await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

```text
200 {"id":"42","title":"The Odyssey"}
```

## Pruébalo: mueve todas las rutas a la vez {#try-it-move-every-route-at-once}

En `app.ts`, cambia `prefix: "api"` por `prefix: "v2"`, reinicia el servidor y ejecuta:

```console
$ curl http://127.0.0.1:3000/v2/books/42
{"id":"42","title":"The Odyssey"}
$ curl http://127.0.0.1:3000/api/books/42
Not Found
```

El prefijo pertenece a la aplicación, así que todos los controladores se mueven juntos. Para mover solo los endpoints de libros, cambia en su lugar el `route` del controlador. Vuelve a poner el prefijo en `api` antes de la página siguiente.

## Siguiente {#next}

- [Construir un catálogo de libros con escritura](/es/web/example) añade un almacén y una ruta `POST` a esta aplicación.
- [Probar una aplicación HTTP en memoria](/es/web/testing) convierte la comprobación anterior en un test.
- [Servir una aplicación HTTP en Cloudflare Workers](/es/guide/cloudflare-workers) exporta el mismo manejador como un Worker.
