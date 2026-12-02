---
description: "Elige entre un comando @Main implícito y comandos @Action con nombre, y aprende las reglas de los nombres, los grupos y los comandos heredados."
---

# Elige una disposición de comandos

Usa [`@Main`](/api/command#symbol-Main) cuando el ejecutable acepta los argumentos directamente, como en `library "The Odyssey"`. Usa `@Action("label")` cuando la primera palabra selecciona un subcomando, como en `library label "The Odyssey"`.

## Un comando implícito {#one-implicit-command}

Guárdalo como `count.ts`, en un proyecto con `@chojs/command` instalado ([Crea una CLI de etiquetas de estante](/es/command/quick-start) tiene el comando de instalación).

<<< @/examples/command/count.ts

::: code-group

```sh [Deno]
deno run --allow-env count.ts a b
```

```sh [Node.js]
npx tsx count.ts a b
```

```sh [Bun]
bun run count.ts a b
```

:::

Cada uno imprime `main: 2`. `Count` está registrado en la lista `controllers` del módulo, y el módulo es lo que recibe `ChoCommand.create`. El contexto identifica el comando como `"main"`. Todos los argumentos posicionales siguen disponibles para el manejador: ninguna palabra se toma como nombre de comando, así que `count.ts label x` también imprime `main: 2`. El primer argumento de `@Main` declara los flags del comando, como lo hace el segundo argumento de `@Action`: `count.ts -q a b` no imprime nada. [Escribe una ayuda que coincida con la CLI](/es/command/help#a-single-command) muestra lo que imprime `count.ts --help`. En Deno, `--allow-env` permite a chō leer sus dos variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`, sin que Deno se detenga a preguntar.

## Acciones con nombre {#named-actions}

Usa `@Action(name, flags?)` en cada método de instancia público y registra su controlador. Una acción recibe sus argumentos sin el nombre que coincidió. [Crea una CLI de etiquetas de estante](/es/command/quick-start) muestra una acción, un módulo y un punto de entrada del proceso completos.

Una aplicación de comandos debe declarar o bien un `@Main` o bien una o más acciones con nombre. chō comprueba el grafo de módulos completo durante la creación, así que un segundo `@Main` en un módulo importado también falla. Los métodos auxiliares ordinarios de un controlador siguen siendo privados de su implementación, salvo que se decoren como comandos.

Las reglas para un nombre y para el método que lo lleva:

- Un nombre es una cadena no vacía, sin espacios en blanco, que no empieza por `-`. Se permite cualquier otro carácter: `x-y`, `v1.2` y `42` son nombres.
- Los nombres comparten un único espacio de nombres en toda la aplicación. Dos acciones con el mismo nombre, en cualesquiera controladores o módulos, son un error.
- No hay subcomandos anidados. `library shelf add` es la acción `shelf` con el argumento posicional `add`, no una acción `add` dentro de un grupo `shelf`.
- Un método de comando es un método público, no estático, con un nombre de tipo cadena, y lleva como máximo un `@Main` o un `@Action`.

Cada regla incumplida es un `ChoError` con un código. Un error en un decorador se lanza cuando se define la clase. Un error en la aplicación en su conjunto lo lanza `ChoCommand.create`.

| Error | Lo lanza | Código |
| --- | --- | --- |
| Un nombre vacío, con espacios en blanco o que empieza por `-` | El decorador | `CHO_COMMAND_INVALID_ARGUMENT` |
| `@Main` o `@Action` en un método estático, `#private` o con un símbolo por nombre | El decorador | `CHO_COMMAND_INVALID_TARGET` |
| Un segundo `@Main` o `@Action` en un mismo método | El decorador | `CHO_COMMAND_DUPLICATE_DECORATOR` |
| Ningún comando en la aplicación | `ChoCommand.create` | `CHO_COMMAND_NO_COMMANDS` |
| `@Main` y `@Action` juntos | `ChoCommand.create` | `CHO_COMMAND_MIXED_COMMANDS` |
| Más de un `@Main` | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_MAIN` |
| Dos acciones con un mismo nombre | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_ACTION` |

El mensaje de un duplicado nombra los dos métodos: `Duplicate @Action("label"): declared on Catalog.label and Labels.print`. [Informa de los fallos y los códigos de salida](/es/command/errors#fail-at-startup) muestra cómo comprobar un código.

## Agrupa y amplía los comandos {#group-and-extend-commands}

Los controladores pueden agrupar acciones, como las de inventario y las de informes. Da a cada controlador un encabezado [`@Help`](/api/command#symbol-Help) para agrupar esas acciones en la ayuda global. Las acciones de un controlador que no lo tiene se listan bajo `Commands`. [Escribe una ayuda que coincida con la CLI](/es/command/help) imprime ambos casos. Módulos separados pueden ser dueños de sus proveedores y aportar comandos al mismo ejecutable.

Una subclase hereda los comandos decorados de su clase base. Una redefinición conserva el comando heredado salvo que declare uno ella misma: `@Help` o `@Middlewares` en la redefinición se suman a lo que declaró la clase padre, y `@Action(…)` en ella reemplaza el comando. Guárdalo como `archive.ts`:

<<< @/examples/command/archive.ts

Solo `Archive` es un controlador. Su método `list` redefine el método base y sigue respondiendo a la acción `list`:

```console
$ deno run --allow-env archive.ts list classics
Archive
Books on shelf classics
$ deno run --allow-env archive.ts
Usage: library <command> [options] [args]

Commands:
  list   List the books of a shelf
  count

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

Con Node.js escribe `npx tsx archive.ts`, y con Bun `bun run archive.ts`. Revisa la ayuda global después de mover comandos entre controladores para verificar los nombres públicos y la agrupación.

## Encuentra el módulo detrás de un comando {#find-the-module-behind-a-command}

En [Construye un comando de auditoría de catálogo](/es/command/file-audit), el módulo raíz se exporta como `AuditModule`. El inspector que lista sus comandos está en `@chojs/dev`, un paquete para el desarrollo:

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

Guárdalo como `inspect.ts` junto al `app.ts` de la auditoría:

<<< @/examples/audit/inspect.ts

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
COMMAND
main  Audit.check  AuditModule
```

La tabla identifica `Audit.check` y su módulo propietario. Pasa la clase del módulo para inspeccionar una CLI. El lector de archivos y la acción no se ejecutan cuando chō lee sus declaraciones. [Inspecciona una aplicación](/es/advanced/inspect-application)

## Pruébalo: mezcla las dos disposiciones {#try-it-mix-the-two-layouts}

En `count.ts`, importa `Action` y añade un segundo método a `Count`:

```ts
@Action("total")
total() {}
```

Ejecuta el archivo otra vez. `ChoCommand.create` lanza el error antes de leer ninguna línea de comandos, y el runtime imprime el error con su traza:

```text
ChoError: Mixing @Main and @Action methods in the same application is not allowed
```

Su `code` es `CHO_COMMAND_MIXED_COMMANDS`. Quita `@Main()` de `count`, o quita `total`, para elegir una sola disposición.
