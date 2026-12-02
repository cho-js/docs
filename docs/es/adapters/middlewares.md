---
description: "Los diez middlewares de @chojs/vendor-cho, de cors y bodyLimit a bearerAuth y compress, con sus opciones, ámbitos y códigos de error."
---

# Middleware integrado (`@chojs/vendor-cho`)

`@chojs/vendor-cho` suministra el middleware que traería una biblioteca HTTP, escrito sobre los `Request` y `Response` estándar. Cada uno es una función que devuelve un middleware de chō `(ctx, next)`.

| Middleware | Para |
| --- | --- |
| [`cors`](#cors) | Peticiones de origen cruzado desde navegadores |
| [`bodyLimit`](#bodylimit) | Rechazar un cuerpo de petición que supera un tamaño |
| [`secureHeaders`](#secureheaders) | Las cabeceras de respuesta que los navegadores usan para proteger un sitio |
| [`logger`](#logger) | Una línea por cada petición |
| [`timeout`](#timeout) | Responder a una petición que tarda demasiado |
| [`requestId`](#requestid) | Un ID para cada petición, para seguirla en los logs |
| [`etag`](#etag) | `ETag`, y `304 Not Modified` |
| [`basicAuth`](#basicauth) | Un nombre y una contraseña, con autenticación HTTP Basic |
| [`bearerAuth`](#bearerauth) | Un token, como `Authorization: Bearer` |
| [`compress`](#compress) | Comprimir el cuerpo de una respuesta |

## Instalación {#install}

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-cho
```

```sh [Node.js]
npx jsr add @chojs/vendor-cho
```

```sh [Bun]
bunx jsr add @chojs/vendor-cho
```

:::

## Define el ámbito y el orden {#scope-and-order}

Un middleware de este paquete va en uno de dos lugares.

| Ámbito | Dónde | Se ejecuta para | Funciona con |
| --- | --- | --- | --- |
| **Middleware del router** | `new ChoLinker({ middlewares: [...] })` | Todas las peticiones, incluidas las que no coinciden con ninguna ruta | El router integrado |
| **Middleware de ruta** | [`@Middlewares`](/api/web#symbol-Middlewares) en un módulo de funcionalidad, un controlador o un método | Las peticiones que coinciden con esas rutas | El router integrado, Hono y Fastify |

Son middleware de chō sin más, así que en [Hono](/es/adapters/hono) y [Fastify](/es/adapters/fastify) se ejecutan cuando se declaran con `@Middlewares`. Para todas las peticiones en esos routers, usa el middleware o los plugins propios del router. [Ejecuta middleware alrededor de una ruta](/es/web/middlewares) explica el ámbito de ruta.

El primer middleware de una lista es el más externo. El ejemplo pone cinco en el router y uno en un controlador. Es un archivo completo que necesita `@chojs/web` y `@chojs/vendor-cho`, y no usa el `app.ts` de los tutoriales. Guárdalo como `vendor.ts`.

```ts
import {
  Args, Body, ChoLinker, ChoWeb, type ChoWebContext, Controller, Get, isChoError, Middlewares,
  Module, Post,
} from "@chojs/web";
import {
  basicAuth, bearerAuth, bodyLimit, cors, logger, REQUEST_ID, requestId, secureHeaders,
} from "@chojs/vendor-cho";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured(ctx: ChoWebContext) {
    return { id: "42", request: ctx.state.get(REQUEST_ID) };
  }

  @Post("")
  @Args(Body("title"))
  create(title: unknown) { return { title }; }
}

@Middlewares(bearerAuth({ token: "desk-token" })) // these routes only
@Controller({ route: "loans" })
class Loans {
  @Get("")
  list() { return []; }
}

@Module({ controllers: [Books, Loans] })
class Library {}

const app = await ChoWeb.create(Library, {
  linker: new ChoLinker({
    middlewares: [ // every request, in this order: the first is the outermost
      logger({ format: ({ method, path, status }) => `log: ${method} ${path} ${status}` }),
      requestId(),
      cors({ origin: "https://catalog.example" }),
      secureHeaders(),
      bodyLimit({ maxSize: 64 }),
    ],
  }),
});

const send = async (label: string, request: Request, ...headers: string[]) => {
  const response = await app.handler(request);
  const seen = headers.map((name) => name + "=" + response.headers.get(name));
  console.log(label, "->", response.status, await response.text(), seen.join(" "));
};
const origin = { origin: "https://catalog.example" };

await send("preflight", new Request("http://library/no/such/path", {
  method: "OPTIONS",
  headers: { ...origin, "access-control-request-method": "POST" },
}), "access-control-allow-origin", "access-control-allow-methods");
await send("read", new Request("http://library/books/featured", {
  headers: { ...origin, "x-request-id": "desk-7" },
}), "x-request-id", "access-control-allow-origin", "x-frame-options", "vary");
const large = JSON.stringify({ title: "A".repeat(100) });
await send("large", new Request("http://library/books", {
  method: "POST",
  headers: { "content-length": String(large.length) },
  body: large,
}));
await send("no token", new Request("http://library/loans"), "www-authenticate");
await send("token", new Request("http://library/loans", {
  headers: { authorization: "Bearer desk-token" },
}));

for (const make of [() => cors({ credentials: true }), () => basicAuth({ username: "desk", password: "" })]) {
  try {
    make();
  } catch (error) {
    if (!isChoError(error)) throw error;
    console.log(error.code + ": " + error.message);
  }
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env vendor.ts
```

```sh [Node.js]
npx tsx vendor.ts
```

```sh [Bun]
bun run vendor.ts
```

:::

```text
log: OPTIONS /no/such/path 204
preflight -> 204  access-control-allow-origin=https://catalog.example access-control-allow-methods=GET, HEAD, PUT, POST, DELETE, PATCH
log: GET /books/featured 200
read -> 200 {"id":"42","request":"desk-7"} x-request-id=desk-7 access-control-allow-origin=https://catalog.example x-frame-options=SAMEORIGIN vary=Origin
log: POST /books 413
large -> 413 Payload Too Large 
log: GET /loans 401
no token -> 401 Unauthorized www-authenticate=Bearer
log: GET /loans 200
token -> 200 [] 
CHO_VENDOR_INVALID_OPTION: cors(): credentials needs an origin that is not "*": list the origins that may send credentials, or give a function
CHO_VENDOR_INVALID_OPTION: basicAuth(): the username and the password must not be empty
```

Lo que muestran las líneas:

- **`preflight`**: `cors` en el router respondió a una petición `OPTIONS` para un path que ninguna ruta declara. `logger`, colocado el primero, la vio.
- **`read`**: `requestId` conservó el ID que envió el cliente, el manejador lo leyó de `ctx.state`, y la respuesta lleva las cabeceras de `cors` y `secureHeaders`.
- **`large`**: `bodyLimit` rechazó un cuerpo de 112 bytes antes de que se ejecutara el manejador.
- **`no token`** y **`token`**: `bearerAuth` protege solo el controlador `Loans`.
- Las dos últimas líneas son errores en las opciones, lanzados cuando se crea el middleware.

Lo que un middleware del router pone en `ctx.state`, como el ID de petición o el usuario autenticado, está disponible para el middleware y el manejador de la ruta.

## `cors` {#cors}

Cross-Origin Resource Sharing permite que una página de otro origen llame a la aplicación desde un navegador.

```ts
cors({
  origin: ["https://example.com", "https://admin.example.com"],
  credentials: true,
  maxAge: 600,
});
```

| Opción | Valor por defecto | Uso |
| --- | --- | --- |
| `origin` | `"*"` | Los orígenes permitidos: `"*"`, una cadena, una lista o una función `(origin, ctx)` que devuelve `true` (puede ser `async`) |
| `methods` | `GET`, `HEAD`, `PUT`, `POST`, `DELETE`, `PATCH` | Los métodos que puede usar una petición de origen cruzado |
| `allowedHeaders` | las cabeceras que pide la petición preflight | Las cabeceras de petición que puede enviar una petición de origen cruzado |
| `exposedHeaders` | ninguna | Las cabeceras de respuesta que un script puede leer |
| `credentials` | `false` | Si las peticiones se pueden enviar con cookies o autorización. Necesita un `origin` que no sea `"*"` |
| `maxAge` | no se envía | Durante cuánto tiempo, en segundos, un navegador puede conservar la respuesta a un preflight |

Qué hace:

- **Una petición preflight** (una petición `OPTIONS` con `Access-Control-Request-Method`) la responde con `204` el propio middleware. El manejador no se ejecuta.
- **Cualquier otra petición** se ejecuta como de costumbre, y las cabeceras CORS se añaden a su respuesta.
- Una petición sin cabecera `Origin` se ejecuta y no recibe ninguna cabecera CORS. Una petición de un origen no permitido también se ejecuta, y tampoco recibe ninguna: es el navegador el que se niega a entregar la respuesta a la página.
- **`credentials: true` necesita un `origin` que no sea `"*"`.** `cors({ credentials: true })` lanza `CHO_VENDOR_INVALID_OPTION` cuando se crea el middleware, como muestra el ejemplo. Un navegador rechaza `*` con credenciales, y nombrar en su lugar el origen de cada petición permitiría a cualquier sitio leer las respuestas con las cookies del usuario. Enumera los orígenes o da una función.
- `Vary: Origin` se añade siempre que `origin` no es `"*"`, a todas las respuestas, incluida la de una petición sin cabecera `Origin`. Así una caché mantiene separadas las respuestas.

**Ponlo en el router.** Un navegador envía una petición preflight al path de la petición real, con el método `OPTIONS`. Un middleware de ruta solo se ejecuta para una petición que coincide con una ruta, así que ahí solo responde a las peticiones preflight donde existe una ruta [`@Options`](/api/web#symbol-Options). En el router las responde para todos los paths.

## `bodyLimit` {#bodylimit}

Rechaza una petición cuyo cuerpo es mayor que un límite, con `413 Payload Too Large`. Un servidor sobre el `Request` estándar no tiene un límite propio: sin este middleware, un manejador que lee el cuerpo lo lee entero.

```ts
bodyLimit({ maxSize: 1024 * 1024 }); // 1 MB
```

| Opción | Valor por defecto | Uso |
| --- | --- | --- |
| `maxSize` | obligatoria | El cuerpo más grande, en bytes |
| `onExceeded` | `413`, `Payload Too Large` | Una función `(ctx)` que responde en su lugar |

- Una petición que declara un tamaño (`Content-Length`) superior al límite se rechaza de inmediato, y no se lee nada.
- Una petición que no lo declara (un cuerpo en chunks) se cuenta mientras se lee. Cuando supera el límite, su lectura falla en el manejador con un `ChoError` cuyo código es `CHO_VENDOR_BODY_TOO_LARGE`, y la petición se responde con `413` haga lo que haga el resto de la cadena con ese error.
- Pon un límite mayor en un manejador concreto con `@Middlewares`, por ejemplo una subida de archivos. [Acepta la subida de un archivo multipart](/es/recipes/uploads)

## `secureHeaders` {#secureheaders}

Añade las cabeceras de respuesta que los navegadores usan para proteger un sitio.

```ts
secureHeaders({
  "content-security-policy": "default-src 'self'",
  "x-frame-options": "DENY",
  "strict-transport-security": false, // leave this default out
});
```

| Cabecera | Valor por defecto |
| --- | --- |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Origin-Agent-Cluster` | `?1` |
| `Referrer-Policy` | `no-referrer` |
| `Strict-Transport-Security` | `max-age=15552000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `X-DNS-Prefetch-Control` | `off` |
| `X-Download-Options` | `noopen` |
| `X-Frame-Options` | `SAMEORIGIN` |
| `X-Permitted-Cross-Domain-Policies` | `none` |
| `X-XSS-Protection` | `0` |

Las opciones son cabeceras por nombre: una cadena define una (una por defecto o cualquier otra), `false` omite una por defecto. Una cabecera que la respuesta ya tiene se conserva. No hay `Content-Security-Policy` por defecto.

## `logger` {#logger}

Escribe una línea por cada petición, cuando termina: `GET /books/42 200 3ms`. La query string se omite. Una petición que falla también se registra (`GET /books/42 failed 3ms`), y su error sigue su camino.

```ts
logger({
  log: (line) => log.info(line), // default: console.log
  format: ({ method, path, status, ms }) =>
    JSON.stringify({ method, path, status, ms }),
});
```

`format` recibe `method`, `path`, `status` (`undefined` cuando la petición falló), `ms`, `error` y el contexto.

## `timeout` {#timeout}

Responde `504 Gateway Timeout` cuando el resto de la cadena tarda más que un límite.

```ts
timeout({ ms: 5000 });
```

| Opción | Valor por defecto | Uso |
| --- | --- | --- |
| `ms` | obligatoria | El límite, en milisegundos |
| `onTimeout` | `504`, `Gateway Timeout` | Una función `(ctx)` que responde en su lugar |

La petición se responde al llegar al límite, pero lo que estaba en ejecución no se detiene: JavaScript no tiene forma de detenerlo. Su resultado, o su error, se descarta.

## `requestId` {#requestid}

Da un ID a cada petición. Es el que traía la petición (la cabecera `x-request-id`) cuando es una cadena corta y segura: hasta 255 letras, dígitos y `_ - . = + / :`. Si no, es un UUID nuevo. Se guarda en `ctx.state` y se devuelve en la respuesta.

```ts
import { REQUEST_ID, requestId } from "@chojs/vendor-cho";

requestId(); // or requestId({ header: "x-trace-id", generate: (ctx) => … })

// later, in a middleware or a handler
ctx.state.get(REQUEST_ID);
```

## `etag` {#etag}

Etiqueta cada respuesta con un hash de su cuerpo (`ETag`), y responde `304 Not Modified`, sin el cuerpo, a una petición que ya tiene esa etiqueta (`If-None-Match`).

```ts
etag(); // or etag({ weak: true })
```

- Se aplica a las peticiones `GET` y `HEAD` respondidas con `200`.
- El cuerpo se lee entero para calcular el hash: no lo uses en las rutas que hacen streaming.
- Un stream de eventos enviados por el servidor (un manejador [`@Sse`](/api/web#symbol-Sse)) se pasa tal cual: su cuerpo no se lee.
- Una respuesta que ya tiene un `ETag` lo conserva.

## `basicAuth` {#basicauth}

Pide un nombre y una contraseña, con autenticación HTTP Basic. Todo lo demás se responde con `401`, con la cabecera `WWW-Authenticate` que hace que un navegador los pida. Úsalo solo sobre HTTPS.

```ts
basicAuth({ username: "ada", password: "secret" });

basicAuth({
  realm: "Admin",
  verify: async (username, password, ctx) => {
    const user = await users.login(username, password);
    if (user) ctx.state.set("user", user);
    return user !== undefined;
  },
});
```

| Opción | Valor por defecto | Uso |
| --- | --- | --- |
| `username`, `password` | obligatorias sin `verify` | El único usuario aceptado. Se comparan en tiempo constante |
| `verify` | ninguno | Una función `(username, password, ctx)` que devuelve si se acepta, en lugar del par. Puede ser `async` |
| `realm` | `Secure Area` | El nombre en el desafío, `WWW-Authenticate: Basic realm="…"`, que un navegador muestra en su diálogo |

**Un `username` o un `password` vacío lanza** `CHO_VENDOR_INVALID_OPTION` cuando se crea el middleware, como muestra la última línea del ejemplo. Es lo que da una variable de entorno sin definir cuando la contraseña se lee con `env("ADMIN_PASSWORD") ?? ""`: la aplicación se detiene al arrancar y no sirve con una contraseña vacía.

## `bearerAuth` {#bearerauth}

Pide un token, enviado como `Authorization: Bearer <token>`. Una petición sin la cabecera se responde con `401` y `WWW-Authenticate: Bearer`; una con un token que no se acepta, con `401` y `error="invalid_token"`.

```ts
bearerAuth({ token: "s3cret" }); // or a list of tokens

bearerAuth({
  verify: async (token, ctx) => {
    const claims = await tokens.verify(token); // a JWT, say
    if (claims) ctx.state.set("claims", claims);
    return claims !== undefined;
  },
});
```

## `compress` {#compress}

Comprime el cuerpo de una respuesta, con `gzip` o `deflate`, para un cliente que lo acepta.

```ts
compress(); // or compress({ threshold: 4096 })
```

- Una respuesta se puede comprimir cuando su cuerpo es de un tipo de texto (texto, JSON, XML, JavaScript, SVG), no está ya comprimido, no indica `Cache-Control: no-transform` y no declara una longitud menor que `threshold` (1024 bytes por defecto).
- Los parámetros del tipo de medio se ignoran en esa comprobación: `application/ld+json; charset=utf-8` cumple.
- **Una parte de un cuerpo nunca se comprime:** una respuesta `206`, o una con cabecera `Content-Range`, se pasa tal cual.
- Un stream de eventos enviados por el servidor (un manejador `@Sse`) nunca se comprime: sus eventos salen según llegan.
- **`Vary: Accept-Encoding` se añade a toda respuesta que se puede comprimir,** también para el cliente que la recibe sin comprimir, de modo que una caché mantenga separadas las dos.
- **Un `ETag` fuerte se convierte en uno débil solo cuando el cuerpo se comprime.** Una respuesta sin comprimir conserva su etiqueta.
- El cuerpo se comprime como un stream, así que una respuesta en streaming sigue siéndolo.
- Usa el `CompressionStream` estándar; en un runtime que no lo tiene, el middleware no cambia nada. No hay Brotli.

## Errores {#errors}

| Código | Se lanza cuando | Dónde |
| --- | --- | --- |
| `CHO_VENDOR_INVALID_OPTION` | Una opción de un middleware es incorrecta: `cors({ credentials: true })`, una contraseña vacía de `basicAuth`, un `maxSize` que no es un número entero de bytes | Cuando se crea el middleware, es decir, antes de que la aplicación sirva |
| `CHO_VENDOR_BODY_TOO_LARGE` | Un cuerpo sin longitud declarada supera el límite de `bodyLimit` | En el manejador, donde se lee el cuerpo. El middleware responde `413` |

Los dos son un `ChoError`; comprueba el código con [`isChoError`](/api/core#symbol-isChoError). Un middleware que rechaza una petición devuelve un `Response` (`401`, `413`, `504`): no se lanza nada y no se llama a ningún manejador de errores.

La [especificación de `@chojs/vendor-cho`](https://github.com/cho-js/cho/blob/main/vendor/cho/specs.md) contiene todas las reglas de cada middleware.
