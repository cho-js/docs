---
description: "Amplía el inicio rápido con un almacén inyectado, una ruta POST validada y una cabecera Location, y comprueba cada respuesta con curl."
---

# Construir un catálogo de libros con escritura

Amplía la aplicación de [Sirve un libro como JSON](/es/web/quick-start) para que un cliente pueda crear un libro, seguir su `Location` y recuperar el registro guardado. Añades `catalog.ts`, sustituyes `app.ts` y conservas `main.ts`. Este ejemplo mantiene su estado en memoria mientras dura una aplicación.

## 1. Dar un propietario al almacén {#_1-give-the-store-an-owner}

Crea `catalog.ts` junto a `main.ts`. El almacén asigna los identificadores y es el propietario de los registros. Se puede probar con independencia de HTTP.

<<< @/examples/catalog/catalog.ts

## 2. Registrar el almacén y las rutas {#_2-register-the-store-and-routes}

Sustituye `app.ts` por lo siguiente; `main.ts` queda como está. Los dos métodos usan la misma instancia inyectada de `Catalog`. El manejador de POST recibe el título sin espacios sobrantes solo después de que el validador termine bien. Su declaración [`@Doc`](/api/web#symbol-Doc) registra la respuesta `201` para las herramientas que leen la descripción de la API.

<<< @/examples/catalog/app.ts

1. `dependencies: [Catalog]` indica al inyector que pase al constructor del controlador el almacén registrado en `Library`. Así, un POST y un GET posterior pueden encontrar el mismo identificador generado.
2. `Body("title", bookTitle)` elige el campo. `validate()` llama a `bookTitle.parse` y pasa a `create` el string sin espacios sobrantes. Una entrada no válida se detiene antes de que el mapa cambie.
3. `this.catalog.add(title)` crea el registro. `Response.json` fija el estado real y la cabecera `Location`. `@Doc` describe esa respuesta para OpenAPI.
4. `Param("id")` lee el identificador en el GET. La alternativa de `??` aporta un 404 solo cuando la búsqueda no encuentra ningún registro.

## 3. Crear y recuperar un registro {#_3-create-and-retrieve-a-record}

Arranca el servidor con el `main.ts` del inicio rápido, sin cambios:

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

En otra terminal, crea un libro:

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" The Odyssey "}'
HTTP/1.1 201 Created
location: /api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
Content-Type: application/json

{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

La salida es la de Deno, sin sus líneas `date` y `content-length`; los demás runtimes escriben el mismo estado, la misma `Location` y el mismo cuerpo. Tu identificador es distinto: el almacén genera uno para cada libro. El título llega sin espacios sobrantes. Copia el path de la cabecera `Location` y pídelo al mismo servidor:

```console
$ curl http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
{"id":"be6f4b07-2b7a-4768-aad5-11ae527c80f6","title":"The Odyssey"}
```

## 4. Comprobar dos fallos distintos {#_4-check-two-distinct-failures}

El middleware de validación rechaza un título hecho de espacios, antes de que `create` se ejecute:

```console
$ curl -i http://127.0.0.1:3000/api/books \
    -H 'Content-Type: application/json' \
    -d '{"title":" "}'
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":"Invalid request","source":"body","key":"title","issues":[{"message":"Supply a non-empty title"}]}
```

Un identificador desconocido coincide con la ruta, y responde el controlador:

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

| Envía | Respuesta esperada | Qué componente respondió |
| --- | --- | --- |
| `POST /api/books` con `{"title":" "}` | `400` con `key: "title"` | El middleware de validación |
| `GET /api/books/missing` | `404` con `{"error":"Book not found"}` | El controlador, después de que la ruta coincidiera |

## Pruébalo: reinicia el proceso {#try-it-restart-the-process}

Detén el servidor con Ctrl+C, arráncalo de nuevo y pide el path que copiaste en el paso 3:

```console
$ curl -i http://127.0.0.1:3000/api/books/be6f4b07-2b7a-4768-aad5-11ae527c80f6
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

El proceso nuevo tiene un `Catalog` nuevo con un mapa vacío. Para añadir almacenamiento duradero, registra un almacén respaldado por una base de datos bajo el token `Catalog` e implementa la [liberación](/es/di/lifecycle) en el objeto que es propietario de la conexión.

## Siguientes pasos {#next}

- [Probar una aplicación HTTP en memoria](/es/web/testing) comprueba esta escritura y esta lectura sin un puerto.
- [Publica un documento OpenAPI](/es/web/openapi) sirve una página donde los clientes exploran estas dos operaciones.
