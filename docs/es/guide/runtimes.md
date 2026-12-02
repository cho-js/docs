---
description: "Qué necesitan Deno, Node.js, Bun y Cloudflare Workers para ejecutar una aplicación chō: versiones, comandos, ajustes de TypeScript y puntos de entrada."
---

# Ejecuta chō en tu plataforma

chō tiene cuatro runtimes con soporte oficial: **Deno, Node.js, Bun y Cloudflare Workers**. Los controladores HTTP usan el mismo manejador Fetch en los cuatro. Un proceso servidor abre un listener. Cloudflare llama al manejador `fetch` que exporta el Worker. Elige el runtime de cada punto de entrada según los adaptadores que use.

| Plataforma | Versión | Ejecutar TypeScript con decoradores | Recibir una petición HTTP | Leer los argumentos de CLI |
| --- | --- | --- | --- | --- |
| Deno | 2 o posterior | `deno run` | `serve(app)` | `process.argv.slice(2)` |
| Node.js | 24 o posterior | `tsx` o ESM compilado | `serve(app)` o Fastify | `process.argv.slice(2)` |
| Bun | 1.3.4 o posterior | `bun run` | `serve(app)` | `process.argv.slice(2)` |
| Cloudflare Workers | Fecha de compatibilidad `2025-09-01` en CI | Empaquetar con Wrangler | Exportar `{ fetch: app.handler }` | — |

## Un punto de entrada para tres runtimes {#one-entry-point-for-three-runtimes}

[`serve`](/api/web-serve#symbol-serve), de `@chojs/web/serve`, elige el servidor del runtime: `Deno.serve` en Deno, `Bun.serve` en Bun y el servidor `node:http` en Node.js. Por eso el mismo `main.ts` funciona en los tres.

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const server = await serve(app, { port: 3000 });
console.log("Library listening on http://localhost:" + server.port);
```

Aquí `app.ts` exporta el módulo raíz `Library`, igual que el `app.ts` de [Sirve un libro como JSON](/es/web/quick-start). Pasa la aplicación a `serve`. También acepta el manejador solo, `serve(app.handler)`, pero en Node.js y Bun un servidor arrancado así no actualiza ninguna conexión a [WebSocket](/es/web/websockets).

Un lanzador de línea de comandos es portable del mismo modo. Importa `process` desde `node:process`, que Deno, Node.js y Bun proporcionan, pasa `process.argv.slice(2)` a `run` y entrega su resultado a `process.exit`. [Crea una CLI de etiquetas de estante](/es/command/quick-start)

## Deno {#deno}

Instala el paquete de la aplicación con `deno add jsr:@chojs/web`. Arranca un listener con:

```sh
deno run --allow-net --allow-env main.ts
```

`--allow-net` abre el puerto. `--allow-env` es para el propio chō: lee las variables de depuración `CHO_DEBUG` y `CHO_DEBUGLOG` cuando se crea una aplicación, y sin ese flag Deno se detiene en la terminal y pide el permiso. Una aplicación que no abre ningún puerto, como los inicios rápidos en memoria o una herramienta de línea de comandos, se ejecuta con `deno run --allow-env`. Deno ejecuta los decoradores de TypeScript directamente y no necesita `tsconfig.json`. Comprueba los tipos con `deno check main.ts`.

## Node.js {#node-js}

Usa Node.js 24 o posterior y un proyecto ESM (`"type": "module"` en `package.json`). Instala con `npx jsr add @chojs/web` y ejecuta los archivos TypeScript con `tsx`:

```sh
npm install --save-dev tsx typescript @types/node
npx tsx main.ts
```

Node.js no ejecuta los decoradores de TypeScript, así que `tsx` los transforma. También admite el `await` de nivel superior de los puntos de entrada de este sitio. Para comprobar los tipos, guarda el `tsconfig.json` que `cho new` escribe en cada proyecto y ejecuta `npx tsc --noEmit`.

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Preserve",
    "moduleResolution": "Bundler",
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true,
    "types": ["node"]
  }
}
```

Los archivos se importan entre sí con su extensión `.ts` y nada se compila a una carpeta, que es lo que indican `allowImportingTsExtensions` y `noEmit`. `types` nombra los tipos de Node.js de `@types/node`. Un proyecto nuevo deja `experimentalDecorators` sin definir: chō está escrito para los decoradores estándar y también acepta los heredados. [Configurar los decoradores](/es/guide/decorators)

En Node.js, `serve` hace de puente entre el servidor HTTP nativo y Fetch. Con [Fastify](/es/adapters/fastify), la instancia de Fastify puede escuchar directamente. En una versión de Node.js sin `URLPattern`, selecciona el [adaptador de Hono](/es/adapters/hono) en lugar del router integrado.

## Bun {#bun}

Usa Bun 1.3.4 o posterior, que proporciona `URLPattern` para el router integrado. Instala con `bunx jsr add @chojs/web` y ejecuta `bun run main.ts`. Bun ejecuta los decoradores de TypeScript directamente. Al depurar diferencias entre adaptadores, ejercita `app.handler` en el mismo runtime en el que despliegas.

## Cloudflare Workers {#cloudflare-workers}

Un Worker no tiene ningún listener que abrir: exporta el manejador de la aplicación como `fetch`, y Wrangler empaqueta el TypeScript. [Servir una aplicación HTTP en Cloudflare Workers](/es/guide/cloudflare-workers) tiene un punto de entrada completo, la configuración de Wrangler, los bindings y el punto de entrada que crea la aplicación en la primera petición.

Para ver el soporte por paquete, los detalles del alojamiento de WebSocket y las excepciones propias de cada versión, consulta [Compatibilidad con los runtimes](/es/reference/compatibility).

## Herramientas de desarrollo {#developer-tools}

El [inspector de aplicaciones](/es/advanced/inspect-application) lee los metadatos en los cuatro runtimes, también dentro de un Worker. La [CLI del espacio de trabajo](/es/guide/create-workspace) y las [preguntas interactivas](/es/command/prompts) se ejecutan en una terminal en Deno, Node.js o Bun. Si tu destino es Workers, crea el proyecto en local y usa un [punto de entrada fetch de Worker](/es/guide/cloudflare-workers).

## Capacidades por runtime {#capabilities-by-runtime}

| Capacidad | Node.js | Deno | Bun | Cloudflare Workers |
| --- | --- | --- | --- | --- |
| Router HTTP integrado, Hono, OpenAPI e inyección de dependencias | Sí | Sí | Sí | Probado en `workerd` |
| Entrega local de `@chojs/message` mediante `app.handle` | Sí | Sí | Sí | Probado en `workerd` |
| Productor y consumidor de Kafka | Runtime nativo del cliente | Probado en 2.9 | Probado en 1.4 | — |
| Adaptador del broker NATS | Sí | Sí | Sí | — |
| Adaptador HTTP de Fastify | Sí | — | — | — |

Kafka usa las capas de compatibilidad con Node en Deno y Bun. Para la instalación, los permisos de Deno y la verificación con el broker, sigue [Consumir eventos de inventario desde Kafka](/es/message/kafka). Para NATS, proporciona el [transporte de tu runtime](/es/message/nats).

## Elige los puntos de entrada por despliegue {#choose-entry-points-per-deployment}

Un servicio puede exponer HTTP desde Cloudflare Workers y consumir los eventos de Kafka del mismo catálogo desde un proceso Node.js, Bun o Deno. Comparte el código del servicio y los contratos entre despliegues. Proporciona las conexiones y los bindings de cada despliegue en su propia configuración de módulo.
