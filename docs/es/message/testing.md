---
description: "Prueba suscripciones de mensajes sin broker en Deno, Node.js y Bun, con node:test, app.handle, un cliente tipado local y overrides de proveedores."
---

# Prueba una suscripción sin broker

Prueba un consumidor comprobando qué le ocurrió a un registro entregado. Usa la misma frontera `app.handle` para la entrada válida, la entrada inválida y la búsqueda de topic. Ejecuta el middleware y la política de errores reales.

Las pruebas de esta página usan `node:test` y `node:assert/strict`, que Deno, Node.js y Bun proporcionan. Un mismo archivo de prueba se ejecuta en los tres runtimes con estos comandos.

::: code-group

```sh [Deno]
deno test inventory_test.ts
```

```sh [Node.js]
npx tsx --test inventory_test.ts
```

```sh [Bun]
bun test inventory_test.ts
```

:::

Cada ejecutor informa de una prueba superada y de ningún fallo. Una prueba que no imprime nada no necesita ningún flag de permiso en Deno. Sin un nombre de archivo, `deno test` y `bun test` ejecutan todos los archivos cuyo nombre termina en `_test.ts`.

## Ejercita el análisis y el enrutamiento {#exercise-parsing-and-routing}

Guarda este archivo como `inventory_test.ts` junto al `app.ts` del [inicio rápido](/es/message/quick-start).

<<< @/examples/message/inventory_test.ts

Una aserción de rechazo debe coincidir con la causa esperada. De lo contrario, una errata en el topic podría hacer pasar una prueba de validación. Pasa `new TextEncoder().encode(payload)` como valor para ejercitar la entrega binaria. Proporciona `headers` y `key` de forma explícita cuando un middleware depende de ellos.

Para una suscripción que responde a quien la llama, comprueba que la réplica existe y luego decodifica `reply.value` con el formato del topic. Prueba un resultado ausente por separado de una réplica vacía correcta. [Devuelve una réplica desde una suscripción](/es/message/replies) tiene un ejemplo de quien llama así.

## Prueba a través de un contrato {#test-through-a-contract}

Cuando el productor y el manejador comparten un contrato, crea un `ChoMessageClient(localSender(app))` y haz la aserción sobre `await client.request(contract, payload)`. Esto ejercita las dos conversiones JSON y el validador de la réplica. Guarda este archivo como `shelves_test.ts` junto a `contracts.ts` y `shelves.ts` de [Comparte un contrato de mensajes entre servicios](/es/message/contracts), y ejecútalo con los mismos tres comandos.

<<< @/examples/message/shelves_test.ts

Un topic local ausente rechaza con [`CHO_MESSAGE_UNKNOWN_TOPIC`](/es/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC), y una petición que el validador rechaza, con [`CHO_MESSAGE_INVALID_MESSAGE`](/es/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE). Los timeouts, el mapeo de un error a una réplica remota y la reentrega duradera necesitan el broker correspondiente.

## Comprueba un efecto secundario {#assert-a-side-effect}

Usa `overrides` para reemplazar un mailer, un escritor o un almacén declarado por una implementación que registra las llamadas. Espera a la entrega y luego haz las aserciones sobre sus llamadas. Guarda este archivo como `stock_test.ts`. El `Stock` declarado escribiría en una base de datos, y la prueba pone en su lugar uno que registra.

<<< @/examples/message/stock_test.ts

Un override nombra un token que la aplicación declara, aquí la clase `Stock`, y `provider({ provide, factory })` construye su reemplazo. El controlador, su middleware y sus manejadores de errores siguen siendo los reales. Una aplicación creada con `ChoMessage.from` no acepta `overrides`: defínelos en la aplicación que es dueña del inyector. Para probar que HTTP ve la escritura, [comparte el inyector web](/es/message/with-web) y haz una petición al endpoint HTTP después de la entrega.

## Lo que una prueba local no cubre {#what-a-local-test-does-not-cover}

Una prueba local con `handle` ejercita un solo intento. Verifica el comportamiento específico del broker, como los commits, la reentrega y la asignación de particiones, con el adaptador elegido y un broker en ejecución: [Verificar la entrega y los reintentos de Kafka](/es/message/kafka-check) y [Entregar eventos de inventario con NATS JetStream](/es/message/jetstream) tienen los pasos.
