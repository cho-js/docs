---
description: "Lista los endpoints de una aplicación chō y dibuja sus módulos y dependencias con @chojs/dev, sin arrancarla."
---

# Inspecciona una aplicación

`@chojs/dev` lista los manejadores que expone una aplicación y muestra cómo están conectados sus módulos y dependencias. Dale el módulo raíz: lee los metadatos de los decoradores sin arrancar la aplicación ni llamar a la factoría de ningún proveedor.

Los ejemplos de esta página importan `Library` y `createApp` del `app.ts` de [Construir un catálogo de libros con escritura](/es/web/example). El `app.ts` de [Sirve un libro como JSON](/es/web/quick-start) exporta los mismos dos nombres y también sirve, con una ruta y sin proveedores. Guarda cada ejemplo junto a `app.ts`.

## Instala las herramientas de desarrollo {#install-the-development-tools}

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

## Lista los endpoints {#list-the-endpoints}

Guarda este archivo como `inspect.ts`.

```ts
import { endpoints, printEndpoints } from "@chojs/dev";
import { createApp, Library } from "./app.ts";

printEndpoints(Library);

const app = await createApp();
try {
  printEndpoints(app, { types: ["http"] });
  for (const endpoint of endpoints(app)) {
    console.log(endpoint.type, endpoint.method, endpoint.path, endpoint.handler);
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
HTTP
POST  /books      Books.create  Library  middleware
GET   /books/:id  Books.find    Library  middleware
HTTP
POST  /api/books      Books.create  Library  middleware
GET   /api/books/:id  Books.find    Library  middleware
http POST /api/books create
http GET /api/books/:id find
```

Cada línea tiene lo que se alcanza, el método que lo maneja, su módulo y los nombres de los middleware que se ejecutan para él. Aquí `middleware` es el nombre de la función que devuelve `validate()`.

La primera tabla se lee solo del módulo raíz, así que no se crea nada. La segunda se lee de la aplicación, que añade lo que solo ella sabe: el prefijo `api` y, en una aplicación web, las rutas ya añadidas con `app.mount`. Se le puede dar una aplicación web o de mensajes. Para una aplicación de línea de comandos, dale el módulo raíz.

| Función | Da |
| --- | --- |
| `printEndpoints(target, options?)` | La tabla, escrita con `console.log` |
| `formatEndpoints(target, options?)` | La tabla, como cadena |
| `endpoints(target)` | Los endpoints como registros de tipo `ChoDevEndpoint` |

La única opción es `types`: los tipos de endpoint que se muestran, entre `"http"`, `"sse"`, `"ws"`, `"message"` y `"command"`.

## Sigue una dependencia {#trace-a-dependency}

Guarda este archivo como `graph.ts` y ejecútalo como `inspect.ts`.

```ts
import { filterGraph, inspect, toMermaid } from "@chojs/dev";
import { Library } from "./app.ts";

const graph = inspect(Library);
if (graph.error) console.error(graph.error.code, graph.error.message);

for (const edge of graph.edges) {
  console.log(edge.kind + ": " + edge.from + " -> " + edge.to);
}

const controller = graph.nodes.find((node) => node.kind === "controller");
if (controller) {
  const nearby = filterGraph(graph, { around: controller.id, depth: 1 });
  console.log(toMermaid(nearby));
}
```

```text
injects: Library/Books -> Library/Catalog
flowchart LR
  subgraph n0["Library"]
    n1["Catalog"]
    n2(["Books"])
    n3[/"POST /books"/]
    n4[/"GET /books/:id"/]
  end
  n2 --> n1
  n2 --- n3
  n2 --- n4
```

La primera línea es la única dependencia del catálogo: el controlador `Books` inyecta el proveedor `Catalog`, ambos declarados en `Library`. El resto es código fuente de Mermaid para el controlador y lo que está a un paso de él. Pégalo en un archivo Markdown en GitHub, o en cualquier visor de Mermaid, para ver el dibujo.

`inspect` recibe un `ChoDevTarget` (un módulo raíz, un inyector, una aplicación web o de mensajes, o un grafo existente) y devuelve un `ChoDevGraph` serializable. El grafo contiene el ID de la raíz, los nodos, las aristas y un diagnóstico opcional en `error`. Una dependencia ausente o ambigua deja un grafo parcial con un diagnóstico: busca un nodo de tipo `missing` y sigue sus aristas entrantes para ver quién la pidió. Unos metadatos de módulo no válidos, incluidas las importaciones circulares, lanzan un error antes de que haya un grafo disponible.

`filterGraph` recibe un `ChoDevFilter`. Combina `kinds` con un `search`, que no distingue mayúsculas de minúsculas, para un nombre, una ruta, un topic o un comando. Para una vecindad, da el ID de un nodo en `around`. El `depth` por defecto es un paso. Un endpoint que coincide conserva su controlador y su módulo como contexto. `toMermaid` y `toDot` aceptan el mismo filtro y devuelven el código fuente del diagrama para Mermaid o Graphviz.

| Tipo del modelo | Qué leer |
| --- | --- |
| `ChoDevNode`, `ChoDevNodeKind` | Acota por `kind`. Cada nodo tiene un ID, un nombre para mostrar y un módulo propietario |
| `ChoDevModule`, `ChoDevController` | Los nombres de los middleware y el manejador de errores asignado. Un módulo dice también si es la raíz |
| `ChoDevProvider`, `ChoDevMissing` | Un token declarado, o una dependencia que el grafo no pudo resolver |
| `ChoDevEndpoint`, `ChoDevSocketEvent` | El manejador y su ruta, topic o comando. Un endpoint de socket lista también los eventos que maneja |
| `ChoDevEdge` | `from` y `to` de una relación `imports`, `exports` o `injects` |
| `ChoDevInjector`, `ChoDevApplication` | Interfaces estructurales para inspeccionar un inyector o una aplicación existentes |
| `ChoDevErrorCode` | Los [códigos del paquete](/es/reference/error-codes#chojs-dev): un objetivo no válido, una opción no válida, un ID de nodo desconocido |

## Abre el grafo en un navegador {#open-the-graph-in-a-browser}

`devRoutes` monta una página interactiva en una aplicación web. Guarda este archivo como `dev.ts`. Es un segundo lanzador, junto a `main.ts`, para usar en tu máquina.

```ts
import { devRoutes } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
devRoutes(app, { title: "Library application" });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-env --allow-net dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

Imprime `Graph on http://127.0.0.1:3000/__cho`. Abre esa dirección para ver el diagrama, o `/__cho/graph.json` para el grafo como JSON. La página carga sus bibliotecas de dibujo desde una CDN, así que el navegador necesita la red. Detén el servidor con Ctrl+C.

::: warning No la montes en producción
La página muestra los módulos, los proveedores y las rutas de la aplicación a cualquiera que pueda alcanzar la ruta. Mantén `devRoutes` en un lanzador de desarrollo, o protege sus dos rutas con un middleware de autenticación en la opción `middlewares`. Cuando se monta sin `middlewares` y `NODE_ENV` es `production`, `devRoutes` escribe una advertencia en `console.error` y monta las rutas de todos modos.
:::

Las dos rutas quedan fuera del prefijo global de la aplicación: aquí `/__cho`, no `/api/__cho`. Define `route` para cambiar su base común. Ningún middleware de un módulo o de un controlador se ejecuta para ellas. Solo tienen los `middlewares` de las opciones. El grafo se lee una vez, cuando se llama a `devRoutes`: lista las rutas montadas antes de la llamada, así que llama primero a `openApi` si sus rutas deben aparecer.

Para un informe independiente, guarda la cadena HTML que devuelve `graphPage(Library, { title: "Library" })`. La página incrusta el grafo y carga las bibliotecas del visor desde una CDN. Para alojarlas tú mismo, define `assets` en `GraphPageOptions` o `DevRoutesOptions` con un directorio que contenga `cytoscape.min.js`, `elk.bundled.js` y `cytoscape-elk.js`. El `PAGE_VERSIONS` exportado lista las versiones que usa el visor.
