---
description: "Activa los contextos de depuración de chō con CHO_DEBUGLOG para trazar rutas, inyección de dependencias, comandos y entrega de mensajes."
---

# Traza el enrutamiento, la inyección y la entrega

Selecciona un contexto de depuración antes de crear la aplicación. chō escribe sus diagnósticos en stderr, lo que deja el stdout de un comando libre para su propia salida.

| Contexto | Úsalo para inspeccionar |
| --- | --- |
| `cho:di` | Ámbitos de módulo, resoluciones, creación de proveedores y fallos |
| `cho:web` | Pares método/ruta registrados, errores de arranque y excepciones de ruta |
| `cho:openapi` | Validadores que el documento OpenAPI describe sin esquema, y el error de un conversor que falló |
| `cho:asyncapi` | Validadores que el documento AsyncAPI describe sin esquema, y el error de un conversor que falló |
| `cho:command` | Acciones descubiertas, los argumentos de cada ejecución, el comando seleccionado, su duración y su estado de salida |
| `cho:message` | Topics completos, creación del grafo, validadores en rutas a las que les falta `validate()` y fallos de entrega |
| `cho:kafka` | Suscripción, reintentos, gestión de dead letter, fallos de commit y apagado |
| `cho:nats` | Suscripciones core, consumidores duraderos de stream, reintentos, entrega a dead letter y apagado |

`CHO_DEBUGLOG` acepta un nombre o varios, separados por comas. Un nombre que termina en `*` selecciona todos los contextos que empiezan por él, así que `CHO_DEBUGLOG='cho:*'` los selecciona todos. `CHO_DEBUG=1` también activa todos los contextos.

## Traza una aplicación HTTP {#trace-an-http-application}

En la carpeta del inicio rápido de HTTP, [Sirve un libro como JSON](/es/web/quick-start), ejecuta su `main.ts` con dos contextos. Los comandos son para un shell POSIX.

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web,cho:di deno run --allow-env --allow-net main.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web,cho:di npx tsx main.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web,cho:di bun run main.ts
```

:::

La traza muestra el grafo de módulos, las instancias que se crearon y la ruta con su manejador. La última línea es el stdout de `main.ts`. Las horas cambian en cada ejecución.

```text
15:58:56.238 cho:di module Library: 2 declarations
15:58:56.239 cho:di graph of Library built: 1 modules +1ms
15:58:56.239 cho:di created Books in module Library +0ms
15:58:56.239 cho:di created Library in module Library +0ms
15:58:56.240 cho:di module Library initialized +0ms
15:58:56.240 cho:di resolve Books in module Library
15:58:56.240 cho:web GET /api/books/:id -> Books.find
15:58:56.241 cho:web application Library created +3ms
Library listening on http://127.0.0.1:3000
```

En Deno, chō necesita permiso para leer `CHO_DEBUG` y `CHO_DEBUGLOG`. Lee ambas cuando se crea una aplicación, las hayas definido o no. `--allow-env` concede todas las variables. El flag más restringido que no se detiene en una solicitud de permiso es `--allow-env=CHO_DEBUG,CHO_DEBUGLOG`: solo con `CHO_DEBUGLOG`, Deno sigue preguntando por `CHO_DEBUG`.

En un host que proporciona directamente los bindings de entorno, llama a [`setEnv(bindings)`](/es/guide/environment) desde el paquete de tu aplicación antes de crear la aplicación. La fuente del entorno es global al proceso, y un logger lee el ajuste cuando se construye.

## Traza un comando {#trace-a-command}

En la carpeta del inicio rápido de comandos, [Crea una CLI de etiquetas de estante](/es/command/quick-start), ejecuta su `cli.ts` con `cho:command`.

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:command deno run --allow-env cli.ts label "The Odyssey" -s classics
```

```sh [Node.js]
CHO_DEBUGLOG=cho:command npx tsx cli.ts label "The Odyssey" -s classics
```

```sh [Bun]
CHO_DEBUGLOG=cho:command bun run cli.ts label "The Odyssey" -s classics
```

:::

```text
15:59:08.461 cho:command actions mode: label (Catalog.label)
15:59:08.462 cho:command run [ "label", "The Odyssey", "-s", "classics" ]
[classics] The Odyssey
15:59:08.462 cho:command label (Catalog.label) exited 0 +0ms
```

La primera línea enumera las acciones que encontró la aplicación. La segunda muestra las palabras que recibió `run`, y la última nombra el método seleccionado y su estado de salida. Solo `[classics] The Odyssey` está en stdout: añade `2>/dev/null` al comando para ver únicamente la salida. Ejecuta `label` sin título y la última línea termina con `exited 2`.

## Usa la traza para aislar un fallo {#use-the-trace-to-isolate-a-failure}

1. **Un método HTTP nunca se ejecuta.** Busca su método y su ruta completos en `cho:web`. Compara el verbo, el prefijo de la aplicación y el orden de las rutas literales y con parámetros. Con una ruta que no coincide, el adaptador responde antes del middleware de ruta.
2. **Una dependencia no se puede crear.** Busca el primer fallo en `cho:di`. El módulo nombrado es donde la dependencia debe ser visible. Inspecciona el `cause` del error original si falló una factoría.
3. **Un mensaje de Kafka aparece dos veces.** Inspecciona `cho:message` en busca de fallos del manejador y `cho:kafka` en busca de reintentos o errores de commit. Un manejador que termina bien puede ir seguido de un commit de offset fallido.
4. **Una CLI devuelve un estado inesperado.** Comprueba qué acción seleccionó `cho:command`. Después compara los valores devueltos por el comando, el middleware y el manejador de errores con la tabla de códigos de salida de [Informa de los fallos y los códigos de salida](/es/command/errors).

Para los fallos agrupados por código y por síntoma, consulta [Diagnosticar un fallo de la aplicación](/es/reference/errors).
