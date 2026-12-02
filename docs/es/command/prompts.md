---
description: "Haz preguntas de texto, selección y confirmación con @chojs/prompt, gestiona una cancelación y prueba un comando en una terminal con guion."
---

# Haz preguntas en una terminal

Usa `@chojs/prompt` cuando un comando necesita una decisión de la persona que lo ejecuta. La entrada por terminal funciona en Deno, Node.js y Bun. Un Worker puede importar el paquete, pero no tiene terminal interactiva. Para los comandos que también se ejecutan en automatizaciones, acepta flags y usa `isInteractive()` antes de pedir la entrada que falta.

Añade el paquete de preguntas al proyecto del comando.

::: code-group

```sh [Deno]
deno add jsr:@chojs/prompt
```

```sh [Node.js]
npx jsr add @chojs/prompt
```

```sh [Bun]
bunx jsr add @chojs/prompt
```

:::

El mismo paquete incluye la terminal con guion que se usa más abajo.

## Recoge y valida las respuestas {#collect-and-validate-answers}

Guarda como `ask.ts`.

<<< @/examples/command/ask.ts

::: code-group

```sh [Deno]
deno run ask.ts
```

```sh [Node.js]
npx tsx ask.ts
```

```sh [Bun]
bun run ask.ts
```

:::

Ejecútalo en una terminal. Escribe `poetry` y pulsa Enter, pulsa Arriba y Enter, y después `y` y Enter. Cada pregunta respondida ocupa una línea, y la salida siguiente empieza debajo:

```text
✔ Catalog name · poetry
✔ Export format · JSON
✔ Continue with export? · Yes
poetry json
```

Mientras están abiertas, las tres preguntas se ven así:

```text
? Catalog name › poetry
```

```text
? Export format
  JSON (For another application)
❯ CSV (For a spreadsheet)
```

```text
? Continue with export? › ○ Yes / ● No
```

Cuando la entrada o la salida es una tubería o un archivo, `isInteractive()` es `false` y el script imprime `Not a terminal: nobody can answer.` Prueba `deno run ask.ts < /dev/null`. Este archivo no crea ninguna aplicación chō, así que Deno no necesita `--allow-env` aquí, y leer el teclado no necesita ningún permiso.

Espera a que termine una pregunta antes de abrir la siguiente.

## Las tres preguntas {#the-three-questions}

### `text` {#text}

`text(options: TextOptions)` se resuelve con la cadena introducida, tal como se escribió: los espacios se conservan.

| Opción | Qué es |
| --- | --- |
| `message` | La pregunta. Obligatoria |
| `default` | La respuesta de una línea vacía, mostrada entre paréntesis: `? Catalog name › (central)` |
| `placeholder` | Un ejemplo de respuesta, atenuado. Nunca es la respuesta, y una terminal sin color no lo muestra |
| `validate` | Comprueba la respuesta: devuelve el texto de un error, o nada. Puede ser asíncrona |

Un error se muestra debajo de la pregunta, que sigue abierta hasta que el texto cambia. El tipo del resultado de un validador es `ChoPromptMistake`. Pulsar Enter en una línea vacía en `ask.ts` muestra el error debajo de la pregunta, donde `central` es el placeholder atenuado:

```text
? Catalog name › central
✖ Enter a catalog name
```

| Tecla | Qué hace |
| --- | --- |
| Un carácter | Se escribe donde está el cursor |
| Retroceso | Borra el carácter anterior al cursor |
| Supr, Ctrl+D | Borra el carácter que está bajo el cursor |
| Izquierda, Derecha | Mueven el cursor |
| Inicio, Ctrl+A; Fin, Ctrl+E | Al principio, y al final |
| Ctrl+U | Borra lo que hay antes del cursor |
| Enter | Responde |
| Ctrl+D, en una línea vacía | Cancela |

### `select` {#select}

`select(options: SelectOptions<T>)` se resuelve con el `value` de la opción elegida. El tipo de la respuesta son los valores de las opciones: `"json" | "csv"` en `ask.ts`.

| Opción | Qué es |
| --- | --- |
| `message` | La pregunta. Obligatoria |
| `choices` | Las opciones para elegir, una como mínimo. Cada `ChoPromptChoice<T>` es `{ value, label?, hint? }` |
| `default` | El valor de la opción en la que se empieza. Por defecto, la primera |

Una opción sin `label` muestra su valor. `hint` se escribe después, entre paréntesis. Dos opciones no pueden tener el mismo valor.

| Tecla | Qué hace |
| --- | --- |
| Arriba, `k` | A la opción de arriba. Desde la primera, a la última |
| Abajo, `j` | A la opción de abajo. Desde la última, a la primera |
| Enter | Responde con la opción en la que está el puntero |

### `confirm` {#confirm}

`confirm(options: ConfirmOptions)` se resuelve con un booleano.

| Opción | Qué es |
| --- | --- |
| `message` | La pregunta. Obligatoria |
| `default` | La respuesta con la que empieza la pregunta |

| Tecla | Qué hace |
| --- | --- |
| `y`, Izquierda | Elige sí |
| `n`, Derecha | Elige no |
| Enter | Responde, una vez elegido sí o no |

Sin `default`, al principio no hay ninguno elegido: `○ Yes / ○ No`. Enter entonces no responde, y la pregunta dice `✖ Press y for yes, or n for no`.

## Cancelación, y sin terminal {#cancel-and-no-terminal}

Ctrl+C cancela una pregunta, y también Ctrl+D en un texto vacío. La terminal vuelve a quedar como estaba, la pregunta deja una línea, `✖ Catalog name`, y se rechaza con `CHO_PROMPT_CANCELLED`. El proceso no termina: la aplicación decide qué significa una cancelación. `ask.ts` no captura el rechazo, así que Ctrl+C termina ahí el script con el error no capturado `text(): "Catalog name" was cancelled`. El comando de la sección siguiente lo captura.

Todo error del paquete es un `ChoError` con un código: uno de `ChoPromptErrorCode`, o `CHO_CORE_UNKNOWN_OPTION`, del núcleo. `@chojs/prompt` no exporta `isChoError`: impórtalo de `@chojs/command`.

| Código | Cuándo | Cómo |
| --- | --- | --- |
| `CHO_PROMPT_CANCELLED` | La pregunta se canceló: Ctrl+C, o Ctrl+D en un texto vacío | Rechazo |
| `CHO_PROMPT_NO_TERMINAL` | Se hizo una pregunta donde nadie puede responder. No se toma ningún valor por defecto en silencio | Rechazo |
| `CHO_PROMPT_BUSY` | Se hizo una pregunta mientras otra está abierta | Rechazo |
| `CHO_PROMPT_INVALID_OPTION` | Una opción no es lo que debe ser: un `message` vacío, un `choices` vacío | Excepción |
| `CHO_CORE_UNKNOWN_OPTION` | Una opción no existe | Excepción |

Un error en las opciones se lanza cuando se hace la pregunta, antes de dibujar nada. Los demás son rechazos de la promesa.

## Pregunta dentro de un comando {#ask-inside-a-command}

`createPrompts(terminal?)` da las tres preguntas como un solo objeto, un `ChoPrompts`, ligado al `ChoPromptTerminal` suministrado o, por defecto, a la terminal del proceso. Provéelo detrás de un token y deja que los comandos pregunten a través de él. Una prueba puede entonces reemplazar el token.

Guarda como `export.ts`, en un proyecto con `@chojs/command` y `@chojs/prompt` instalados.

<<< @/examples/command/export.ts

1. `ASK` es un token para un `ChoPrompts`. Su proveedor llama a `createPrompts()`, la terminal del proceso.
2. El comando toma cada respuesta de su flag cuando el flag está presente, y si no, pregunta. `export --name poetry --format csv` no pregunta nada.
3. `@Catch` en el método decide el código de salida. Una cancelación es `130`, el estado de un comando que fue interrumpido. Una pregunta sin terminal es `2`, con un mensaje que nombra los flags.

Lánzalo con el `cli.ts` de [Crea una CLI de etiquetas de estante](/es/command/quick-start#_2-connect-the-process), con su import cambiado a `./export.ts`.

::: code-group

```sh [Deno]
deno run --allow-env cli.ts export
```

```sh [Node.js]
npx tsx cli.ts export
```

```sh [Bun]
bun run cli.ts export
```

:::

En Deno, `--allow-env` permite que chō lea sus dos variables de depuración, `CHO_DEBUG` y `CHO_DEBUGLOG`, sin que Deno se detenga a preguntar. Responde a las dos preguntas, o pulsa Ctrl+C en la primera:

```console
$ deno run --allow-env cli.ts export
✖ Catalog name
Cancelled: nothing was exported.
$ echo $?
130
```

Sin terminal, el comando no espera una respuesta:

```console
$ deno run --allow-env cli.ts export < /dev/null
Not a terminal: pass --name and --format.
$ echo $?
2
$ deno run --allow-env cli.ts export --name poetry --format csv < /dev/null
Exported poetry.csv
```

## Escribe el guion de una terminal {#script-a-terminal}

`scriptedTerminal(keys?, options?)`, de `@chojs/prompt/testing`, devuelve un `ScriptedTerminal`: una terminal que pulsa las teclas de un guion. Las preguntas se ejecutan como en una terminal real, con las mismas teclas y los mismos códigos de escape, y la terminal conserva lo que se dibujó. Sustituye `ASK` con un override por unas preguntas ligadas a ella.

Guarda como `export_test.ts` junto a `export.ts`.

<<< @/examples/command/export_test.ts

::: code-group

```sh [Deno]
deno test export_test.ts
```

```sh [Node.js]
npx tsx --test export_test.ts
```

```sh [Bun]
bun test export_test.ts
```

:::

Pasan cuatro pruebas. La primera responde a las dos preguntas y compara la pantalla final. La segunda deja una pregunta abierta con un error debajo. Cuando las teclas de un guion se acaban y una pregunta sigue abierta, la pregunta se cancela, así que una prueba nunca espera una tecla que no llega. La tercera pulsa Ctrl+C, y la cuarta usa una terminal en la que nadie puede responder.

Cada `ScriptedKey` de un guion es una de estas:

| Una tecla de un guion | Qué pulsa |
| --- | --- |
| `"return"`, `"enter"`, `"up"`, `"down"`, `"left"`, `"right"`, `"backspace"`, `"delete"`, `"home"`, `"end"`, `"tab"`, `"escape"`, `"space"` | La tecla de ese nombre |
| `"ctrl+c"` | Una letra con Ctrl |
| Cualquier otro texto: `"poetry"` | Sus caracteres, una tecla por cada uno |
| `{ name, text, ctrl }` | Esa tecla, un `ChoPromptKey` |

Para escribir una palabra que es el nombre de una tecla, da sus caracteres: `[..."home"]`.

| De la terminal | Qué es |
| --- | --- |
| `screen()` | Lo que la pantalla muestra ahora: sus líneas, sin color |
| `screens` | La pantalla cuando se abrió una pregunta, y después de cada tecla que la dejó abierta |
| `written` | Todo lo que se escribió, con sus códigos de escape |
| `cursor` | Dónde está el cursor, y si está oculto |
| `left` | El número de teclas que todavía no se han pulsado |
| `reading` | Si hay una pregunta abierta |

`ScriptedTerminalOptions` tiene tres opciones: `columns` (por defecto `80`), `colors` (por defecto `false`) e `interactive` (por defecto `true`; `false` es una terminal en la que nadie puede responder).

## Colores y límites {#colours-and-limits}

Una terminal con colores los recibe. Nada depende de ellos: las marcas `?`, `✔`, `✖`, `❯` y `●` dicen lo mismo sin ninguno. No se escribe ningún color cuando la salida no es una terminal, o cuando [`NO_COLOR`](https://no-color.org) está definida.

El paquete está probado en Deno, Node.js y Bun. No está probado en Windows. Esta versión tiene tres preguntas. No tiene selección de varios elementos de una lista, ni entrada secreta, ni pregunta numérica, ni búsqueda en una lista larga. Una lista más larga que la pantalla no se desplaza.

## Pruébalo: responde con el valor por defecto {#try-it-answer-with-the-default}

En `export_test.ts`, añade una prueba que pulse solo Enter en la primera pregunta:

```ts
test("an empty line answers the default", async () => {
  const { code, terminal } = await exportWith(["return", "return"]);
  assert.equal(code, 0);
  assert.deepEqual(terminal.screen(), [
    "✔ Catalog name · central",
    "✔ Export format · JSON",
  ]);
});
```

Ejecuta el archivo otra vez: pasan cinco pruebas. La línea vacía tomó `default: "central"`, que `validate` aceptó después, y el segundo Enter eligió la primera opción.
