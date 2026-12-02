---
description: "Un resumen en una pantalla de la API de @chojs/web, con un enlace a la página de la guía y a la entrada de la API de cada parte."
---

# Referencia de la API HTTP

Un resumen en una pantalla de `@chojs/web`. Cada fila nombra lo que existe y enlaza a la página que lo explica. Las firmas, las opciones y los tipos están en las páginas de la API.

| Punto de entrada y su página de la API | Contiene |
| --- | --- |
| [`@chojs/web`](/api/web) | La aplicación, los decoradores, los lectores de argumentos, los errores |
| [`@chojs/web/serve`](/api/web-serve) | `serve`, `bunOptions`, `nodeUpgrade` |
| [`@chojs/web/linker`](/api/web-linker) | `Linker`, `Linked`, `Route`: el contrato de un adaptador de router |
| [`@chojs/web/graph`](/api/web-graph) | Los nodos de `app.graph` |

## Aplicación {#application}

| API | Qué hace | Más información |
| --- | --- | --- |
| [`await ChoWeb.create(Root, options?)`](/api/web#symbol-ChoWeb) | Crea las dependencias y enlaza las rutas. Opciones: `prefix`, `linker`, `onError`, `overrides` | [Crear y servir una aplicación HTTP](/es/web/application) |
| `app.handler(request)` | Responde a una `Request` de Fetch con una promesa de una `Response` | [Probar una aplicación HTTP en memoria](/es/web/testing) |
| `app.upgrade(request)` | Ejecuta la ruta de una petición que pide un WebSocket. Para una integración propia con un servidor | [Añadir un endpoint WebSocket](/es/web/websockets) |
| [`app.mount(method, route, handler, options?)`](/api/web#symbol-ChoWebMountOptions) | Añade una ruta a una aplicación ya creada. Opciones: `name`, `middlewares` | [Inspecciona las rutas con `@chojs/dev`](/es/web/mounted-routes) |
| `app.routes`, `app.graph` | Las rutas compiladas, y el árbol de módulos, controladores y métodos | [Inspecciona una aplicación](/es/advanced/inspect-application) |
| `app.linked.instance`, `app.injector` | El router nativo (un [`ChoRouter`](/api/web#symbol-ChoRouter) por defecto) y el inyector | [Elige un adaptador HTTP](/es/adapters/) |
| `await app.close()` | Cierra los sockets abiertos y libera las dependencias. Las peticiones posteriores reciben `503` | [Crear y servir una aplicación HTTP](/es/web/application) |

## Listener {#listener}

Se importa de `@chojs/web/serve`. El listener funciona en Deno, Node.js y Bun.

| API | Qué hace |
| --- | --- |
| [`await serve(app, options?)`](/api/web-serve#symbol-serve) | Arranca un listener y se resuelve con `{ runtime, hostname, port, close }`. Pásale la aplicación: esta forma también actualiza las conexiones a WebSocket en los tres runtimes |
| `await serve(app.handler, options?)` | El mismo listener para un manejador de peticiones solo. No actualiza ninguna conexión a WebSocket en Node.js ni en Bun, donde una ruta `@Ws` responde entonces `426` |
| [`bunOptions(app, options?)`](/api/web-serve#symbol-bunOptions) | Las opciones `fetch` y `websocket` para un `Bun.serve` propio |
| [`nodeUpgrade(app, options?)`](/api/web-serve#symbol-nodeUpgrade) | El listener del evento `"upgrade"` para un servidor `node:http` propio |

[`ServeOptions`](/api/web-serve#symbol-ServeOptions): `port` (por defecto `3000`, `0` para un puerto libre), `hostname`, `signal`, `closeTimeout` en milisegundos y `maxPayload`, los bytes que puede contener un mensaje de WebSocket (por defecto 1 MiB, en Node.js y Bun). Espera a `server.close()` antes de `app.close()`. En Cloudflare Workers, exporta `app.handler` en su lugar: consulta [Servir una aplicación HTTP en Cloudflare Workers](/es/guide/cloudflare-workers).

## Declaraciones {#declarations}

| API | Declara | Más información |
| --- | --- | --- |
| [`@Module`](/api/web#symbol-Module), [`@Controller`](/api/web#symbol-Controller), [`@Injectable`](/api/core#symbol-Injectable), [`token`](/api/core#symbol-token), [`provider`](/api/core#symbol-provider), [`configure`](/api/core#symbol-configure) | Módulos, controladores, proveedores y módulos configurados. `route` en un módulo o en un controlador añade un segmento de ruta | [Inyectar un servicio en un controlador](/es/di/overview) |
| [`@Get`](/api/web#symbol-Get), `@Post`, `@Put`, `@Patch`, `@Delete`, `@Head`, `@Options` | Un método HTTP y una ruta relativa para un manejador | [Asocia métodos a URL](/es/web/routing) |
| [`@Args(...readers)`](/api/web#symbol-Args) con `Param`, `Query`, `Header`, `Body`, `Form` | Los argumentos ordenados de un manejador, seguidos del contexto opcional | [Vincular los datos de la petición a los argumentos del método](/es/web/arguments) |
| [`validate({ onInvalid? })`](/api/web#symbol-validate) | El middleware que ejecuta los validadores de los lectores | [Validar y transformar la entrada](/es/web/validation) |
| [`@Middlewares(...items)`](/api/web#symbol-Middlewares) | Middleware de un módulo, de un controlador o de un método | [Ejecuta middleware alrededor de una ruta](/es/web/middlewares) |
| [`@Catch(handler)`](/api/web#symbol-Catch), [`HttpError`](/api/web#symbol-HttpError), `isHttpError` | El manejador de errores de un ámbito, y el error que responde con un estado | [Traducir los fallos de una ruta en respuestas HTTP](/es/web/error-handling) |
| [`@Sse(route, options?)`](/api/web#symbol-Sse) | Un stream de eventos enviados por el servidor. Opciones: `method`, `keepAlive` | [Enviar eventos del servidor](/es/web/sse) |
| [`@Doc(options)`](/api/web#symbol-Doc) | La descripción de una operación para OpenAPI | [Describir una API HTTP para las herramientas](/es/web/api-docs) |

## WebSocket {#websocket}

Un controlador tiene un socket: un método `@Ws` y, como máximo, un método para cada evento. [Añadir un endpoint WebSocket](/es/web/websockets)

| API | Firma del método | Qué hace |
| --- | --- | --- |
| [`@Ws(route)`](/api/web#symbol-Ws) | Un manejador `GET` corriente, con `@Args`, `@Middlewares` y `@Catch` | Acepta la actualización de la conexión. Lo que devuelve es el primer mensaje. Lanza un `HttpError` para rechazar la conexión |
| [`@WsOpen()`](/api/web#symbol-WsOpen) | `(socket)` | Se ejecuta cuando el socket está abierto |
| [`@WsMessage()`](/api/web#symbol-WsMessage) | `(data, socket)`, donde `data` es un string o un `Uint8Array` | Se ejecuta con cada mensaje. Lo que devuelve se envía de vuelta |
| [`@WsClose()`](/api/web#symbol-WsClose) | `(code, reason, socket)` | Se ejecuta una vez cuando el socket se cierra |
| [`ChoWebSocket`](/api/web#symbol-ChoWebSocket) | `send(data)`, `close(code?, reason?)`, `open`, `ctx`, `native` | El socket de una conexión. `ctx` es el contexto de la petición actualizada |

Un string se envía como texto, los bytes como un mensaje binario y cualquier otro valor como JSON. El adaptador de Fastify no actualiza conexiones.

## Contexto, resultados y tipos {#context-results-and-types}

| Superficie | Nombres | Más información |
| --- | --- | --- |
| Contexto de la petición | [`ChoWebContext`](/api/web#symbol-ChoWebContext): `req`, `url`, `params`, `state`, `native` | [Leer el contexto de la petición](/es/web/context) |
| Resultados | Una `Response` se envía tal cual. Nada es `204`, un string es texto, y un objeto, un array o un número es JSON. Un método `@Sse` devuelve un iterable asíncrono o una `Response` | [Fija el estado, el cuerpo y las cabeceras de la respuesta](/es/web/responses) |
| Tipos de middleware y de manejadores de errores | `ChoWebMiddlewareFn`, `ChoWebMiddleware`, `ChoWebNext`, `ChoWebErrorHandlerFn`, `ChoWebErrorHandler` | [Ejecuta middleware alrededor de una ruta](/es/web/middlewares) |
| Validadores | Un Standard Schema, o un objeto con un método `parse` | [Usa un solo esquema en el límite de la aplicación](/es/guide/standard-schema) |
| Errores del framework | `ChoError`, `isChoError`, `ChoWebErrorCode`, `ChoCoreErrorCode` | [Códigos de error](/es/reference/error-codes#chojs-web) |
| Entorno | `env`, `envNum`, `envBool`, `setEnv`, `engine` | [Leer la configuración en distintos runtimes](/es/guide/environment) |
| Router | [`ChoLinker`](/api/web#symbol-ChoLinker) con `notFound` y `middlewares`, y su `ChoRouter` | [Elige un adaptador HTTP](/es/adapters/) · [Implementa un linker HTTP](/es/adapters/custom) |

## OpenAPI {#openapi}

Importa `openApi(app, options)` de `@chojs/openapi` para servir el documento y una interfaz opcional. `openApiDocument(app, options)` devuelve el documento sin más, y `docsPage(options)` el HTML de una página independiente. [Publica un documento OpenAPI](/es/web/openapi) · [`@chojs/openapi`](/api/openapi)
