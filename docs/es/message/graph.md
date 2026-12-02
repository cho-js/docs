---
description: "Lista los topics de una aplicación de mensajes de chō con @chojs/dev, encuentra el controlador de un topic y lee los metadatos de contrato del grafo."
---

# Inspeccionar las suscripciones de mensajes

Para encontrar el controlador de un topic, pasa el módulo raíz a `@chojs/dev`. Lee las declaraciones `@Subscribe` sin crear la aplicación, sin llamar a las fábricas de los proveedores y sin conectarse a un broker.

## Encuentra la suscripción y su propietario {#find-the-subscription-and-its-owner}

Añade `@chojs/dev` al proyecto del [inicio rápido](/es/message/quick-start).

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

Guarda este archivo como `inspect.ts` junto a `app.ts`.

<<< @/examples/message/inspect.ts

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
MESSAGE
books.received  Inventory.receive  Library
[] null
```

`printEndpoints` imprime la tabla: el topic completo, el manejador y el módulo que lo declara. `endpoints` devuelve las mismas filas como objetos. La búsqueda selecciona la suscripción de `books.received` y lee los nombres de sus middleware y de su manejador de errores más cercano. El manejador del inicio rápido valida su propio payload y no declara ni lo uno ni lo otro, así que la última línea es `[] null`. En Deno, `--allow-env` permite que chō lea sus dos variables de depuración sin pedir permiso.

Un módulo raíz no tiene prefijo de despliegue. Para ver los topics como los ve un broker, pasa una aplicación creada a las mismas funciones: `printEndpoints(app, { types: ["message"] })` para una aplicación creada con `prefix: "prod"` imprime `prod.books.received`. [Nombra un topic](/es/message/topics) explica el prefijo, e [Inspecciona una aplicación](/es/advanced/inspect-application) cubre las rutas HTTP, el grafo de dependencias y la página para el navegador de `@chojs/dev`.

## Lee los metadatos de contrato y de validador {#read-contract-and-validator-metadata}

El punto de entrada `@chojs/message/graph` expone los nodos compilados que usan las extensiones. En un `MethodRef`, `args` contiene los lectores en orden, `validated` registra la cobertura de `validate()`, y `contract` contiene el contrato pasado a `@Subscribe`, cuando lo hay. El generador de AsyncAPI lee esta información para describir payloads y réplicas: consulta [Publica documentación AsyncAPI para consumidores de mensajes](/es/message/asyncapi). Las exportaciones se enumeran en la [API de `@chojs/message/graph`](/api/message-graph).

## Elige la representación {#choose-the-representation}

| Representación | Qué contiene | Uso típico |
| --- | --- | --- |
| `app.graph` | `AppRef.features`, `FeatureRef.controllers`, `ControllerRef.methods`, middleware locales, políticas de error y documentación | Atribuir un manejador o una política al módulo o al controlador que lo declaró |
| `method.args` y `method.contract` | Los lectores en orden y su `info` opcional, más un contrato compartido cuando se declara | Describir un payload, una clave, una cabecera o una réplica. Un lector personalizado puede no tener metadatos |
| `app.routes` | Un topic completo, un nombre de manejador cualificado y un pipeline invocable por ruta | Listar los topics de una aplicación creada, o proporcionar rutas ejecutables al linker de un broker |
| `@chojs/dev` | Declaraciones leídas de un módulo raíz sin inicializar los proveedores | Inspeccionar el cableado cuando no conviene crear clientes reales |

`method.handler` representa el método enlazado y sus lectores de argumentos. Para una entrega que deba ejecutar todos los middleware y la política de errores completa, usa `app.handle` o la ruta compilada. Para publicar un catálogo con etiquetas heredadas, réplicas declaradas y esquemas, usa la integración con AsyncAPI. Para dar las rutas a un broker, consulta [Conecta un broker a las suscripciones compiladas](/es/message/adapters).
