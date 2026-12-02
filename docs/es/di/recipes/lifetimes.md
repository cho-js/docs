---
description: "Recetas para un servicio compartido, un objeto nuevo en cada llamada y un objeto por petición HTTP, con una comprobación que corre en tres runtimes."
---

# Compartir una instancia o crear una por operación

Cada inyector guarda en caché un valor por declaración de proveedor. Para compartir un objeto, registra su clase o una fábrica que devuelva el objeto. Para crear un objeto por operación, registra una fábrica que devuelva una función de creación.

| Tiempo de vida deseado | Qué registrar | Dónde se crea el objeto |
| --- | --- | --- |
| Servicio compartido (singleton) | La clase del servicio o una fábrica que devuelva su instancia | Una vez, cuando chō resuelve la declaración |
| Nuevo bajo demanda (transient) | Una función que construye el objeto | Cada vez que el consumidor llama a la función inyectada |
| Compartido dentro de una petición HTTP | El mismo creador más un middleware de ruta | Una vez en el middleware, para la petición que coincide |

## Compartir un servicio entre funcionalidades {#share-one-service-across-features}

Registra el servicio en un único módulo propietario, exporta su token e importa ese módulo donde haga falta. Los consumidores comparten la instancia en caché de la declaración propietaria. Declarar la clase de nuevo en un segundo módulo crea otra instancia. [Comparte proveedores entre módulos](/es/di/modules) muestra el registro completo.

## Crear un objeto nuevo bajo demanda {#create-a-fresh-object-on-demand}

El token `NEW_SLIP` identifica una función que crea un resguardo de préstamo. Un consumidor recibe la función una vez y la llama al comienzo de cada transacción.

<<< @/examples/di/slips.ts#creator

La función exterior se ejecuta una vez para la declaración del proveedor. La función interior se ejecuta cada vez que un consumidor llama a `newSlip()`. Dos llamadas producen dos resguardos distintos, incluso en la misma petición. Para los objetos que poseen recursos, quien llama también debe ocuparse de la limpieza. chō hace seguimiento del resultado del proveedor, que aquí es la función creadora.

## Compartir el objeto durante una petición HTTP {#share-the-object-for-one-http-request}

Llama al creador en un middleware y guarda el resguardo en `ctx.state`. El controlador lee ese mismo resguardo. El cuerpo y la cabecera `X-Slip-Id` coincidirán, también cuando las peticiones se solapen.

<<< @/examples/di/slips.ts#request

Registra `slipProvider` y `OpenSlip` en `providers` y `Checkout` en `controllers`. El `Symbol` identifica la entrada en el mapa de estado de la petición. `NEW_SLIP` es el token de DI del creador compartido. Para un consumidor de mensajes, aplica el mismo patrón al contexto de la entrega para compartir un valor durante una entrega. [Leer y manejar una entrega](/es/message/handlers)

::: details app.ts completo
<<< @/examples/di/slips.ts
:::

Para probarlo, guarda el ejemplo completo como `app.ts` en un [proyecto con `@chojs/web` instalado](/es/guide/getting-started). Guarda lo siguiente a su lado como `check.ts`.

```ts
import assert from "node:assert/strict";
import { createApp } from "./app.ts";

const app = await createApp();
try {
  async function readSlip() {
    const response = await app.handler(new Request("http://library.test/slip"));
    assert.equal(response.status, 200);
    const { id } = await response.json();
    assert.equal(id, response.headers.get("X-Slip-Id"));
    return id;
  }
  const [first, second] = await Promise.all([readSlip(), readSlip()]);
  assert.notEqual(first, second);
  console.log("two requests, two slips");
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

Imprime `two requests, two slips`. Las aserciones no imprimen nada cuando pasan. Si una falla, la ejecución termina con un `AssertionError` antes de esa línea. En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin el flag, Deno se detiene y pide el permiso.

Las dos peticiones se solapan, y cada respuesta lleva el ID de su propio resguardo tanto en el cuerpo como en la cabecera. El middleware creó un resguardo por petición, y el controlador leyó ese mismo resguardo del estado de la petición.
