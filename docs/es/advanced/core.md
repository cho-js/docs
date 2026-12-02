---
description: "Usa el inyector de chō sin un despachador HTTP, de CLI o de mensajes, para autores de runners y extensiones."
---

# Usa el inyector directamente

::: warning Para autores de runners y extensiones
Esta página es para quien construye un nuevo tipo de punto de entrada o una extensión sobre el grafo de dependencias de chō. Una aplicación no la necesita: `@chojs/web`, `@chojs/command` y `@chojs/message` exportan todos los decoradores y ayudantes de proveedores que usa una aplicación. `@chojs/core` es interno. Su API, y sobre todo sus funciones en `snake_case`, pueden cambiar en cualquier versión, sin una versión mayor. Fija la versión contra la que construyes y revisa tu extensión al actualizar.
:::

Usa `@chojs/core` cuando un runner necesita el grafo de dependencias de chō sin un despachador HTTP, de CLI o de mensajes.

## Resuelve un servicio {#resolve-a-service}

Instala `@chojs/core`.

::: code-group

```sh [Deno]
deno add jsr:@chojs/core
```

```sh [Node.js]
npx jsr add @chojs/core
```

```sh [Bun]
bunx jsr add @chojs/core
```

:::

Guarda este archivo como `main.ts`.

```ts
import { Injectable, Injector, Module, provider, token } from "@chojs/core";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Stamp {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Stamp],
})
class Library {}

const injector = new Injector(Library);
try {
  const stamp = await injector.resolve(Stamp);
  console.log(stamp.branch); // central
} finally {
  await injector.dispose();
}
```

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

Imprime `central`. En Deno, `--allow-env` permite al inyector leer `CHO_DEBUG` y `CHO_DEBUGLOG` sin una solicitud de permiso.

El constructor valida las declaraciones y las aristas de dependencia de forma síncrona. `resolve(token, owner?)` inicializa las dependencias necesarias. El propietario es, por defecto, el módulo raíz. Llama a `await injector.init()` para inicializar el grafo de forma anticipada. La liberación libera los valores en orden inverso al de su creación.

## Inspecciona o amplía el grafo {#inspect-or-extend-the-graph}

| Punto de entrada | Uso |
| --- | --- |
| [`@chojs/core`](/api/core) | `Injector`, decoradores, ayudantes de proveedores y de tokens |
| [`@chojs/core/di`](/api/core-di) | Tipos del grafo, normalización de decoradores, registros de metadatos y ayudantes para manejadores inyectables |
| [`@chojs/core/utils`](/api/core-utils) | Composición de middleware, detección del runtime, acceso al entorno y registro de depuración |
| [`@chojs/core/utils/test_utils`](/api/core-utils-test_utils) | Ayudantes para ejercitar las convenciones de llamada de los decoradores y capturar la salida de la consola |

`injector.meta` describe las declaraciones e `injector.graph` describe sus enlaces resueltos. `injector.modules()` entrega los módulos importados antes que los que los importan. `injector.controllers()` enumera los controladores en el ámbito que los declara. Usa `node.owner` al resolver un controlador obtenido de ese iterador.

## Resuelve en el ámbito de un módulo {#resolve-in-the-scope-of-a-module}

`resolve(token, owner)` busca el token en el ámbito de `owner`: lo que ese módulo provee y lo que exportan sus importaciones. Guarda este archivo como `scope.ts` y ejecútalo como `main.ts`. `Accounts` provee `Ledger` y no lo exporta, así que el módulo raíz no puede verlo.

```ts
import { Injectable, Injector, isChoError, Module } from "@chojs/core";

@Injectable()
class Ledger {}

@Module({ providers: [Ledger] })
class Accounts {}

@Module({ imports: [Accounts] })
class Library {}

const injector = new Injector(Library);
try {
  const ledger = await injector.resolve(Ledger, Accounts);
  console.log(ledger instanceof Ledger);
  await injector.resolve(Ledger);
} catch (error) {
  if (!isChoError(error, "CHO_CORE_NOT_VISIBLE")) throw error;
  console.log(error.message);
} finally {
  await injector.dispose();
}
```

```text
true
Ledger is not visible in module Library
```

Añade `exports: [Ledger]` a `Accounts` y el segundo `resolve` tiene éxito. Un despachador propio resuelve un controlador en el ámbito que lo declara con `injector.resolve(controller.token, controller.owner)`. [`CHO_CORE_NOT_VISIBLE`](/es/reference/error-codes#CHO_CORE_NOT_VISIBLE)

## Mira qué módulo es dueño de un proveedor {#see-which-module-owns-a-provider}

Las herramientas de desarrollo leen las mismas declaraciones sin crear nada. Instala `@chojs/dev` igual que `@chojs/core`, añade la importación al principio de `main.ts` y añade las otras dos líneas al final.

```ts
import { inspect, toMermaid } from "@chojs/dev";

const graph = inspect(Library);
console.log(toMermaid(graph));
```

Después de `central`, la ejecución imprime el grafo como código fuente de Mermaid:

```text
flowchart LR
  subgraph n0["Library"]
    n1["InjectionToken(branch)"]
    n2["Stamp"]
  end
  n2 --> n1
```

`inspect(Library)` lee las declaraciones de proveedores y las aristas de dependencia sin ejecutar la factoría de `BRANCH`. La flecha va de `Stamp` al token de la sucursal que inyecta, dentro de `Library`. [Inspecciona una aplicación](/es/advanced/inspect-application) · [`ModuleScope`](/api/core#symbol-ModuleScope)

## Compón middleware {#compose-middleware}

`compose(middlewares, endpoint)` construye una cadena que termina sin resultado, como en un consumidor de mensajes. La sobrecarga que acepta un descriptor de resultado comprueba además qué valores puede devolver un middleware en lugar del resultado descendente. HTTP lo usa para las respuestas y la CLI para los códigos de salida. Una segunda llamada a `next()` desde el mismo middleware se rechaza.

Un runner de trabajos puede usar un resultado numérico para distinguir un trabajo completado de uno omitido. Dale a `compose` el tipo del contexto, el endpoint y un predicado que reconozca los resultados válidos. Guarda este archivo como `skip.ts` y ejecútalo como `main.ts`. Un trabajo deshabilitado termina con el estado 2 antes de que se ejecute el endpoint, así que el archivo imprime `2`.

```ts
import { compose, type MiddlewareFn, type ResultKind } from "@chojs/core/utils";

type Job = { name: string; enabled: boolean };
const exitStatus: ResultKind<number> = {
  is: (value): value is number => typeof value === "number" && Number.isInteger(value),
  noun: "exit status",
  name: "an exit status",
};
const skipDisabled: MiddlewareFn<Job, number> = (job, next) =>
  job.enabled ? next() : 2;

const run = compose([skipDisabled], async (job: Job) => {
  console.log(job.name);
  return 0;
}, exitStatus);

console.log(await run({ name: "inventory", enabled: false })); // 2
```

Para una entrega que solo tiene éxito o lanza un error, omite el descriptor de resultado y usa la sobrecarga void. Un middleware puede entonces terminar la entrega retornando antes de llamar a `next`. Llama a `next` una vez por invocación. [`compose`](/api/core-utils#symbol-compose)

Para un ejemplo funcional de descubrimiento de métodos a medida, consulta [Construye un runner para métodos decorados](/es/advanced/cho-module).
