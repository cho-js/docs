---
description: "Comparez le routeur intégré, Hono et Fastify pour une application web chō, et choisissez le linker à passer à ChoWeb.create."
---

# Choisir un adaptateur HTTP

Une application web chō compile chaque route en une fonction qui exécute son middleware, son gestionnaire et son gestionnaire d'erreurs. Trois mots désignent ce qui relie ces fonctions aux requêtes entrantes :

- Un **routeur** fait correspondre le verbe et le chemin d'une requête à une route. `@chojs/web` en intègre un, `ChoRouter`. Hono et Fastify peuvent prendre sa place.
- Un **linker** est l'objet que vous donnez à l'option `linker` de `ChoWeb.create`. Il enregistre les routes compilées sur un routeur : `ChoLinker` sur le routeur intégré, `HonoLinker` sur Hono, `FastifyLinker` sur Fastify.
- Un **adaptateur** est un paquet qui fournit un linker pour une bibliothèque HTTP : `@chojs/vendor-hono` et `@chojs/vendor-fastify`. Le routeur intégré n'a besoin d'aucun adaptateur.

Choisissez le linker selon l'environnement qui recevra les requêtes et les intégrations natives dont l'application a besoin.

## Comparer les adaptateurs {#compare-the-adapters}

| Cas d'usage | Linker | Fonctionne sur | Où servir |
| --- | --- | --- | --- |
| Un service fondé sur Fetch, sans bibliothèque HTTP | `ChoLinker` intégré, le linker par défaut | Les runtimes dotés de `URLPattern` : Deno, Node.js 24, Bun 1.3.4, Cloudflare Workers | `serve(app)`, ou le point d'entrée `fetch` d'un Worker |
| Le middleware de Hono, le contexte de Hono, ou un hôte sans `URLPattern` | `HonoLinker` | Deno, Node.js, Bun et les runtimes edge | `serve(app)`, ou le point d'entrée `fetch` d'un Worker |
| Un service Node.js qui utilise les plugins et les hooks de Fastify | `FastifyLinker` | Node.js uniquement | `app.linked.instance.listen(...)` |

## Comportement {#behavior}

Le linker reçoit chaque route avec son chemin complet et sa méthode. chō gère déjà l'injection de dépendances, l'évaluation des arguments, la validation, la conversion des réponses et les erreurs au niveau des routes : tout cela est donc identique sur les trois. Le routeur décide quelle route correspond et quoi envoyer lorsqu'aucune ne correspond.

| Comportement | Intégré | Hono | Fastify |
| --- | --- | --- | --- |
| Chemins statique et paramétré en concurrence | Premier déclaré | Premier déclaré | Chemin statique d'abord |
| `ctx.native` | `undefined` | `Context` de Hono | Requête et objet reply de Fastify |
| Personnaliser une requête sans correspondance | Option `notFound` | `hono.notFound` | `setNotFoundHandler` |
| Un paramètre de chemin impossible à décoder (`/books/%`) | `400` | Transmis tel qu'il a été envoyé | `400` |
| Une erreur sans `@Catch` ni `onError` | Journalisée avec `console.error`, `500` | Gestionnaire d'erreurs de Hono : journalisée, `500` | Gestionnaire d'erreurs de Fastify : `500` |
| Middleware pour toutes les requêtes, y compris sans correspondance | Option `middlewares` de `ChoLinker` | `hono.use(...)` | Plugins et hooks sur l'instance |
| Test de requêtes en mémoire | `app.handler` | `app.handler` | `app.handler` ou `inject` |
| Streaming sur le réseau | Gestionnaire Fetch | Gestionnaire Fetch | Écouteur natif de Fastify |
| Routes `@Ws` | Oui | Oui | Refusées à la création |
| Quand une route peut être montée (`app.mount`, `openApi`, `devRoutes`) | À tout moment, y compris après une requête | Avant la première requête | Avant `ready()`, `listen()` ou la première requête injectée |

Sur les trois, placez les routes littérales avant les routes à paramètre et utilisez les API Web dans les contrôleurs si vous voulez garder le choix de l'hôte. Sur Cloudflare Workers, le routeur intégré et Hono s'exécutent tous deux dans la suite de tests `workerd` de chō. [Servir une application HTTP sur Cloudflare Workers](/fr/guide/cloudflare-workers) · [Compatibilité des runtimes](/fr/reference/compatibility)

## À lire ensuite {#read-next}

- [Configurer le routeur intégré](/fr/adapters/cho) : la réponse aux requêtes sans route et le middleware de routeur.
- [Middleware intégré (`@chojs/vendor-cho`)](/fr/adapters/middlewares) : CORS, limite de taille du corps, authentification et les autres, pour le routeur intégré et pour les routes de n'importe quel linker.
- [Servir des routes chō avec Hono](/fr/adapters/hono)
- [Servir des routes chō avec Fastify](/fr/adapters/fastify)
- [Implémenter un linker HTTP](/fr/adapters/custom) : enregistrer les routes sur un autre routeur.

## Essayez : une requête, deux routeurs {#try-it-one-request-two-routers}

Avec `@chojs/vendor-hono` installé ([Servir des routes chō avec Hono](/fr/adapters/hono) donne les commandes), enregistrez ce code sous le nom `compare.ts`, à côté du fichier `app.ts` de [Servir un livre en JSON](/fr/web/quick-start). Il crée l'application deux fois et envoie les trois mêmes requêtes à chaque gestionnaire.

```ts
import { ChoWeb } from "@chojs/web";
import { HonoLinker } from "@chojs/vendor-hono";
import { Library } from "./app.ts";

const builtIn = await ChoWeb.create(Library, { prefix: "api" });
const onHono = await ChoWeb.create(Library, { prefix: "api", linker: new HonoLinker() });

for (const path of ["/api/books/42", "/api/books/%", "/nowhere"]) {
  const line = [path];
  for (const app of [builtIn, onHono]) {
    const response = await app.handler(new Request("http://library" + path));
    line.push(response.status + " " + await response.text());
  }
  console.log(line.join(" | "));
}
await builtIn.close();
await onHono.close();
```

::: code-group

```sh [Deno]
deno run --allow-env compare.ts
```

```sh [Node.js]
npx tsx compare.ts
```

```sh [Bun]
bun run compare.ts
```

:::

```text
/api/books/42 | 200 {"id":"42","title":"The Odyssey"} | 200 {"id":"42","title":"The Odyssey"}
/api/books/% | 400 {"error":"The path parameter \"id\" cannot be decoded"} | 200 {"id":"%","title":"The Odyssey"}
/nowhere | 404 Not Found | 404 404 Not Found
```

La route trouvée répond de la même façon sur les deux. Les deux lignes du tableau propres au routeur apparaissent dans les autres lignes de la sortie : le paramètre mal formé, et la réponse à une requête sans correspondance.
