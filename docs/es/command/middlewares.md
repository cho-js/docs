---
description: "Aplica @Middlewares a un comando, un controlador o un módulo, sigue el orden en que se ejecutan y detén o cambia una ejecución con un código de salida."
---

# Envuelve la invocación de un comando

Usa middleware de comandos para el comportamiento que comparten varias acciones, como medir el tiempo, comprobar un perfil o abrir un contexto propio de la operación. Cada invocación recibe un mapa `state` nuevo, aunque la aplicación reutilice la misma instancia del controlador.

Un middleware es una función `(ctx, next)`. Envuelve el resto de la cadena: los middleware siguientes y después el comando.

```ts
import type { ChoCommandMiddlewareFn } from "@chojs/command";

const report: ChoCommandMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const code = await next();
  console.error(ctx.command, code, Math.round(performance.now() - start) + "ms");
  return code;
};
```

## Aplícalo {#apply-it}

Guarda como `middlewares.ts`, en un proyecto con `@chojs/command` instalado ([Crea una CLI de etiquetas de estante](/es/command/quick-start) tiene el comando de instalación). El archivo aplica `report` y cuatro middleware más con [`@Middlewares`](/api/command#symbol-Middlewares), en un módulo, un controlador y dos métodos.

<<< @/examples/command/middlewares.ts

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts label "The Odyssey"
```

```sh [Node.js]
npx tsx middlewares.ts label "The Odyssey"
```

```sh [Bun]
bun run middlewares.ts label "The Odyssey"
```

:::

```text
> module
> controller
> method
[classics] The Odyssey
< method 0
< controller 0
< module 0
```

Las líneas con `>` y `<` van a stderr, y la etiqueta a stdout. En Deno, `--allow-env` permite que chō lea sus dos variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`, sin que Deno se detenga a preguntar.

## Elige dónde se ejecuta {#choose-where-it-runs}

Pon `@Middlewares(...)` en un comando para una sola operación, en un controlador para sus acciones, o en el módulo que lo declara para sus controladores. El orden de entrada es módulo, controlador, método, comando, y varios middleware en un mismo decorador se ejecutan en el orden en que están escritos. Después de `await next()`, los middleware se reanudan en orden inverso, como muestra la traza de arriba.

Los middleware pertenecen a sus comandos. `list` está en el mismo controlador y tiene su propio middleware de método, `report`:

```console
$ deno run --allow-env middlewares.ts list
> module
> controller
The Odyssey
list 0 0ms
< controller 0
< module 0
```

El tiempo varía de una ejecución a otra. Los middleware de `label` no se ejecutaron. Tampoco se ejecuta ningún middleware para `--help`, `--version` o una acción desconocida: la aplicación responde a esos casos ella misma, antes de la cadena.

## Termina una ejecución o cambia su código de salida {#end-a-run-or-change-its-exit-code}

Lo que devuelve un middleware decide la ejecución:

| El middleware | Efecto |
| --- | --- |
| Devuelve un entero no negativo sin llamar a `next()` | El comando no se ejecuta. El entero es el código de salida |
| Llama a `next()` y no devuelve nada | Se transmite el código de salida del resto de la cadena. Basta con `await next();` |
| Llama a `next()` y devuelve un entero no negativo | El entero reemplaza el código de salida |

`requireTitle` es el primer caso. Imprime un diagnóstico y devuelve `2` antes de que se ejecute el comando. Los middleware exteriores se reanudan igualmente, con ese código:

```console
$ deno run --allow-env middlewares.ts label
> module
> controller
> method
label: supply a title
< method 2
< controller 2
< module 2
$ echo $?
2
```

`strict` es el tercer caso. `label` termina bien y deja una advertencia en `ctx.state` cuando el título tiene más de 20 caracteres, y `strict` convierte ese éxito en `4`:

```console
$ deno run --allow-env middlewares.ts label "The Left Hand of Darkness"
> module
> controller
> method
[classics] The Left Hand of Darkness
< method 4
< controller 4
< module 4
```

Cualquier otro uso de `next()` o del valor devuelto hace que la ejecución falle. El error va al manejador de errores del comando, o se imprime como `Error: <message>` con estado `1`:

| El middleware | Código | Mensaje |
| --- | --- | --- |
| Llama a `next()` dos veces | `CHO_CORE_NEXT_CALLED_TWICE` | `middleware <name>: next() called more than once` |
| No devuelve nada sin llamar a `next()` | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` | `middleware <name> returned no exit code: return an exit code or call next()` |
| Devuelve algo que no es un código de salida | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` | `middleware <name> must return an exit code or nothing, got <typeof>` |

## Inyecta una dependencia {#inject-a-dependency}

Usa una clase inyectable con un método `handle(ctx, next)` cuando la comprobación necesita configuración o un servicio. `FindShelf`, arriba, depende de `Shelves`. Registra la clase como proveedor visible en el módulo que declara el controlador y pasa la clase a `@Middlewares`. La cadena la crea la primera vez que se ejecuta un comando al que se aplica, y la conserva. La salida de la ayuda y de la versión no pasa por la cadena, así que no crea nada.

Una clase que el módulo no puede inyectar es un error de cableado, que informa `ChoCommand.create` y no la primera ejecución: `CHO_COMMAND_NOT_VISIBLE` cuando ningún proveedor ni import la suministra, `CHO_COMMAND_AMBIGUOUS_CLASS` cuando dos imports la exportan, y `CHO_CORE_INVALID_MIDDLEWARE` para una clase sin método `handle`.

Para las excepciones en un middleware, consulta [Informa de los fallos y los códigos de salida](/es/command/errors). Un error lanzado por un middleware va al mismo `@Catch` u `onError` que un error de su comando.

## Pruébalo: mantén local el estado de una ejecución {#try-it-keep-one-run-s-state-local}

`ctx.state` pertenece a una ejecución, y un controlador a la aplicación. La prueba siguiente ejecuta un comando dos veces en una misma aplicación. El middleware cuenta sus visitas en el estado, y el controlador cuenta sus ejecuciones en un campo. Guarda como `state_test.ts`:

<<< @/examples/command/state_test.ts

::: code-group

```sh [Deno]
deno test state_test.ts
```

```sh [Node.js]
npx tsx --test state_test.ts
```

```sh [Bun]
bun test state_test.ts
```

:::

La prueba pasa: la segunda ejecución devuelve `21`, no `22`. El controlador recordó la primera ejecución, y el estado no. Pon en `ctx.state` lo que pertenece a una ejecución, y en un proveedor lo que pertenece a la aplicación.
