---
description: "Devuelve un valor desde un método @Subscribe como réplica de un mensaje, añádele cabeceras e informa de un fallo al solicitante con ReplyError."
---

# Devuelve una réplica desde una suscripción

Una suscripción puede devolver un valor a quien la llama. En la entrega local, `await app.handle(topic, delivery)` devuelve la réplica codificada, o `undefined` si el manejador termina sin ninguna. El ejemplo de abajo es una búsqueda de estante en el topic `books.locate`. Las páginas siguientes conservan esta búsqueda y le añaden cosas: [un contrato](/es/message/contracts) con un cliente tipado, y luego [una conexión NATS](/es/message/nats).

## Ejecuta una búsqueda de estante {#run-a-shelf-lookup}

En un proyecto con `@chojs/message`, como el del [inicio rápido](/es/message/quick-start), guarda el ejemplo como `replies.ts`. La petición lleva el ID de un ejemplar como texto plano, y la réplica es la etiqueta del estante como texto plano. Un ejemplar desconocido es un fallo del que el solicitante debe enterarse, así que el manejador lanza un `ReplyError` con un código y una descripción.

<<< @/examples/message/replies.ts

`ctx.text()` lee el ID del ejemplar sin comillas. El camino de éxito devuelve un string, que chō envía como sus bytes UTF-8. Quien llama comprueba que hay una réplica antes de decodificar sus bytes. Para el ejemplar desconocido, `handle` rechaza con el propio `ReplyError`, y quien llama lee su `code` y su `description`.

::: code-group

```sh [Deno]
deno run --allow-env replies.ts
```

```sh [Node.js]
npx tsx replies.ts
```

```sh [Bun]
bun run replies.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

En Deno, `--allow-env` deja que chō lea sus dos variables de depuración sin pedir permiso.

## Elige el formato de la réplica {#choose-the-reply-format}

Estas reglas se aplican a una suscripción declarada con un string de topic. Una [suscripción de contrato](/es/message/contracts) codifica como JSON el valor de retorno del manejador, incluido un string. Su cliente tipado decodifica ese JSON y ejecuta el validador de la réplica si se proporcionó uno.

| La suscripción devuelve | Lo que recibe quien llama |
| --- | --- |
| Nada o `undefined` | `undefined`. El manejo tuvo éxito sin réplica |
| Un string | Sus bytes UTF-8. Léelos con `new TextDecoder().decode(reply.value)` |
| Un `ArrayBuffer`, un typed array o un `DataView` | Datos binarios. Para una vista, solo se incluyen los bytes de su rango |
| Un valor JSON como un objeto, un array, un booleano, un número o `null` | JSON en UTF-8. Léelo con `JSON.parse(new TextDecoder().decode(reply.value))` |

Un [`Reply`](/api/message#symbol-Reply) lleva los bytes codificados en `value` y unos `headers` opcionales de tipo string. Un array de bytes de longitud cero o un string vacío produce una réplica con cero bytes. Comprueba `reply === undefined` cuando la distinción importa. Si la serialización falla, por ejemplo porque un objeto devuelto contiene un ciclo, chō envía [`CHO_MESSAGE_INVALID_REPLY`](/es/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) al [manejador de errores](/es/message/error-handling) seleccionado.

## Añade cabeceras a una réplica {#attach-headers-to-a-reply}

Importa [`ChoMessageReply`](/api/message#symbol-ChoMessageReply) desde `@chojs/message` cuando quien llama también necesita metadatos. En `replies.ts`, reemplaza `return shelf;` por lo siguiente.

```ts
return new ChoMessageReply(shelf, {
  headers: { "Content-Type": "text/plain" },
});
```

Quien llama lee `reply.headers?.["Content-Type"]` y decodifica `reply.value` como antes. Añade esa expresión al `console.log` de la búsqueda correcta y la primera línea de la ejecución pasa a ser `copy-17 B2 text/plain`. El envoltorio funciona tanto en las suscripciones como en los manejadores [`@Catch`](/api/message#symbol-Catch). Para una confirmación solo con cabeceras, devuelve `new ChoMessageReply(undefined, { headers: { "X-Result": "accepted" } })`. Quien llama recibe una réplica presente con cero bytes de payload. Un objeto simple como `{ value, headers }` se codifica como JSON ordinario.

## Dile al solicitante qué falló {#tell-the-requester-what-failed}

Lanza [`ReplyError`](/api/message#symbol-ReplyError) en el manejador para un fallo del que se debe informar al solicitante: `new ReplyError(404, "Unknown copy")`. Un adaptador cuyo broker tiene réplicas responde con ese código y esa descripción, y un cliente tipado rechaza con el mismo `ReplyError`. Las reglas de la clase:

- `code` es un número entero, 1 o mayor. Los códigos de estado HTTP son los que un solicitante espera, y nada los impone.
- `description` es un string no vacío de una sola línea. Se envía. Un `cause` dado en el tercer argumento se registra en el log y nunca se envía.
- Cualquier otra cosa lanza [`CHO_MESSAGE_INVALID_REPLY_ERROR`](/es/reference/error-codes#CHO_MESSAGE_INVALID_REPLY_ERROR) cuando se construye el error.
- No es un `ChoError`. Compáralo con `isReplyError(error)` o `isReplyError(error, 404)`.
- Va primero al `@Catch` seleccionado, como cualquier error. Para un mensaje que no pide réplica, y en Kafka, es una entrega fallida como cualquier otra.

Cualquier otro error no le dice nada de sí mismo al solicitante: el mensaje original se queda en los logs del servicio. En NATS el solicitante recibe un `500` por defecto, o un `400` para una petición que la validación rechazó, y la opción `errorReply` del linker puede elegir otra respuesta para esos errores. Así que lanza `ReplyError` donde el manejador sabe qué decir, y reserva `errorReply` para los errores que no previó.

Un [`@Catch`](/api/message#symbol-Catch) que devuelve un valor hace otra cosa: resuelve la entrega con ese valor como una réplica ordinaria y correcta. En `replies.ts`, importa `Catch` y añade esta línea entre `@Subscribe("locate")` y el método.

```ts
@Catch((error) => isReplyError(error, 404) ? "unshelved" : false)
```

La segunda línea de la ejecución pasa a ser `copy-99 unshelved`, y el solicitante ya no puede distinguir un fallo de un estante más que por el texto. Devolver `false` deja todos los demás fallos visibles para quien llama.

## Recibe la réplica a través de un broker {#receive-the-reply-through-a-broker}

La entrega directa devuelve la réplica a quien llama localmente. Con el [adaptador de NATS](/es/message/nats), quien llama de forma remota recibe tanto los bytes como las cabeceras. El [adaptador de Kafka](/es/message/kafka) y una ruta consumida desde un [stream de JetStream](/es/message/jetstream) ignoran las réplicas devueltas. Publica un evento de seguimiento cuando otro consumidor necesita el resultado: [Leer y manejar una entrega](/es/message/handlers#publish-a-follow-up-event-from-a-handler) tiene el patrón.

Devuelve un valor simple cuando quien llama solo necesita el resultado decodificado. Para metadatos de transporte, devuelve un `ChoMessageReply` con cabeceras. El `request` de un cliente tipado devuelve solo el payload decodificado, así que quien necesita las cabeceras lee la réplica en bruto del broker.
