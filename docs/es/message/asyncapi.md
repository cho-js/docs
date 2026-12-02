---
description: "Sirve un documento AsyncAPI 3.0 y una página con los topics de una aplicación de mensajes chō, generados desde @Subscribe, @Args, @Doc y contratos."
cover:
  src: /social/asyncapi.png
  alt: chō ya es compatible con AsyncAPI 3.0. Publica tus contratos de mensajes.
---


# Publica documentación AsyncAPI para consumidores de mensajes

`@chojs/asyncapi` convierte las suscripciones de una aplicación de mensajes en un documento AsyncAPI 3.0.0. Un equipo consumidor puede consultar un topic, su payload, sus cabeceras y su réplica en un navegador. El documento procede del grafo de mensajes, así que puedes publicarlo antes de conectarte a Kafka o NATS.

## Sirve un catálogo de topics {#serve-a-topic-catalog}

En un [proyecto configurado para tu runtime](/es/guide/getting-started), añade los tres paquetes. La documentación la sirve una aplicación web, así que `@chojs/web` es uno de ellos.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message jsr:@chojs/asyncapi
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message @chojs/asyncapi
```

:::

En este ejemplo una biblioteca registra la devolución de un libro. El manejador declara el campo y la cabecera que lee, y da a su operación un nombre estable para los clientes. Guarda el archivo como `catalog.ts`.

<<< @/examples/message/asyncapi.ts

1. `@Subscribe("returned")` establece un canal bajo `books`. `@Args` declara el campo del payload y la cabecera que el generador puede describir.
2. `@Doc` en el controlador agrupa las operaciones por etiqueta. El `operationId` a nivel de método da a esta operación un identificador estable, independiente del nombre del método en TypeScript.
3. `ChoMessage.from(web.injector)` construye el grafo de mensajes. `asyncApi(web, messages, …)` lee ese grafo y monta el catálogo en la aplicación HTTP.
4. `serve` expone las páginas montadas. Generar este catálogo requiere las declaraciones y un endpoint web, así que este ejemplo se ejecuta sin broker.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env catalog.ts
```

```sh [Node.js]
npx tsx catalog.ts
```

```sh [Bun]
bun run catalog.ts
```

:::

```text
Catalog on http://localhost:3000/asyncapi
```

Abre `http://localhost:3000/asyncapi` y busca **Record a returned copy**. La operación recibe en `books.returned`. Su mensaje describe un objeto con una propiedad `copyId` y una cabecera `branch`. El documento JSON está en `/asyncapi/asyncapi.json`. Detén el servidor con Ctrl+C. En Deno, `--allow-net` permite el listener, y `--allow-env` permite que chō lea sus dos variables de depuración sin una solicitud de permiso.

Llama a `asyncApi` una vez creadas ambas aplicaciones y **antes** de `serve`. Genera el documento en ese momento, una sola vez, y un error se lanza ahí, antes de que arranque el servidor. Si se llama más tarde, los adaptadores de Hono y Fastify rechazan las rutas.

Para una aplicación que además consume mensajes en vivo, da a `ChoMessage.from` su linker de broker e inicia el consumidor después de `serve`. [Comparte un almacén entre HTTP y mensajes](/es/message/with-web#run-a-listener-and-a-consumer-together) tiene ese punto de entrada con su orden de apagado. Una aplicación que solo maneja mensajes crea un `ChoWeb` únicamente para su documentación.

## Describe el formato de transmisión {#describe-the-wire-format}

| Lo que declara el manejador | Lo que ven los lectores |
| --- | --- |
| `@Subscribe("returned")` | Una operación de recepción en el topic completamente cualificado, incluido el prefijo de la aplicación de mensajes. |
| `Value(schema)` o `Value("copyId", schema)` | Un payload JSON o una propiedad con nombre de un payload de tipo objeto. Los lectores con nombre no establecen por sí solos qué campos son obligatorios. |
| `Header("branch")`, `Header(schema)`, `Key(schema)` | Una cabecera con nombre, un objeto de cabeceras o una clave de mensaje bajo la extensión `x-key`. |
| `@Subscribe(contract)` | Los esquemas de petición y de réplica del [contrato compartido](/es/message/contracts). Una réplica tiene su propio canal con una dirección nula porque el solicitante proporciona el destino. |

Los manejadores que leen el contexto directamente, o que usan un lector de argumentos propio, no aportan ningún payload inferido a partir de esas lecturas.

## Añade lo que el código no puede decir {#add-what-the-code-cannot-tell}

[`@Doc`](/api/message#symbol-Doc), de `@chojs/message`, se aplica a un manejador, un controlador o un módulo de funcionalidad.

| Opción | En | En el documento |
| --- | --- | --- |
| `summary` | Un manejador | El resumen de la operación |
| `description` | Un manejador | Su descripción. El Markdown se muestra tal como está escrito |
| `reply` | Un manejador | Su réplica: `{ description, schema }`. Un manejador de un contrato ya tiene el esquema del contrato |
| `operationId` | Un manejador | Su clave. Por defecto es el controlador y el método, `Returns.record`. Las claves son únicas |
| `tags` | Un manejador, un controlador, un módulo de funcionalidad | Las etiquetas de las operaciones que contiene. Se acumulan. Por defecto es el nombre del controlador, sin el sufijo `Controller` |
| `hidden` | Un manejador, un controlador, un módulo de funcionalidad | `true` deja fuera del documento las operaciones que contiene. Solo cambia la documentación |

El grafo describe lo que la aplicación recibe. Documenta los mensajes salientes con `sends`: los contratos que la aplicación envía, indexados por el ID de operación que quieras. Las demás opciones describen la aplicación en su conjunto.

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  id: "urn:example:library:events",
  externalDocs: { url: "https://library.example/handbook" },
  tags: { circulation: "Loans, returns and reminders" },
  sends: { remindBorrower: ReminderDue },
  servers: {
    production: { host: "broker.example.com:9092", protocol: "kafka" },
  },
});
```

| Opción | Valor por defecto | Qué es |
| --- | --- | --- |
| `info` | Obligatoria | El Info Object. `title` y `version` son obligatorios |
| `route` | `"asyncapi"` | La ruta base de la página y del documento |
| `ui` | La página del paquete | Una función para una página propia, o `false` para no tener página |
| `middlewares` | Ninguno | Funciones middleware de `@chojs/web` para las dos rutas |
| `servers` | Ninguno | Los brokers, por nombre. Cada uno tiene un `host` y un `protocol` |
| `tags` | Ninguno | Una descripción para una etiqueta, por nombre |
| `sends` | Ninguno | Los contratos que la aplicación envía, por ID de operación |
| `id` | Ninguno | Un identificador de la aplicación, una URI |
| `externalDocs` | Ninguno | Un enlace a más documentación: `{ url, description? }` |
| `toJsonSchema` | Ninguno | Una conversión para un validador que no tiene JSON Schema propio |

Tanto el esquema de petición como el de réplica describen la **entrada** del validador, en JSON Schema draft-07. Los validadores Standard JSON Schema aportan su propia conversión. Para otro validador, proporciona `toJsonSchema(validator, io)`. Si falta una conversión, esa parte queda sin documentar y se registra una línea en `cho:asyncapi`. Las definiciones compartidas se trasladan a `components.schemas`.

Dos códigos pertenecen a este paquete, y `asyncApi` lanza ambos cuando se le llama. `CHO_ASYNCAPI_INVALID_OPTION` es una opción que falta o es incorrecta, como un `info` sin `version`. `CHO_ASYNCAPI_DUPLICATE_OPERATION_ID` son dos operaciones con una misma clave, como una entrada de `sends` con el mismo nombre que el `operationId` de un manejador. Una opción que no existe es `CHO_CORE_UNKNOWN_OPTION`.

## Elige cómo publicar {#choose-how-to-publish}

**Un catálogo privado.** Las dos rutas se montan, no se declaran. Quedan fuera del prefijo de la aplicación web, y el middleware de esta no se ejecuta para ellas. Dales el suyo en `middlewares`, y otra dirección en `route`.

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

const staffOnly: ChoWebMiddlewareFn = async (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") {
    return new Response(null, { status: 403 });
  }
  return await next();
};

asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  route: "internal/events",
  middlewares: [staffOnly],
});
```

La página está entonces en `/internal/events` y el documento en `/internal/events/asyncapi.json`, y ambos responden `403` sin la cabecera. Para no tener documentación en algún despliegue, no llames a `asyncApi` allí.

**Solo JSON, o una página propia.** Usa `ui: false` para servir únicamente `<route>/asyncapi.json`. La página HTML por defecto incluye sus estilos y no usa JavaScript de cliente ni recursos externos. Una función en `ui` devuelve el HTML de otra página. Recibe el documento, la URL del JSON y el título.

```ts
asyncApi(web, messages, {
  info: { title: "Library events", version: "1.0" },
  ui: ({ url, title }) =>
    `<!doctype html><title>${title}</title><a href="${url}">${title}</a>`,
});
```

**Archivos estáticos.** Usa `asyncApiDocument` y `docsPage` por separado. Cada llamada que genera el documento devuelve un objeto plano nuevo.

```ts
import { asyncApiDocument, docsPage } from "@chojs/asyncapi";

const spec = asyncApiDocument(messages, { info: { title: "Library events", version: "1.0" } });
const json = JSON.stringify(spec, null, 2);
const html = docsPage(spec, { url: "./asyncapi.json" });
// Write json and html to adjacent files when publishing a static catalog.
```

Las exportaciones están en la [API de `@chojs/asyncapi`](/api/asyncapi). Para las rutas HTTP de la misma aplicación, consulta [Publica un documento OpenAPI](/es/web/openapi): los dos catálogos conviven uno junto al otro.
