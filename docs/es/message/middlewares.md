---
description: "Envuelve los manejadores de mensajes con middleware de función y de clase, omite una entrega a propósito y ve por qué un middleware no resuelve un fallo."
---

# Envolver el procesamiento de mensajes

Usa middleware para medir el tiempo de manejo, adjuntar metadatos de la entrega o filtrar mensajes antes de llamar al consumidor. Para el mensaje entrante, chō invoca los middleware del módulo de funcionalidad, del controlador y del método, en ese orden, y cada grupo en el orden de declaración.

## Ejecuta una función y una clase {#run-a-function-and-a-class}

Un middleware es una función `(ctx, next)`, o una clase con un método `handle(ctx, next)`. Guarda este archivo como `middlewares.ts` en un proyecto con `@chojs/message`, como el del [inicio rápido](/es/message/quick-start). Entrega un mismo envío dos veces, y después uno mal formado.

<<< @/examples/message/middlewares.ts

1. `audit` envuelve el resto de la cadena. `await next()` se resuelve cuando el manejador ha terminado y se rechaza con su error.
2. `Once` es una clase. chō la crea a través del inyector, así que aparece en `providers` y nombra su propia dependencia con `@Injectable([Seen])`. Una sola instancia atiende todas las entregas, también las concurrentes. Guarda los datos de cada entrega en `ctx.state`, que es un mapa nuevo para cada entrega.
3. `@Middlewares(audit, Once)` aplica ambos a todas las suscripciones del controlador. En un método, el decorador se aplica solo a esa suscripción.

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts
```

```sh [Node.js]
npx tsx middlewares.ts
```

```sh [Bun]
bun run middlewares.ts
```

:::

```text
received 9780140268867
handled books.received copy-17
handled books.received copy-17
failed books.received copy-18
rejected: Expected a string isbn
```

La segunda entrega imprime `handled` y ningún `received`: `Once` retornó antes de `next()`, así que el manejador no se ejecutó y la entrega quedó resuelta como manejada de todos modos. En Deno, `--allow-env` permite que chō lea sus dos variables de depuración sin pedir permiso.

## Un middleware no puede resolver un fallo {#a-middleware-cannot-settle-a-failure}

Las dos últimas líneas de la salida son la regla. `audit` capturó el error del manejador y retornó con normalidad, y `app.handle` se rechazó igualmente. Cuando `next()` se rechaza, la entrega ha fallado, aunque un middleware capture el error. Un middleware puede examinar el error, escribirlo en el log o lanzar otro en su lugar. No puede convertir la entrega en una manejada.

Solo un manejador de errores resuelve una entrega fallida: [`@Catch`](/api/message#symbol-Catch) en el método, el controlador o el módulo de funcionalidad, o el `onError` de la aplicación, devolviendo `true` o una réplica. [Decidir si una entrega fallida queda resuelta](/es/message/error-handling) tiene las reglas. Un bloque `finally` alrededor de `next()` se ejecuta también para una entrega fallida, lo que lo convierte en el lugar para medir tiempos y limpiar.

## Filtra de forma deliberada {#filter-deliberately}

Un filtro retorna antes de `next()`. Decláralo junto a `audit` e inclúyelo en `@Middlewares(audit, currentEdition, Once)`.

```ts
const currentEdition: ChoMessageMiddlewareFn = async (ctx, next) => {
  if (ctx.headers.edition === "retired") return;
  await next();
};
```

Retornar antes de `next()` omite el resto de la cadena y **resuelve la entrega como correcta**. Úsalo para los registros que quieres descartar: un adaptador de broker los confirma. Lanza un error para dejar una entrega fallida. Lo que devuelve un middleware se ignora, así que devolver `false` no pide un reintento.

Llama a `next()` una vez como máximo. Una segunda llamada hace fallar la entrega con [`CHO_CORE_NEXT_CALLED_TWICE`](/es/reference/error-codes#CHO_CORE_NEXT_CALLED_TWICE). Su promesa se resuelve con `void`: un middleware no ve la réplica de la suscripción y no puede sustituirla. Un middleware que llama a `next()` deja la réplica intacta. Omitir la llamada completa la entrega sin réplica.

## Comparte dependencias y estado {#share-dependencies-and-state}

Una clase de middleware se crea en el ámbito del módulo de funcionalidad que la usa, así que debe ser un proveedor visible allí. Una clase sin método `handle` detiene `ChoMessage.create` con `CHO_CORE_INVALID_MIDDLEWARE`, y una cuya dependencia no se puede resolver, con `CHO_MESSAGE_CREATE_FAILED`.

Los lectores de argumentos y la validación se ejecutan después de todos los middleware, justo antes del manejador. Por tanto, un middleware que omite el manejador nunca analiza el valor, y el `ctx.state` establecido en un middleware lo puede leer un [lector propio](/es/message/arguments#write-a-reader-of-your-own).
