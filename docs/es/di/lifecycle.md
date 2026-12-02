---
description: "Cuándo crea valores el inyector, cómo los libera en orden inverso al cerrar y cómo una prueba reemplaza un proveedor con overrides."
---

# Inicialización y liberación de dependencias

El inyector guarda en caché un resultado por cada declaración de proveedor. Las búsquedas concurrentes comparten la misma inicialización. El inyector resuelve las dependencias declaradas antes de llamar a una factory o a un constructor. También guarda en caché los fallos de inicialización. Para reintentar la inicialización después de un fallo, crea una aplicación nueva.

| Punto de entrada | Cuándo comprueba chō el grafo | Cuándo construye valores el inyector |
| --- | --- | --- |
| `await ChoWeb.create(App)` | Durante la creación | Durante la inicialización, antes de servir |
| `ChoCommand.create(App)` | Durante la creación | Bajo demanda, para el comando seleccionado |
| `await ChoMessage.create(App)` | Durante la creación | Durante la inicialización, antes de conectar un broker |
| `await ChoMessage.from(injector)` | Usa el grafo suministrado | Usa el inyector existente y sus instancias |

## Da a los recursos un método de liberación {#give-resources-a-disposer}

Un valor participa en el cierre si implementa uno de los métodos estándar de liberación, `[Symbol.asyncDispose]()` o `[Symbol.dispose]()`. No hay ninguna interfaz de chō que implementar ni nada que registrar. Cuando la aplicación se cierra, el inyector llama al método en cada valor que creó y que lo tiene. El caso habitual es una clase inyectable:

```ts
import { Injectable } from "@chojs/web";

@Injectable()
export class Pool {
  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}
```

Usa el método asíncrono para la limpieza que debe terminar antes del cierre. chō prefiere el método asíncrono cuando un valor implementa los dos.

Lo que devuelve una factory se libera de la misma forma. Aquí la factory devuelve la promesa de un archivo abierto de `node:fs/promises`, que ofrecen Deno, Node.js y Bun. Un consumidor de `AUDIT` recibe el descriptor del archivo. Cuando el inyector se cierra, llama al `[Symbol.asyncDispose]()` del propio descriptor, que cierra el archivo.

```ts
import { type FileHandle, open } from "node:fs/promises";
import { provider, token } from "@chojs/web";

const AUDIT = token<FileHandle>("audit file");
const auditProvider = provider({
  provide: AUDIT,
  factory: () => open("audit.log", "a"),
});
```

Registra `auditProvider` en el módulo propietario. En Deno, da al proceso acceso al archivo con `--allow-read` y `--allow-write`.

## Cierra en el orden de las dependencias {#close-in-dependency-order}

Detén la fuente externa de trabajo, deja que terminen las operaciones activas y después libera el inyector. chō libera los valores en orden inverso al de su creación y libera un objeto compartido una sola vez. Si una liberación falla, continúa con los valores restantes e informa de los fallos en un `AggregateError`. Busca `CHO_CORE_DISPOSE_FAILED` en cada entrada de `error.errors`. Su `cause` identifica lo que lanzó el método de liberación. [Diagnosticar un fallo de la aplicación](/es/reference/errors) Consulta [Drena las peticiones HTTP antes de liberar los recursos](/es/recipes/shutdown) y [Comparte un almacén entre HTTP y mensajes](/es/message/with-web).

Para observar el orden, da a un servicio una dependencia y, a cada uno, un método de liberación. En un [proyecto con `@chojs/web` instalado](/es/guide/getting-started), guarda este archivo como `app.ts`.

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
export class Pool {
  constructor() {
    console.log("open pool");
  }

  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}

@Injectable([Pool])
class Loans {
  constructor(readonly pool: Pool) {
    console.log("open loans");
  }

  list() {
    return this.pool.loans();
  }

  async [Symbol.asyncDispose]() {
    console.log("flush loans");
  }
}

@Controller({ route: "loans", dependencies: [Loans] })
class Desk {
  constructor(readonly loans: Loans) {}

  @Get("")
  list() {
    return this.loans.list();
  }
}

@Module({ providers: [Pool, Loans], controllers: [Desk] })
export class Library {}
```

Guarda esto a su lado como `main.ts`.

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const response = await app.handler(new Request("http://library/loans"));
console.log(await response.text());
await app.close();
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

```text
open pool
open loans
["The Odyssey"]
flush loans
close pool
```

`Loans` depende de `Pool`, así que el pool se crea primero y se libera el último. `Loans` todavía puede usar el pool mientras vuelca sus datos. En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin el flag, Deno se detiene y pide el permiso.

El inyector nunca libera por su cuenta. Lo hace `app.close()`, para los tres tipos de aplicación. Deja que el inyector se encargue de la limpieza de los recursos que crean sus proveedores, y cierra en el lanzador lo que creó el lanzador.

## Overrides para las pruebas {#overrides-for-tests}

Pasa `overrides: [provider({ provide: TOKEN, factory: () => fake })]` al crear la aplicación. Esto reemplaza todas las declaraciones de proveedor de ese token. Las dependencias de un override se resuelven en el ámbito de la declaración original. Un token sin un proveedor que coincida es un error de configuración, `CHO_CORE_UNKNOWN_OVERRIDE`, así que una prueba obsoleta falla de forma visible. Solo se pueden sustituir proveedores: los controladores y los módulos no. Cuando compartas un inyector, aplica los overrides a la aplicación propietaria.

Esta prueba reemplaza el pool de `app.ts`. Guárdala junto a ese archivo como `app_test.ts`. Usa `node:test` y `node:assert/strict`, que se ejecutan en Deno, Node.js y Bun.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library, Pool } from "./app.ts";

test("lists the loans of a fake pool", async () => {
  const fake = {
    loans: () => ["Ulysses"],
    [Symbol.asyncDispose]: async () => {},
  };
  const app = await ChoWeb.create(Library, {
    overrides: [provider({ provide: Pool, factory: () => fake })],
  });
  try {
    const response = await app.handler(new Request("http://library/loans"));
    assert.deepEqual(await response.json(), ["Ulysses"]);
  } finally {
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test --allow-env
```

```sh [Node.js]
npx tsx --test
```

```sh [Bun]
bun test
```

:::

Cada ejecutor de pruebas informa de una prueba que pasa. La salida tiene `open loans` y `flush loans`, pero no `open pool`: el pool real nunca se construye.

Una aplicación nueva por prueba aísla las instancias en caché. Ciérrala en `finally` para que las aserciones fallidas también liberen los recursos.
