---
description: "Describe los comandos con @Help y las declaraciones de flags, y lee el texto exacto que imprimen --help y --version."
---

# Escribe una ayuda que coincida con la CLI

La ayuda se genera a partir de los metadatos de los controladores y los métodos. Un usuario puede inspeccionar un comando instalado aunque un servicio que su manejador necesita normalmente esté fuera de línea. chō comprueba las declaraciones durante el arranque y construye las dependencias de un comando cuando el comando se ejecuta de verdad.

## Describe una operación una sola vez {#describe-an-operation-once}

Guarda como `help.ts`, en un proyecto con `@chojs/command` instalado ([Crea una CLI de etiquetas de estante](/es/command/quick-start) tiene el comando de instalación).

<<< @/examples/command/help.ts

::: code-group

```sh [Deno]
deno run --allow-env help.ts --help
deno run --allow-env help.ts label --help
```

```sh [Node.js]
npx tsx help.ts --help
npx tsx help.ts label --help
```

```sh [Bun]
bun run help.ts --help
bun run help.ts label --help
```

:::

En Deno, `--allow-env` permite que chō lea sus dos variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`, sin que Deno se detenga a preguntar. La ayuda se imprime en stdout y el estado es `0`.

## La ayuda global {#the-global-help}

`help.ts --help`, y `help.ts` sin argumentos, imprimen todas las acciones:

```text
Usage: library <command> [options] [args]

Catalog:
  label   Print a shelf label
  import  Import books from a file

Commands:
  overdue

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

- La línea de uso empieza con el `name` que se pasa a `ChoCommand.create`.
- Las acciones se agrupan bajo la primera línea del `@Help` de su controlador. Las acciones de un controlador sin `@Help` quedan bajo `Commands`.
- Cada acción muestra la primera línea de su propio `@Help`. Una acción que no lo tiene, como `overdue`, aparece solo con su nombre.
- Los grupos y las acciones conservan el orden de su declaración.
- Una acción desconocida con `--help` también imprime este texto: `help.ts nope --help`. Sin `--help`, una acción desconocida es un error con estado `1`.

## La ayuda de una acción {#the-help-of-one-action}

`help.ts label --help` imprime la descripción completa y los flags que declara la acción:

```text
Usage: library label [options] [args]

Print a shelf label
Pass the book title as one quoted argument.

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

`help.ts import --help` muestra las otras formas de escribir un flag:

```text
Usage: library import [options] [args]

Import books from a file

Options:
  -p, --preview     Read the file and change nothing
  --tag <value>...  Attach a tag
  --[no-]color
  --help            Show this help
  --version         Show the version
```

| En las opciones | Significado |
| --- | --- |
| `-p, --preview` | Un flag con sus otros nombres de `alias`, el más corto primero |
| `--shelf <value>` | Un flag `string`: recibe un valor |
| `--tag <value>...` | Un flag `collect`: se puede repetir |
| `--[no-]color` | Un flag `negatable`: `--color` o `--no-color` |
| `(default: general)` | La entrada del flag en `default`, después de su descripción |
| `--help`, `--version` | Los dos flags reservados, los últimos de toda ayuda |

Un flag aparece cuando `boolean`, `string`, `collect` o `negatable` lo nombran. Un flag que solo declara `negatable`, como `color` arriba, aparece como `--[no-]color` sin valor. Un flag que solo se nombra en `alias`, `default` o `describe` no aparece: una entrada de `describe` por sí sola no añade una fila. El mapa `describe` es una clave de [`CommandFlags`](/api/command#symbol-CommandFlags). Los flags siguen el orden `boolean`, `string`, `collect`, `negatable`.

## Un solo comando {#a-single-command}

En modo `@Main` hay un único texto de ayuda: el uso, el `@Help` del controlador, el `@Help` del método y después las opciones. El `count.ts` de [Elige una disposición de comandos](/es/command/commands#one-implicit-command) tiene los dos textos y un flag. `deno run --allow-env count.ts --help` imprime:

```text
Usage: count [options] [args]

Count words

Print the number of arguments
Quote an argument to keep its spaces.

Options:
  -q, --quiet  Print nothing
  --help       Show this help
  --version    Show the version
```

Usa la ayuda del controlador para describir el programa y la ayuda del método para los detalles de uso. En modo de acciones, da a cada método una primera línea que tenga sentido en la lista de comandos.

## Comprueba la interfaz pública {#check-the-public-interface}

| Invocación | Salida |
| --- | --- |
| `library` con acciones con nombre | Uso global y grupos de comandos |
| `library --help` | Ayuda global, o la ayuda del único comando en modo `@Main` |
| `library label --help`, `library --help label` | Uso, descripción y flags de `label` |
| `library nope --help` | Ayuda global |
| `library --version` | `library version 1.0.0` cuando se configura con esa versión |
| `library --version` sin la opción `version` | `library (no version)` |

El texto de `@Help` debe ser una cadena no vacía. `--help` gana a `--version` cuando una línea de comandos tiene los dos. Ejecuta el comando de ayuda real cuando revises los alias, los valores por defecto y los ejemplos de argumentos.

## Pruébalo: describe el flag que no tiene descripción {#try-it-describe-the-flag-without-a-description}

`--[no-]color` no tiene texto en la ayuda de `import`. En `help.ts`, añade una entrada al mapa `describe` de esa acción:

```ts
describe: {
  preview: "Read the file and change nothing",
  tag: "Attach a tag",
  color: "Colour the report",
},
```

Ejecuta `import --help` otra vez. La fila pasa a ser:

```text
  --[no-]color      Colour the report
```
