---
description: "Enregistrez les routes d'une application web chō sur Fastify avec FastifyLinker, sur Node.js, et utilisez ses plugins, ses hooks et son écouteur natif."
---

# Servir des routes chō avec Fastify

Utilisez Fastify lorsque le service dépend des plugins de Fastify, de ses hooks ou de son serveur natif. `@chojs/vendor-fastify` est l'**adaptateur** : le paquet qui fournit [`FastifyLinker`](/api/vendor-fastify#symbol-FastifyLinker), le linker qui enregistre les routes compilées de chō sur une application Fastify. Fastify se charge alors de la correspondance et détient le serveur HTTP. Les gestionnaires, le middleware, les gestionnaires d'erreurs et la conversion des réponses restent ceux de chō.

**L'adaptateur ne fonctionne que sur Node.js.** Sur Deno, Bun et les runtimes edge, utilisez le [routeur intégré](/fr/adapters/cho) ou [Hono](/fr/adapters/hono).

## Installer {#install}

Cette page s'appuie sur le fichier `app.ts` de [Servir un livre en JSON](/fr/web/quick-start), dans son projet Node.js.

```sh
npx jsr add @chojs/vendor-fastify
npm install fastify
```

L'adaptateur apporte Fastify avec lui. La seconde ligne fait de Fastify une dépendance de votre propre projet ; les exemples ci-dessous en ont besoin, car ils importent `fastify` pour créer eux-mêmes l'instance.

## Démarrer l'écouteur natif {#start-the-native-listener}

Remplacez `main.ts` par :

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

Le logger de Fastify écrit une ligne JSON lorsqu'il se met à l'écoute. Dans un second terminal :

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

Le premier terminal affiche alors la requête, abrégée ici :

```text
{"level":30,…,"msg":"Server listening at http://127.0.0.1:3000"}
{"level":30,…,"reqId":"req-1","req":{"method":"GET","url":"/api/books/42",…},"msg":"incoming request"}
{"level":30,…,"reqId":"req-1","res":{"statusCode":200},"responseTime":17.5,"msg":"request completed"}
```

Servez avec le `listen` de Fastify, et non avec `serve(app)` : c'est Fastify qui détient le serveur. Pour l'arrêt, fermez d'abord `native`, afin qu'aucune requête ne soit en cours, puis `app`. chō enregistre ses routes dans un plugin Fastify où Fastify n'analyse aucun corps : le corps de la requête parvient donc intact à `ctx.req`.

## Utiliser les options, les plugins et les hooks de Fastify {#using-fastify-options-plugins-and-hooks}

Les plugins et les hooks de Fastify sont écrits pour la requête et l'objet reply de Fastify. Ils ont deux emplacements possibles.

- **Sur toutes les routes.** Configurez les plugins et les hooks sur `native` avant de le passer au linker. Définissez-y aussi son gestionnaire de requêtes introuvables et son gestionnaire d'erreurs.
- **Sur un module fonctionnel, un contrôleur ou une méthode.** Enveloppez un hook avec [`fromFastify`](/api/vendor-fastify#symbol-fromFastify) et passez le résultat à [`@Middlewares`](/api/web#symbol-Middlewares). Un hook est une étape qui précède le gestionnaire, comme une vérification pre-handler ; il ne peut pas modifier la réponse du gestionnaire. Pour cela, et pour les plugins qui ne sont pas des hooks (`@fastify/cors`, `@fastify/helmet`), enregistrez le plugin sur `native`.

Les gestionnaires, le middleware et les gestionnaires d'erreurs reçoivent un [`ChoWebContext`](/api/web#symbol-ChoWebContext) avec une `Request` standard construite à partir de celle de Fastify. La requête et l'objet reply de Fastify forment sa propriété `native` : affinez le type de `ctx.native` en [`FastifyNative`](/api/vendor-fastify#symbol-FastifyNative) pour ce que seul Fastify sait faire, comme `request.ip`. Un gestionnaire qui l'utilise ne fonctionne que sur cet adaptateur. Lisez le corps d'une route chō depuis `ctx.req` ; `request.body` n'est pas défini.

Les middlewares de `@chojs/vendor-cho` sont de simples middlewares chō et s'exécutent sur cet adaptateur via `@Middlewares`, sans enveloppe. [Middleware intégré (`@chojs/vendor-cho`)](/fr/adapters/middlewares)

## Adapter un hook de requête {#adapt-a-request-hook}

Pour une route qui exige un type de média particulier, exécutez un hook avant que chō ne lise le corps. L'exemple utilise les en-têtes de requête de Fastify et répond avec son objet reply. Il comporte aussi un gestionnaire qui lit `request.ip` via `ctx.native`, et un gestionnaire de requêtes introuvables sur l'instance Fastify. C'est un fichier complet qui n'utilise pas `app.ts`. Enregistrez-le sous le nom `fastify-hook.ts`.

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

La requête `text/plain` a reçu `415` sans que `create` soit appelée ; la requête JSON a atteint le contrôleur. Une vérification qui doit aussi s'exécuter sur d'autres routeurs lit plutôt `ctx.req.headers` dans un middleware chō.

| Dans le hook | Ce qui se passe |
| --- | --- |
| Sa promesse se résout, ou il appelle `done()` | Le reste de la chaîne chō s'exécute |
| `reply.send()`, `reply.redirect()` | Le hook a répondu : le reste de la chaîne ne s'exécute pas. Les middlewares chō qui l'entourent voient le statut et les en-têtes, et ne peuvent pas les modifier |
| Il lève une erreur, rejette ou appelle `done(error)` | L'erreur va aux gestionnaires d'erreurs de chō, puis à celui de Fastify |

## Tester sans socket {#test-without-a-socket}

L'exemple ci-dessus utilise les deux façons d'envoyer une requête sans port :

- `native.inject({ method, url })` est l'interface propre à Fastify, avec l'objet résultat de Fastify.
- `app.handler(new Request(…))` prend et renvoie des objets Fetch, comme sur les autres linkers. Sur cet adaptateur, il passe lui aussi par `inject`.

Les deux lisent en entier le corps de la requête et le corps de la réponse. Un flux `@Sse` est collecté jusqu'à sa fin : seul un flux fini peut donc être testé de cette façon. Utilisez l'écouteur natif pour vérifier les téléchargements, les flux d'événements ouverts et les déconnexions du client. Donnez à chaque application son propre linker et sa propre instance Fastify.

## Enregistrer avant que l'instance ne soit prête {#register-before-the-instance-becomes-ready}

Fastify enregistre les routes lorsqu'il devient prêt : à `listen()`, à `ready()`, à `inject()` et au premier appel de `app.handler`. Enregistrez les plugins et les hooks natifs, et appelez `openApi`, `devRoutes` ou `app.mount`, avant ce moment. Ensuite, `app.mount` lève `CHO_FASTIFY_MOUNT_TOO_LATE`.

## Comportements qui diffèrent du routeur intégré {#behavior-that-differs-from-the-built-in-router}

| Sujet | Sur Fastify |
| --- | --- |
| Ordre de correspondance | Un chemin statique l'emporte sur un paramètre, où qu'ils soient déclarés : `featured` l'emporte sur `:id` |
| Paramètres de chemin | Décodés par Fastify, qui répond `400` à un chemin impossible à décoder |
| Requêtes sans correspondance | Le gestionnaire de requêtes introuvables de Fastify y répond |
| Une erreur sans `@Catch` ni `onError` | Va au gestionnaire d'erreurs de Fastify : `500`, journalisée lorsque le logger est activé |
| Déconnexions du client | `ctx.req.signal` est abandonné lorsque la connexion se ferme avant l'envoi de la réponse |
| WebSockets | Non pris en charge. Une route `@Ws` est refusée à la création de l'application. [Ajouter un point de terminaison WebSocket](/fr/web/websockets) |

## Erreurs {#errors}

Chacune est une `ChoError` avec un `code` stable ; identifiez-la avec [`isChoError`](/api/core#symbol-isChoError).

| Code | Levée lorsque | Où |
| --- | --- | --- |
| `CHO_FASTIFY_ALREADY_LINKED` | Un même `FastifyLinker` est donné à un second `ChoWeb.create` | À la création |
| `CHO_FASTIFY_NO_SOCKET` | L'application a une route `@Ws` | À la création |
| `CHO_FASTIFY_MOUNT_TOO_LATE` | Une route est montée une fois Fastify prêt | Depuis `app.mount` |
| `CHO_FASTIFY_WRONG_ADAPTER` | Un middleware créé avec `fromFastify` s'exécute dans une application créée avec un autre linker | Pendant la requête : elle va aux gestionnaires d'erreurs de la route |
| `CHO_FASTIFY_HOOK_FAILED` | Un hook lève une erreur ou rejette sans valeur d'erreur | Pendant la requête : elle va aux gestionnaires d'erreurs de la route |

Une erreur qu'un hook fournit lui-même est transmise telle quelle. La [spécification de l'adaptateur Fastify](https://github.com/cho-js/cho/blob/main/vendor/fastify/specs.md) contient toutes les règles.
