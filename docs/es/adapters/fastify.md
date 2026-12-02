---
description: "Registra las rutas de una aplicación web de chō en Fastify con FastifyLinker, en Node.js, y usa los plugins, los hooks y el listener nativo de Fastify."
---

# Sirve rutas de chō con Fastify

Usa Fastify cuando el servicio depende de plugins o hooks de Fastify, o de su servidor nativo. `@chojs/vendor-fastify` es el **adaptador**: el paquete que suministra [`FastifyLinker`](/api/vendor-fastify#symbol-FastifyLinker), el linker que registra las rutas compiladas de chō en una aplicación Fastify. Fastify se encarga entonces de la coincidencia y posee el servidor HTTP. Los manejadores, el middleware, los manejadores de errores y la conversión de la respuesta siguen siendo los de chō.

**El adaptador solo funciona en Node.js.** En Deno, Bun y los runtimes edge usa el [router integrado](/es/adapters/cho) o [Hono](/es/adapters/hono).

## Instalación {#install}

Esta página parte del `app.ts` de [Sirve un libro como JSON](/es/web/quick-start), en su proyecto de Node.js.

```sh
npx jsr add @chojs/vendor-fastify
npm install fastify
```

El adaptador trae Fastify consigo. La segunda línea convierte Fastify en una dependencia propia de tu proyecto, que los ejemplos siguientes necesitan porque importan `fastify` para crear ellos mismos la instancia.

## Inicia el listener nativo {#start-the-native-listener}

Sustituye `main.ts` por:

```ts
import Fastify from "fastify";
import { ChoWeb } from "@chojs/web";
import { FastifyLinker } from "@chojs/vendor-fastify";
import { Library } from "./app.ts";

const native = Fastify({ logger: true });
const app = await ChoWeb.create(Library, {
  prefix: "api",
  linker: new FastifyLinker(native),
});

try {
  await native.listen({ port: 3000, host: "127.0.0.1" });
} catch (error) {
  await native.close();
  await app.close();
  throw error;
}
```

```sh
npx tsx main.ts
```

El logger de Fastify escribe una línea JSON cuando empieza a escuchar. En una segunda terminal:

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

La primera terminal muestra entonces la petición, abreviada aquí:

```text
{"level":30,…,"msg":"Server listening at http://127.0.0.1:3000"}
{"level":30,…,"reqId":"req-1","req":{"method":"GET","url":"/api/books/42",…},"msg":"incoming request"}
{"level":30,…,"reqId":"req-1","res":{"statusCode":200},"responseTime":17.5,"msg":"request completed"}
```

Sirve con el `listen` propio de Fastify, no con `serve(app)`: Fastify posee el servidor. Para el apagado, cierra primero `native`, de modo que no quede ninguna petición en curso, y después `app`. chō registra sus rutas en un plugin de Fastify en el que Fastify no analiza ningún cuerpo, así que el cuerpo de la petición llega intacto a `ctx.req`.

## Usa las opciones, los plugins y los hooks de Fastify {#using-fastify-options-plugins-and-hooks}

Los plugins y los hooks de Fastify están escritos para la petición y el reply de Fastify. Hay dos lugares para ellos.

- **En todas las rutas.** Configura los plugins y los hooks en `native` antes de pasarlo al linker. Define ahí también su manejador de no encontrado y su manejador de errores.
- **En un módulo de funcionalidad, un controlador o un método.** Envuelve un hook con [`fromFastify`](/api/vendor-fastify#symbol-fromFastify) y pasa el resultado a [`@Middlewares`](/api/web#symbol-Middlewares). Un hook es un paso anterior al manejador, como una comprobación pre-handler; no puede cambiar la respuesta del manejador. Para eso, y para los plugins que no son hooks (`@fastify/cors`, `@fastify/helmet`), registra el plugin en `native`.

Los manejadores, el middleware y los manejadores de errores reciben un [`ChoWebContext`](/api/web#symbol-ChoWebContext) con un `Request` estándar construido a partir del de Fastify. La petición y el reply de Fastify son su propiedad `native`: acota `ctx.native` a [`FastifyNative`](/api/vendor-fastify#symbol-FastifyNative) para lo que solo Fastify puede hacer, como `request.ip`. Un manejador que lo usa solo funciona con este adaptador. Lee el cuerpo de una ruta de chō desde `ctx.req`; `request.body` no está definido.

Los middlewares de `@chojs/vendor-cho` son middleware de chō sin más y funcionan con este adaptador mediante `@Middlewares`, sin envoltorio. [Middleware integrado (`@chojs/vendor-cho`)](/es/adapters/middlewares)

## Adapta un hook de petición {#adapt-a-request-hook}

Para una ruta que exige un tipo de medio concreto, ejecuta un hook antes de que chō lea el cuerpo. El ejemplo usa las cabeceras de la petición de Fastify y responde con su objeto reply. También tiene un manejador que lee `request.ip` mediante `ctx.native`, y un manejador de no encontrado en la instancia de Fastify. Es un archivo completo y no usa `app.ts`. Guárdalo como `fastify-hook.ts`.

```ts
import Fastify from "fastify";
import {
  ChoWeb, type ChoWebContext, Controller, Get, Middlewares, Module, Post,
} from "@chojs/web";
import { type FastifyNative, FastifyLinker, fromFastify } from "@chojs/vendor-fastify";

@Controller()
class Imports {
  @Middlewares(fromFastify(async (request, reply) => {
    const type = request.headers["content-type"]?.split(";")[0]?.trim();
    if (type !== "application/json") {
      return reply.code(415).send({ error: "Use application/json" });
    }
  }))
  @Post("imports")
  create() { return { accepted: true }; }

  @Get("ip")
  ip(ctx: ChoWebContext) {
    return { ip: (ctx.native as FastifyNative).request.ip };
  }
}

@Module({ controllers: [Imports] })
class Library {}

const native = Fastify();
native.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: "Unknown route" }));
const app = await ChoWeb.create(Library, { linker: new FastifyLinker(native) });

const send = async (method: "GET" | "POST", url: string, type?: string) => {
  const result = type
    ? await native.inject({ method, url, headers: { "content-type": type }, payload: "{}" })
    : await native.inject({ method, url });
  console.log(method, url, type ?? "", "->", result.statusCode, result.body);
};
await send("POST", "/imports", "text/plain");
await send("POST", "/imports", "application/json");
await send("GET", "/ip");
await send("GET", "/nowhere");

const response = await app.handler(new Request("http://library/ip"));
console.log("app.handler ->", response.status, await response.text());

await native.close();
await app.close();
```

```sh
npx tsx fastify-hook.ts
```

```text
POST /imports text/plain -> 415 {"error":"Use application/json"}
POST /imports application/json -> 200 {"accepted":true}
GET /ip  -> 200 {"ip":"127.0.0.1"}
GET /nowhere  -> 404 {"error":"Unknown route"}
app.handler -> 200 {"ip":"127.0.0.1"}
```

La petición `text/plain` recibió `415` sin que se llamara a `create`; la de JSON llegó al controlador. Una comprobación que también deba ejecutarse en otros routers lee, en cambio, `ctx.req.headers` en un middleware de chō.

| En el hook | Qué ocurre |
| --- | --- |
| Su promesa se resuelve, o llama a `done()` | Se ejecuta el resto de la cadena de chō |
| `reply.send()`, `reply.redirect()` | El hook respondió: el resto de la cadena no se ejecuta. Los middlewares de chō que lo rodean ven el estado y las cabeceras, y no pueden cambiarlos |
| Lanza un error, se rechaza o llama a `done(error)` | El error va a los manejadores de errores de chō y después al de Fastify |

## Prueba sin un socket {#test-without-a-socket}

El ejemplo anterior usa las dos formas de enviar una petición sin un puerto:

- `native.inject({ method, url })` es la interfaz propia de Fastify, con el objeto de resultado de Fastify.
- `app.handler(new Request(…))` recibe y devuelve objetos Fetch, como en los demás linkers. En este adaptador también pasa por `inject`.

Las dos leen enteros el cuerpo de la petición y el de la respuesta. Un stream `@Sse` se acumula hasta que termina, así que solo se puede probar de este modo uno finito. Usa el listener nativo para verificar descargas, streams de eventos abiertos y desconexiones del cliente. Da a cada aplicación su propio linker y su propia instancia de Fastify.

## Registra antes de que la instancia esté lista {#register-before-the-instance-becomes-ready}

Fastify registra las rutas cuando pasa a estar listo: con `listen()`, con `ready()`, con `inject()` y con la primera llamada a `app.handler`. Registra los plugins y hooks nativos, y llama a `openApi`, `devRoutes` o `app.mount`, antes de ese momento. Después, `app.mount` lanza `CHO_FASTIFY_MOUNT_TOO_LATE`.

## Comportamiento que difiere del router integrado {#behavior-that-differs-from-the-built-in-router}

| Tema | En Fastify |
| --- | --- |
| Orden de coincidencia | Un path estático gana a un parámetro, se declaren donde se declaren: `featured` gana a `:id` |
| Parámetros de path | Los decodifica Fastify, que responde `400` a un path que no se puede decodificar |
| Peticiones sin coincidencia | Las responde el manejador de no encontrado de Fastify |
| Un error sin `@Catch` ni `onError` | Va al manejador de errores de Fastify: `500`, registrado cuando el logger está activado |
| Desconexiones del cliente | `ctx.req.signal` se aborta cuando la conexión se cierra antes de enviar la respuesta |
| WebSockets | No se admiten. Una ruta `@Ws` se rechaza cuando se crea la aplicación. [Añadir un endpoint WebSocket](/es/web/websockets) |

## Errores {#errors}

Cada uno es un `ChoError` con un `code` estable; compruébalo con [`isChoError`](/api/core#symbol-isChoError).

| Código | Se lanza cuando | Dónde |
| --- | --- | --- |
| `CHO_FASTIFY_ALREADY_LINKED` | Un mismo `FastifyLinker` se da a un segundo `ChoWeb.create` | En la creación |
| `CHO_FASTIFY_NO_SOCKET` | La aplicación tiene una ruta `@Ws` | En la creación |
| `CHO_FASTIFY_MOUNT_TOO_LATE` | Se monta una ruta cuando Fastify ya está listo | Desde `app.mount` |
| `CHO_FASTIFY_WRONG_ADAPTER` | Un middleware creado con `fromFastify` se ejecuta en una aplicación creada con otro linker | Durante la petición: va a los manejadores de errores de la ruta |
| `CHO_FASTIFY_HOOK_FAILED` | Un hook lanza un error o se rechaza sin un valor de error | Durante la petición: va a los manejadores de errores de la ruta |

Un error que suministra el propio hook se pasa tal cual. La [especificación del adaptador de Fastify](https://github.com/cho-js/cho/blob/main/vendor/fastify/specs.md) contiene todas las reglas.
