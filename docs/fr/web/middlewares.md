---
description: "Entourer une route d'un middleware, fonction ou classe, sur un module, un contrôleur ou une méthode, et voir dans quel ordre les couches s'exécutent."
---

# Exécuter un middleware autour d'une route

Un middleware web reçoit le contexte de la requête et une fonction `next`. Appeler `next()` exécute les middlewares restants puis le gestionnaire, et renvoie une promesse de leur `Response`. Attendez-la avec `await` pour mesurer le temps écoulé ou modifier la réponse finale.

```ts
import { type ChoWebMiddlewareFn } from "@chojs/web";

export const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};
```

## Deux portées : la route et le routeur {#two-scopes-the-route-and-the-router}

| Portée | Déclarée avec | S'exécute pour |
| --- | --- | --- |
| **Route** | [`@Middlewares`](/api/web#symbol-Middlewares) sur une méthode, un contrôleur ou un module fonctionnel (un module qui déclare des contrôleurs) | Les requêtes qui correspondent à une route placée sous ce niveau. Jamais pour une requête qui ne correspond à rien |
| **Routeur** | `new ChoLinker({ middlewares: [...] })`, l'option propre au routeur intégré | Chaque requête, y compris un preflight CORS et une requête sans correspondance |

Cette page traite de la portée de la route. La portée du routeur, et les fonctions prêtes à l'emploi pour les deux (`cors`, `bodyLimit`, `requestId`, `bearerAuth` et d'autres), sont décrites dans [Middleware intégré (`@chojs/vendor-cho`)](/fr/adapters/middlewares).

## Voir l'ordre {#see-the-order}

Pour une route qui correspond, le traitement entrant se déroule dans cet ordre :

1. Les middlewares du module fonctionnel.
2. Les middlewares du contrôleur.
3. Les middlewares de la méthode.
4. Les lecteurs d'arguments et la méthode.

Après `await next()`, l'exécution remonte dans l'ordre inverse. Plusieurs middlewares dans un même `@Middlewares` s'exécutent de gauche à droite. Un module racine qui se contente d'importer des modules fonctionnels n'apporte aucun middleware à leurs routes.

L'exemple est un fichier complet, avec un middleware fonction à chaque niveau et un middleware classe. Il ne lui faut qu'un projet avec `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et il ne modifie pas son `app.ts`. Enregistrez-le sous le nom `middlewares.ts`.

```ts
import {
  ChoWeb, type ChoWebContext, type ChoWebMiddlewareFn, type ChoWebNext, Controller, Get,
  Injectable, Middlewares, Module,
} from "@chojs/web";

const order: string[] = [];
const label = (name: string): ChoWebMiddlewareFn => async (_ctx, next) => {
  order.push(name + " enter");
  const response = await next();
  order.push(name + " leave");
  return response;
};

const timing: ChoWebMiddlewareFn = async (ctx, next) => {
  const start = performance.now();
  const response = await next();
  response.headers.set("x-time", Math.round(performance.now() - start) + "ms");
  console.log(ctx.req.method, ctx.url.pathname, response.status);
  return response;
};

@Injectable()
class Desks {
  readonly open = new Set(["desk-1"]);
}

@Injectable([Desks])
class DeskOnly {
  constructor(readonly desks: Desks) {}

  handle(ctx: ChoWebContext, next: ChoWebNext) {
    const desk = ctx.req.headers.get("x-desk") ?? "";
    if (!this.desks.open.has(desk)) {
      return new Response("Unknown desk", { status: 403 }); // answers early
    }
    ctx.state.set("desk", desk); // for the handler
    return next();
  }
}

@Middlewares(label("controller"))
@Controller({ route: "loans" })
class Loans {
  @Middlewares(label("method"))
  @Get("")
  list() {
    order.push("handler");
    return [];
  }

  @Middlewares(DeskOnly)
  @Get("mine")
  mine(ctx: ChoWebContext) {
    return { desk: ctx.state.get("desk") };
  }
}

@Middlewares(timing, label("module"))
@Module({ providers: [Desks, DeskOnly], controllers: [Loans] })
class Library {}

const app = await ChoWeb.create(Library);
await app.handler(new Request("http://library/loans"));
console.log(order.join(" > "));

const refused = await app.handler(new Request("http://library/loans/mine"));
console.log(await refused.text());
const allowed = await app.handler(
  new Request("http://library/loans/mine", { headers: { "x-desk": "desk-1" } }),
);
console.log(await allowed.text(), allowed.headers.has("x-time"));
await app.handler(new Request("http://library/missing"));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env middlewares.ts
```

```sh [Node.js]
npx tsx middlewares.ts
```

```sh [Bun]
bun run middlewares.ts
```

:::

```text
GET /loans 200
module enter > controller enter > method enter > handler > method leave > controller leave > module leave
GET /loans/mine 403
Unknown desk
GET /loans/mine 200
{"desk":"desk-1"} true
```

La dernière requête, vers `/missing`, n'affiche rien : aucune route ne correspondait, donc `timing` ne s'est pas exécuté.

## Court-circuiter ou continuer {#short-circuit-or-continue}

Un middleware peut renvoyer sa propre `Response` avant d'appeler `next()`, comme le fait `DeskOnly` pour un guichet inconnu : les couches internes, les lecteurs d'arguments et le gestionnaire sont ignorés, et seuls reprennent les middlewares externes qui ont déjà appelé `next()`. Renvoyer une `Response` après `next()` remplace la réponse venue de l'aval. Ne rien renvoyer après `next()` transmet la réponse venue de l'aval, de sorte que `await next();` seul suffit.

Trois erreurs font échouer la requête et aboutissent au [gestionnaire d'erreurs](/fr/web/error-handling) de la route :

| Erreur | Code |
| --- | --- |
| Appeler `next()` deux fois | `CHO_CORE_NEXT_CALLED_TWICE` |
| Ne rien renvoyer sans appeler `next()` | `CHO_CORE_MISSING_MIDDLEWARE_RESULT` |
| Renvoyer autre chose qu'une `Response` | `CHO_CORE_INVALID_MIDDLEWARE_RESULT` |

## Injecter un fournisseur dans un middleware {#inject-a-provider-into-a-middleware}

Un middleware qui a besoin d'un fournisseur est une classe dotée d'une méthode `handle(ctx, next)`, comme `DeskOnly` ci-dessus. L'injecteur la crée une seule fois, dans la portée du module fonctionnel, avec ses dépendances. Deux choses sont requises :

- Marquez la classe avec `@Injectable`, avec ses dépendances, et inscrivez-la dans les `providers` du module qui la déclare, ou d'un module qui l'exporte vers celui-ci.
- Passez à `@Middlewares` la classe elle-même, et non une instance.

Une classe qui ne peut pas être créée arrête `ChoWeb.create` avec `CHO_WEB_CREATE_FAILED` ; une classe sans `handle`, avec `CHO_CORE_INVALID_MIDDLEWARE`. Partagez les données propres à une requête via [`ctx.state`](/fr/web/context), jamais via un champ de la classe : une seule instance sert toutes les requêtes.

## Utiliser un middleware écrit pour Hono ou Fastify {#use-a-middleware-written-for-hono-or-fastify}

Un middleware écrit pour une bibliothèque HTTP a la signature de cette bibliothèque, pas celle de chō. Chaque paquet d'adaptateur a une fonction qui en enveloppe un pour `@Middlewares` : [`fromHono`](/fr/adapters/hono#using-hono-middlewares) et [`fromFastify`](/fr/adapters/fastify#adapt-a-request-hook). Un tel middleware ne s'exécute que si l'application a été créée avec le linker de cet adaptateur.
