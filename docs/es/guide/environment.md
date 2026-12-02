---
description: "Lee variables de entorno y detecta el runtime con env, envBool, envNum y engine, en Deno, Node.js, Bun y Cloudflare Workers."
---

# Leer la configuración en distintos runtimes

Las aplicaciones web, de comandos y de mensajes pueden importar las mismas utilidades de entorno desde su propio paquete. Por ejemplo, un consumidor de mensajes puede leer la URL de su broker y su configuración al arrancar. En un proyecto con `@chojs/message` instalado, guarda esto como `config.ts`:

```ts
import { engine, env, envBool, envNum } from "@chojs/message";

const broker = env("NATS_URL") ?? "localhost:4222";
const verbose = envBool("VERBOSE");
const configured = envNum("BATCH_SIZE");
const batchSize = Number.isInteger(configured) && configured > 0 ? configured : 50;
if (verbose) console.log(engine(), broker, batchSize);
```

Ejecútalo con dos variables definidas. En Deno, `--allow-env` concede acceso al entorno. El propio chō lee allí `CHO_DEBUG` y `CHO_DEBUGLOG` cuando se crea una aplicación, así que los comandos de Deno de este sitio siempre pasan el flag.

::: code-group

```sh [Deno]
VERBOSE=1 BATCH_SIZE=200 deno run --allow-env config.ts
```

```sh [Node.js]
VERBOSE=1 BATCH_SIZE=200 npx tsx config.ts
```

```sh [Bun]
VERBOSE=1 BATCH_SIZE=200 bun run config.ts
```

:::

La salida es el runtime, el broker y el tamaño del lote: `deno localhost:4222 200` en Deno, con `node` o `bun` como primera palabra en los otros dos. Con `BATCH_SIZE` vacía o ausente, el último valor es el de reserva, `50`.

| Exportación | Comportamiento |
| --- | --- |
| `env(key)` | Devuelve una cadena (incluida una cadena vacía), o `undefined` si la variable no existe o no es accesible. |
| `envBool(key)` | Acepta `1`, `true`, `yes` y `on`, sin distinguir mayúsculas de minúsculas. Todos los demás valores dan `false`. |
| `envNum(key)` | Aplica la conversión `Number` de JavaScript. Un valor ausente, vacío o no numérico da `NaN`. |
| `engine(): EngineType` | Identifica el host actual como `node`, `deno`, `bun`, `workerd`, `edge` o `unknown`. Consulta [Compatibilidad con los runtimes](/es/reference/compatibility) al elegir un adaptador. |

Como `envNum` devuelve `NaN` para una variable que no es un número, comprueba el resultado antes de usarlo, como hace `batchSize` arriba.

## Suministrar los bindings del Worker antes del arranque {#supply-worker-bindings-before-startup}

Un Worker no tiene `process.env`. En el punto de entrada de un [Worker](/es/guide/cloudflare-workers), entrega primero sus bindings a `setEnv`:

```ts
import { env as bindings } from "cloudflare:workers";
import { env, setEnv, type EnvSource } from "@chojs/web";

const source: EnvSource = bindings;
setEnv(source);
const branch = env("BRANCH") ?? "central";
```

Llama a `setEnv` antes de crear la aplicación para que el código de arranque y los loggers recién creados vean los bindings. La fuente configurada la comparten los tres paquetes de aplicación durante toda la vida del programa. Suministra aquí los ajustes de todo el despliegue y mantén los valores propios de una petición en el contexto de la petición.

Un `EnvSource` también puede ser una función de búsqueda como `key => settings.get(key)`. chō busca allí primero. Si el resultado no es una cadena o la búsqueda lanza un error, prueba con `process.env` cuando está disponible. Usa `setEnv(undefined)` para restaurar la búsqueda en el proceso. Las utilidades también las exporta [`@chojs/core/utils`](/api/core-utils), el paquete interno desde el que las importan los propios paquetes del framework. Una aplicación las importa desde su paquete de aplicación. Un proyecto con una versión anterior a la 3.8.0 no tiene estas exportaciones: consulta las [notas de actualización](/es/guide/upgrade-notes).
