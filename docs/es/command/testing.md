---
description: "Prueba una aplicación de línea de comandos con node:test en Deno, Node.js y Bun: llama a run, comprueba el código de salida y captura la salida."
---

# Prueba el contrato de la CLI

Llama a `run` con las mismas palabras que suministraría un shell, comprueba el código de salida y cierra la aplicación. Así se ejercitan la selección de la acción y el análisis de argumentos sin lanzar un proceso.

Las pruebas de esta página usan `node:test` y `node:assert/strict`, que ofrecen Deno, Node.js y Bun. Un mismo archivo de pruebas se ejecuta en los tres.

## Prueba la aplicación de etiquetas de estante {#test-the-shelf-label-application}

Guarda como `cli_test.ts` junto al `app.ts` de [Crea una CLI de etiquetas de estante](/es/command/quick-start).

<<< @/examples/command/cli_test.ts

::: code-group

```sh [Deno]
deno test cli_test.ts
```

```sh [Node.js]
npx tsx --test cli_test.ts
```

```sh [Bun]
bun test cli_test.ts
```

:::

Cada ejecutor de pruebas informa de una prueba que pasa. La salida de las cuatro ejecuciones aparece con ella: la etiqueta, `Supply a book title.`, el error de acción desconocida y la ayuda de `label`. La sección siguiente mantiene esa salida fuera del informe y hace comprobaciones sobre ella.

La prueba importa `app.ts`, no `cli.ts`: el lanzador leería los argumentos del ejecutor de pruebas y terminaría el proceso. Crea la aplicación dentro de la prueba y ciérrala en `finally`, para que una aserción fallida libere igualmente lo que creó la aplicación.

## Captura lo que imprime un comando {#capture-what-a-command-prints}

Un comando imprime con `console.log`. Reemplaza la función mientras dura una ejecución, recoge las líneas y restáurala. Guarda como `output_test.ts` junto a `app.ts`:

<<< @/examples/command/output_test.ts

Ejecútalo como arriba, con `output_test.ts` como archivo. Pasan tres pruebas, y no se imprime nada aparte del informe.

- `run("label", "The Odyssey", "-s", "classics")` da el título como un solo elemento del array, como hace un shell con un argumento entre comillas.
- `run("label", "The", "Odyssey")` es lo que pasa el shell para un título sin comillas. El comando imprime `[general] The`: la segunda palabra es otro argumento posicional. La prueba separa lo que corresponde a la división en palabras del shell de lo que corresponde al comando.
- Los diagnósticos pasan por `console.error`. Captúralo de la misma forma para hacer comprobaciones sobre `Supply a book title.`.

El helper reemplaza una función de todo el proceso, así que mantén esas pruebas secuenciales. `node:test` ejecuta las pruebas de un archivo una tras otra.

## Verifica los efectos secundarios por separado {#verify-side-effects-separately}

Cuando imprimir o persistir es parte del contrato, inyecta en la acción un escritor o un almacén. En la prueba, sustituye su token con un override cuya factory devuelva una implementación en memoria, y después inspecciona lo que esa implementación registró. Así las pruebas se ejecutan sin parchear una consola de todo el proceso. La opción `overrides` de `ChoCommand.create` reemplaza proveedores declarados, estén donde estén en el grafo de módulos. Un override que no reemplaza nada es un error, así que una prueba obsoleta falla de forma visible. [Construye un comando de auditoría de catálogo](/es/command/file-audit#_3-replace-disk-access-in-a-test) sustituye así un lector de archivos.

Usa un subproceso cuando el comportamiento que se prueba es el propio ejecutable, incluida la forma en que transmite un estado al shell.

## Comprueba qué crea la ayuda {#check-what-help-creates}

La ayuda debe terminar bien sin tocar ninguna factory, y un comando debe crear sus dependencias una sola vez. Un override que cuenta sus llamadas verifica las dos cosas. Guarda como `lazy_test.ts`:

<<< @/examples/command/lazy_test.ts

`overdue --help` devuelve `0` y el contador se queda en cero. Dos ejecuciones de `overdue` llaman a la factory una vez. Un comando real que depende de una factory que falla sigue la política de errores de [Informa de los fallos y los códigos de salida](/es/command/errors).

## Pruébalo: ejecuta todas las pruebas de la carpeta {#try-it-run-every-test-of-the-folder}

Sin un nombre de archivo, cada ejecutor de pruebas encuentra los archivos cuyo nombre termina en `_test.ts`.

::: code-group

```sh [Deno]
deno test
```

```sh [Node.js]
npx tsx --test
```

```sh [Bun]
bun test
```

:::

Con los tres archivos de esta página, el informe termina con cinco pruebas que pasan:

```text
ok | 5 passed | 0 failed (76ms)
```

Esa es la última línea en Deno, donde el tiempo varía. Node.js imprime `ℹ pass 5`, y Bun `5 pass`.
