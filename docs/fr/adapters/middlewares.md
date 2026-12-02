---
description: "Les dix middlewares de @chojs/vendor-cho, de cors et bodyLimit à bearerAuth et compress, avec leurs options, leurs portées et leurs codes d'erreur."
---

# Middleware intégré (`@chojs/vendor-cho`)

`@chojs/vendor-cho` fournit le middleware qu'apporterait une bibliothèque HTTP, écrit pour les `Request` et `Response` standard. Chacun est une fonction qui renvoie un middleware chō `(ctx, next)`.

| Middleware | Pour |
| --- | --- |
| [`cors`](#cors) | Les requêtes cross-origin des navigateurs |
| [`bodyLimit`](#bodylimit) | Refuser un corps de requête qui dépasse une taille |
| [`secureHeaders`](#secureheaders) | Les en-têtes de réponse que les navigateurs utilisent pour protéger un site |
| [`logger`](#logger) | Une ligne par requête |
| [`timeout`](#timeout) | Répondre à une requête qui dure trop longtemps |
| [`requestId`](#requestid) | Un identifiant par requête, pour la suivre dans les journaux |
| [`etag`](#etag) | `ETag`, et `304 Not Modified` |
| [`basicAuth`](#basicauth) | Un nom et un mot de passe, avec l'authentification HTTP Basic |
| [`bearerAuth`](#bearerauth) | Un jeton, sous la forme `Authorization: Bearer` |
| [`compress`](#compress) | Compresser le corps d'une réponse |

## Installer {#install}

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

## Définir la portée et l'ordre {#scope-and-order}

Un middleware de ce paquet se place à l'un de deux endroits.

| Portée | Où | S'exécute pour | Fonctionne avec |
| --- | --- | --- | --- |
| **Middleware de routeur** | `new ChoLinker({ middlewares: [...] })` | Toutes les requêtes, y compris celles auxquelles aucune route ne correspond | Le routeur intégré |
| **Middleware de route** | [`@Middlewares`](/api/web#symbol-Middlewares) sur un module fonctionnel, un contrôleur ou une méthode | Les requêtes qui correspondent à ces routes | Le routeur intégré, Hono et Fastify |

Ce sont de simples middlewares chō : sur [Hono](/fr/adapters/hono) et [Fastify](/fr/adapters/fastify), ils s'exécutent donc lorsqu'ils sont déclarés avec `@Middlewares`. Pour toutes les requêtes sur ces routeurs, utilisez le middleware ou les plugins propres au routeur. [Exécuter un middleware autour d'une route](/fr/web/middlewares) explique la portée de route.

Le premier middleware d'une liste est le plus externe. L'exemple en place cinq sur le routeur et un sur un contrôleur. C'est un fichier complet qui a besoin de `@chojs/web` et de `@chojs/vendor-cho`, et qui n'utilise pas le fichier `app.ts` des tutoriels. Enregistrez-le sous le nom `vendor.ts`.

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

Ce que montrent les lignes :

- **`preflight`** : `cors`, sur le routeur, a répondu à une requête `OPTIONS` pour un chemin qu'aucune route ne déclare. `logger`, placé en premier, l'a vue.
- **`read`** : `requestId` a conservé l'identifiant envoyé par le client, le gestionnaire l'a lu dans `ctx.state`, et la réponse porte les en-têtes de `cors` et de `secureHeaders`.
- **`large`** : `bodyLimit` a refusé un corps de 112 octets avant l'exécution du gestionnaire.
- **`no token`** et **`token`** : `bearerAuth` ne protège que le contrôleur `Loans`.
- Les deux dernières lignes sont des erreurs d'options, levées à la création du middleware.

Ce qu'un middleware de routeur place dans `ctx.state`, comme l'identifiant de requête ou l'utilisateur authentifié, est à la disposition du middleware et du gestionnaire de la route.

## `cors` {#cors}

Cross-Origin Resource Sharing permet à une page d'une autre origine d'appeler l'application depuis un navigateur.

```ts
cors({
  origin: ["https://example.com", "https://admin.example.com"],
  credentials: true,
  maxAge: 600,
});
```

| Option | Valeur par défaut | Usage |
| --- | --- | --- |
| `origin` | `"*"` | Les origines autorisées : `"*"`, une chaîne, une liste, ou une fonction `(origin, ctx)` qui renvoie `true` (elle peut être `async`) |
| `methods` | `GET`, `HEAD`, `PUT`, `POST`, `DELETE`, `PATCH` | Les méthodes qu'une requête cross-origin peut utiliser |
| `allowedHeaders` | les en-têtes que demande la requête preflight | Les en-têtes de requête qu'une requête cross-origin peut envoyer |
| `exposedHeaders` | aucun | Les en-têtes de réponse qu'un script peut lire |
| `credentials` | `false` | Indique si les requêtes peuvent être envoyées avec des cookies ou une autorisation. Exige une `origin` autre que `"*"` |
| `maxAge` | non envoyé | Durée, en secondes, pendant laquelle un navigateur peut conserver la réponse à une requête preflight |

Ce qu'il fait :

- **Une requête preflight** (une requête `OPTIONS` avec `Access-Control-Request-Method`) reçoit `204` du middleware lui-même. Le gestionnaire ne s'exécute pas.
- **Toute autre requête** s'exécute comme d'habitude, et les en-têtes CORS sont ajoutés à sa réponse.
- Une requête sans en-tête `Origin` s'exécute et ne reçoit aucun en-tête CORS. Une requête venant d'une origine non autorisée s'exécute aussi, et n'en reçoit pas non plus : c'est le navigateur qui refuse de donner la réponse à la page.
- **`credentials: true` exige une `origin` autre que `"*"`.** `cors({ credentials: true })` lève `CHO_VENDOR_INVALID_OPTION` à la création du middleware, comme le montre l'exemple. Un navigateur refuse `*` avec des identifiants, et nommer à la place l'origine de chaque requête permettrait à n'importe quel site de lire les réponses avec les cookies de l'utilisateur. Listez les origines, ou donnez une fonction.
- `Vary: Origin` est ajouté dès que `origin` n'est pas `"*"`, à toutes les réponses, y compris celle à une requête sans en-tête `Origin`. Un cache garde ainsi les réponses séparées.

**Placez-le sur le routeur.** Un navigateur envoie une requête preflight au chemin de la requête réelle, avec la méthode `OPTIONS`. Un middleware de route ne s'exécute que pour une requête qui correspond à une route : il ne répond donc aux requêtes preflight que là où une route [`@Options`](/api/web#symbol-Options) existe. Sur le routeur, il y répond pour tous les chemins.

## `bodyLimit` {#bodylimit}

Refuse une requête dont le corps dépasse une limite, avec `413 Payload Too Large`. Un serveur fondé sur la `Request` standard n'a pas de limite propre : sans ce middleware, un gestionnaire qui lit le corps le lit en entier.

```ts
bodyLimit({ maxSize: 1024 * 1024 }); // 1 MB
```

| Option | Valeur par défaut | Usage |
| --- | --- | --- |
| `maxSize` | obligatoire | La taille maximale du corps, en octets |
| `onExceeded` | `413`, `Payload Too Large` | Une fonction `(ctx)` qui répond à la place |

- Une requête qui déclare une taille (`Content-Length`) supérieure à la limite est refusée aussitôt, et rien n'est lu.
- Une requête qui ne la déclare pas (un corps en chunked) est comptée pendant sa lecture. Lorsqu'elle dépasse la limite, la lecture échoue dans le gestionnaire avec une `ChoError` dont le code est `CHO_VENDOR_BODY_TOO_LARGE`, et la requête reçoit `413`, quoi que le reste de la chaîne ait fait de cette erreur.
- Placez une limite plus élevée sur un gestionnaire précis avec `@Middlewares`, pour un envoi de fichier par exemple. [Accepter l'envoi d'un fichier multipart](/fr/recipes/uploads)

## `secureHeaders` {#secureheaders}

Ajoute les en-têtes de réponse que les navigateurs utilisent pour protéger un site.

```ts
secureHeaders({
  "content-security-policy": "default-src 'self'",
  "x-frame-options": "DENY",
  "strict-transport-security": false, // leave this default out
});
```

| En-tête | Valeur par défaut |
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

Les options sont des en-têtes désignés par leur nom : une chaîne en définit un (un en-tête par défaut ou tout autre), `false` écarte un en-tête par défaut. Un en-tête que la réponse possède déjà est conservé. Il n'y a pas de `Content-Security-Policy` par défaut.

## `logger` {#logger}

Écrit une ligne pour chaque requête, une fois celle-ci terminée : `GET /books/42 200 3ms`. La chaîne de requête (query string) est omise. Une requête qui échoue est journalisée elle aussi (`GET /books/42 failed 3ms`), et son erreur poursuit son chemin.

```ts
logger({
  log: (line) => log.info(line), // default: console.log
  format: ({ method, path, status, ms }) =>
    JSON.stringify({ method, path, status, ms }),
});
```

`format` reçoit `method`, `path`, `status` (`undefined` lorsque la requête a échoué), `ms`, `error` et le contexte.

## `timeout` {#timeout}

Répond `504 Gateway Timeout` lorsque le reste de la chaîne met plus de temps qu'une limite.

```ts
timeout({ ms: 5000 });
```

| Option | Valeur par défaut | Usage |
| --- | --- | --- |
| `ms` | obligatoire | La limite, en millisecondes |
| `onTimeout` | `504`, `Gateway Timeout` | Une fonction `(ctx)` qui répond à la place |

La requête reçoit sa réponse à la limite, mais ce qui était en cours n'est pas arrêté : JavaScript n'a aucun moyen de l'arrêter. Son résultat, ou son erreur, est abandonné.

## `requestId` {#requestid}

Donne un identifiant à chaque requête. C'est celui avec lequel la requête est arrivée (l'en-tête `x-request-id`) lorsqu'il s'agit d'une chaîne courte et sûre : jusqu'à 255 lettres, chiffres et `_ - . = + / :`. Sinon, c'est un nouvel UUID. Il est conservé dans `ctx.state` et renvoyé dans la réponse.

```ts
import { REQUEST_ID, requestId } from "@chojs/vendor-cho";

requestId(); // or requestId({ header: "x-trace-id", generate: (ctx) => … })

// later, in a middleware or a handler
ctx.state.get(REQUEST_ID);
```

## `etag` {#etag}

Marque chaque réponse avec un hachage de son corps (`ETag`), et répond `304 Not Modified`, sans le corps, à une requête qui possède déjà cette marque (`If-None-Match`).

```ts
etag(); // or etag({ weak: true })
```

- Il s'applique aux requêtes `GET` et `HEAD` qui reçoivent `200`.
- Le corps est lu en entier pour être haché : ne l'appliquez pas aux routes qui diffusent un flux.
- Un flux de server-sent events (un gestionnaire [`@Sse`](/api/web#symbol-Sse)) est transmis tel quel : son corps n'est pas lu.
- Une réponse qui a déjà un `ETag` le conserve.

## `basicAuth` {#basicauth}

Demande un nom et un mot de passe, avec l'authentification HTTP Basic. Tout le reste reçoit `401`, avec l'en-tête `WWW-Authenticate` qui amène un navigateur à les demander. Ne l'utilisez que sur HTTPS.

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

| Option | Valeur par défaut | Usage |
| --- | --- | --- |
| `username`, `password` | obligatoires sans `verify` | Le seul utilisateur accepté. Ils sont comparés en temps constant |
| `verify` | aucune | Une fonction `(username, password, ctx)` qui indique s'il faut accepter, à la place de la paire. Elle peut être `async` |
| `realm` | `Secure Area` | Le nom dans le défi, `WWW-Authenticate: Basic realm="…"`, qu'un navigateur affiche dans sa boîte de dialogue |

**Un `username` ou un `password` vide lève** `CHO_VENDOR_INVALID_OPTION` à la création du middleware, comme le montre la dernière ligne de l'exemple. C'est ce que donne une variable d'environnement non définie lorsque le mot de passe est lu avec `env("ADMIN_PASSWORD") ?? ""` : l'application s'arrête au démarrage et ne sert pas avec un mot de passe vide.

## `bearerAuth` {#bearerauth}

Demande un jeton, envoyé sous la forme `Authorization: Bearer <token>`. Une requête sans cet en-tête reçoit `401` avec `WWW-Authenticate: Bearer` ; une requête avec un jeton qui n'est pas accepté, `401` avec `error="invalid_token"`.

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

Compresse le corps d'une réponse, avec `gzip` ou `deflate`, pour un client qui l'accepte.

```ts
compress(); // or compress({ threshold: 4096 })
```

- Une réponse peut être compressée lorsque son corps est d'un type texte (texte, JSON, XML, JavaScript, SVG), n'est pas déjà compressé, n'indique pas `Cache-Control: no-transform` et ne déclare pas une longueur inférieure à `threshold` (1024 octets par défaut).
- Les paramètres du type de média sont ignorés dans ce test : `application/ld+json; charset=utf-8` est admis.
- **Une partie de corps n'est jamais compressée :** une réponse `206`, ou une réponse avec un en-tête `Content-Range`, est transmise telle quelle.
- Un flux de server-sent events (un gestionnaire `@Sse`) n'est jamais compressé : ses événements partent à mesure qu'ils arrivent.
- **`Vary: Accept-Encoding` est ajouté à toute réponse qui peut être compressée,** y compris pour le client qui la reçoit non compressée, afin qu'un cache garde les deux séparées.
- **Un `ETag` fort ne devient faible que lorsque le corps est compressé.** Une réponse non compressée conserve sa marque.
- Le corps est compressé en flux : une réponse diffusée en flux le reste donc.
- Il utilise le `CompressionStream` standard ; sur un runtime qui en est dépourvu, le middleware ne change rien. Il n'y a pas de Brotli.

## Erreurs {#errors}

| Code | Levée lorsque | Où |
| --- | --- | --- |
| `CHO_VENDOR_INVALID_OPTION` | Une option d'un middleware est incorrecte : `cors({ credentials: true })`, un mot de passe vide pour `basicAuth`, un `maxSize` qui n'est pas un nombre entier d'octets | À la création du middleware, donc avant que l'application ne serve |
| `CHO_VENDOR_BODY_TOO_LARGE` | Un corps sans longueur déclarée dépasse la limite de `bodyLimit` | Dans le gestionnaire, là où le corps est lu. Le middleware répond `413` |

Les deux sont des `ChoError` ; identifiez le code avec [`isChoError`](/api/core#symbol-isChoError). Un middleware qui refuse une requête renvoie une `Response` (`401`, `413`, `504`) : rien n'est levé, et aucun gestionnaire d'erreurs n'est appelé.

La [spécification de `@chojs/vendor-cho`](https://github.com/cho-js/cho/blob/main/vendor/cho/specs.md) contient toutes les règles de chaque middleware.
