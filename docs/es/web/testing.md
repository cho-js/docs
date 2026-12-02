---
description: "Prueba una aplicación HTTP de chō sin puerto enviando una Request a app.handler, con node:test en Deno, Node.js y Bun."
---

# Probar una aplicación HTTP en memoria

Envía una `Request` estándar directamente a `app.handler`. Esto ejercita el enrutamiento, el middleware, la validación de argumentos, la inyección de dependencias y la conversión de la respuesta. La prueba puede inspeccionar el mismo estado, las mismas cabeceras y el mismo cuerpo que recibiría un cliente de red.

Las pruebas de esta página usan `node:test` y `node:assert/strict`, que Deno, Node.js y Bun ejecutan por igual. Se apoyan en el `app.ts` y el `catalog.ts` de [Construir un catálogo de libros con escritura](/es/web/example).

## Probar una escritura seguida de una lectura {#test-a-write-followed-by-a-read}

Guarda este archivo como `catalog_test.ts` junto a `app.ts`.

<<< @/examples/catalog/catalog_test.ts

::: code-group

```sh [Deno]
deno test catalog_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts
```

```sh [Bun]
bun test catalog_test.ts
```

:::

Cada ejecutor informa de una prueba superada. En Deno:

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)

ok | 1 passed | 0 failed (12ms)
```

La prueba lee el recurso a través de la URL que devuelve el servidor. Por tanto, un `Location` roto hace fallar la prueba aunque el almacén haya insertado el libro. El cuerpo de una respuesta solo se puede leer una vez, así que la prueba conserva el valor ya analizado. Una aplicación nueva por prueba mantiene los datos aislados, y `app.close()` en `finally` libera sus proveedores cuando falla una aserción.

## Sustituir una dependencia externa {#replace-an-external-dependency}

Para sustituir un almacén o un cliente de API, reemplaza el proveedor registrado para su token al crear la aplicación. Aquí, la factoría de reemplazo devuelve un catálogo que ya contiene un libro. El controlador sigue pidiendo `Catalog` y recibe ese fixture. Guarda este archivo como `fixture_test.ts` junto a `app.ts`.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library } from "./app.ts";
import { Catalog } from "./catalog.ts";

test("a book of the fixture is found, another is not", async () => {
  const fixture = new Catalog();
  const book = fixture.add("The Iliad");
  const app = await ChoWeb.create(Library, {
    prefix: "api",
    overrides: [provider({ provide: Catalog, factory: () => fixture })],
  });
  try {
    const found = await app.handler(new Request("http://library/api/books/" + book.id));
    assert.equal(found.status, 200);
    assert.deepEqual(await found.json(), book);

    const missing = await app.handler(new Request("http://library/api/books/missing"));
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: "Book not found" });
  } finally {
    await app.close();
  }
});
```

Ejecuta los dos archivos juntos:

::: code-group

```sh [Deno]
deno test catalog_test.ts fixture_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts fixture_test.ts
```

```sh [Bun]
bun test catalog_test.ts fixture_test.ts
```

:::

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)
running 1 test from ./fixture_test.ts
a book of the fixture is found, another is not ... ok (10ms)

ok | 2 passed | 0 failed (53ms)
```

`overrides` reemplaza un proveedor en cualquier punto del grafo de módulos, así que la prueba no necesita un módulo solo para pruebas.

## Elegir el límite de la prueba {#select-the-test-boundary}

| Para comprobar | Usa |
| --- | --- |
| Rutas, middleware, validación, manejadores de errores, la respuesta de ruta no encontrada | `app.handler`, como arriba. Pasa por el router con el que se creó la aplicación |
| Una ruta WebSocket | `app.upgrade(request)` con una conexión que registra lo enviado: [Añadir un endpoint WebSocket](/es/web/websockets#test-a-socket-without-a-connection) |
| Un stream de eventos finito | `app.handler`, y luego lee el cuerpo como texto: [Enviar eventos del servidor](/es/web/sse#test-individual-events) |
| Plugins y hooks de Fastify | El `inject` de Fastify: [Sirve rutas de chō con Fastify](/es/adapters/fastify#test-without-a-socket) |
| Desconexiones del cliente, drenaje de conexiones, un stream de eventos abierto | Un servidor a la escucha en el puerto `0`: [Drena las peticiones HTTP antes de liberar los recursos](/es/recipes/shutdown) |

Para ver por qué una petición no llegó al método que esperabas, ejecuta la prueba con `CHO_DEBUGLOG=cho:web` en el entorno (en Deno, añade `--allow-env` a `deno test`): chō registra entonces en stderr cada ruta registrada y cada error de ruta. [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging)
