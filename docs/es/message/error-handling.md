---
description: "Qué devuelven @Catch y onError para resolver una entrega fallida o dejarla fallida, y qué hace después cada adaptador de broker."
---

# Decidir si una entrega fallida queda resuelta

Un manejador que lanza un error produce una entrega rechazada, salvo que el manejador de errores seleccionado la resuelva de forma explícita. Esta decisión afecta a lo que un adaptador de broker puede confirmar.

## Qué observa quien llama {#what-the-caller-observes}

| Resultado | `app.handle` o `route.handle` | El adaptador de broker puede… |
| --- | --- | --- |
| La suscripción termina con normalidad | Se resuelve con su [réplica codificada](/es/message/replies), o con `undefined` si no hay réplica | Reenviar una réplica si se admite, y después confirmar |
| `@Catch` devuelve `true` | Se resuelve con `undefined` | Confirmar sin réplica |
| `@Catch` devuelve un valor codificable distinto de `true`, `false` o `undefined` | Se resuelve con una réplica de respaldo, también para `0`, `null` o `""` | Reenviar una réplica si se admite, y después confirmar |
| `@Catch` devuelve `false` o `undefined`, o no hay ningún manejador de errores configurado | Se rechaza con el error original | Aplicar su política de fallos |
| `@Catch` lanza un error o devuelve un valor que no se puede codificar | Se rechaza con el error original. El fallo secundario se registra en el log | Aplicar su política de fallos |

Por tanto, un manejador que solo escribe en el log conserva el fallo, y no pierde ningún mensaje. Un middleware no está en esta tabla: [no puede resolver un fallo](/es/message/middlewares#a-middleware-cannot-settle-a-failure).

## Ejecuta los tres resultados {#run-the-three-outcomes}

Puede ser seguro descartar un esquema retirado, mientras que una escritura fallida necesita otro intento. Guarda este archivo como `failures.ts` en un proyecto con `@chojs/message`, como el del [inicio rápido](/es/message/quick-start).

<<< @/examples/message/failures.ts

1. El `@Catch` de `Inventory` es el manejador más cercano para su suscripción. Devuelve `true` para un esquema retirado, lo que resuelve esa entrega, y `false` para cualquier otra cosa.
2. `Returns` no declara ningún `@Catch`, así que su error llega al `onError` de la aplicación. Esa función escribe en el log y no devuelve nada, lo que deja la entrega fallida.
3. Se espera cada entrega con `await`. Una resuelta se resuelve, y una fallida se rechaza con el propio error del manejador.

::: code-group

```sh [Deno]
deno run --allow-env failures.ts
```

```sh [Node.js]
npx tsx failures.ts
```

```sh [Bun]
bun run failures.ts
```

:::

```text
skipped books.received copy-3
rejected books.received Expected a string isbn
onError books.returned Expected a copy key
rejected books.returned Expected a copy key
```

La primera entrega se resolvió: ninguna línea `rejected` sigue a `skipped`. La segunda fue al mismo `@Catch`, que devolvió `false`. La tercera muestra que `onError` vio el error y que la entrega falló igualmente. En Deno, `--allow-env` permite que chō lea sus dos variables de depuración sin pedir permiso.

## Elige quién decide la política {#choose-the-policy-owner}

chō selecciona el [`@Catch`](/api/message#symbol-Catch) más cercano en el método, el controlador o el módulo de funcionalidad que lo declara. Si no hay ninguno, usa el `onError` de la aplicación. Exactamente un manejador recibe la excepción, y se le llama una vez por entrega. El error llega tal como se lanzó: el de la propia aplicación, o un `ChoError` con un código para un error que chō encontró, como `CHO_MESSAGE_INVALID_MESSAGE` o `CHO_MESSAGE_INVALID_REPLY`.

Un manejador de errores es una función `(error, ctx)` o una clase con un método `handle(error, ctx)`. Puede ser asíncrono. El inyector crea la clase, como una clase de middleware, así que debe ser un proveedor visible para el módulo de funcionalidad. Una que no se puede crear detiene `ChoMessage.create` con `CHO_MESSAGE_CREATE_FAILED`, y un `onError` que no es ni una función ni una clase así, con `CHO_CORE_INVALID_ERROR_HANDLER`.

## Qué hace cada transporte con un fallo {#what-each-transport-does-with-a-failure}

Para una petición, lanza `new ReplyError(404, "Unknown copy")` cuando quien llama debe recibir un fallo público concreto. chō aplica primero el `@Catch` seleccionado. Si el fallo llega a Core NATS, un solicitante tipado puede reconocerlo con `isReplyError(error, 404)`. Para un evento duradero, un [`ReplyError`](/api/message#symbol-ReplyError) sigue la política de fallos ordinaria. [Devuelve una réplica desde una suscripción](/es/message/replies#tell-the-requester-what-failed) tiene sus reglas.

| Transporte | Una entrega que sigue fallida |
| --- | --- |
| `app.handle` | Se rechaza con el error. La entrega manual hace un solo intento |
| [Core NATS](/es/message/nats#map-a-failure-for-the-caller) | Una petición se responde con una réplica de error de servicio. Un evento publicado sin dirección de réplica se pierde, y se registra en `cho:nats` |
| [JetStream](/es/message/jetstream#choose-the-failure-policy) | Se entrega de nuevo tras una espera, y después se publica como dead letter y se termina |
| [Kafka](/es/message/kafka#choose-the-failure-policy) | Se intenta de nuevo en su partición, y después se publica como dead letter y se confirma. Sin un topic de dead letter, el consumidor se detiene |

Un [`CHO_MESSAGE_INVALID_MESSAGE`](/es/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) no manejado se salta los reintentos ordinarios en Kafka y JetStream, y Core NATS lo responde con `400 Bad Request`. Una réplica de respaldo devuelta por `@Catch` se envía como réplica correcta en Core NATS y evita los reintentos y las dead letters en los transportes duraderos.

Para encontrar el código que lleva un error, consulta [Diagnosticar un fallo de la aplicación](/es/reference/errors). Para observar cada entrega fallida, activa el log `cho:message` como describe [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging).
