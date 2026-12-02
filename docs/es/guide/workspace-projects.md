---
description: "Añade una biblioteca y una segunda aplicación a un espacio de trabajo de chō con cho add y ejecuta cada aplicación con cho serve."
---

# Añade y ejecuta proyectos del espacio de trabajo

Parte de un espacio de trabajo creado con [`cho new library`](/es/guide/create-workspace). Los ejemplos siguientes suponen que su primera aplicación se llama `api`. Esta página usa dos comandos, `cho add` y `cho serve`. Ejecútalos desde la raíz del espacio de trabajo o desde un subdirectorio: ambos encuentran el espacio de trabajo buscando `cho.json` hacia arriba en el árbol de directorios.

## Comparte una biblioteca entre aplicaciones {#share-a-library-between-applications}

Previsualiza los archivos y los cambios en los manifiestos; después añade la biblioteca y una segunda aplicación.

```console
$ cho add shared --type library --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  libs/shared/package.json
  create  libs/shared/tsconfig.json
  create  libs/shared/mod.ts
  create  libs/shared/mod_test.ts
  update  cho.json

$ cho add shared --type library --yes
$ cho add labels --kind cli --yes
```

El generador coloca la biblioteca en `libs/shared` y la aplicación CLI en `apps/labels`. Actualiza `cho.json` y añade el directorio del espacio de trabajo al `package.json` raíz si hace falta. Después de cada proyecto ejecuta el instalador del runtime del espacio de trabajo e imprime qué ejecutar a continuación: el comando de pruebas en el caso de una biblioteca, `cho serve labels -- hello` en el de la aplicación CLI.

La biblioteca exporta TypeScript sencillo desde `mod.ts`: una función, `greet`. Para usarla en la CLI, añade esta entrada a las `dependencies` existentes de `apps/labels/package.json`:

```json
"@library/shared": "*"
```

El scope del paquete proviene del nombre del paquete raíz. Sustituye `library` por el nombre de tu espacio de trabajo. Vuelve a ejecutar el instalador del espacio de trabajo en la raíz.

::: code-group

```sh [Deno]
deno install
```

```sh [Node.js]
npm install
```

```sh [Bun]
bun install
```

:::

En `apps/labels/app.ts`, importa la función y llámala desde la acción `hello` generada:

```ts
import { greet } from "@library/shared";

// in HelloCommands
hello(ctx: ChoCommandContext) {
  const name = typeof ctx.args.name === "string" ? ctx.args.name : "world";
  console.log(greet(name));
}
```

Ejecuta el comando con `cho serve`. La primera línea es el comando que ejecuta, aquí en Deno:

```console
$ cho serve labels -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada, from shared
```

| Opción de `cho add [name]` | Efecto |
| --- | --- |
| `--type application\|library` | Elige un proyecto ejecutable o un paquete compartido. Por defecto es una aplicación. |
| `--kind web\|cli\|message` | Elige la plantilla de la aplicación. Por defecto es web. Las bibliotecas no tienen tipo de plantilla. |
| `--no-install` | Escribe los archivos y los manifiestos y aplaza la instalación de paquetes. |
| `--yes`, `-y` | Acepta los valores por defecto restantes. Indica el nombre para un uso desatendido. |
| `--dry-run` | Muestra los cambios propuestos en archivos y manifiestos sin escribir archivos ni ejecutar el instalador. |

Elige un nombre que esté libre tanto en la configuración del espacio de trabajo como en el directorio de destino. La CLI lee los manifiestos como JSON estricto y revierte sus cambios en los archivos si una escritura falla. Un espacio de trabajo necesita un `package.json` raíz con nombre: las [notas de actualización](/es/guide/upgrade-notes) tratan los espacios de trabajo de Deno creados por la CLI 3.7, que no tienen ninguno.

## Ejecuta la aplicación correcta {#run-the-right-application}

```sh
cho serve api                       # restart the web app on file changes
cho serve api --no-watch            # start it once
cho serve api --runtime bun         # use Bun for this invocation
cho serve labels -- hello --name Ada
```

La CLI ejecuta el archivo de entrada configurado en el directorio del propio proyecto. Las aplicaciones web y de mensajes observan los cambios por defecto. La [aplicación de mensajes generada](/es/message/kafka#start-with-the-cli-template) necesita un broker de Kafka accesible. Las aplicaciones CLI se ejecutan una vez y reciben los argumentos que siguen a `--`, incluidos flags como `--name`. Un flag anterior a `--` pertenece a `cho serve`, y uno que este no tiene es un error. El lanzador imprime su comando en la salida de error estándar como `Running <command>` y deja la salida estándar a la aplicación.

### Qué ejecuta cho serve {#what-cho-serve-runs}

| Tipo de proyecto | Deno | Node.js | Bun |
| --- | --- | --- | --- |
| `web` | `deno run --allow-net --allow-env --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `message` | `deno run --allow-net --allow-env --allow-read --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `cli` | `deno run --allow-env main.ts` | `npx tsx main.ts` | `bun main.ts` |

En Deno, todos los tipos reciben `--allow-env`, porque chō lee sus variables de depuración del entorno. Un tipo que usa la red recibe `--allow-net`. Un consumidor de mensajes recibe además `--allow-read`: la biblioteca cliente de Kafka lee un archivo al cargarse. Si una aplicación necesita otro permiso, Deno se lo pide en la terminal. Con `--no-watch`, se omite el flag de observación. Una aplicación CLI nunca se observa.

`--runtime` selecciona otro runtime para una sola ejecución. Ese runtime debe haber instalado antes el espacio de trabajo: ejecuta su instalador en la raíz.

### Códigos de salida {#exit-codes}

`cho serve` termina con el código de salida del proyecto que ejecutó. `cho serve labels -- hello` termina con `0`, y una acción que devuelve `1` hace que `cho serve` termine con `1`. Para un proyecto al que terminó una señal, el código es 128 más el número de la señal. El propio `cho serve` termina con `1` antes de ejecutar nada cuando no hay espacio de trabajo, no existe el proyecto, el proyecto es una biblioteca, falta el archivo de entrada, los paquetes no están instalados o el runtime no está instalado.

Sin un nombre de proyecto, `cho serve` selecciona el proyecto que contiene el directorio actual. Desde la raíz selecciona la única aplicación, o te pide que indiques una cuando hay varias. Una biblioteca no se puede servir. Si faltan las dependencias del espacio de trabajo, ejecuta el comando de instalación indicado en la raíz del espacio de trabajo:

```console
$ cho serve api
Error: The packages of the workspace are not installed. Run deno install at its root, then cho serve again.
```

`cho help add` y `cho help serve` muestran las opciones disponibles. Para generar el esqueleto de una clase dentro de una aplicación, consulta [Generar un controlador, un servicio o un módulo](/es/guide/generate).
