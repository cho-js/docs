---
description: "Qué cambió entre chō 3.4 y 3.9 y qué debe saber un proyecto fijado a una versión 3.x anterior antes de seguir este sitio."
---

# Notas de actualización

Este sitio describe chō 3.9. Los paquetes del framework comparten un mismo número de versión, y `cho --version` imprime la versión de la CLI. Un proyecto fijado a una versión 3.x anterior difiere de las páginas en los puntos siguientes. Cada fila indica la versión que introdujo lo que usan las páginas.

| Desde | Qué usan las páginas | En un proyecto anterior |
| --- | --- | --- |
| 3.9.0 | [Documentos AsyncAPI](/es/message/asyncapi) de `@chojs/asyncapi` | No disponible. |
| 3.8.0 | `env`, `envBool`, `envNum`, `setEnv` y `engine`, exportados por `@chojs/web`, `@chojs/command` y `@chojs/message` ([Leer la configuración en distintos runtimes](/es/guide/environment)) | En 3.7.1, importa `engine`, `env`, `env_bool`, `env_num` y `set_env` desde `@chojs/core/utils`. |
| 3.8.0 | `cho add`, `cho serve` y `cho generate` | La CLI 3.7 solo tiene `cho new`. |
| 3.6.0 | [Validadores Standard Schema](/es/guide/standard-schema), [configuración de módulos](/es/di/configured-modules) y [WebSockets](/es/web/websockets) | No disponible. |
| 3.5.0 | [`HttpError`](/es/web/error-handling) y los códigos de error de [`ChoError`](/es/reference/errors) | No disponible en 3.4.0. |

## Tipos de validador anteriores a 3.6.0 {#validator-types-from-before-3-6-0}

Sustituye las importaciones de `ChoWebValidator<T>` y `ChoMessageValidator<T>` por `ChoValidator<T>` de `@chojs/web` o `@chojs/message`. Usa `ChoParseValidator<T>` cuando tu propio código necesite específicamente invocar `parse`. Los objetos existentes basados en `parse` no necesitan envoltorio: un objeto con un método `parse(value)` sigue siendo un validador.

## Espacios de trabajo creados con la CLI 3.7 {#workspaces-created-by-the-3-7-cli}

- **Un espacio de trabajo de Deno** creado con `cho new` 3.7 tiene un `deno.json` en la raíz y no tiene `package.json`. `cho serve` sigue ejecutando sus aplicaciones. `cho add` lo rechaza con un mensaje que lo explica: el espacio de trabajo actual se describe con un `package.json` raíz con nombre y con `workspaces`, que Deno, Node.js y Bun saben leer. Añade ese archivo antes de usar `cho add`.
- **Un espacio de trabajo de Node.js o Bun** creado con 3.7 funciona tal cual. Su lista `workspaces` solo tiene `apps/*`, y `cho add` añade `libs/*` la primera vez que se añade una biblioteca.
- **Una entrada de proyecto sin `type`** en `cho.json` es una aplicación. No hay que cambiar nada.
