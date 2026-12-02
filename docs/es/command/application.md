---
description: "Crea una aplicación de comandos, ejecuta varias líneas de comandos con ella, prepara lo que un comando necesita, lee el entorno y libera recursos."
---

# Incrusta o lanza una aplicación de comandos

`ChoCommand.create(Root, options)` retorna de forma síncrona después de comprobar el cableado de los módulos y las declaraciones de comandos. `run` es asíncrono. Reutilizar la aplicación para varias ejecuciones reutiliza también los servicios que esas ejecuciones han inicializado.

## Configura el ejecutable {#configure-the-executable}

| Opción | Propósito |
| --- | --- |
| `name` | Nombre del programa en la salida de uso y de versión. Por defecto, `chojs` |
| `version` | Versión que informa `--version`. Si se omite, chō imprime `<name> (no version)` |
| `parseOptions` | Opciones del analizador compartidas por todos los comandos |
| `onError` | Manejador de errores que se usa cuando un comando no tiene un `@Catch` más cercano |
| `overrides` | Reemplazos de proveedores declarados, normalmente dobles de prueba |

Todas las opciones son opcionales. [Analiza flags y argumentos posicionales](/es/command/flags#finding-the-command) trata `parseOptions`, [Informa de los fallos y los códigos de salida](/es/command/errors) trata `onError`, y [Prueba el contrato de la CLI](/es/command/testing) trata `overrides`.

## Prepara algo antes de un comando {#set-up-before-a-command}

Para ejecutar código de preparación antes de un comando, como abrir una conexión o leer un archivo de configuración, ponlo en un proveedor y haz que el controlador dependa de él. La factoría puede ser asíncrona. El inyector crea el valor antes que el controlador, una vez por aplicación, y solo cuando se ejecuta un comando que lo necesita.

Guárdalo como `loans.ts`, en un proyecto con `@chojs/command` instalado ([Crea una CLI de etiquetas de estante](/es/command/quick-start) tiene el comando de instalación). `LEDGER` es un token: un nombre para un valor que no es una clase. Su proveedor abre el libro de registro con una factoría asíncrona, y `Desk` depende de él.

<<< @/examples/command/loans.ts

[Suministrar valores con tokens y fábricas](/es/di/providers) explica `token` y `provider`.

## Pasa una lista de argumentos {#pass-an-argument-list}

Guárdalo como `embed.ts` a su lado. Ejecuta cuatro líneas de comandos con una sola aplicación, la cierra e intenta una quinta.

<<< @/examples/command/embed.ts

::: code-group

```sh [Deno]
deno run --allow-env embed.ts
```

```sh [Node.js]
npx tsx embed.ts
```

```sh [Bun]
bun run embed.ts
```

:::

Después de la ayuda global, que imprime el primer `run`, la salida es:

```text
0 after help
open ledger.json
open desk
0 after lend
0 after lend
The Odyssey, The Iliad
0 after list
close desk
close ledger
Error: The injector is disposed
1 after close
```

- Imprimir la ayuda no abrió nada. El libro de registro lo abre el primer comando que lo necesita, después de `0 after help`.
- El libro de registro y el mostrador se crearon una vez. El segundo `lend` y el `list` los reutilizan, y por eso `list` ve los dos libros.
- `close()` liberó el mostrador y después el libro de registro: el orden inverso al de su creación.
- Después de `close()`, un comando no se ejecuta: `run` imprime `Error: The injector is disposed` y se resuelve con `1`.

Da una cadena por cada argumento del shell. Un título entre comillas es un solo elemento del array. Omite el runtime y el nombre del script. En el punto de entrada de un proceso, pasa `process.argv.slice(2)` de `node:process`, que tienen Deno, Node.js y Bun. Mira el lanzador en [Crea una CLI de etiquetas de estante](/es/command/quick-start#_2-connect-the-process). En Deno, `--allow-env` permite a chō leer sus dos variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`, sin que Deno se detenga a preguntar.

## Lee el entorno {#read-the-environment}

`loans.ts` lee la ruta del libro de registro con `env("LIBRARY_LEDGER")`. `@chojs/command` exporta cinco ayudantes que leen el entorno de la misma manera en todos los runtimes:

| Función | Da |
| --- | --- |
| [`env(key)`](/api/command#symbol-env) | La variable, o `undefined` cuando no está definida |
| [`envNum(key)`](/api/command#symbol-envNum) | La variable como número. `NaN` cuando no está definida, está vacía o no es un número |
| [`envBool(key)`](/api/command#symbol-envBool) | `true` para `1`, `true`, `yes` y `on`, en mayúsculas o minúsculas. `false` en otro caso |
| [`setEnv(source)`](/api/command#symbol-setEnv) | Dice de dónde leer primero: un registro de variables o una función. `process.env` se lee después |
| [`engine()`](/api/command#symbol-engine) | El runtime: `"deno"`, `"node"`, `"bun"`, `"workerd"`, `"edge"` o `"unknown"` |

Como `envNum` da `NaN` para una variable ausente, comprueba la variable antes de usar el número: `env("COPIES") ? envNum("COPIES") : 1`.

```console
$ LIBRARY_LEDGER=archive.json deno run --allow-env embed.ts
…
open archive.json
```

En Deno, una variable solo se puede leer con permiso. `--allow-env` concede todas las variables. Si lo restringes a `--allow-env=CHO_DEBUG,CHO_DEBUGLOG`, añade cada variable que lee la aplicación, aquí `LIBRARY_LEDGER`. `setEnv` se aplica a todo el programa, así que una prueba puede dar un registro de variables antes de crear la aplicación. [Leer la configuración en distintos runtimes](/es/guide/environment)

## Libera los recursos {#release-resources}

Cierra la aplicación cuando termine la última ejecución. `run` nunca lo hace: las instancias se conservan entre ejecuciones.

- `close()` libera todos los valores creados que tienen un método `[Symbol.asyncDispose]()` o, si no lo tienen, un método `[Symbol.dispose]()`: los proveedores, lo que devuelven las factorías de los proveedores, los controladores y los módulos. Son los métodos estándar de la gestión explícita de recursos, así que no hay ninguna interfaz de chō que implementar. `Ledger` tiene el primero y `Desk` el segundo.
- Los valores se liberan en orden inverso al de su creación: un valor antes que aquello de lo que depende.
- Un valor que nunca se creó no se libera. Imprimir la ayuda no abre una conexión cuya factoría solo necesita una acción, así que no hay nada que cerrar.
- Después de `close()`, `run` imprime `Error: The injector is disposed` y se resuelve con `1`. `--help` y `--version` siguen respondiendo.
- La propia aplicación tiene `[Symbol.asyncDispose]()`, que llama a `close()`.

Donde el runtime y las herramientas de TypeScript admiten la gestión explícita de recursos, `await using` cierra la aplicación al final del bloque. Guárdalo como `using.ts` junto a `loans.ts`:

<<< @/examples/command/using.ts

```text
open ledger.json
open desk
close desk
close ledger
done
```

Un fallo no detiene las demás liberaciones. `close()` se rechaza entonces con un `AggregateError` que contiene un error por cada fallo, cada uno con el error original como `cause`. Guárdalo como `close.ts`:

<<< @/examples/command/close.ts

```text
Failed to dispose Printer in module Library: The printer is jammed
```

Cada fallo es un `ChoError` con el código `CHO_CORE_DISPOSE_FAILED`. Llamar a `close()` otra vez no libera nada dos veces: devuelve la misma liberación, y se rechaza de nuevo si la primera llamada se rechazó.

Usa `CHO_DEBUGLOG=cho:command` para ver la selección de comandos y los códigos de salida, y `CHO_DEBUGLOG=cho:*` para añadir la creación y la liberación de cada instancia. [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging) · [Inicialización y liberación de dependencias](/es/di/lifecycle)

## Pruébalo: elige qué sobrevive a varias ejecuciones {#try-it-choose-what-survives-multiple-runs}

En `embed.ts`, crea una segunda aplicación para el `list`:

```ts
const other = createApp();
console.log(await other.run(["list"]) + " after list, in another application");
await other.close();
```

Añade las tres líneas al final del bloque `try` y ejecuta el archivo. Después de `0 after list`, la segunda aplicación abre su propio libro de registro, y su lista es una línea vacía:

```text
open ledger.json
open desk

0 after list, in another application
close desk
close ledger
```

Un proveedor tiene una instancia por aplicación, compartida por todos los comandos y todas las ejecuciones de esa aplicación. Un valor propio de una ejecución, como un flag de modo detallado, va en los argumentos de esa ejecución o en `ctx.state`.
