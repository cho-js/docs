---
description: "Cómo chō une un prefijo, un topic de módulo, un topic de controlador y un argumento de @Subscribe en un topic exacto, y los errores de un nombre erróneo."
---

# Nombra un topic

Los topics son nombres exactos que distinguen mayúsculas de minúsculas. Elige nombres en los que productor y consumidor puedan ponerse de acuerdo de forma independiente. Por ejemplo, el topic completo `prod.library.books.received` se puede componer a partir de cuatro piezas opcionales:

| Parte | Se declara en | Ejemplo |
| --- | --- | --- |
| Espacio de nombres del despliegue | La opción `prefix` de `ChoMessage.create` o `from` | `prod` |
| Espacio de nombres de la funcionalidad | El `topic` del módulo que declara | `library` |
| Espacio de nombres del controlador | El `topic` del controlador | `books` |
| Evento | El argumento de `@Subscribe` | `received` |

chō une las partes no vacías con un punto. Un módulo que importa una funcionalidad no aporta ningún espacio de nombres adicional a las suscripciones de esa funcionalidad. `@Subscribe("")` hereda las partes que lo rodean, siempre que el topic final tenga al menos un segmento.

## Mira el topic completo {#see-the-complete-topic}

Guarda este archivo como `topics.ts` en un proyecto con `@chojs/message`, como el del [inicio rápido](/es/message/quick-start). Declara las cuatro partes e imprime el resultado de unirlas.

<<< @/examples/message/topics.ts

::: code-group

```sh [Deno]
deno run --allow-env topics.ts
```

```sh [Node.js]
npx tsx topics.ts
```

```sh [Bun]
bun run topics.ts
```

:::

```text
prod.library.books.received -> Inventory.receive
Received 9780140268867 on prod.library.books.received
```

`app.routes` enumera cada topic completo con el nombre de su manejador. Usa ese topic completo para `app.handle` y para tu productor: `ctx.topic` muestra que el manejador ve el mismo nombre. La clave de la entrega puede identificar un libro o un envío. No interviene en la selección del método. Para ver una tabla de los topics con sus módulos y su middleware, consulta [Inspeccionar las suscripciones de mensajes](/es/message/graph).

## Comprueba el contrato del productor {#check-the-producer-s-contract}

Un [contrato de mensaje](/es/message/contracts) nombra el topic completo de la aplicación, antes del prefijo de despliegue. Por ejemplo, un contrato para `library.books.received` se puede manejar bajo el módulo `library` y el controlador `books`. Un cliente y un servidor configurados con `prefix: "prod"` se dirigen entonces a `prod.library.books.received`. Cuando el topic del módulo o del controlador no es el comienzo del topic del contrato, `ChoMessage.create` rechaza con `CHO_MESSAGE_INVALID_TOPIC`.

## Resuelve los errores de declaración {#resolve-declaration-errors}

Un segmento acepta letras ASCII, dígitos, guion bajo y guion. Usa puntos entre los segmentos. Los segmentos vacíos, un punto al principio o al final, los comodines y los parámetros no son válidos. Un nombre que incumple una regla produce [`CHO_MESSAGE_INVALID_TOPIC`](/es/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC): `@Subscribe` lo lanza cuando se define la clase, y `ChoMessage.create` rechaza con él para un prefijo, un módulo o un controlador.

chō acepta un manejador por cada topic completamente compuesto. Dos manejadores sobre el mismo hacen que `ChoMessage.create` rechace con [`CHO_MESSAGE_DUPLICATE_TOPIC`](/es/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC). A menudo significa que dos módulos registraron un controlador o que dos funcionalidades proporcionaron el mismo prefijo.

Cuando varios sistemas independientes necesitan los mismos eventos, configura sus suscripciones de broker o sus grupos de consumidores. La tabla de rutas de chō dentro de una aplicación sigue asociando cada topic a un solo método.

## Pruébalo: lee los dos errores {#try-it-read-the-two-errors}

En `topics.ts`, añade un segundo método a `Inventory` y ejecuta el archivo de nuevo.

```ts
  @Subscribe("received")
  again() {}
```

La creación se detiene antes de cualquier entrega, con el mensaje de `CHO_MESSAGE_DUPLICATE_TOPIC`:

```text
Duplicate topic "prod.library.books.received": declared by Inventory.receive and Inventory.again
```

Quita el método y cambia el prefijo a `"prod.*"`. El mensaje de `CHO_MESSAGE_INVALID_TOPIC` nombra la parte incorrecta:

```text
Invalid topic "prod.*" of the global prefix: "*" has a "*": wildcards are not part of the topic syntax
```

La redacción de un mensaje puede cambiar entre versiones. Compara el `code` con `isChoError`, como muestra [Diagnosticar un fallo de la aplicación](/es/reference/errors).
