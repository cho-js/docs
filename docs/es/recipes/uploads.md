---
description: "Acepta la subida de un archivo multipart en una ruta de chō con ctx.req.formData() y limita el tamaño de la petición con bodyLimit de @chojs/vendor-cho."
---

# Acepta la subida de un archivo multipart

La subida de un archivo desde un navegador usa `multipart/form-data`. Léela con `ctx.req.formData()`. El lector de argumentos [`Form`](/api/web#symbol-Form) de chō es para campos de texto codificados como URL.

## Limita la petición e inspecciona el archivo {#limit-the-request-and-inspect-the-file}

Nada en `@chojs/web` limita el tamaño del cuerpo de una petición, así que una ruta de subida necesita [`bodyLimit`](/es/adapters/middlewares#bodylimit) de `@chojs/vendor-cho`. Instala el paquete:

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-cho
```

```sh [Node.js]
npx jsr add @chojs/vendor-cho
```

```sh [Bun]
bunx jsr add @chojs/vendor-cho
```

:::

El ejemplo es un archivo completo, con su propio módulo y su propio listener. Solo necesita un proyecto con `@chojs/web` y `@chojs/vendor-cho`, como el de [Sirve un libro como JSON](/es/web/quick-start), y no usa el `app.ts` de ese proyecto. Guárdalo como `uploads.ts`.

```ts
import { ChoWeb, type ChoWebContext, Controller, Middlewares, Module, Post } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { bodyLimit } from "@chojs/vendor-cho";

@Controller()
class Imports {
  @Middlewares(bodyLimit({ maxSize: 2 * 1024 * 1024 }))
  @Post("imports")
  async upload(ctx: ChoWebContext) {
    let form: FormData;
    try {
      form = await ctx.req.formData();
    } catch {
      return new Response("Expected a multipart form", { status: 400 });
    }
    const file = form.get("catalog");
    if (!(file instanceof File) || file.size === 0) {
      return new Response("Supply a file in the catalog field", { status: 400 });
    }
    return Response.json({ filename: file.name, bytes: file.size });
  }
}

@Module({ controllers: [Imports] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env uploads.ts
```

```sh [Node.js]
npx tsx uploads.ts
```

```sh [Bun]
bun run uploads.ts
```

:::

## Pruébalo: envía un archivo y después tres peticiones que se rechazan {#try-it-send-a-file-then-three-requests-that-are-refused}

```console
$ printf 'id,title\n42,The Odyssey\n' > books.csv
$ curl -F 'catalog=@books.csv' http://127.0.0.1:3000/imports
{"filename":"books.csv","bytes":24}
$ curl -F 'other=@books.csv' http://127.0.0.1:3000/imports
Supply a file in the catalog field
$ curl -H 'content-type: text/plain' -d 'plain text' http://127.0.0.1:3000/imports
Expected a multipart form
$ head -c 3000000 /dev/zero > big.csv
$ curl -s -o /dev/null -w '%{http_code}\n' -F 'catalog=@big.csv' http://127.0.0.1:3000/imports
413
```

La segunda y la tercera respuesta son `400`. La última petición declara una longitud superior al límite de 2 MiB, así que `bodyLimit` la rechaza antes de que se ejecute el método. El límite cuenta todo el cuerpo de la petición, incluida la estructura multipart.

Una petición que no declara su longitud (`curl -H 'Transfer-Encoding: chunked' -F 'catalog=@big.csv' …`) se cuenta mientras `formData()` la lee. La lectura falla entonces dentro del método, y el middleware responde `413` de todos modos, sea cual sea el valor que devolvió el método. Por eso, antes de persistir un archivo subido, decide a partir de la respuesta, y no por haber llegado a una línea del método.

## Más allá de un archivo pequeño {#beyond-one-small-file}

Para un campo con varios archivos, inspecciona `form.getAll("catalog")` y valida cada entrada. Trata el nombre de archivo recibido como un metadato para mostrar, y genera una clave de almacenamiento si persistes los bytes. `formData()` mantiene todo el formulario en memoria. Para subidas grandes de datos en bruto, elige un formato de streaming y pasa `ctx.req.body` a un escritor de almacenamiento que admita contrapresión y cancelación.
