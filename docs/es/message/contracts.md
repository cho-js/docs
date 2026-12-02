---
description: "Declara una vez un topic con su petición y su réplica en un contrato, manéjalo con @Subscribe y llámalo con un cliente tipado en memoria o sobre NATS."
---

# Comparte un contrato de mensajes entre servicios

Un contrato de mensajes define el topic y los tipos de la petición y de la réplica. Ambos servicios importan el mismo contrato. Esta página da un contrato a la búsqueda de estante de [Devuelve una réplica desde una suscripción](/es/message/replies): el mismo topic `books.locate`, el mismo ID de ejemplar de entrada y la misma etiqueta de estante de salida, el mismo `ReplyError` para un ejemplar desconocido. El cliente se ejecuta primero sobre un emisor local y después sobre NATS, sin cambios en el contrato ni en el suscriptor.

Los archivos van en un proyecto con `@chojs/message`, como el del [inicio rápido](/es/message/quick-start).

## Define la búsqueda {#define-the-lookup}

Guarda el contrato como `contracts.ts`. No importa nada de una aplicación, así que ambos servicios pueden importarlo, como archivo o como paquete. Esta búsqueda acepta un ID de ejemplar y devuelve una etiqueta de estante. Ambos son cadenas no vacías codificadas como JSON, con las comillas incluidas en la transmisión.

<<< @/examples/message/contracts.ts

`nonemptyText.parse` acepta una entrada desconocida, rechaza un valor en blanco y devuelve el texto recortado. Usarlo tanto para `request` como para `reply` define el formato de transmisión en ambas direcciones. El manejador que recibe y el cliente que solicita ejecutan sus respectivas comprobaciones.

Un Standard Schema puede describir tipos de entrada y de salida distintos. Para un validador que solo tiene parse, chō infiere ambos a partir del resultado una vez resuelto. Para un evento, omite `reply` y usa `client.publish`. Si solo necesitas tipos en tiempo de compilación, usa `contract<Request, Reply>({ topic })`. Los parámetros de tipo por sí solos no realizan comprobaciones en tiempo de ejecución.

Un contrato habla JSON en ambas direcciones. Eso es lo único que cambió en la transmisión respecto a la búsqueda de la página anterior: un manejador declarado con una cadena de topic lee el texto `copy-17` y responde el texto `B2`, y este recibe `"copy-17"` y responde `"B2"`, con las comillas.

## Implementa el suscriptor {#implement-the-subscriber}

Guarda el suscriptor como `shelves.ts` junto al contrato.

<<< @/examples/message/shelves.ts

`@Subscribe(LocateCopy)` proporciona la petición decodificada, seguida de un contexto de entrega opcional. Ya declara cómo leer el payload, así que añadir [`@Args`](/api/message#symbol-Args) al mismo método es un error. [`validate()`](/api/message#symbol-validate) ejecuta el validador de la petición en la ruta receptora. Un cliente comprueba el validador de la réplica cuando lee la respuesta.

Usa el topic completo en el contrato. Los topics del módulo de funcionalidad y del controlador que lo declaran deben coincidir con sus segmentos iniciales. Si la aplicación usa un prefijo de despliegue como `staging`, pon ese prefijo en las opciones de la aplicación y en las del cliente. Ambos se dirigen entonces a `staging.books.locate` con el mismo contrato.

Para indicar al solicitante que una búsqueda falló, el manejador lanza [`ReplyError`](/api/message#symbol-ReplyError) con un código y una descripción de una línea. Esa es la regla en todas las páginas de esta sección. Lo que devuelve un manejador de errores, en cambio, es una réplica ordinaria, y el cliente intentaría leerla como una etiqueta de estante.

## Prueba ambos resultados en memoria {#try-both-outcomes-in-memory}

Guarda el llamador como `lookup.ts`. [`localSender(app)`](/api/message#symbol-localSender) es un emisor que entrega a la aplicación en el mismo proceso, así que el cliente tipado se ejecuta sin broker.

<<< @/examples/message/lookup.ts

::: code-group

```sh [Deno]
deno run --allow-env lookup.ts
```

```sh [Node.js]
npx tsx lookup.ts
```

```sh [Bun]
bun run lookup.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

La ejecución pasa por la codificación JSON, la validación, el manejador y la decodificación de la réplica. Con un emisor local, una entrega fallida rechaza la petición con el propio error: aquí el `ReplyError`, y el error original para cualquier otra cosa que lance el manejador. En Deno, `--allow-env` permite que chō lea sus dos variables de depuración sin una solicitud de permiso.

## Envía a través de un broker {#send-through-a-broker}

Sobre un broker, el cliente se construye sobre el emisor de un linker. `linker.sender` existe en cuanto se construye el linker. En NATS envía una vez que se ha llamado a `app.start()`, y antes rechaza con [`CHO_NATS_NOT_STARTED`](/es/reference/error-codes#CHO_NATS_NOT_STARTED). Un proceso que solo pregunta no tiene manejador: aun así crea un `ChoMessage` con el linker y lo inicia, porque la aplicación es la dueña de la conexión.

Guarda este archivo como `client.ts`. Es todo el servicio solicitante.

<<< @/examples/message/nats-client.ts

`contracts.ts` es el archivo de esta página, sin cambios, y también lo es el suscriptor de `shelves.ts`. `transport.ts` y el worker que responde vienen de [Pide una réplica a un servicio sobre NATS](/es/message/nats): sigue primero sus pasos 1 a 4, para que estén en ejecución un servidor NATS y el worker. Después ejecuta `client.ts` en una segunda terminal.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env client.ts
```

```sh [Node.js]
npx tsx client.ts
```

```sh [Bun]
bun run client.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

Proporciona `prefix` y un timeout de petición por defecto en el cliente. Las llamadas individuales aceptan `headers` y `key`, y las peticiones pueden sobrescribir `timeout` en milisegundos. Sin él, el emisor de NATS espera 1000 ms. Kafka conserva la clave y admite `publish`. Core NATS admite tanto `publish` como `request` e ignora las claves. Para una confirmación de almacenamiento en NATS, usa el [publicador de JetStream](/es/message/jetstream#publish-with-a-storage-acknowledgment).

| Lo que observa el solicitante | Cómo manejarlo |
| --- | --- |
| El manejador lanzó un `ReplyError` | Compara con `isReplyError(error, 404)` o lee sus propiedades públicas `code` y `description` |
| El manejador lanzó cualquier otro error | Sobre un broker, un `ReplyError` con código `500` y sin detalles del error original. Con `localSender`, el error original |
| La petición no superó el validador del suscriptor | Sobre un broker, un `ReplyError` con código `400`. Con `localSender`, `CHO_MESSAGE_INVALID_MESSAGE` |
| No hay suscriptor de Core NATS o la petición expira | Compara [`CHO_MESSAGE_NO_RESPONDERS`](/es/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS) o [`CHO_MESSAGE_REQUEST_TIMEOUT`](/es/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) con `isChoError` |
| El emisor solo admite publicación | `request` rechaza con [`CHO_MESSAGE_NO_REPLIES`](/es/reference/error-codes#CHO_MESSAGE_NO_REPLIES) |
| La respuesta es JSON mal formado o el validador de la réplica la rechaza | Inspecciona [`CHO_MESSAGE_UNEXPECTED_REPLY`](/es/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) y su causa |

Una respuesta vacía se decodifica como `undefined` antes de que se ejecute el validador de la réplica. Para quienes necesitan los bytes en bruto o las cabeceras de la réplica, usa la [conexión de NATS](/es/message/nats#use-the-connection-directly). Para ver la cuarta fila, detén el worker y ejecuta `client.ts` de nuevo: ambas líneas terminan con `CHO_MESSAGE_NO_RESPONDERS`.

## Usa tipos distintos en la transmisión y en el manejador {#use-different-types-on-the-wire-and-in-the-handler}

Para una RPC que acepta un ID decimal, usa un esquema cuya entrada sea una cadena y cuya salida sea un número. Ambos lados importan el mismo contrato. Aquí la réplica también viaja como cadena. El ejemplo usa Zod 4, que es una biblioteca Standard Schema. Añádela al proyecto.

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

Guarda este archivo como `next-id.ts` y ejecútalo con `deno run --allow-env next-id.ts`, `npx tsx next-id.ts` o `bun run next-id.ts`.

<<< @/examples/message/next-id.ts

Imprime `number 42`: quien llama envió la cadena `"41"` y recibió un número.

Los cuatro parámetros del contrato son `Contract<Request, Reply, Sent, Returned>`. Aquí son `number, number, string, string`. El cliente serializa el valor enviado; el suscriptor valida la petición decodificada. El manejador devuelve la entrada del esquema de la réplica; quien llama valida y transforma la réplica decodificada. Un valor de réplica rechazado produce `CHO_MESSAGE_UNEXPECTED_REPLY`. Una excepción lanzada dentro de la función de validación de Standard Schema se propaga a quien llama. Para validadores que solo tienen parse o un tipo de entrada no especificado, la inferencia del contrato usa la salida como tipo de transmisión.
