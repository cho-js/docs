---
description: "Créez une application HTTP chō avec ChoWeb.create, montez une route supplémentaire, servez-la avec serve(app) et ses options, puis arrêtez-la."
---

# Créer et servir une application HTTP

`ChoWeb.create` initialise le graphe de dépendances, compile les routes HTTP et les passe à un **linker** : l'objet qui enregistre les routes sur un routeur. Sans option `linker`, il s'agit de `ChoLinker`, qui utilise le routeur intégré de chō. L'application renvoyée est prête à accepter une `Request`. Démarrer un écouteur réseau est une opération distincte.

Les exemples de cette page s'appuient sur le `app.ts` de [Servir un livre en JSON](/fr/web/quick-start), qui exporte `Library` et `createApp`. Son `main.ts` est le point d'entrée complet le plus court :

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp(); // ChoWeb.create(Library, { prefix: "api" })
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library listening on http://127.0.0.1:" + server.port);
```

Enregistrez un exemple sous le nom indiqué, à côté de `app.ts`, et exécutez-le comme `main.ts` :

::: code-group

```sh [Deno]
deno run --allow-net --allow-env mount.ts
```

```sh [Node.js]
npx tsx mount.ts
```

```sh [Bun]
bun run mount.ts
```

:::

## Options {#options}

`ChoWeb.create(Library, options)` :

| Option | Valeur par défaut | Effet |
| --- | --- | --- |
| `prefix` | `""` | Ajoute des segments relatifs au début de chaque route de contrôleur |
| `linker` | `new ChoLinker()` | Enregistre les routes compilées auprès d'un routeur. [Choisir un adaptateur HTTP](/fr/adapters/) |
| `onError` | aucune | Fournit le gestionnaire d'erreurs de repli pour les routes qu'aucun `@Catch` ne couvre. [Traduire les échecs d'une route en réponses HTTP](/fr/web/error-handling) |
| `overrides` | aucune | Remplace les déclarations de fournisseurs correspondantes avant l'initialisation, pour les tests |

Si l'initialisation ou la liaison échoue, la création est rejetée et chō tente de libérer les instances déjà créées. Ne démarrez l'écouteur qu'une fois la création réussie.

## Ce que l'application expose {#what-the-application-exposes}

| Membre | Ce que c'est |
| --- | --- |
| `app.handler` | `(request: Request) => Promise<Response>`. Donnez-le à un écouteur, exportez-le comme `fetch` d'un Worker, ou appelez-le dans un [test](/fr/web/testing) |
| `app.upgrade(request)` | Exécute la route d'une requête qui demande une mise à niveau vers WebSocket. `serve(app)` l'appelle ; un test le peut aussi. [Ajouter un point de terminaison WebSocket](/fr/web/websockets#test-a-socket-without-a-connection) |
| `app.routes` | Toutes les routes, déclarées et montées, avec leur `method`, leur `path` et leur `name` : les routes déclarées dans l'ordre de déclaration, puis les routes montées |
| `app.mount(…)` | Ajoute une route de plus à l'application créée. Voir ci-dessous |
| `app.graph` | Les routes déclarées sous la forme d'un arbre de modules fonctionnels, de contrôleurs et de méthodes, avec leurs arguments et leur `@Doc`. Les outils de documentation le lisent. Une route montée n'y figure pas |
| `app.linked.instance` | Le routeur sur lequel le linker a enregistré les routes : un `ChoRouter`, une application Hono ou une application Fastify |
| `app.injector` | L'injecteur qui détient les instances de l'application. Un [consommateur de messages](/fr/message/with-web) peut le partager |
| `app.close()` | Ferme les sockets ouverts et libère les instances. Voir [Arrêt](#shut-down-the-listener) |

Pendant le développement, `printEndpoints(app)` de `@chojs/dev` affiche les chemins effectifs et identifie les méthodes de contrôleur correspondantes. [Inspecter les routes avec `@chojs/dev`](/fr/web/mounted-routes)

## Monter une route {#mount-a-route}

Les routes d'une application sont déclarées par ses contrôleurs. `app.mount` en ajoute une de plus à une application déjà créée : une **route montée**. Elle existe pour les routes qui ne peuvent pas être déclarées parce qu'elles sont construites à partir de l'application elle-même, comme la documentation de ses routes. `openApi(app, …)` et `devRoutes(app)` s'en servent pour leurs pages. Déclarez les endpoints ordinaires, y compris une vérification d'état, sur un contrôleur.

Enregistrez ce fichier sous le nom `mount.ts`, à côté du `app.ts` du démarrage rapide.

```ts
import { ChoWeb, type ChoWebMiddlewareFn, HttpError, isChoError } from "@chojs/web";
import { Library } from "./app.ts";

const staffOnly: ChoWebMiddlewareFn = (ctx, next) => {
  if (ctx.req.headers.get("x-staff") !== "yes") throw new HttpError(403, "Staff only");
  return next();
};

const app = await ChoWeb.create(Library, { prefix: "api" });

app.mount("GET", "health", () => ({ status: "ok" }), { name: "health" });
app.mount("GET", "internal/routes", () => app.routes.map((route) => route.method + " " + route.path), {
  middlewares: [staffOnly],
  name: "listRoutes",
});

const show = async (path: string, headers: Record<string, string> = {}) => {
  const response = await app.handler(new Request("http://library" + path, { headers }));
  console.log(path, "->", response.status, await response.text());
};
await show("/health");
await show("/api/health");
await show("/internal/routes");
await show("/internal/routes", { "x-staff": "yes" });

try {
  app.mount("GET", "health", () => "again");
} catch (error) {
  if (!isChoError(error, "CHO_WEB_DUPLICATE_ROUTE")) throw error;
  console.log(error.code + ": " + error.message);
}
await app.close();
```

```text
/health -> 200 {"status":"ok"}
/api/health -> 404 Not Found
/internal/routes -> 403 {"error":"Staff only"}
/internal/routes -> 200 ["GET /api/books/:id","GET /health","GET /internal/routes"]
CHO_WEB_DUPLICATE_ROUTE: Duplicate route "GET /health": mounted as health and mounted as mounted
```

`app.mount(method, route, handler, options?)` :

| Argument | Ce que c'est |
| --- | --- |
| `method` | `"GET"`, `"POST"`, `"PUT"`, `"PATCH"`, `"DELETE"`, `"HEAD"` ou `"OPTIONS"` |
| `route` | La route entière, écrite comme la route d'un décorateur : `"internal/docs"`, `"books/:id"`, `""` |
| `handler` | Une fonction du contexte. Ce qu'elle renvoie est converti comme le résultat d'un gestionnaire déclaré |
| `options.middlewares` | Des fonctions middleware `(ctx, next)`, dans l'ordre, autour du gestionnaire |
| `options.name` | Le nom de la route, pour les journaux et les erreurs. Par défaut : le nom de la fonction du gestionnaire, ou `mounted` |

Ce qui distingue une route montée d'une route déclarée :

- **Elle n'est pas sous le préfixe de l'application.** La route indique son chemin entier : `health` ci-dessus répond à `/health`, et `/api/health` n'existe pas.
- **C'est la dernière route.** Elle est ajoutée à `app.routes` après les autres. Là où la première route déclarée l'emporte (le routeur intégré et Hono), une route déclarée qui correspond au même chemin répond en premier : un `@Get(":slug")` à la racine répondrait à `/health`.
- **Rien de l'application ne s'exécute pour elle.** Aucun middleware d'un module fonctionnel ou d'un contrôleur, et aucun `@Catch`. Elle a les `middlewares` qu'on lui a donnés, et seulement des fonctions : pas de classes, pas de `@Args`, de `@Sse` ni de `@Doc`.
- **Ses erreurs vont uniquement à `onError`.** Sans lui, une `HttpError` répond pour elle-même, comme le `403` ci-dessus, et le routeur répond `500` pour tout le reste.
- **Une route qui existe déjà lève** `CHO_WEB_DUPLICATE_ROUTE` : la même méthode et le même chemin qu'une route déclarée ou montée.
- **Montez avant de servir.** Appelez `mount` entre `ChoWeb.create` et `serve`. Plus tard, c'est le routeur qui décide : le routeur intégré accepte la route, Hono lève une erreur dès qu'il a répondu à une requête, et Fastify dès qu'il est prêt. Après `app.close()`, `mount` lève `CHO_WEB_CLOSED`.

## Servir l'application {#serve-the-application}

`serve(app, options?)`, importé depuis `@chojs/web/serve`, exécute l'application sur le serveur du runtime courant : `Deno.serve` sur Deno, `Bun.serve` sur Bun et le serveur `node:http` sur Node.js. Le même point d'entrée fonctionne donc sur les trois.

| Option | Valeur par défaut | Usage |
| --- | --- | --- |
| `port` | `3000` | Le port. `0` en choisit un libre |
| `hostname` | La valeur par défaut du runtime, qui écoute sur toutes les interfaces réseau | Le nom d'hôte ou l'adresse sur lesquels écouter |
| `signal` | aucune | Un `AbortSignal` qui ferme le serveur quand il est abandonné |
| `closeTimeout` | aucune | Le temps pendant lequel la fermeture attend les requêtes en cours, en millisecondes, avant de couper leurs connexions. `0` les coupe immédiatement |
| `maxPayload` | 1 Mio | Le nombre d'octets qu'un message [WebSocket](/fr/web/websockets) peut contenir, sur Node.js et Bun. Un message plus grand ferme le socket avec le code `1009` |

Une fois que le serveur écoute, il se résout avec un objet à quatre membres :

| Membre | Ce que c'est |
| --- | --- |
| `runtime` | `"deno"`, `"node"` ou `"bun"` |
| `port` | Le port sur lequel le serveur écoute : le port réel, quand `0` a été demandé |
| `hostname` | Le nom d'hôte ou l'adresse sur lesquels il écoute |
| `close()` | Cesse d'accepter des requêtes, ferme les sockets ouverts avec le code `1001` et attend les requêtes en cours |

Enregistrez ce fichier sous le nom `serve.ts`, à côté de `app.ts`, et exécutez-le de la même manière.

```ts
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
const stop = new AbortController();
const server = await serve(app, {
  hostname: "127.0.0.1",
  port: 0, // a free port
  signal: stop.signal,
  closeTimeout: 5_000,
});
console.log(server.runtime, server.hostname, server.port > 0);

const response = await fetch(`http://${server.hostname}:${server.port}/api/books/42`);
console.log(response.status, await response.text());

await server.close(); // or stop.abort()
await app.close();
const late = await app.handler(new Request("http://library/api/books/42"));
console.log(late.status, await late.text());
```

```text
deno 127.0.0.1 true
200 {"id":"42","title":"The Odyssey"}
503 Service Unavailable
```

Le premier mot est `node` ou `bun` sur ces runtimes.

**`serve(app)` ou `serve(app.handler)`.** `serve` accepte aussi un gestionnaire de requêtes seul. Avec le gestionnaire seul, le serveur ne met aucune connexion à niveau vers WebSocket : sur Node.js et Bun, une route `@Ws` répond alors `426`. Passez l'application, comme le font tous les exemples de ce site, sauf si ce que vous servez n'est pas une application chō.

À savoir également :

- Enregistrez les routes de développement et de documentation (`devRoutes`, `openApi`) avant d'appeler `serve`, et affichez le `port` qu'il renvoie, qui diffère du port demandé quand vous avez demandé `0`.
- Sur Deno, `serve` a besoin de `--allow-net`.
- Sur Node.js, l'URL de la `Request` est construite à partir de l'en-tête `Host`. Un `Host` qui n'est pas un hôte suivi d'un port facultatif, tel que `localhost/admin?`, reçoit `400 Bad Request` avant que l'application ne voie la requête.
- Un `closeTimeout` qui n'est pas un nombre entier de millisecondes, ou un `maxPayload` qui n'est pas un entier positif, est rejeté avec `CHO_WEB_INVALID_OPTION`. Sur un runtime autre que ces trois-là, `serve` est rejeté avec `CHO_WEB_NO_SERVER`.
- `serve` est un point d'entrée distinct, afin qu'une application qui ne l'appelle pas n'en charge rien. Sur Cloudflare Workers, il n'y a aucun écouteur à ouvrir : le module d'entrée est `export default { fetch: app.handler }`. [Servir une application HTTP sur Cloudflare Workers](/fr/guide/cloudflare-workers)
- Vous pouvez toujours appeler le serveur propre au runtime : `Deno.serve(app.handler)` ou `Bun.serve({ fetch: app.handler })`. Pour les routes WebSocket sur votre propre serveur Bun ou Node.js, `@chojs/web/serve` exporte `bunOptions(app)` et `nodeUpgrade(app)`. [`@chojs/web/serve`](/api/web-serve)

## Arrêter l'écouteur {#shut-down-the-listener}

Attendez `server.close()` pour cesser d'accepter des requêtes et laisser se terminer les connexions actives. Attendez ensuite `app.close()` pour libérer les ressources détenues par l'injecteur, dans l'ordre inverse de leur création. Arrêtez d'abord l'écouteur, afin qu'une requête qui utilise encore un fournisseur puisse se terminer. Les requêtes passées à `app.handler` après `app.close()` reçoivent `503`, comme le montre la dernière ligne de la sortie de `serve.ts`.

Une requête qui ne se termine jamais, comme un flux d'événements ouvert, retient `server.close()` indéfiniment. Utilisez `closeTimeout` pour couper ce qui est encore en cours après ce délai. [Drainer les requêtes HTTP avant de libérer les ressources](/fr/recipes/shutdown)
