---
description: "Declara los flags de un comando, mira cómo @chojs/command lee cada palabra de una línea de comandos y cómo encuentra el comando."
---

# Analiza flags y argumentos posicionales

Declara los flags cuya escritura o cuyo tipo importan. Los identificadores de catálogo, por ejemplo, pueden tener ceros a la izquierda. Declarar un flag como `string` conserva esos caracteres.

Guárdalo como `import.ts`, en un proyecto con `@chojs/command` instalado ([Crea una CLI de etiquetas de estante](/es/command/quick-start) tiene el comando de instalación). Las dos acciones imprimen el comando que se ejecutó y los argumentos que recibió.

<<< @/examples/command/import.ts

::: code-group

```sh [Deno]
deno run --allow-env import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Node.js]
npx tsx import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Bun]
bun run import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

:::

```text
import {"_":["books.csv"],"branch":"007","tag":["new","fiction"],"p":true,"preview":true,"color":false}
```

El comando recibe el argumento posicional `books.csv`, la sucursal como la cadena `"007"`, las dos etiquetas en un array, `true` bajo los dos nombres del alias y `false` para el flag negado. Sin `string`, el valor de un flag que parece numérico puede convertirse en un número. En Deno, `--allow-env` permite a chō leer sus dos variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`, sin que Deno se detenga a preguntar.

Con `import books.csv` solo, se aplican los valores por defecto:

```text
import {"_":["books.csv"],"branch":"001","color":true,"preview":false,"p":false,"tag":[]}
```

## Elige una declaración de flag {#choose-a-flag-declaration}

El segundo argumento de `@Action`, y el primero de `@Main`, es un objeto [`CommandFlags`](/api/command#symbol-CommandFlags).

| Ajuste | Significado |
| --- | --- |
| `boolean` | Un interruptor que no consume la palabra siguiente |
| `string` | Conserva el texto dado |
| `collect` | Reúne los valores repetidos en un array |
| `negatable` | Acepta `--no-name` para una opción booleana |
| `alias` | Asocia nombres alternativos, incluidos los flags cortos |
| `default` | Valor que se usa cuando se omite el flag |
| `describe` | Texto que se muestra en la ayuda del comando |

Los flags de un comando se aplican cuando se ejecuta ese comando, y solo entonces: el `list` de arriba no sabe nada de `--branch`. Una declaración mal formada lanza un error cuando se define la clase: `CHO_COMMAND_INVALID_FLAGS` para una lista o un mapa del tipo equivocado, `CHO_CORE_UNKNOWN_OPTION` para una clave que no está en la tabla (`strings`, por ejemplo), y `CHO_COMMAND_RESERVED_FLAG` para un flag llamado `help` o `version`.

Comprueba los valores obligatorios y las combinaciones permitidas dentro del comando o de un middleware. El analizador se ocupa de la sintaxis. Tu comando define qué cuenta como entrada válida.

## Cómo se lee cada palabra {#how-each-word-is-read}

Los flags no declarados también llegan al manejador, con el tipo deducido solo de la línea de comandos. La tabla da los argumentos escritos después de `import.ts` y lo que recibe el comando. Cada fila se ejecutó con el archivo de arriba.

| Argumentos | Resultado |
| --- | --- |
| `import 007 0x10 1e3` | `_: ["007", "0x10", "1e3"]`. Los argumentos posicionales son cadenas, tal como se escribieron |
| `import --branch 7` | `branch: "7"`. Un `string` declarado se conserva tal como se escribió, y `007` sigue siendo `"007"` |
| `import --out dir --copies=007` | `out: "dir"`, `copies: 7`. Un flag no declarado toma la palabra siguiente como su valor, y un valor que parece un número se convierte en uno |
| `import -xp` | `x: true`, `p: true`, `preview: true`. Los flags cortos se pueden escribir juntos |
| `import -5 3` | `_: ["-5", "3"]`. Un número negativo es un argumento posicional. Un dígito es un flag solo cuando está declarado (`boolean: ["1"]` para `-1`) |
| `import --offset -5` | `offset: -5` |
| `import --branch ""` | `branch: ""`. Una palabra vacía es un valor |
| `import -p=false`, `import --preview=false` | `preview: false`, en las dos formas |
| `import --no-color`, `import --color=false` | `color: false` |
| `import a -- --branch b` | `_: ["a", "--branch", "b"]`, y `branch` conserva su valor por defecto. Las palabras después de `--` son argumentos posicionales |
| `-- import a` | Ningún comando: una palabra después de `--` nunca nombra uno. Se imprime la ayuda global, con el estado `0`. `bun run` se queda con un `--` inicial, así que en Bun esta línea ejecuta `import` |
| `--help import` | La ayuda de `import`. `--help` y `--version` nunca toman un valor, y nunca se pasan a un comando |
| `--no-help import x`, `--help=false import x` | Ejecuta `import`: las dos formas desactivan el flag reservado |
| `--profile list import books.csv` | Ejecuta `list` con `profile: true` y `_: ["import", "books.csv"]`. La sección siguiente explica por qué |

## Cómo se encuentra el comando {#finding-the-command}

En modo de acciones, el comando es la primera palabra que nombra una acción y que no es un flag, ni el valor de un flag que la aplicación declara, ni está después de `--`. Antes de encontrar el comando, solo se sabe que es un valor la palabra que sigue a un flag que la aplicación declara como `string` o `collect`. Por eso `--profile list import books.csv` ejecuta `list`: nada dice que `--profile` tome un valor, y `list` es el nombre de una acción.

Pon en `parseOptions` los flags que toman un valor y pueden ir antes del comando. En `import.ts`, cambia la llamada que crea la aplicación:

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  parseOptions: { string: ["profile"], boolean: ["verbose"] },
});
```

La misma línea de comandos selecciona ahora `import` y da `"list"` como perfil:

```text
import {"_":["books.csv"],"profile":"list","branch":"001","color":true,"verbose":false,"preview":false,"p":false,"tag":[]}
```

Una vez seleccionada la acción, sus declaraciones de flags se combinan con las opciones del analizador de la aplicación. [`ParserOptions`](/api/command#symbol-ParserOptions) acepta `boolean`, `string`, `collect`, `negatable`, `alias` y `default`, como un comando, y las opciones propias del analizador `stopEarly`, `"--"` y `unknown`. Cuando ninguna palabra nombra una acción, el primer argumento posicional antes de `--` se informa como una acción desconocida, con el estado `1`.

## Lee el contexto {#read-the-context}

Un método de comando, sus middleware y su manejador de errores reciben un [`ChoCommandContext`](/api/command#symbol-ChoCommandContext) por ejecución.

| Propiedad | Contiene |
| --- | --- |
| `args` | La línea de comandos analizada: los argumentos posicionales en `_`, y los flags. En modo de acciones, `_` no incluye el nombre de la acción |
| `argv` | La línea de comandos, tal como se le dio a `run` |
| `command` | El comando que se ejecuta: `"main"`, o el nombre de la acción |
| `state` | Un `Map` para la ejecución: lo que un middleware define lo leen los siguientes y el comando |

chō consume los flags largos reservados `--help` y `--version`: nunca están en `args`. Los nombres cortos como `-h` y `-v` siguen disponibles para la aplicación.

## Pruébalo: conserva los ceros de un identificador {#try-it-keep-the-zeros-of-an-identifier}

Pasa el mismo valor a un flag `string` declarado y a uno no declarado. Escribe los argumentos después del comando de ejecución de tu runtime, por ejemplo `deno run --allow-env import.ts`:

```console
$ deno run --allow-env import.ts import --branch 007 --copies 007
import {"_":[],"branch":"007","copies":7,"color":true,"preview":false,"p":false,"tag":[]}
```

`branch` conservó sus ceros y `copies` se convirtió en el número `7`. Si `007` y `7` identifican sucursales distintas, la declaración `string` es lo que las mantiene separadas. Mantenla en `parseOptions` siempre que el flag pueda ir antes de la acción.
