---
description: "Construye un nuevo tipo de punto de entrada sobre chō, un trabajo con nombre, con un decorador de método y un runner sobre el inyector."
---

# Construye un runner para métodos decorados

::: warning Para autores de runners y extensiones
Esta página es para quien añade un nuevo tipo de punto de entrada a chō. Una aplicación no la necesita. Usa `@chojs/core`, que es interno: su API, y sobre todo sus funciones en `snake_case`, pueden cambiar en cualquier versión, sin una versión mayor. Fija la versión contra la que construyes y revisa tu extensión al actualizar.
:::

Un adaptador de transporte consume rutas que chō ya entiende. Un paquete que introduce un nuevo tipo de punto de entrada también tiene que describir y descubrir los métodos por sí mismo. Este ejemplo implementa un trabajo con nombre que se ejecuta bajo demanda.

## Declara un trabajo {#declare-a-job}

Instala `@chojs/core` como en [Usa el inyector directamente](/es/advanced/core#resolve-a-service). Guarda el decorador como `job.ts`.

<<< @/examples/jobs/job.ts

`@Job("refresh")` llama a [`decorated_method`](/api/core-di#symbol-decorated_method) para normalizar los argumentos de los decoradores estándar y heredados. Escribe un símbolo propio del paquete en los metadatos del método.

## Descubre y ejecuta los trabajos {#discover-and-run-the-jobs}

Guarda el runner a su lado como `main.ts`.

<<< @/examples/jobs/main.ts

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```text
Jobs: refresh, reindex
Catalog refreshed
```

1. `injector.controllers()` entrega cada controlador con el módulo que lo declara. El runner lee solo los métodos que llevan el símbolo del trabajo y rechaza los nombres públicos duplicados.
2. La lista de nombres se imprime antes de crear ningún controlador. Así, listar los trabajos no depende de los recursos que un trabajo necesita.
3. Llamar a la función registrada resuelve el controlador en `node.owner` e invoca el método sobre la instancia, conservando `this`.
4. `finally` libera el inyector tanto si hay éxito como si hay fallo.

## Pruébalo {#try-it}

Cambia `@Job("reindex")` por `@Job("refresh")` y ejecuta `main.ts` otra vez. El descubrimiento falla antes de que se ejecute ningún trabajo: el proceso termina con el error no capturado `Error: Duplicate job: refresh`, y no imprime ni la lista ni `Catalog refreshed`.

## Amplía el contrato {#extend-the-contract}

Para admitir middleware, decide qué devuelve la llamada descendente. Reúne los middleware del módulo que declara, del controlador y del método, en ese orden. Usa [`resolve_handle`](/api/core-di#symbol-resolve_handle) para las clases de middleware inyectables y [`compose`](/api/core-utils#symbol-compose) de `@chojs/core/utils` para el despacho. Define si los errores se propagan, se traducen o se consideran resueltos. Publica esta semántica junto con tu decorador y tus tipos de contexto.

Prueba la extensión con decoradores estándar y heredados, métodos heredados, nombres duplicados y un trabajo asíncrono que falla.

## Ejercita las dos convenciones de decoradores {#exercise-both-decorator-conventions}

Los ayudantes de prueba del núcleo pueden aplicar `Job` a un método ordinario en las dos formas de llamada admitidas. Usa un método o una clase nuevos para cada caso, de modo que los metadatos de un caso no puedan satisfacer al otro. Guarda este archivo como `conventions.ts` junto a `job.ts` y ejecútalo como `main.ts`.

```ts
import { read_method_metadata } from "@chojs/core/di";
import { legacy, tc39, tc39_record } from "@chojs/core/utils/test_utils";
import { Job } from "./job.ts";

class OlderJobs { refresh() {} }
legacy(Job("refresh"), OlderJobs, "refresh");
console.log(read_method_metadata(OlderJobs, "refresh"));

class StandardJobs { refresh() {} }
const method = StandardJobs.prototype.refresh;
tc39(Job("refresh"), method, "refresh");
console.log(tc39_record(method, "refresh"));
```

Los dos registros llevan el símbolo del trabajo y el nombre `refresh`. En Deno la salida es:

```text
{ Symbol(library.jobs.name): "refresh" }
{ Symbol(library.jobs.name): "refresh" }
```

Node.js y Bun imprimen los mismos dos registros en su propio formato.

## Captura la salida de una ejecución {#capture-the-output-of-a-run}

Para una extensión de CLI, captura juntos la salida pública y el resultado numérico. Guarda este archivo como `capture.ts` y ejecútalo de la misma manera. Imprime el resultado `0` y el array de las líneas registradas, `Catalog refreshed`.

```ts
import { capture } from "@chojs/core/utils/test_utils";

const { result, output } = await capture(async () => {
  console.log("Catalog refreshed");
  return 0;
});
console.log(result, output.log); // 0, ["Catalog refreshed"]
```

[`@chojs/core/utils/test_utils`](/api/core-utils-test_utils)
