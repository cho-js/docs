---
description: "Construye una CLI de un solo comando que audita un archivo de catálogo en busca de identificadores duplicados, y pruébala sin leer el disco."
---

# Construye un comando de auditoría de catálogo

Una importación de catálogo debería detenerse si dos registros usan el mismo identificador. Escribe una CLI que comprueba un archivo e informa de un estado adecuado para un script de shell. Después, prueba la detección de duplicados sin leer el sistema de archivos. Los mismos archivos se ejecutan en Deno, Node.js y Bun.

Este tutorial reúne lo que las páginas anteriores presentan de una en una. Si un término es nuevo, lee primero su página:

| Se usa aquí | Se presenta en |
| --- | --- |
| `@Main`, un comando implícito | [Elige una disposición de comandos](/es/command/commands) |
| `token` y `provider`, un valor que no es una clase | [Suministrar valores con tokens y fábricas](/es/di/providers) |
| `overrides`, un reemplazo de un proveedor en una prueba | [Prueba el contrato de la CLI](/es/command/testing) |
| El lanzador `cli.ts` y el comando de instalación | [Crea una CLI de etiquetas de estante](/es/command/quick-start) |

## 1. Inyecta la operación de entrada {#_1-inject-the-input-operation}

En un directorio con `@chojs/command` instalado, guarda lo siguiente como `app.ts`. El archivo de entrada contiene un identificador por cada línea no vacía. El comando recibe una función para leer esos identificadores a través del token `READ_CATALOG`.

<<< @/examples/audit/app.ts

1. `READ_CATALOG` nombra una función que devuelve un array de ID de forma asíncrona. El controlador declara ese token como dependencia de su constructor.
2. En `factory: () => async () => …`, el inyector llama una vez a la función exterior para obtener el lector. Cada llamada a `this.read()` abre el archivo actual y lee su contenido de nuevo. `readFile` viene de `node:fs/promises`, que ofrecen los tres runtimes.
3. `@Main()` selecciona `check` cuando se ejecuta el ejecutable. `seen` pertenece a esta invocación, así que dos ejecuciones de la misma aplicación empiezan con conjuntos independientes.
4. La rama del duplicado escribe un diagnóstico y devuelve `1`. Llegar al final imprime el recuento y devuelve `0`, que el lanzador reenvía al shell.

## 2. Expón el estado al shell {#_2-expose-the-status-to-the-shell}

Guarda el lanzador como `cli.ts` junto a `app.ts`. Es el lanzador del tutorial de las etiquetas de estante, sin cambios: los dos ejemplos exportan una función `createApp`.

<<< @/examples/audit/cli.ts

Ejecuta lo siguiente en un shell POSIX:

::: code-group

```sh [Deno]
printf 'A17\nB21\n' > catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
printf 'A17\n' >> catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
echo $?
```

```sh [Node.js]
printf 'A17\nB21\n' > catalog.txt
npx tsx cli.ts
printf 'A17\n' >> catalog.txt
npx tsx cli.ts
echo $?
```

```sh [Bun]
printf 'A17\nB21\n' > catalog.txt
bun run cli.ts
printf 'A17\n' >> catalog.txt
bun run cli.ts
echo $?
```

:::

```text
Checked 2 identifiers
Duplicate identifier: A17
1
```

La primera invocación imprime `Checked 2 identifiers`. La segunda informa de `Duplicate identifier: A17` en stderr y termina con el estado `1`. [`@Main`](/api/command#symbol-Main) recibe la invocación directamente, así que no hay una palabra de acción `audit`.

En Deno, `--allow-read=catalog.txt` permite al lector abrir ese único archivo, y `--allow-env` permite a chō leer sus dos variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`. Sin alguno de los dos flags, Deno se detiene y pide el permiso.

## 3. Reemplaza el acceso al disco en una prueba {#_3-replace-disk-access-in-a-test}

Guárdalo como `audit_test.ts`. El reemplazo da el contenido del archivo en memoria, así que la prueba no lee ningún archivo de catálogo y no necesita permiso de lectura.

<<< @/examples/audit/audit_test.ts

::: code-group

```sh [Deno]
deno test audit_test.ts
```

```sh [Node.js]
npx tsx --test audit_test.ts
```

```sh [Bun]
bun test audit_test.ts
```

:::

Pasan dos pruebas. Solo los datos del lector falso difieren entre el caso que falla y el que pasa, y ambos ejecutan el método `check` real a través de `run([])`, la llamada que hace el lanzador. Ni la detección de duplicados ni la prueba dependen de una API del sistema de archivos.

## Pruébalo: audita un archivo que falta {#try-it-audit-a-missing-file}

Borra `catalog.txt` y ejecuta el lanzador otra vez. El lector se rechaza, no hay ningún manejador de errores declarado, y chō imprime el error con el estado `1`:

```console
$ rm catalog.txt
$ deno run --allow-env --allow-read=catalog.txt cli.ts
Error: ENOENT: no such file or directory, open 'catalog.txt'
$ echo $?
1
```

Con Node.js escribe `npx tsx cli.ts`, y con Bun `bun run cli.ts`. Para dar a este fallo su propio estado y mensaje, añade `onError` a `ChoCommand.create`, como muestra [Informa de los fallos y los códigos de salida](/es/command/errors).
