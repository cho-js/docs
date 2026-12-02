---
description: "Registra un servicio en un módulo, inyéctalo en un controlador, ejecuta el resultado y lee el error que chō muestra cuando el cableado es incorrecto."
---

# Inyectar un servicio en un controlador

La inyección de dependencias permite que un controlador declare lo que necesita en su constructor. En este ejemplo, el módulo registra un proveedor para `Catalog`. El inyector, el objeto que crea las instancias de la aplicación, construye un catálogo y se lo pasa a `Books`. En cada petición HTTP que coincide, `Books.find` busca en el catálogo el ID solicitado.

Las páginas de esta sección usan `@chojs/web`. En un [proyecto con ese paquete instalado](/es/guide/getting-started), guarda este archivo como `app.ts`.

```ts
import { Args, ChoWeb, Controller, Get, Injectable, Module, Param } from "@chojs/web";

@Injectable()
class Catalog {
  readonly titles = new Map([["42", "The Odyssey"]]);
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const title = this.catalog.titles.get(id);
    return title === undefined
      ? new Response("Unknown book", { status: 404 })
      : { id, title };
  }
}

@Module({ providers: [Catalog], controllers: [Books] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

Guarda este otro a su lado como `check.ts`. Crea la aplicación y pasa dos peticiones a su manejador, sin abrir ningún puerto.

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  for (const id of ["42", "99"]) {
    const response = await app.handler(new Request("http://library/books/" + id));
    console.log(response.status, await response.text());
  }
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
404 Unknown book
```

En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`, cuando crea el inyector. Sin el flag, Deno se detiene y pide el permiso. Las demás páginas de esta sección ejecutan sus archivos con los mismos tres comandos.

## Seguir la dependencia {#trace-the-dependency}

- `providers: [Catalog]` registra la clase bajo el token `Catalog`. [`@Injectable()`](/api/core#symbol-Injectable) declara que el constructor no recibe dependencias.
- `dependencies: [Catalog]` indica a chō qué token resolver para el primer argumento del constructor. El compilador comprueba el constructor contra esa lista.
- `controllers: [Books]` registra el punto de entrada HTTP. Al crear `Books`, chō busca `Catalog` en el módulo que declara `Books`.

Dentro de un mismo inyector, los consumidores del mismo registro de clase reciben la misma instancia. El catálogo puede guardar títulos compartidos entre peticiones. Mantén los datos propios de una petición en [el contexto de la petición](/es/web/context).

## Leer un error de cableado {#read-a-wiring-error}

chō comprueba todas las declaraciones cuando se crea la aplicación, antes de que exista ninguna instancia. Para ver qué aspecto tiene un error, quita el proveedor del módulo en `app.ts`:

```ts
@Module({ controllers: [Books] })
export class Library {}
```

Ejecuta `check.ts` de nuevo. Ahora `createApp()` se rechaza, y el runtime informa del error no capturado. En Deno la primera línea es:

```text
error: Uncaught (in promise) ChoError: Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.
```

Node.js y Bun imprimen el mismo mensaje de `ChoError`, seguido de una traza de pila. Lee el mensaje de izquierda a derecha:

| Parte | Significado |
| --- | --- |
| `Cannot resolve Catalog` | El token que nadie provee. Un token creado con `token("branch")` aparece aquí como `InjectionToken(branch)`. |
| `(argument #0) of Books` | El consumidor y la posición en su lista de dependencias. Las posiciones se cuentan desde cero. |
| `in module Library` | El módulo que declara al consumidor. chō busca el token en este módulo y en las exportaciones de sus importaciones, en ningún otro sitio. |
| `Provide it there or import a module that exports it.` | Las dos soluciones: añade `Catalog` a los `providers` de `Library`, o importa un módulo que lo incluya en `exports`. |

Toda dependencia es obligatoria, así que una que falte siempre detiene la aplicación al arrancar. Estos son los errores de cableado con los que una aplicación nueva se encuentra primero. Los mensajes son los que chō imprime para el ejemplo del catálogo:

| Error | Código | Mensaje |
| --- | --- | --- |
| Una dependencia que nadie provee | `CHO_CORE_UNRESOLVED_DEPENDENCY` | `Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.` |
| Una clase en `providers` sin `@Injectable` | `CHO_CORE_NOT_INJECTABLE` | `Class Catalog is not injectable. Did you forget @Injectable?` |
| Un controlador incluido en `providers` | `CHO_CORE_MISPLACED_PROVIDER` | `Class Books is a controller: declare it in "controllers", not in "providers".` |
| Un token incluido dos veces en un módulo | `CHO_CORE_DUPLICATE_TOKEN` | `Catalog is declared more than once in module Library (as a provider and as a provider). Declare each token once.` |
| Dos proveedores que se necesitan mutuamente | `CHO_CORE_CIRCULAR_DEPENDENCY` | `Circular dependency detected in module Library: Catalog → InjectionToken(loans) → Loans → Catalog` |

Todo error que chō lanza es un `ChoError` con un `code` estable. El mensaje es para personas y su redacción puede cambiar en una versión, así que el código que reacciona a un error comprueba el código con `isChoError`:

```ts
import { isChoError } from "@chojs/web";
import { createApp } from "./app.ts";

try {
  await createApp();
} catch (error) {
  if (isChoError(error, "CHO_CORE_UNRESOLVED_DEPENDENCY")) {
    console.error("Wiring:", error.message);
  } else {
    throw error;
  }
}
```

Con el proveedor todavía quitado, esto imprime `Wiring:` seguido del mensaje anterior. Restaura `providers: [Catalog]` antes de continuar. [Diagnosticar un fallo de la aplicación](/es/reference/errors) enumera los códigos por paquete.

## Elegir el siguiente paso {#choose-the-next-step}

| Requisito | Mecanismo |
| --- | --- |
| Inyectar una cadena, una interfaz o un cliente construido de forma asíncrona | [Suministrar valores con tokens y fábricas](/es/di/providers) |
| Suministrar un valor fijo, seleccionar una implementación o dar un alias a un servicio existente | [Suministrar un valor, una clase, un alias o una fábrica](/es/di/recipes/bindings) |
| Crear un objeto nuevo por operación o compartirlo dentro de una petición | [Compartir una instancia o crear una por operación](/es/di/recipes/lifetimes) |
| Usar un catálogo en varios módulos | [Comparte proveedores entre módulos](/es/di/modules) |
| Liberar un cliente o reemplazarlo durante una prueba | [Inicialización y liberación de dependencias](/es/di/lifecycle) |
| Compartir instancias entre manejadores HTTP y de mensajes | [Comparte un almacén entre HTTP y mensajes](/es/message/with-web) |
