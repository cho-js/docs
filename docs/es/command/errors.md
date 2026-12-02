---
description: "El código de salida de cada resultado de un comando, lo que imprime un fallo, y cómo @Catch y onError convierten un error en un estado."
---

# Informa de los fallos y los códigos de salida

El valor de retorno de un comando es el estado que observa `await app.run(argv)`. El punto de entrada del proceso pasa ese número al sistema operativo. Escribe la salida del comando en stdout y los diagnósticos en stderr para que quien lo llame pueda canalizarlos por separado.

## Códigos de salida {#exit-codes}

| Resultado | Código |
| --- | --- |
| Un comando no devuelve nada, o devuelve otro valor que no es un código | `0` |
| Un comando o un middleware devuelve un entero no negativo | El entero, limitado a `255` |
| Ayuda, versión o entrada vacía en modo de acciones | `0` |
| Acción desconocida o excepción de un comando no manejada | `1` |
| El manejador de errores devuelve un entero no negativo | El entero, limitado a `255` |
| El manejador de errores no devuelve un código utilizable | `1` |
| El propio manejador de errores seleccionado falla | `2` |

Un proceso informa de los códigos de salida módulo 256, así que `256` se leería como éxito: por eso un código mayor se limita.

## Qué imprime un fallo no manejado {#what-an-unhandled-failure-prints}

Guárdalo como `errors.ts`, en un proyecto con `@chojs/command` instalado ([Crea una CLI de etiquetas de estante](/es/command/quick-start) tiene el comando de instalación). No tiene manejador de errores. `label` lanza un error cuando falta el título, y `overdue` depende de un proveedor cuya factoría lanza un error.

<<< @/examples/command/errors.ts

::: code-group

```sh [Deno]
deno run --allow-env errors.ts label
```

```sh [Node.js]
npx tsx errors.ts label
```

```sh [Bun]
bun run errors.ts label
```

:::

En Deno, `--allow-env` permite a chō leer sus dos variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`, sin que Deno se detenga a preguntar. Las sesiones de abajo escriben `errors.ts` en lugar de ese comando de ejecución, hasta el nombre del archivo. Muestran lo que se imprime en stderr, y el estado.

```console
$ errors.ts label
Error: label needs a title
$ echo $?
1
```

Sin un manejador en ningún nivel, `run` imprime `Error: <message>` y se resuelve con `1`. A un error que tiene un `cause` le sigue una línea por cada causa, cinco como máximo:

```console
$ errors.ts overdue
Error: Failed to create InjectionToken(loans) in module Library
  Caused by: loans.json is missing
$ echo $?
1
```

La primera línea es de chō: un `ChoError` con el código `CHO_CORE_CREATE_FAILED`, para una dependencia del comando que no se pudo crear. La causa es el error que lanzó la factoría. `errors.ts --help` sigue imprimiendo la ayuda con el estado `0`: la ayuda no crea nada, así que nunca se llama a la factoría rota.

Una acción desconocida no es un error de un comando. La aplicación informa de ella, no se ejecuta ningún manejador de errores y no se lanza nada:

```console
$ errors.ts shelve
Error: Action 'shelve' not found. Use --help for usage information.
$ echo $?
1
```

## Asigna un código a un error recuperable {#assign-a-code-to-a-recoverable-error}

`onError` es el manejador de la aplicación: el último recurso para todo comando que ningún `@Catch` cubre. En `errors.ts`, cambia la llamada que crea la aplicación:

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  onError(error, ctx) {
    if (error instanceof MissingTitle) {
      console.error(ctx.command + ": supply a title");
      return 2;
    }
    console.error(ctx.command + ": " + error);
    return 1;
  },
});
```

```console
$ errors.ts label
label: supply a title
$ echo $?
2
$ errors.ts overdue
overdue: ChoError: Failed to create InjectionToken(loans) in module Library
$ echo $?
1
```

Un manejador se llama con el error, tal como se lanzó, y el contexto de la ejecución. Un entero no negativo que devuelva es el código de salida, y cualquier otra cosa da `1`. Ahora la salida es cosa del manejador: chō no imprime nada para un error que recibió un manejador.

## Maneja un error cerca de su comando {#handle-an-error-near-its-command}

Para una política local, pon [`@Catch`](/api/command#symbol-Catch) en un método, un controlador o un módulo. chō elige el manejador más cercano en ese orden, y después `onError`. El manejador seleccionado ve también los fallos en los middleware del comando y en la creación de lo que el comando necesita. Una clase o un método tiene como máximo un `@Catch`.

Un manejador es una función `(error, ctx)`, o una clase con un método `handle(error, ctx)`. El inyector crea la clase la primera vez que tiene un error que manejar, así que puede tener dependencias. Debe ser un proveedor visible en el módulo que declara el controlador. `onError` también acepta una clase, que debe ser visible en el módulo raíz.

Guárdalo como `handlers.ts`:

<<< @/examples/command/handlers.ts

Ejecútalo como `errors.ts` más arriba, con `handlers.ts` como archivo. Cada fila de la tabla es una línea de comandos:

| Argumentos | Lo maneja | Impreso en stderr | Estado |
| --- | --- | --- | --- |
| `label` | La función del método | `label: supply a title` | `2` |
| `overdue` | `ReportError`, la clase del controlador | `journal: overdue failed: Failed to create InjectionToken(loans) in module Library` | `3` |
| `shelve` | `onError`: `shelve` no tiene `@Catch` en ningún nivel | `shelve: Error: Shelf C is full` | `70` |
| `label` con un título de más de 40 caracteres | La función del método, que lanza un error | `Error: The title does not fit on a label` | `2` |

La última fila es un manejador que falla. Cuando el manejador seleccionado lanza un error, o su clase no se puede crear, `run` imprime el error original, como imprime uno no manejado, y se resuelve con `2`. No se prueba ningún otro manejador: el manejador del método falló, y `onError` no se ejecutó.

## Falla en el arranque {#fail-at-startup}

Un grafo de módulos mal formado falla durante `ChoCommand.create`, antes de leer ninguna línea de comandos. Los códigos de error del framework son cadenas, e `isChoError(error, code)` de `@chojs/command` comprueba uno. Los códigos de salida numéricos de arriba se aplican cuando ejecutas un comando.

Guárdalo como `startup.ts`:

<<< @/examples/command/startup.ts

Ejecútalo como los archivos de arriba (`deno run --allow-env startup.ts`, `npx tsx startup.ts` o `bun run startup.ts`). Imprime:

```text
CHO_COMMAND_DUPLICATE_ACTION: Duplicate @Action("label"): declared on Catalog.label and Labels.print
```

Los manejadores y los middleware se comprueban en el mismo momento, sin crear nada:

| Error | Código |
| --- | --- |
| Una clase de manejador o de middleware que el módulo del controlador no provee ni importa | `CHO_COMMAND_NOT_VISIBLE` |
| Una clase de manejador o de middleware que exportan dos importaciones del módulo | `CHO_COMMAND_AMBIGUOUS_CLASS` |
| Una clase de manejador de errores sin método `handle`, o un `onError` que no es ni una función ni una clase | `CHO_CORE_INVALID_ERROR_HANDLER` |
| Una clase de middleware sin método `handle` | `CHO_CORE_INVALID_MIDDLEWARE` |
| Un segundo `@Catch` en una misma clase o método | `CHO_CORE_DUPLICATE_CATCH` |

El mensaje dice qué hacer: `Error handler class ReportError is not visible in module Library. Provide it there or import a module that exports it.` Compara el código, no el texto de un mensaje, que puede cambiar en cualquier versión. [Elige una disposición de comandos](/es/command/commands#named-actions) lista los códigos de los comandos, y [Diagnosticar un fallo de la aplicación](/es/reference/errors) los códigos del framework. Ni un fallo en el arranque ni una acción desconocida llaman al `@Catch` de un comando.

## Después de `close()` {#after-close}

Una vez cerrada la aplicación, un comando ya no se ejecuta. `run` imprime `Error: The injector is disposed` y se resuelve con `1`, tanto para un comando que se ejecutó antes de `close()` como para uno que no. [Incrusta o lanza una aplicación de comandos](/es/command/application#release-resources) trata la liberación. Para verificar el contrato de esta página en una prueba, consulta [Prueba el contrato de la CLI](/es/command/testing).

## Pruébalo: lee el estado en el shell {#try-it-read-the-status-in-the-shell}

Con `handlers.ts`, ejecuta un caso de éxito y cada fallo, e imprime el estado después de cada uno. El lanzador pasa el resultado de `await app.run(argv)` a `process.exit`, así que el shell ve el número que devolvió el manejador.

```console
$ deno run --allow-env handlers.ts label "The Odyssey"; echo $?
[general] The Odyssey
0
$ deno run --allow-env handlers.ts label; echo $?
label: supply a title
2
$ deno run --allow-env handlers.ts shelve; echo $?
shelve: Error: Shelf C is full
70
```

Con Node.js escribe `npx tsx handlers.ts`, y con Bun `bun run handlers.ts`. En un programa que incrusta la aplicación, inspecciona el número con el que se resuelve `run` y deja que el proceso que lo rodea continúe.
