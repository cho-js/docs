---
description: "Enregistrez les routes d'une application web chō sur Hono avec HonoLinker, utilisez son middleware et accédez à son contexte depuis un gestionnaire."
---

# Servir des routes chō avec Hono

[`HonoLinker`](/api/vendor-hono#symbol-HonoLinker) enregistre les routes compilées d'une application chō sur une application [Hono](https://hono.dev). `@chojs/vendor-hono` est l'**adaptateur** : le paquet qui fournit ce linker. Hono se charge alors de la correspondance, et les contrôleurs disposent du middleware de Hono et de son contexte natif. Les gestionnaires, le middleware, les gestionnaires d'erreurs et la conversion des réponses restent ceux de chō : les contrôleurs de [Servir un livre en JSON](/fr/web/quick-start) fonctionnent donc sans modification.

## Installer et exécuter {#install-and-run}

Cette section s'appuie sur le fichier `app.ts` de [Servir un livre en JSON](/fr/web/quick-start). Ajoutez l'adaptateur :

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-hono
```

```sh [Node.js]
npx jsr add @chojs/vendor-hono
```

```sh [Bun]
bunx jsr add @chojs/vendor-hono
```

:::

L'adaptateur apporte Hono avec lui. Un fichier qui importe lui-même depuis `hono`, comme le font les exemples suivants de cette page, a besoin de Hono parmi les dépendances du projet :

::: code-group

```sh [Deno]
deno add npm:hono
```

```sh [Node.js]
npm install hono
```

```sh [Bun]
bun add hono
```

:::

Remplacez `main.ts` par :

```ts
import { ChoWeb } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Library on Hono, http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```console
$ curl http://127.0.0.1:3000/api/books/42
{"id":"42","title":"The Odyssey"}
```

Le contrôleur reçoit le paramètre de chemin comme auparavant. `app.linked.instance` est l'application Hono. Un linker sert une seule application : créez un nouveau `HonoLinker` pour chaque `ChoWeb.create`.

## Utiliser les middlewares de Hono {#using-hono-middlewares}

Les middlewares de Hono (`cors()`, `basicAuth()`, `etag()` et les autres) sont écrits pour le contexte de Hono. Ils ont deux emplacements possibles.

- **Sur toutes les requêtes, y compris celles sans correspondance.** Ajoutez le middleware à une application Hono et donnez cette application au linker. Les routes sont enregistrées après lui : il enveloppe donc chacune d'elles, et il répond aussi à ce qu'aucune route ne couvre, comme une requête preflight CORS. C'est cette même application Hono qui reçoit votre gestionnaire `notFound`.
- **Sur un module fonctionnel, un contrôleur ou une méthode.** Enveloppez le middleware avec [`fromHono`](/api/vendor-hono#symbol-fromHono) et passez le résultat à [`@Middlewares`](/api/web#symbol-Middlewares). Il s'exécute à cette position parmi les middlewares chō et reçoit le contexte propre à Hono.

L'exemple utilise les deux. C'est un fichier complet qui a besoin de `@chojs/web`, `@chojs/vendor-hono` et `hono`, et qui n'utilise pas `app.ts`. Enregistrez-le sous le nom `hono-middleware.ts`.

```ts
import { Hono } from "hono";
import { basicAuth } from "hono/basic-auth";
import { cors } from "hono/cors";
import { etag } from "hono/etag";
import { ChoWeb, Controller, Get, Middlewares, Module } from "@chojs/web";
import { fromHono, HonoLinker } from "@chojs/vendor-hono";

@Middlewares(fromHono(basicAuth({ username: "desk", password: "s3cret" })))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(fromHono(etag()))
  @Get("report")
  report() { return { open: 3 }; }
}

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }
}

@Module({ controllers: [Loans, Books] })
class Library {}

const hono = new Hono();
hono.use(cors({ origin: "https://catalog.example" })); // every request, matched or not
hono.notFound((c) => c.json({ error: "Unknown route" }, 404));

const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });

const show = async (label: string, request: Request, ...headers: string[]) => {
  const response = await app.handler(request);
  const seen = headers.map((name) => name + "=" + response.headers.get(name));
  console.log(label, "->", response.status, await response.text(), seen.join(" "));
};
const origin = { origin: "https://catalog.example" };
const desk = { authorization: "Basic " + btoa("desk:s3cret") };

await show("books", new Request("http://library/books/featured", { headers: origin }), "access-control-allow-origin");
await show("missing", new Request("http://library/nowhere", { headers: origin }), "access-control-allow-origin");
await show("preflight", new Request("http://library/loans/report", {
  method: "OPTIONS",
  headers: { ...origin, "access-control-request-method": "GET" },
}), "access-control-allow-origin");
await show("no password", new Request("http://library/loans/report"), "www-authenticate");
await show("desk", new Request("http://library/loans/report", { headers: desk }), "etag");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-middleware.ts
```

```sh [Node.js]
npx tsx hono-middleware.ts
```

```sh [Bun]
bun run hono-middleware.ts
```

:::

```text
books -> 200 ["42"] access-control-allow-origin=https://catalog.example
missing -> 404 {"error":"Unknown route"} access-control-allow-origin=https://catalog.example
preflight -> 204  access-control-allow-origin=https://catalog.example
no password -> 401 Unauthorized www-authenticate=Basic realm="Secure Area"
desk -> 200 {"open":3} etag="bf527e2eff1c874d6a34cb96dedb6632a025ce4f"
```

`cors`, sur l'application Hono, a couvert la route trouvée, le chemin inconnu et la requête preflight. `basicAuth` n'a protégé que `Loans`, et `etag` que `report`.

Dans un middleware enveloppé avec `fromHono` :

| Dans le middleware Hono | Ce qui se passe |
| --- | --- |
| `await next()` | Le reste de la chaîne chō s'exécute, et `c.res` est sa réponse |
| Modifier `c.res`, ou appeler `c.header()` | Modifie la réponse, comme dans Hono |
| Renvoyer une `Response` | Répond à la requête |
| Lever une `HTTPException` | Répond avec la réponse de l'exception, comme le fait Hono |
| Lever autre chose | L'erreur va aux gestionnaires d'erreurs de chō (`@Catch`, `onError`) |

Les middlewares de `@chojs/vendor-cho`, comme `bodyLimit` et `timeout`, sont de simples middlewares chō et s'exécutent sur cet adaptateur via `@Middlewares`, sans enveloppe. [Middleware intégré (`@chojs/vendor-cho`)](/fr/adapters/middlewares)

## Utiliser les bindings natifs {#use-native-bindings}

`ctx.native` contient le `Context` de Hono, y compris sa propriété `env` lorsque l'hôte en fournit une. Un gestionnaire qui l'utilise ne fonctionne que sur cet adaptateur ; un contrôleur qui n'a besoin que de la requête standard utilise `ctx.req` et reste portable. Configurez les requêtes sans correspondance sur Hono, et faites passer les échecs de route par les [gestionnaires d'erreurs de chō](/fr/web/error-handling).

### Transmettre les bindings du Worker {#forward-worker-bindings}

Sur un Cloudflare Worker, les bindings arrivent comme second argument de `fetch`. Ce point d'entrée accepte un binding `BRANCH`, transmet à Hono les bindings de chaque requête et conserve les routes compilées dans l'instance du Worker. Enregistrez-le sous le nom `worker.ts`.

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Bindings = { BRANCH: string };

@Controller()
class Branch {
  @Get("branch")
  current(ctx: ChoWebContext) {
    const native = ctx.native as Context<{ Bindings: Bindings }>;
    return { branch: native.env.BRANCH };
  }
}

@Module({ controllers: [Branch] })
class Library {}

const router = new Hono();
const ready = ChoWeb.create(Library, { linker: new HonoLinker(router) });

export default {
  async fetch(request: Request, env: Bindings) {
    await ready;
    return router.fetch(request, env);
  },
};
```

Avec `BRANCH=central` sur le Worker, `GET /branch` renvoie `{"branch":"central"}`. Si un middleware a besoin de `waitUntil`, transmettez aussi le contexte d'exécution du Worker comme troisième argument de `router.fetch`.

Avec l'un ou l'autre routeur, le code d'une fabrique ou d'un contrôleur peut aussi importer `env` et `waitUntil` depuis `cloudflare:workers`. Utilisez cette voie lorsqu'un service a besoin d'un binding indépendamment du contexte de Hono. [Servir une application HTTP sur Cloudflare Workers](/fr/guide/cloudflare-workers#connect-a-binding-to-a-provider)

## Passer une variable Hono à un gestionnaire chō {#pass-a-hono-variable-to-a-cho-handler}

Si un middleware Hono a déjà attribué un identifiant de requête, lisez-le depuis le contexte de Hono dans le contrôleur. `HonoLinker` prend une application `Hono` simple : déclarez donc les variables sur le type du contexte et utilisez ce type aux deux endroits, sur le paramètre de contexte du middleware et dans la conversion de type (cast) du contrôleur. Enregistrez ce fichier complet sous le nom `hono-variable.ts`.

```ts
import { type Context, Hono } from "hono";
import { ChoWeb, type ChoWebContext, Controller, Get, Module } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";

type Env = { Variables: { requestId: string } };

@Controller()
class Diagnostics {
  @Get("trace")
  trace(ctx: ChoWebContext) {
    const native = ctx.native as Context<Env>;
    return { id: native.get("requestId") };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const hono = new Hono();
hono.use(async (c: Context<Env>, next) => {
  c.set("requestId", crypto.randomUUID());
  await next();
});
const app = await ChoWeb.create(Library, { linker: new HonoLinker(hono) });
const first = await app.handler(new Request("http://library/trace"));
const second = await app.handler(new Request("http://library/trace"));
const a = await first.json(), b = await second.json();
console.log(first.status, typeof a.id, a.id.length, a.id !== b.id ? "distinct" : "same");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env hono-variable.ts
```

```sh [Node.js]
npx tsx hono-variable.ts
```

```sh [Bun]
bun run hono-variable.ts
```

:::

```text
200 string 36 distinct
```

Les deux requêtes ont reçu des identifiants différents, car le middleware attribue la variable pour chaque contexte Hono. Pour une valeur que le middleware chō partage quel que soit le routeur, utilisez `ctx.state`. [Lire le contexte de la requête](/fr/web/context)

## Comportements qui diffèrent du routeur intégré {#behavior-that-differs-from-the-built-in-router}

| Sujet | Sur Hono |
| --- | --- |
| Ordre de correspondance | Ordre de déclaration, comme sur le routeur intégré : déclarez `@Get("featured")` avant `@Get(":id")` |
| Paramètres de chemin | Décodés par Hono. Un encodage mal formé est transmis tel qu'il a été envoyé : `GET /books/%` donne `"%"` au gestionnaire, là où le routeur intégré et Fastify répondent `400`. [Paramètres de chemin encodés en pourcentage](/fr/web/routing#percent-encoded-path-parameters) |
| Requêtes sans correspondance | Le `notFound` de Hono y répond |
| Une erreur sans `@Catch` ni `onError` | Va au gestionnaire d'erreurs de Hono, qui la journalise et répond `500` |
| `app.mount`, `openApi`, `devRoutes` | Acceptés jusqu'à ce que l'application Hono réponde à sa première requête. Ensuite, Hono lève sa propre erreur : montez avant de servir |
| WebSockets | Une route `@Ws` est une route `GET` de Hono, et chō met à niveau la connexion : servez avec `serve(app)` comme avec n'importe quel linker |
| Runtimes | Deno, Node.js, Bun et les runtimes edge. Choisissez-le sur un hôte sans `URLPattern`, dont le routeur intégré a besoin |

## Erreurs {#errors}

Chacune est une `ChoError` avec un `code` stable ; identifiez-la avec [`isChoError`](/api/core#symbol-isChoError).

| Code | Levée lorsque |
| --- | --- |
| `CHO_HONO_ALREADY_LINKED` | Un même `HonoLinker` est donné à un second `ChoWeb.create` : son application Hono détient déjà les routes du premier. Levée à la création |
| `CHO_HONO_WRONG_ADAPTER` | Un middleware créé avec `fromHono` s'exécute dans une application créée avec un autre linker. Elle fait échouer la requête et va aux gestionnaires d'erreurs de la route |

La [spécification de l'adaptateur Hono](https://github.com/cho-js/cho/blob/main/vendor/hono/specs.md) contient toutes les règles de correspondance, de middleware et de contexte natif.
