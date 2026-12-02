---
description: "Convierte el lanzador de una aplicación de línea de comandos chō en un ejecutable con el nombre de la herramienta, compilado o instalado con una entrada bin."
---

# Distribuye una CLI

Los tutoriales ejecutan `deno run --allow-env cli.ts label …`. Un usuario de la herramienta escribe `library label …`. Esta página muestra tres formas de pasar de lo primero a lo segundo, con el `app.ts` y el `cli.ts` de [Crea una CLI de etiquetas de estante](/es/command/quick-start): un ejecutable compilado, un lanzador ejecutable y una entrada `bin` de un paquete npm.

Da a `ChoCommand.create` el nombre que tendrá el ejecutable. Las líneas de uso de la ayuda y la salida de `--version` imprimen la opción `name`, no el nombre del archivo.

## Compila un ejecutable {#compile-one-executable}

Deno y Bun pueden escribir, cada uno, un único archivo que contiene la aplicación y el runtime. El usuario no necesita ni el runtime ni el proyecto.

::: code-group

```sh [Deno]
deno compile --allow-env --output library cli.ts
```

```sh [Bun]
bun build --compile cli.ts --outfile library
```

:::

```console
$ ./library label "The Odyssey" -s classics
[classics] The Odyssey
$ ./library label
Supply a book title.
$ echo $?
2
$ ./library --version
library version 1.0.0
```

El archivo se ejecuta desde cualquier directorio. Muévelo a un directorio del `PATH` para escribir solo `library`.

Con Deno, los permisos que se dan a `deno compile` son los permisos del ejecutable. `--allow-env` permite que chō lea sus dos variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Añade lo que necesiten los comandos, como `--allow-read` para una herramienta que lee archivos.

## Haz ejecutable el lanzador {#make-the-launcher-executable}

En una máquina que tiene el runtime y el proyecto, una primera línea en `cli.ts` indica al shell cómo ejecutar el archivo.

::: code-group

```ts [Deno]
#!/usr/bin/env -S deno run --allow-env
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Node.js]
#!/usr/bin/env -S npx tsx
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Bun]
#!/usr/bin/env bun
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

:::

`-S` hace que `env` divida el resto de la línea en un comando y sus argumentos. Marca el archivo como ejecutable y ejecútalo:

```console
$ chmod +x cli.ts
$ ./cli.ts label "The Odyssey" -s classics
[classics] The Odyssey
```

El archivo se queda en su proyecto, donde se resuelven sus imports.

- Con Deno y con Bun, el archivo se puede ejecutar por su ruta completa desde cualquier directorio.
- Con Bun, un enlace simbólico llamado `library` en un directorio del `PATH` funciona. Con Deno no: el import de `./app.ts` se resuelve junto al enlace, y falla con `Module not found`. Usa la ruta completa, un alias del shell o el ejecutable compilado.
- Con Node.js, ejecuta el archivo desde el directorio del proyecto, donde `npx` encuentra el `tsx` del proyecto. Para instalar la herramienta y usarla en cualquier parte, empaquétala en un bundle, como hace la sección siguiente.

## Instala mediante una entrada `bin` {#install-through-a-bin-entry}

npm, y las herramientas que leen sus paquetes, instalan un comando a partir de la entrada `bin` de un `package.json`. El archivo que nombra debe ser JavaScript que `node` pueda ejecutar, y empezar con `#!/usr/bin/env node`. La aplicación es TypeScript con decoradores, así que primero genera un bundle: el lanzador, la aplicación y el framework se convierten en un único archivo JavaScript sin dependencias.

::: code-group

```sh [Deno]
deno bundle --platform=node --output=dist/library.js cli.ts
printf '#!/usr/bin/env node\n' | cat - dist/library.js > dist/tmp && mv dist/tmp dist/library.js
chmod +x dist/library.js
```

```sh [Bun]
bun build cli.ts --target=node --outfile dist/library.js --banner '#!/usr/bin/env node'
chmod +x dist/library.js
```

:::

`deno bundle` es experimental y lo dice cuando se ejecuta. Su segunda línea pone el shebang delante del bundle. Los imports de `node:process` se quedan como están: Node.js los tiene.

Nombra el archivo en `package.json`:

```json
{
  "name": "library",
  "version": "1.0.0",
  "type": "module",
  "bin": { "library": "dist/library.js" },
  "files": ["dist/library.js"]
}
```

`"type": "module"` dice que el bundle es un módulo ES. Sin él, Node.js imprime una advertencia antes de ejecutar el archivo. Comprueba el bundle solo con Node.js y después instala el paquete desde su directorio:

```console
$ node dist/library.js label "The Odyssey" -s classics
[classics] The Odyssey
$ npm install --global .
$ library label "The Odyssey" -s classics
[classics] The Odyssey
$ library
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

`npm pack --dry-run` lista lo que publicaría el paquete: `dist/library.js` y `package.json`. El propio comando `cho` de chō se distribuye en npm de esta forma, como un único archivo empaquetado detrás de una entrada `bin`.

## El código de salida se conserva {#the-exit-code-survives}

En cada forma, la última línea del lanzador sigue siendo `process.exit(code)`, así que un script que llama a `library` lee el estado del comando:

```console
$ library shelve; echo $?
Error: Action 'shelve' not found. Use --help for usage information.
1
```

[Informa de los fallos y los códigos de salida](/es/command/errors) lista todos los estados.
