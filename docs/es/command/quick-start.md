---
description: "Declara un comando con @chojs/command, ejecútalo en Deno, Node.js o Bun, y lee su salida, su ayuda y su código de salida."
---

# Crea una CLI de etiquetas de estante

El comando `library label "The Odyssey" --shelf classics` imprimirá una etiqueta. También indicará a un script de shell cuándo falta el título. Empieza en un directorio de proyecto: [Configura un proyecto chō](/es/guide/getting-started) crea uno para cada runtime. El único paquete que necesita este tutorial es `@chojs/command`:

::: code-group

```sh [Deno]
deno add jsr:@chojs/command
```

```sh [Node.js]
npx jsr add @chojs/command
```

```sh [Bun]
bunx jsr add @chojs/command
```

:::

En Node.js el proyecto también debe ser un módulo ES (`"type": "module"` en `package.json`) y tener `tsx` instalado, como hace la página de configuración: el lanzador de más abajo usa `await` de nivel superior, y `tsx` ejecuta los decoradores de TypeScript.

## 1. Declara el comando {#_1-declare-the-command}

Guarda como `app.ts`.

<<< @/examples/command/app.ts

1. `@Help` describe la herramienta y su acción. `@Action("label", …)` hace que el primer argumento `label` seleccione este método.
2. `string: ["shelf"]` mantiene el valor del estante como texto. `alias` permite escribir `-s`. `default` suministra `general` cuando la opción no está, y `describe` la explica en la ayuda.
3. `const [title] = args._` lee el primer argumento posicional. Si falta, la acción escribe en stderr y devuelve el estado `2`. Si todo va bien, imprime la etiqueta y termina sin devolver nada, lo que da el estado `0`.
4. `@Module` registra el controlador. `ChoCommand.create` da al analizador un nombre de programa y una versión que mostrar.

## 2. Conecta el proceso {#_2-connect-the-process}

Guarda como `cli.ts` junto a `app.ts`. Solo este punto de entrada sabe dónde guarda el proceso sus argumentos y cómo informa de un código de salida.

<<< @/examples/command/cli.ts

`node:process` existe en Deno, Node.js y Bun, así que un solo lanzador sirve para los tres. `process.argv.slice(2)` es la lista de argumentos sin el runtime ni el nombre del script. `run` se resuelve con un código de salida y nunca termina el proceso por sí mismo. `finally` cierra la aplicación, que libera lo que creó, y `process.exit(code)` informa después del estado al shell.

## 3. Prueba el éxito, la ayuda y el fallo {#_3-try-success-help-and-failure}

::: code-group

```sh [Deno]
deno run --allow-env cli.ts label "The Odyssey" -s classics
deno run --allow-env cli.ts label --help
deno run --allow-env cli.ts label
```

```sh [Node.js]
npx tsx cli.ts label "The Odyssey" -s classics
npx tsx cli.ts label --help
npx tsx cli.ts label
```

```sh [Bun]
bun run cli.ts label "The Odyssey" -s classics
bun run cli.ts label --help
bun run cli.ts label
```

:::

En Deno, `--allow-env` hace falta porque chō lee las variables `CHO_DEBUG` y `CHO_DEBUGLOG` cuando crea la aplicación; sin el flag, Deno se detiene y pide el permiso. `--allow-env=CHO_DEBUG,CHO_DEBUGLOG` concede esas dos variables y ninguna otra.

La primera invocación imprime la etiqueta:

```text
[classics] The Odyssey
```

La segunda imprime la ayuda que chō construye a partir de la declaración:

```text
Usage: library label [options] [args]

Print a label for a book

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

La última imprime `Supply a book title.` en stderr. En un shell POSIX, ejecuta `echo $?` justo después para ver el estado `2`.

## Pruébalo: las respuestas que chō da por sí mismo {#try-it-the-answers-cho-gives-itself}

Tres líneas de comandos nunca llegan a `label`. La aplicación las responde, y el estado indica a un script cuál encontró. Escríbelas después del comando de ejecución de tu runtime (`deno run --allow-env cli.ts`, `npx tsx cli.ts` o `bun run cli.ts`):

| Argumentos | Salida | Estado |
| --- | --- | --- |
| ninguno | La ayuda global, abajo | `0` |
| `--version` | `library version 1.0.0` | `0` |
| `shelve` | `Error: Action 'shelve' not found. Use --help for usage information.` en stderr | `1` |

```text
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

## Siguientes pasos {#next}

- [Elige una disposición de comandos](/es/command/commands): un comando implícito con `@Main`, o varias acciones con nombre.
- [Analiza flags y argumentos posicionales](/es/command/flags) y [Escribe una ayuda que coincida con la CLI](/es/command/help) para las declaraciones usadas arriba.
- [Prueba el contrato de la CLI](/es/command/testing): llama a `run` con una lista de argumentos y comprueba el estado.
- [Construye un comando de auditoría de catálogo](/es/command/file-audit): un proyecto completo de un solo comando con un lector de archivos inyectado.
- [Distribuye una CLI](/es/command/shipping): cómo `cli.ts` se convierte en un ejecutable llamado `library`.
