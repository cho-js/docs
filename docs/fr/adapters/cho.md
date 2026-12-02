---
description: "Configurez le routeur intégré à @chojs/web avec ChoLinker, sa réponse sans route et son middleware, et inspectez la route qui correspond à un chemin."
---

# Configurer le routeur intégré

`ChoWeb.create(Library)` utilise [`ChoLinker`](/api/web#symbol-ChoLinker) par défaut : le linker du routeur intégré à `@chojs/web`. Il compile chaque route en un `URLPattern` à la création de l'application et n'a besoin d'aucun autre paquet. Il fonctionne partout où `URLPattern` est global : Deno, Node.js 24, Bun 1.3.4 et Cloudflare Workers. Sur un autre hôte, la création échoue avec `CHO_WEB_NO_URL_PATTERN` ; utilisez-y [Hono](/fr/adapters/hono).

Créez le linker vous-même pour donner des options au routeur. Il en a deux : `notFound` et `middlewares`.

## Personnaliser les requêtes sans correspondance, envelopper chaque requête, inspecter une correspondance {#customize-unmatched-requests-wrap-every-request-inspect-a-match}

L'exemple s'appuie sur le fichier `app.ts` de [Servir un livre en JSON](/fr/web/quick-start). Enregistrez-le sous le nom `router.ts`, à côté de celui-ci.

```ts
import { ChoLinker, ChoWeb, type ChoWebMiddlewareFn } from "@chojs/web";
import { Library } from "./app.ts";

const showParams: ChoWebMiddlewareFn = async (ctx, next) => {
  const response = await next();
  response.headers.set("x-route-params", JSON.stringify(ctx.params));
  return response;
};

const app = await ChoWeb.create(Library, {
  prefix: "api",
  linker: new ChoLinker({
    middlewares: [showParams],
    notFound: (request) =>
      Response.json(
        { error: "No route", path: new URL(request.url).pathname },
        { status: 404 },
      ),
  }),
});

const match = app.linked.instance.match("GET", "/api/books/42");
console.log(match?.route.name, JSON.stringify(match?.params));
console.log(app.linked.instance.match("POST", "/api/books/42"));

for (const path of ["/api/books/42", "/missing"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text(), response.headers.get("x-route-params"));
}
const head = await app.handler(new Request("http://library/api/books/42", { method: "HEAD" }));
console.log("HEAD ->", head.status, JSON.stringify(await head.text()));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env router.ts
```

```sh [Node.js]
npx tsx router.ts
```

```sh [Bun]
bun run router.ts
```

:::

```text
Books.find {"id":"42"}
undefined
/api/books/42 -> 200 {"id":"42","title":"The Odyssey"} {"id":"42"}
/missing -> 404 {"error":"No route","path":"/missing"} {}
HEAD -> 200 ""
```

- **`notFound`** répond à toute requête à laquelle aucune route ne correspond, y compris lorsque le chemin existe sous un autre verbe. Sans cette option, une requête sans correspondance reçoit `404 Not Found` en texte brut.
- **`middlewares`** sont des fonctions `(ctx, next)` qui enveloppent chaque requête, réponse « introuvable » comprise. Le routeur trouve d'abord la route, puis les exécute autour d'elle : `ctx.params` contient donc les paramètres de la route trouvée et reste vide en l'absence de correspondance, comme le montre l'en-tête. `ctx.state` est l'objet que voient le middleware et le gestionnaire de la route : ce qu'un middleware de routeur y place, un identifiant de requête par exemple, leur parvient. Utilisez cette portée pour les requêtes preflight CORS, les identifiants de requête et les journaux d'accès. [Middleware intégré (`@chojs/vendor-cho`)](/fr/adapters/middlewares)
- **`app.linked.instance`** est le `ChoRouter`. Sa méthode `match(method, path)` teste un verbe et un chemin exacts sans exécuter ni le middleware ni la méthode : le `POST` ci-dessus ne correspond à rien. `router.routes` liste les routes dans l'ordre de déclaration.
- **`HEAD`**, sans route `@Head`, reçoit la réponse de la méthode `@Get`, sans le corps. `match` n'applique pas ce repli ; `router.fetch` et `app.handler` l'appliquent.

`app.handler` est `router.fetch` avec, en plus, l'état fermé de l'application : après `app.close()`, il répond `503`. Utilisez `app.handler` dans les tests.

## Une absence de correspondance, une `HttpError` et un échec suivent trois chemins {#a-miss-an-httperror-and-a-failure-are-three-paths}

Le linker décide de la réponse à une requête sans correspondance. Une erreur levée par une route trouvée n'atteint jamais `notFound` : elle suit la [gestion des erreurs de route](/fr/web/error-handling). Enregistrez ce fichier complet sous le nom `miss-or-error.ts` ; il n'utilise pas `app.ts`.

```ts
import { ChoLinker, ChoWeb, Controller, Get, HttpError, Module } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get("lost")
  lost() { throw new HttpError(410, "Withdrawn from the catalog"); }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, {
  linker: new ChoLinker({ notFound: () => new Response("No such page", { status: 404 }) }),
  onError: (error) =>
    error instanceof Error && error.message.includes("corrupt")
      ? Response.json({ error: "Try again later" }, { status: 503 })
      : undefined,
});
for (const path of ["/books/missing", "/books/lost", "/books/broken"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text());
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env miss-or-error.ts
```

```sh [Node.js]
npx tsx miss-or-error.ts
```

```sh [Bun]
bun run miss-or-error.ts
```

:::

```text
/books/missing -> 404 No such page
/books/lost -> 410 {"error":"Withdrawn from the catalog"}
/books/broken -> 503 {"error":"Try again later"}
```

| Requête | Réponse donnée par |
| --- | --- |
| Aucune route ne correspond | `notFound` du linker |
| La méthode lève une [`HttpError`](/api/web#symbol-HttpError) | Le `@Catch` le plus proche, ou `onError` de l'application, s'il en existe un et qu'il renvoie une valeur. Sinon, la route répond avec le statut et le message de l'erreur |
| La méthode lève autre chose | Le `@Catch` le plus proche, ou `onError` de l'application. Sans l'un ni l'autre, ou lorsque ce gestionnaire d'erreurs ne renvoie rien, le routeur journalise l'erreur avec `console.error` et répond `500` |
| Un middleware de routeur ou `notFound` lève une erreur | Une `HttpError` reçoit une réponse portant son statut. Tout le reste est journalisé avec `console.error` et reçoit `500` |

## Autres règles de ce routeur {#other-rules-of-this-router}

| Sujet | Comportement |
| --- | --- |
| Ordre de correspondance | Ordre de déclaration : déclarez `@Get("featured")` avant `@Get(":id")` |
| Chemins | Comparés tels qu'ils sont écrits : la casse et la barre oblique finale comptent. Un paramètre correspond à un seul segment, jamais à un segment vide |
| Paramètres de chemin | Décodés une fois (encodage pourcent). Un paramètre impossible à décoder (`/books/%`) reçoit `400`, et la route ne s'exécute pas. [Paramètres de chemin encodés en pourcentage](/fr/web/routing#percent-encoded-path-parameters) |
| `ctx.native` | `undefined` : ce routeur n'a pas de contexte de runtime |
| Routes montées | `app.mount` ajoute une route à tout moment, y compris après que le routeur a répondu à des requêtes. Elle est testée après les autres |
| Plusieurs applications | Un même `ChoLinker` peut être donné à plusieurs appels de `ChoWeb.create` : chacun crée un nouveau routeur |
