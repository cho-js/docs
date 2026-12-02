---
description: "Cómo una aplicación web de chō convierte una petición HTTP en una llamada a un método de controlador y una Response, capa por capa, y sus términos."
---

# El ciclo de vida de una petición HTTP

Quien hace una llamada HTTP aporta un método, una URL, cabeceras y a veces un cuerpo. Una aplicación web de chō traduce esa entrada en una llamada a un método de controlador y devuelve una `Response` de Fetch. Un proceso servidor puede llamar al manejador de la aplicación a través de un listener, un Worker puede exportarlo como `fetch`, y un llamador local puede pasarle una `Request` directamente.

## Los términos que usan estas páginas {#the-terms-these-pages-use}

| Término | Significado |
| --- | --- |
| **Router** | Lo que asocia el verbo y la ruta de una petición con una ruta. `@chojs/web` trae uno integrado; Hono y Fastify pueden ocupar su lugar |
| **Linker** | El objeto que se pasa a `ChoWeb.create` y que registra las rutas compiladas en un router. `ChoLinker` es el predeterminado |
| **Adaptador** | Un paquete que aporta un linker para una biblioteca HTTP: `@chojs/vendor-hono`, `@chojs/vendor-fastify` |
| **Módulo de funcionalidad** | Un módulo que declara controladores en su `controllers`. Su `route` y su middleware se aplican a esos controladores |
| **Middleware de ruta** | Una función `(ctx, next)` declarada con `@Middlewares` en un módulo de funcionalidad, un controlador o un método. Solo se ejecuta para las rutas que coinciden |
| **Middleware del router** | Una función que se pasa al propio router. Se ejecuta para todas las peticiones, coincidan o no |
| **Ruta montada** | Una ruta añadida a una aplicación ya creada con `app.mount`, no declarada por un controlador: las páginas de `@chojs/openapi` y `@chojs/dev` están montadas |

El [glosario](/es/guide/introduction#glossary) recoge los términos compartidos con los demás tipos de aplicación.

## Sigue una petición que coincide {#follow-a-matched-request}

![Lee la columna de la petición hacia abajo: coincidencia de ruta, middleware del router, middleware del módulo de funcionalidad, middleware del controlador, middleware del método, lectores de argumentos y Books.find. Lee la columna de la respuesta hacia arriba, con el middleware en orden inverso.](/diagrams/http.svg)

Lee **la columna izquierda hacia abajo** para `GET /api/books/42`. El router integrado busca primero la ruta para el verbo y el path. Su propio middleware, cuando lo tiene, se ejecuta entonces alrededor de la ruta encontrada, o alrededor de la respuesta de no encontrado cuando nada coincide. Una coincidencia crea el contexto de la ruta. El middleware declarado en el **módulo de funcionalidad**, luego en el **controlador** y luego en el **método** se ejecuta en ese orden. Cada llamada a `next()` entra en la siguiente capa registrada. Un ámbito sin decorar no aporta middleware. En el límite más interno, `@Args(Param("id"))` entrega `"42"` a `Books.find`. Un lector con un esquema valida su entrada cuando lo cubre `validate()`.

Lee **la columna derecha hacia arriba** para un retorno correcto. El libro que devuelve el manejador se convierte en una respuesta de Fetch. El código que sigue a `await next()` se reanuda primero en el middleware del método, luego en el del controlador y luego en el del módulo de funcionalidad. Si una guarda devuelve una respuesta antes de tiempo, las capas internas se omiten y solo se reanuda el middleware externo que delegó en ella. [Asocia métodos a URL](/es/web/routing) · [Vincular los datos de la petición a los argumentos del método](/es/web/arguments) · [Ejecuta middleware alrededor de una ruta](/es/web/middlewares)

Pon en el router lo que también deba aplicarse a las peticiones sin coincidencia o a las de preflight. Usa un módulo de funcionalidad, un controlador o un método para limitar algo a las rutas que coinciden. Usa `@Catch` o un `onError` de respaldo para convertir una excepción en el estado y el cuerpo que esperan los clientes. [Middleware integrado (`@chojs/vendor-cho`)](/es/adapters/middlewares) · [Traducir los fallos de una ruta en respuestas HTTP](/es/web/error-handling)

## Cuando una petición no llega a tu método {#when-a-request-does-not-reach-your-method}

Define `CHO_DEBUGLOG=cho:web` en el entorno. chō escribe entonces en stderr todas las rutas registradas cuando se crea la aplicación, y cada error que recibe un manejador de errores. Comparar esa lista con la petición es la forma más rápida de encontrar un prefijo, un verbo o un orden de rutas incorrecto. [Encuentra una ruta que nunca se ejecuta](/es/web/routing#find-a-route-that-never-runs) · [Traza el enrutamiento, la inyección y la entrega](/es/reference/debugging)

## Elige qué leer a continuación {#choose-what-to-read-next}

| Si necesitas… | Empieza aquí |
| --- | --- |
| Implementar y llamar al primer endpoint | [Sirve un libro como JSON](/es/web/quick-start), después [Construir un catálogo de libros con escritura](/es/web/example) |
| Elegir el router o el host | [Elige un adaptador HTTP](/es/adapters/) |
| Entender el cuerpo de la respuesta o mantener abierta una conexión | [Fija el estado, el cuerpo y las cabeceras de la respuesta](/es/web/responses), [Enviar eventos del servidor](/es/web/sse), [Añadir un endpoint WebSocket](/es/web/websockets) |
| Operar o describir la API | [Crear y servir una aplicación HTTP](/es/web/application), [Drena las peticiones HTTP antes de liberar los recursos](/es/recipes/shutdown), [Publica un documento OpenAPI](/es/web/openapi) |
