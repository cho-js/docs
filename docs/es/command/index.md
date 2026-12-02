---
description: "Cómo @chojs/command convierte una lista de argumentos en un comando analizado, una cadena de middleware y un código de salida."
---

# Cómo se ejecuta un comando

Un shell pasa una lista ordenada de cadenas a un ejecutable. El lanzador entrega a chō los argumentos que siguen al ejecutable y al nombre del script. chō analiza esas cadenas, ejecuta la operación seleccionada y devuelve un número. La salida impresa y el estado de salida son independientes. Una persona puede leer una etiqueta de estante en stdout mientras un script usa el estado para decidir si continúa.

![El analizador de argumentos puede terminar de inmediato para la ayuda, la versión o una acción desconocida. Para un comando seleccionado resuelve las dependencias, y después los middleware del módulo, del controlador y del método envuelven la acción.](/diagrams/command.svg)

Un comando es un método de un controlador, y un controlador figura en los `controllers` de un módulo: una clase decorada con `@Module` que agrupa controladores y los proveedores de los que dependen. `ChoCommand.create` recibe el módulo raíz. Todo lo que necesita una aplicación de línea de comandos lo exporta `@chojs/command`, incluidos los decoradores de inyección de dependencias. El [glosario](/es/guide/introduction#glossary) tiene los términos compartidos con los otros tipos de aplicación.

## Elige una estructura de comandos {#choose-a-command-layout}

Usa un solo `@Main` cuando el propio ejecutable nombra la operación, como en una auditoría de archivos. Usa métodos `@Action` con nombre cuando el usuario elige un verbo, como en `library label`. Una misma aplicación usa una sola estructura. En modo de acciones con nombre, una invocación vacía también imprime la ayuda global y devuelve cero. Cada método declara los flags que acepta su analizador. Esas declaraciones también alimentan la ayuda generada. [Elige una disposición de comandos](/es/command/commands) · [Analiza flags y argumentos posicionales](/es/command/flags) · [Escribe una ayuda que coincida con la CLI](/es/command/help)

## Sigue una invocación {#follow-one-invocation}

Para `library label "The Odyssey" --shelf classics`, el shell mantiene el título entre comillas en un solo argumento. El analizador consume `label` para seleccionar la acción. Dentro de esa acción, `ctx.args._[0]` es el título y `ctx.args.shelf` es la cadena `classics`. Un middleware puede medir la ejecución o terminarla con un código de salida. Cuando la acción termina, los middleware que esperan `next()` se reanudan del método al controlador y al módulo. Una acción que termina bien sin devolver un valor da el estado cero. Un error lanzado va al `@Catch` configurado más cercano o al `onError` de la aplicación. El lanzador decide cómo informa el proceso de ese estado. [Crea una CLI de etiquetas de estante](/es/command/quick-start)

`ChoCommand.create` comprueba el cableado de forma síncrona. Ejecutar una acción resuelve su controlador y sus dependencias bajo demanda. Por eso la ayuda y la versión pueden terminar sin abrir una conexión a la base de datos. La aplicación reutiliza las dependencias inicializadas entre ejecuciones y las libera cuando se cierra. [Incrusta o lanza una aplicación de comandos](/es/command/application) · [Informa de los fallos y los códigos de salida](/es/command/errors) · [Envuelve la invocación de un comando](/es/command/middlewares)

## Páginas de esta sección {#pages-of-this-section}

| Página | Qué cubre |
| --- | --- |
| [Crea una CLI de etiquetas de estante](/es/command/quick-start) | El primer comando: instalar, declarar, lanzar, ejecutar |
| [Elige una disposición de comandos](/es/command/commands) | `@Main` o `@Action`, nombres, grupos, herencia |
| [Analiza flags y argumentos posicionales](/es/command/flags) | Declaraciones de flags, cómo se lee cada palabra, cómo se encuentra el comando |
| [Escribe una ayuda que coincida con la CLI](/es/command/help) | `@Help` y el texto que imprime `--help` |
| [Informa de los fallos y los códigos de salida](/es/command/errors) | Códigos de salida, qué imprime un fallo, `@Catch` y `onError` |
| [Envuelve la invocación de un comando](/es/command/middlewares) | `@Middlewares`, orden, middleware de clase, estado por ejecución |
| [Incrusta o lanza una aplicación de comandos](/es/command/application) | Opciones, preparación antes de un comando, el entorno, liberación |
| [Prueba el contrato de la CLI](/es/command/testing) | `run` en una prueba, salida capturada, overrides |
| [Construye un comando de auditoría de catálogo](/es/command/file-audit) | Un proyecto `@Main` completo con un lector de archivos inyectado |
| [Haz preguntas en una terminal](/es/command/prompts) | `@chojs/prompt`: texto, selección, confirmación y una terminal con guion |
| [Distribuye una CLI](/es/command/shipping) | Un ejecutable compilado, o una entrada `bin` con un shebang |
