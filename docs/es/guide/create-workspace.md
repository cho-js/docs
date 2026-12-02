---
description: "Instala el comando cho, crea un espacio de trabajo con cho new, ejecuta su primera aplicación y lee lo que escribió el generador."
---

# Crear un espacio de trabajo con la CLI de chō

Usa `cho new` para crear un espacio de trabajo y su primera aplicación. Elige `web` para un servicio HTTP, `cli` para una herramienta de línea de comandos o `message` para un [consumidor de Kafka](/es/message/kafka#start-with-the-cli-template). Para desplegar en Cloudflare Workers, sigue [Servir una aplicación HTTP en Cloudflare Workers](/es/guide/cloudflare-workers).

El ejecutable `cho` tiene cinco comandos: `new`, `add`, `serve`, [`generate`](/es/guide/generate) y `help`. Funciona en Deno, en Node.js 24 o posterior y en Bun 1.3.4 o posterior.

## Instalar el comando {#install-the-command}

Instala el ejecutable `cho` con el runtime que uses para desarrollar. Elige un comando.

::: code-group

```sh [Deno]
deno install --global --allow-env --allow-read --allow-write --allow-run --name cho jsr:@chojs/cli
```

```sh [Node.js]
npm install --global @chojs/cli
```

```sh [Bun]
bun add --global @chojs/cli
```

:::

En Deno, los cuatro flags son los permisos que necesitan los comandos: leen y escriben el espacio de trabajo, y ejecutan `git` y el instalador. `cho --version` imprime la versión instalada, como `cho version 3.9.1`.

Para ejecutar un comando sin instalar la herramienta, pon delante el ejecutor de tu runtime. Todo lo que sigue al nombre del paquete es la línea de comandos de `cho`.

::: code-group

```sh [Deno]
deno run --allow-env jsr:@chojs/cli --help
```

```sh [Node.js]
npx @chojs/cli --help
```

```sh [Bun]
bunx @chojs/cli --help
```

:::

## Crear y arrancar un proyecto web {#create-and-start-a-web-project}

Desde el directorio padre de tu nuevo espacio de trabajo, ejecuta `cho new library`. Hace seis preguntas. Pulsa Enter en cada una para aceptar la respuesta que se muestra aquí.

```console
$ cho new library
✔ What are you building? · A web application
✔ Runtime · Deno
✔ Project name · api
✔ Folder of the projects · apps
✔ Initialize a git repository? · Yes
✔ Install the dependencies? · Yes
Created library (10 files)
Running git init --quiet
Running deno install

  cd library
  cho serve api
```

El runtime que propone es aquel en el que se ejecuta el propio `cho`, y el instalador es el de ese runtime: `deno install`, `npm install` o `bun install`. Su salida aparece debajo de su línea. Dentro de un repositorio Git existente no se hace la pregunta sobre Git. Las últimas líneas son los comandos que hay que ejecutar a continuación:

```console
$ cd library
$ cho serve api
Running deno run --allow-net --allow-env --watch main.ts
api is listening on http://localhost:3000
```

La primera línea es el comando que `cho serve` ejecuta para el runtime del espacio de trabajo: `npx tsx watch main.ts` en Node.js, `bun --watch main.ts` en Bun. En una segunda terminal, pide la ruta generada:

```console
$ curl http://localhost:3000/
{"message":"Hello from api"}
```

Edita el manejador en `apps/api/app.ts` para cambiar la respuesta JSON. El servidor se reinicia cuando guardas. Detenlo con Ctrl+C.

## Empezar un proyecto de línea de comandos {#start-a-command-line-project}

Para una plantilla de CLI, selecciona **A command-line tool** en la primera pregunta, o pasa `--kind cli`. Su nombre de proyecto por defecto es `cli` y su primer comando es `hello`. `cho serve` pasa a la herramienta las palabras que siguen a `--`, la ejecuta una vez y termina con su código de salida.

```console
$ cho serve cli -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada!
```

## Qué escribió el generador {#what-the-generator-wrote}

```text
library/
  cho.json           the settings of the workspace, read by cho
  package.json       the workspace: its name, and the folders of its projects
  .npmrc             the JSR registry, for the @chojs packages
  .gitignore
  README.md          the commands of each runtime, for running without cho
  apps/
    api/
      package.json   the project: its name and its dependencies
      tsconfig.json  the TypeScript settings, for the editor and a type check
      main.ts        the entry point: creates the application and serves it
      app.ts         the application: a controller and the root module, AppModule
      app_test.ts    its tests
```

- **El espacio de trabajo es el mismo en Deno, Node.js y Bun.** Los tres leen `package.json` y sus `workspaces`, y los paquetes de chō vienen de JSR a través de su registro npm. No hay `deno.json`.
- **Un proyecto no tiene scripts.** Ningún comando único ejecuta un proyecto en los tres runtimes, así que no hay `npm start`. `cho serve` es ese comando. El `README.md` generado enumera los comandos de cada runtime para ejecutar un proyecto sin `cho`.
- **Todos los proyectos instalan `tsx` y `@types/node`.** Node.js no ejecuta los decoradores de TypeScript, así que `tsx` ejecuta allí el proyecto y sus pruebas. Las pruebas importan `node:test`, y los tipos son para esa importación.
- **No se instala ningún linter ni formateador.**

Para usar otro runtime en una ejecución, pasa `--runtime`, como en `cho serve api --runtime bun`. Ese runtime debe haber instalado antes el espacio de trabajo: cada instalador organiza `node_modules` a su manera, así que ejecuta `bun install` en la raíz antes de la primera ejecución con Bun.

### Ejecutar la aplicación y sus pruebas sin cho {#run-the-application-and-its-tests-without-cho}

Ejecuta estos comandos desde `apps/api`. Son los que usa `cho serve`, y los que aparecen en el `README.md` generado.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
deno test --allow-env
```

```sh [Node.js]
npx tsx main.ts
npx tsx --test
```

```sh [Bun]
bun main.ts
bun test
```

:::

En Deno, `--allow-env` permite que chō lea sus variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin él, Deno se detiene y pide el permiso. La prueba generada llama al manejador de la aplicación con una `Request`, así que no abre ningún puerto. Usa `node:test`, que funciona en los tres runtimes.

## Elegir todos los ajustes en la línea de comandos {#choose-all-settings-on-the-command-line}

Por ejemplo, esto crea un proyecto de línea de comandos para Bun en `library-tools/tools/catalog` y omite la instalación y la inicialización de Git.

```console
$ cho new library-tools --kind cli --runtime bun --apps-dir tools --project catalog --no-install --no-git --yes
Created library-tools (10 files)

  cd library-tools
  bun install
  cho serve catalog -- hello
```

| Argumento o flag | Significado | Valor por defecto |
| --- | --- | --- |
| `[name]` | Carpeta del nuevo espacio de trabajo | Se pregunta de forma interactiva |
| `--kind` | Plantilla del primer proyecto, `web`, `cli` o `message` | `web` |
| `--runtime` | Runtime del espacio de trabajo, `deno`, `node` o `bun` | El runtime que aloja la CLI |
| `--project` | Nombre del primer proyecto | `api` para web, `cli` para comandos, `worker` para mensajes |
| `--apps-dir` | Directorio que contiene los proyectos | `apps` |
| `--no-git` | Omite la inicialización de Git | Inicializa cuando está fuera de un repositorio existente |
| `--no-install` | Omite la instalación de dependencias | Instala las dependencias |
| `--dry-run` | Previsualiza los archivos y los pasos sin escribir ni instalar | Aplica los cambios |
| `--yes`, `-y` | Acepta los valores por defecto para las preguntas sin responder | Pregunta por las respuestas que faltan |

El nombre del espacio de trabajo, el nombre del proyecto y la carpeta de los proyectos siguen una misma regla: una letra minúscula, y después letras minúsculas, dígitos o guiones, 64 caracteres como máximo. Se rechazan los nombres que Windows reserva para dispositivos: `con`, `prn`, `aux`, `nul`, de `com1` a `com9` y de `lpt1` a `lpt9`. Elige un nombre de carpeta nuevo, aunque exista una carpeta vacía con ese nombre. El nombre del espacio de trabajo no tiene valor por defecto, así que para un uso desatendido pásalo junto con `--yes`. Sin una terminal, una pregunta que sigue abierta es un error y no se toma ningún valor por defecto en silencio. Ctrl+C durante una pregunta sale con el estado 130 antes de escribir archivos. Si la instalación o la inicialización de Git fallan más tarde, la CLI conserva el espacio de trabajo generado, sale con el estado 1 e imprime el comando para reintentar.

Usa `cho help new` para ver las opciones y `cho --version` para identificar el ejecutable instalado.

## Leer el manifiesto del espacio de trabajo {#read-the-workspace-manifest}

En la raíz del espacio de trabajo, `cho.json` registra el runtime, los directorios de aplicaciones y de bibliotecas y la ubicación de cada proyecto. Las rutas de proyecto en `root` son relativas al espacio de trabajo. Las rutas de entrada y de módulo son relativas a ese proyecto.

```json
{
  "$schema": "https://chojs.io/schema/cho.v1.json",
  "version": 1,
  "runtime": "node",
  "appsDir": "apps",
  "libsDir": "libs",
  "projects": {
    "api": { "type": "application", "kind": "web", "root": "apps/api", "entry": "main.ts", "module": "app.ts" }
  }
}
```

Las entradas de aplicación existentes pueden omitir `type`. Una entrada de biblioteca usa `type: "library"` y tiene `mod.ts` como entrada por defecto. Sigue [Añade y ejecuta proyectos del espacio de trabajo](/es/guide/workspace-projects) para añadir una biblioteca compartida y consumirla desde otra aplicación.

Los editores pueden usar el [esquema del espacio de trabajo](/schema/cho.v1.json) para el autocompletado y la validación. Para añadir una ruta o un comando a la aplicación generada, sigue [Sirve un libro como JSON](/es/web/quick-start) o [Crea una CLI de etiquetas de estante](/es/command/quick-start).
