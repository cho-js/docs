---
description: "Ejecuta una aplicación HTTP de chō como Cloudflare Worker, con un proyecto Wrangler, un binding leído por un proveedor y un punto de entrada diferido."
---

# Servir una aplicación HTTP en Cloudflare Workers

Cloudflare Workers es el cuarto runtime con soporte oficial de chō, junto a Node.js, Deno y Bun. Un Worker recibe de la plataforma una `Request` de Fetch. Exporta `app.handler` como `fetch` y Cloudflare se encarga del listener. En un Worker no hay `serve()`. Tanto el router integrado como Hono admiten este modelo.

## Crear un proyecto Worker {#create-a-worker-project}

Un proyecto Worker es un proyecto npm con Wrangler, la herramienta de línea de comandos de Cloudflare, como dependencia de desarrollo. Wrangler empaqueta el punto de entrada TypeScript y lo ejecuta en local en `workerd`, el runtime de Workers.

```sh
mkdir library-api
cd library-api
npm init -y
npm pkg set type=module
npm install --save-dev wrangler
npx jsr add @chojs/web
```

No hace falta ningún `tsconfig.json` para ejecutar el Worker.

## Conectar un binding a un proveedor {#connect-a-binding-to-a-provider}

Guarda este punto de entrada como `src/index.ts`.

<<< @/examples/web/worker.ts

Guarda esto como `wrangler.toml` en la raíz del proyecto. Nombra el punto de entrada y suministra el binding.

```toml
name = "library-api"
main = "src/index.ts"
compatibility_date = "2025-09-01"
keep_names = true

[vars]
BRANCH = "central"
```

Arranca el Worker en local:

```sh
npx wrangler dev
```

En una segunda terminal, pide la ruta:

```console
$ curl http://localhost:8787/branch
{"branch":"central"}
```

Durante `ChoWeb.create(Library)`, el inyector construye `BranchConfig`. Su campo `name` lee el binding `BRANCH`, y el controlador usa ese valor en cada respuesta. Para el trabajo que deba continuar después de devolver una respuesta, importa `waitUntil` desde `cloudflare:workers` y pásale la promesa mientras gestionas la petición. Con Hono, el [contexto nativo](/es/adapters/hono#forward-worker-bindings) también puede exponer los bindings y el contexto de ejecución.

`keep_names` conserva los nombres de clases y funciones durante el empaquetado, lo que preserva los nombres de los controladores en los logs, los diagnósticos y las etiquetas OpenAPI generadas. Para la configuración de depuración de chō, pasa los valores de entorno pertinentes a [`setEnv`](/es/guide/environment#supply-worker-bindings-before-startup) de `@chojs/web` antes de crear la aplicación. [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging)

## Crear la aplicación en la primera petición {#create-the-application-on-the-first-request}

Un Worker no hace E/S fuera de una petición. El punto de entrada anterior crea la aplicación en el ámbito del módulo, lo cual es correcto cuando todos los constructores y fábricas solo calculan valores o leen bindings. Si alguno abre una conexión o realiza otra E/S, crea la aplicación dentro del manejador fetch y conserva su promesa.

Este punto de entrada lo hace para el `app.ts` de [Sirve un libro como JSON](/es/web/quick-start), guardado como `src/app.ts`. Guárdalo como `src/index.ts`.

```ts
import { createApp } from "./app.ts";

let ready: ReturnType<typeof createApp> | undefined;
export default {
  async fetch(request: Request) {
    ready ??= createApp().catch((error) => {
      ready = undefined;
      throw error;
    });
    return (await ready).handler(request);
  },
};
```

La primera petición crea la aplicación. Las peticiones concurrentes comparten la promesa de inicialización, y las peticiones posteriores en el mismo isolate reutilizan la aplicación. Si la creación falla, la promesa se borra para que la siguiente petición lo intente de nuevo. Con `npx wrangler dev` en ejecución, `curl http://localhost:8787/api/books/42` devuelve `{"id":"42","title":"The Odyssey"}`.

Un isolate puede descartarse en cualquier momento. El estado duradero que deba sobrevivirle pertenece a un binding o a un servicio externo.

## Ejecutar el ejemplo del repositorio {#run-the-example-of-the-repository}

El repositorio del framework incluye un Worker más grande, su configuración de Wrangler y rutas de TypeScript que apuntan a los paquetes locales de chō. Desde un clon del [repositorio de chō](https://github.com/cho-js/cho), ejecuta:

```sh
cd examples/worker
npx wrangler dev
```

En una segunda terminal, pide el saludo. El controlador lee el parámetro de consulta `name` y usa el saludo de su instancia inyectada de `Config`.

```console
$ curl 'http://localhost:8787/hello?name=Ada'
{"message":"Hello, Ada"}
```

Prueba `/hello?name=` para obtener una respuesta `400`. El ejemplo también programa con `waitUntil` la actualización de un contador de visitas. Cuando el trabajo termina, `GET /visits` muestra el recuento en el isolate actual. Usa un binding persistente para un contador compartido entre isolates. [Código fuente del ejemplo y configuración de Wrangler](https://github.com/cho-js/cho/tree/main/examples/worker)

## Qué se ejecuta en workerd {#what-runs-in-workerd}

El job de CI dedicado de chō ejecuta las pruebas de core, web, message, el middleware HTTP integrado, Hono y OpenAPI dentro del runtime `workerd` de Cloudflare. La suite usa la fecha de compatibilidad `2025-09-01`. El arnés de pruebas activa `nodejs_compat` para las aserciones de Node. Las pruebas separadas de aplicación y de bindings se ejecutan sin el flag, igual que el Worker de arriba.

En Workers, entrega los mensajes en local con `app.handle`. Ejecuta las conexiones a los brokers Kafka y NATS en un proceso de Node.js, Deno o Bun. La CLI, Fastify y los listeners de proceso como [`serve()`](/api/web-serve#symbol-serve) quedan fuera de la suite de pruebas de Workers. Para reproducir las comprobaciones del runtime desde la copia local de chō, ejecuta `tools/workerd/run.sh`. [Arnés de pruebas del framework](https://github.com/cho-js/cho/tree/main/tools/workerd)
