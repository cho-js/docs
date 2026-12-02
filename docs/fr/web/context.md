---
description: "Ce que contient ChoWebContext (req, url, params, state, native) et comment un middleware passe une valeur propre à la requête à un gestionnaire."
---

# Lire le contexte de la requête

Un gestionnaire sans [`@Args`](/api/web#symbol-Args) reçoit un seul [`ChoWebContext`](/api/web#symbol-ChoWebContext). Le même contexte traverse le middleware de la route, le gestionnaire et son gestionnaire d'erreurs. Utilisez-le quand la décision dépend de plusieurs parties de la requête ; utilisez un [argument de gestionnaire](/fr/web/arguments) quand un seul champ nommé suffit.

| Membre | Ce que vous pouvez lire ou stocker |
| --- | --- |
| `req` | La `Request` standard, avec sa méthode, ses en-têtes, son corps et son signal d'abandon |
| `url` | Une `URL` construite au premier accès |
| `params` | Les chaînes décodées capturées par le chemin correspondant |
| `state` | Une nouvelle `Map<PropertyKey, unknown>` pour les valeurs locales à la requête |
| `native` | Le contexte de la bibliothèque HTTP sous le routeur (le `Context` de Hono, la requête et la réponse de Fastify), ou `undefined` avec le routeur intégré |

## Lire plusieurs parties d'une requête et passer une valeur depuis un middleware {#read-several-parts-of-a-request-and-pass-a-value-from-middleware}

L'exemple est un fichier complet. Il lui faut seulement un projet avec `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et il ne modifie pas son `app.ts`. Enregistrez-le sous le nom `context.ts`.

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, Controller, Get, Middlewares, Module,
} from "@chojs/web";

const CORRELATION_ID = Symbol("correlation id");

const correlate: ChoWebMiddlewareFn = async (ctx, next) => {
  ctx.state.set(CORRELATION_ID, ctx.req.headers.get("x-correlation-id") ?? crypto.randomUUID());
  return await next();
};

@Middlewares(correlate)
@Controller()
class Diagnostics {
  @Get("search")
  search(ctx: ChoWebContext) {
    return {
      terms: ctx.url.searchParams.getAll("q"),
      language: ctx.req.headers.get("accept-language") ?? "en",
    };
  }

  @Get("trace/:step")
  async trace(ctx: ChoWebContext) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    return { step: ctx.params.step, correlationId: ctx.state.get(CORRELATION_ID) };
  }
}

@Module({ controllers: [Diagnostics] })
class Library {}

const app = await ChoWeb.create(Library);
const get = (path: string, headers: Record<string, string> = {}) =>
  app.handler(new Request("http://library" + path, { headers })).then((r) => r.text());

console.log(await get("/search?q=sea&q=travel"));
const both = await Promise.all([
  get("/trace/one", { "x-correlation-id": "desk-1" }),
  get("/trace/two", { "x-correlation-id": "desk-2" }),
]);
console.log(both.join("\n"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env context.ts
```

```sh [Node.js]
npx tsx context.ts
```

```sh [Bun]
bun run context.ts
```

:::

```text
{"terms":["sea","travel"],"language":"en"}
{"step":"one","correlationId":"desk-1"}
{"step":"two","correlationId":"desk-2"}
```

Pour `GET /search?q=sea&q=travel`, `terms` contient les deux valeurs dans l'ordre : `search` lit l'URL et un en-tête à partir du même contexte.

Le middleware `correlate` copie l'en-tête `x-correlation-id` dans `ctx.state`, et `trace` le lit après avoir attendu. Les deux requêtes `trace` s'exécutent en même temps, et chacune voit son propre identifiant, parce que chaque requête reçoit une nouvelle map `state`. Un champ sur le contrôleur ne fonctionnerait pas : un contrôleur est créé une seule fois, donc ses champs sont partagés par les requêtes concurrentes.

La clé de type symbole évite que des middlewares écrits indépendamment écrasent la même entrée. Le middleware [`requestId`](/fr/adapters/middlewares#requestid) de `@chojs/vendor-cho` fait cela pour un identifiant de requête, et le renvoie dans la réponse.

## Lire un corps une seule fois {#read-a-body-once}

`ctx.req` suit les règles de consommation du corps de Fetch. Une fois qu'un middleware a consommé `req.text()`, un gestionnaire ne peut pas lire de son côté `req.json()` sur cette requête. Choisissez un seul lecteur et passez son résultat par `state`, ou utilisez les [arguments de corps](/fr/web/arguments) de chō, qui sont mis en cache.
