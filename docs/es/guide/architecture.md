---
description: "Cómo deciden los módulos qué dependencias puede inyectar un controlador, y qué prepara chō al arrancar y para cada petición, comando o mensaje."
---

# Módulos, dependencias y despacho

Las declaraciones de los módulos determinan qué dependencias puede usar un controlador. El inyector resuelve esas dependencias cuando construye el controlador. En el despacho, el método y la ruta HTTP, el nombre del comando o el topic del mensaje seleccionan qué método del controlador se ejecuta.

## Decidir a quién pertenece una dependencia {#decide-who-owns-a-dependency}

![Library importa CatalogModule y declara el controlador Books. CatalogModule provee y exporta Catalog. La importación pone ese token a disposición de Books para inyectarlo.](/diagrams/module-scope.svg)

`Library` importa `CatalogModule`, que exporta el token `Catalog`. Esto pone el catálogo a disposición del controlador `Books` declarado en `Library`. En un [proyecto con `@chojs/web` instalado](/es/guide/getting-started), guarda este archivo como `library.ts`.

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
class Catalog {
  titles() { return ["The Odyssey"]; }
}

@Module({ providers: [Catalog], exports: [Catalog] })
class CatalogModule {}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get("")
  list() { return this.catalog.titles(); }
}

@Module({ imports: [CatalogModule], controllers: [Books] })
export class Library {}
```

1. `@Injectable()` declara que `Catalog` no tiene dependencias en el constructor. Su método `titles()` implementa la operación del catálogo.
2. `providers: [Catalog]` es la forma abreviada de usar la clase a la vez como token y como constructor. `exports: [Catalog]` hace visible el token para los módulos que importan `CatalogModule`.
3. `dependencies: [Catalog]` indica al inyector que pase la instancia resuelta del catálogo como primer argumento del constructor de `Books`. El manejador llama a `this.catalog.titles()` sobre esa instancia.
4. `@Get("")` vincula `list` a la ruta base del controlador. Una petición a `GET /books` devuelve la lista como JSON.
5. `imports: [CatalogModule]` da a `Library` acceso al catálogo exportado. El inyector resuelve `Books` en `Library` porque ese módulo declara el controlador.

Para ver responder a la ruta, guarda este otro a su lado como `main.ts`. Crea la aplicación y pasa una petición a su manejador, sin abrir ningún puerto.

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./library.ts";

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/books"));
  console.log(response.status, await response.text());
} finally {
  await app.close();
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

Imprime `200 ["The Odyssey"]`. En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin el flag, Deno se detiene y pide el permiso.

`Library` es un módulo de funcionalidad: un módulo que declara controladores. Una segunda funcionalidad que importe `CatalogModule` puede usar la misma instancia del catálogo en el mismo inyector. Registrar la clase de nuevo en la segunda funcionalidad crea una declaración separada. Para una interfaz, un número o una conexión construida de forma asíncrona, registra un token tipado con una fábrica. [Comparte proveedores entre módulos](/es/di/modules) · [Suministrar valores con tokens y fábricas](/es/di/providers)

## Dibujar el grafo de dependencias a partir de estas clases {#draw-the-dependency-graph-from-these-classes}

Las herramientas de desarrollo leen los decoradores de `library.ts` e imprimen su grafo como código fuente de un diagrama Mermaid. Instala `@chojs/dev`:

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

Guarda esto como `graph.ts`, junto a `library.ts`:

```ts
import { toMermaid } from "@chojs/dev";
import { Library } from "./library.ts";

console.log(toMermaid(Library));
```

::: code-group

```sh [Deno]
deno run --allow-env graph.ts
```

```sh [Node.js]
npx tsx graph.ts
```

```sh [Bun]
bun run graph.ts
```

:::

```text
flowchart LR
  subgraph n0["Library"]
    n1(["Books"])
    n2[/"GET /books"/]
  end
  subgraph n3["CatalogModule"]
    n4["Catalog"]
  end
  n0 ==> n3
  n1 --> n4
  n1 --- n2
  classDef exported stroke-width:3px
  class n4 exported
```

Sigue la importación de `Library` a `CatalogModule` (`n0 ==> n3`), y luego la inyección de `Books` a `Catalog` (`n1 --> n4`). La herramienta no crea ninguna instancia ni arranca ninguna aplicación. Cambiar las declaraciones cambia el diagrama en la siguiente ejecución. [Inspecciona una aplicación](/es/advanced/inspect-application)

## Separar el trabajo de arranque del trabajo de invocación {#separate-startup-work-from-invocation-work}

En esta tabla, `App` representa el módulo raíz de cada aplicación. El `Library` de arriba es una raíz web. Una aplicación de comandos necesita una raíz con un controlador de comandos: `ChoCommand.create(Library)` lanza `No @Main or @Action methods found in the application`.

| Frontera | Qué prepara chō | Qué ocurre con cada entrada |
| --- | --- | --- |
| HTTP | `await ChoWeb.create(App)` resuelve las dependencias y compila las rutas | El router hace coincidir método y ruta, crea un contexto y ejecuta el pipeline correspondiente |
| Comando | `ChoCommand.create(App)` comprueba las declaraciones y construye el analizador | `run(argv)` selecciona una acción y resuelve sus dependencias en el primer uso. La ayuda y la versión toman un camino más corto |
| Mensaje | `await ChoMessage.create(App)` resuelve las dependencias y compila los topics. `start()` conecta el linker, el objeto que un adaptador suministra para llegar a su broker | El topic exacto selecciona un pipeline. El adaptador interpreta la finalización, una réplica o un fallo según el broker |

Un controlador puede atender entradas concurrentes. Sus dependencias pertenecen al inyector. El principal de la petición actual, los flags de un comando y las cabeceras de una entrega pertenecen a esa invocación. Los middleware y los manejadores pueden intercambiar valores derivados a través del mapa de estado del contexto. [Compartir una instancia o crear una por operación](/es/di/recipes/lifetimes)

## Dar un propietario a los recursos {#give-resources-an-owner}

Para una API HTTP y un consumidor de mensajes en un mismo proceso, crea la aplicación web y pasa su inyector a `ChoMessage.from(web.injector)`. Ahora ambos controladores pueden llamar al mismo catálogo. Dos llamadas independientes a `create` dan a cada aplicación su propio inyector. Entre procesos, el estado compartido requiere un almacén externo.

Al apagar, deja de aceptar entradas, espera a que termine el trabajo que usa el catálogo y cierra en último lugar al propietario del inyector. El inyector libera los valores liberables en orden inverso al de su creación, así que un servicio puede terminar de usar una conexión antes de que la conexión se cierre. [Comparte un almacén entre HTTP y mensajes](/es/message/with-web) · [Inicialización y liberación de dependencias](/es/di/lifecycle)
