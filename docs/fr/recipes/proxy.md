---
description: "Relayez un GET d'une route chō vers une origine amont fixe avec fetch, transmettez le statut et le corps, et répondez 502 lorsque l'amont échoue."
---

# Relayer une recherche de catalogue vers un service amont

Un contrôleur HTTP peut exposer une opération d'un autre service. La méthode ci-dessous relaie un GET vers une origine amont fixe, transmet le corps de la réponse en flux et préserve le statut de l'amont.

L'exemple est un fichier complet, avec son propre module et son propre écouteur. Il n'a besoin que d'un projet doté de `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et n'utilise pas le `app.ts` de ce projet. Enregistrez-le sous `proxy.ts`. Dans l'application de catalogue des tutoriels, ce contrôleur **remplace** `Books` : les deux déclarent `GET books/:id`, et deux gestionnaires pour une même méthode et un même chemin arrêtent l'application avec `CHO_WEB_DUPLICATE_ROUTE`.

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, env, Get, Module, Param,
} from "@chojs/web";
import { serve } from "@chojs/web/serve";

const catalogOrigin = env("CATALOG_ORIGIN") ?? "https://catalog.example";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  async find(id: string, ctx: ChoWebContext) {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) {
      return new Response("Invalid book ID", { status: 400 });
    }
    const target = new URL("/v1/books/" + id, catalogOrigin);
    const edition = ctx.url.searchParams.get("edition");
    if (edition !== null) target.searchParams.set("edition", edition);
    let upstream: Response;
    try {
      upstream = await fetch(target, {
        headers: { accept: "application/json" },
        signal: ctx.req.signal,
        redirect: "error",
      });
    } catch (error) {
      if (ctx.req.signal.aborted) throw error;
      return new Response("Catalog unavailable", { status: 502 });
    }
    const headers = new Headers();
    const type = upstream.headers.get("content-type");
    if (type) headers.set("content-type", type);
    return new Response(upstream.body, { status: upstream.status, headers });
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Proxy on http://127.0.0.1:" + server.port + " -> " + catalogOrigin);
```

L'origine vient de la variable d'environnement `CATALOG_ORIGIN`, lue une fois avec `env` au chargement du fichier. Seul le chemin est construit à partir de la requête, et uniquement à partir d'un identifiant qui a satisfait le motif.

## Un substitut pour l'amont {#a-stand-in-for-the-upstream}

Pour essayer le proxy sans véritable service, enregistrez ce second fichier sous `upstream.ts`. Il répond à `/v1/books/42`, et `404` pour tout autre identifiant, sur le port `3001`.

```ts
import { Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Controller({ route: "v1/books" })
class Records {
  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    console.log("upstream received", ctx.url.pathname + ctx.url.search);
    return id === "42"
      ? { id, title: "The Odyssey", edition: ctx.url.searchParams.get("edition") }
      : Response.json({ error: "No such record" }, { status: 404 });
  }
}

@Module({ controllers: [Records] })
class CatalogService {}

const app = await ChoWeb.create(CatalogService);
await serve(app, { hostname: "127.0.0.1", port: 3001 });
console.log("Catalog service on http://127.0.0.1:3001");
```

Démarrez-le dans un terminal :

::: code-group

```sh [Deno]
deno run --allow-net --allow-env upstream.ts
```

```sh [Node.js]
npx tsx upstream.ts
```

```sh [Bun]
bun run upstream.ts
```

:::

et le proxy dans un second, pointé vers lui :

::: code-group

```sh [Deno]
CATALOG_ORIGIN=http://127.0.0.1:3001 deno run --allow-net --allow-env proxy.ts
```

```sh [Node.js]
CATALOG_ORIGIN=http://127.0.0.1:3001 npx tsx proxy.ts
```

```sh [Bun]
CATALOG_ORIGIN=http://127.0.0.1:3001 bun run proxy.ts
```

:::

```text
Proxy on http://127.0.0.1:3000 -> http://127.0.0.1:3001
```

## Vérifier la frontière {#check-the-boundary}

Dans un troisième terminal :

```console
$ curl 'http://127.0.0.1:3000/books/42?edition=second&debug=1'
{"id":"42","title":"The Odyssey","edition":"second"}
$ curl -i http://127.0.0.1:3000/books/7
HTTP/1.1 404 Not Found
…
{"error":"No such record"}
$ curl http://127.0.0.1:3000/books/a.b
Invalid book ID
```

Le terminal de l'amont montre ce qui lui a été demandé :

```text
upstream received /v1/books/42?edition=second
upstream received /v1/books/7
```

- **Seul le champ de requête sélectionné est relayé.** `debug=1` n'a pas atteint l'amont, pas plus que les en-têtes du client : le proxy envoie son propre `Accept`. Si l'amont attend des identifiants de service, lisez-les depuis la configuration dans un fournisseur et ajoutez-les ici.
- **Le statut et le corps de l'amont sont transmis tels quels.** Le `404` ci-dessus est celui de l'amont.
- **Un identifiant rejeté ne quitte jamais le processus.** `a.b` a reçu un `400` et ne figure pas dans le journal de l'amont.
- **Le corps est transmis en flux.** Le proxy possède les en-têtes sortants. Omettre le `Content-Length` et le `Content-Encoding` de l'amont évite de décrire une représentation que `fetch` a peut-être déjà décodée.

Arrêtez maintenant l'amont avec Ctrl+C et redemandez :

```console
$ curl -i http://127.0.0.1:3000/books/42
HTTP/1.1 502 Bad Gateway
…
Catalog unavailable
```

Un échec de connexion ou une redirection inattendue (`redirect: "error"`) devient un `502`.

## Annulation et routes plus larges {#cancellation-and-larger-routes}

`signal: ctx.req.signal` lie la requête sortante à la requête entrante : lorsque l'appelant se déconnecte pendant une recherche lente, le `fetch` est annulé et l'amont peut s'arrêter lui aussi. Dans ce cas, le `catch` relance l'erreur, car il ne reste personne à qui répondre.

Pour une route qui accepte aussi un corps de requête, décidez quels types de média, quelles méthodes et quelle limite de taille elle prend en charge avant de relayer le flux. [Lier les données de la requête aux arguments d'une méthode](/fr/web/arguments) · [Middleware intégré (`@chojs/vendor-cho`)](/fr/adapters/middlewares)
