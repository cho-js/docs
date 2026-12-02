---
description: "Qué modo de decoradores espera chō, qué necesita cada runtime para ejecutar TypeScript decorado y dónde van los lectores de argumentos y el middleware."
---

# Configurar los decoradores

Los decoradores registran las clases, los métodos y las dependencias que chō conectará al arrancar. Los tipos de TypeScript comprueban si las declaraciones encajan con el código. En tiempo de ejecución, chō usa los tokens reales pasados a los decoradores.

## Seleccionar un modo del compilador {#select-a-compiler-mode}

Para los decoradores estándar, usa TypeScript 5 o posterior y omite `experimentalDecorators`. Si un proyecto existente activa `experimentalDecorators`, chō también acepta esa convención de llamada heredada. Los proyectos de Deno, Bun y Node pueden compartir clases decoradas.

La inyección de dependencias funciona sin `emitDecoratorMetadata` y sin importar `reflect-metadata`. Una interfaz desaparece durante la compilación, así que da un token tipado a los valores con forma de interfaz.

```ts
import { Injectable, token } from "@chojs/web";

export const SHELF = token<string>("default shelf");

@Injectable([SHELF])
export class LabelPrinter {
  constructor(readonly shelf: string) {}
}
```

El decorador conecta `SHELF` con la posición cero del constructor. Un módulo todavía tiene que proveer un valor para ese token: [Suministrar valores con tokens y fábricas](/es/di/providers) completa esta impresora y la ejecuta.

## Qué necesita cada runtime {#what-each-runtime-needs}

| Runtime | Para ejecutar TypeScript decorado |
| --- | --- |
| Deno | Nada. `deno run` ejecuta directamente los decoradores de TypeScript. |
| Bun | Nada. `bun run` ejecuta directamente los decoradores de TypeScript. |
| Node.js | Una herramienta que los transforme. Ejecuta los archivos con `tsx` (`npm install --save-dev tsx`, y luego `npx tsx main.ts`), o compila la aplicación con TypeScript 5 o posterior. |
| Cloudflare Workers | Wrangler, que empaqueta el punto de entrada TypeScript. |

Los proyectos que genera `cho new` instalan `tsx` por este motivo, en todos los runtimes: ejecuta el proyecto y sus pruebas en Node.js. [Ejecuta chō en tu plataforma](/es/guide/runtimes) tiene los comandos y el `tsconfig.json` para Node.js.

## Sin decoradores de parámetros {#no-parameter-decorators}

Pon los lectores de argumentos web en el método. Su orden es el orden de los valores suministrados en el despacho. Un método también puede recibir el contexto después de esos valores. En un proyecto con `@chojs/web` instalado, guarda esto como `editions.ts`:

```ts
import { Args, ChoWeb, Controller, Get, Module, Param, Query } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"), Query("edition"))
  find(id: string, edition: string | undefined) {
    return { id, edition: edition ?? "first" };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  for (const path of ["/books/42?edition=second", "/books/42"]) {
    const response = await app.handler(new Request("http://library" + path));
    console.log(await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env editions.ts
```

```sh [Node.js]
npx tsx editions.ts
```

```sh [Bun]
bun run editions.ts
```

:::

```text
{"id":"42","edition":"second"}
{"id":"42","edition":"first"}
```

El método lee `GET /books/42?edition=second` como el par `"42"` y `"second"`. En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin el flag, Deno se detiene y pide el permiso. [Vincular los datos de la petición a los argumentos del método](/es/web/arguments) cubre los cuerpos analizados y los lectores personalizados.

## Orden y herencia {#order-and-inheritance}

Usa un único `@Middlewares(first, second)` cuando el orden de ejecución importe. Pon juntas las declaraciones de enrutamiento y de entrada en métodos de instancia públicos. Un controlador derivado puede reutilizar un método base decorado. Una sobrescritura puede conservar la ruta heredada o suministrar un nuevo decorador de ruta.

Después de refactorizar una clase base, usa `printEndpoints(app)` de `@chojs/dev` para ver el método, la ruta y el controlador efectivos. Instala el paquete con `deno add jsr:@chojs/dev`, `npx jsr add @chojs/dev` o `bunx jsr add @chojs/dev`, guarda esto como `inherit.ts` y ejecútalo como antes.

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { printEndpoints } from "@chojs/dev";

class Listing {
  @Get("")
  list() { return ["The Odyssey"]; }
}

@Controller({ route: "books" })
class Books extends Listing {}

@Controller({ route: "maps" })
class Maps extends Listing {
  @Get("all")
  override list() { return ["Ithaca"]; }
}

@Module({ controllers: [Books, Maps] })
class Library {}

const app = await ChoWeb.create(Library);
printEndpoints(app);
await app.close();
```

```text
HTTP
GET  /books     Books.list  Library
GET  /maps/all  Maps.list   Library
```

`Books` hereda la ruta de `Listing.list`. `Maps` sobrescribe el método y declara la suya. [Inspecciona una aplicación](/es/advanced/inspect-application)

## Mover un controlador entre runtimes {#move-a-controller-between-runtimes}

Mantén los decoradores y la lista explícita de dependencias del constructor en el archivo fuente compartido. Pon las API de listener o de proceso propias de cada runtime en el lanzador. Cuando el lanzador cambie de Deno a Node.js, asegúrate de que su cadena de herramientas de TypeScript sigue transformando la sintaxis de decoradores elegida.
