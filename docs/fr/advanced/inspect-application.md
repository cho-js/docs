---
description: "Listez les points de terminaison d'une application chō et dessinez ses modules et ses dépendances avec @chojs/dev, sans la démarrer."
---

# Inspecter une application

`@chojs/dev` liste les gestionnaires qu'une application expose et montre comment ses modules et ses dépendances sont reliés. Donnez-lui le module racine : il lit les métadonnées des décorateurs sans démarrer l'application ni appeler de fabrique de fournisseur.

Les exemples de cette page importent `Library` et `createApp` depuis le `app.ts` de [Construire un catalogue de livres modifiable](/fr/web/example). Le `app.ts` de [Servir un livre en JSON](/fr/web/quick-start) exporte les deux mêmes noms et fonctionne aussi, avec une seule route et aucun fournisseur. Enregistrez chaque exemple à côté de `app.ts`.

## Installer les outils de développement {#install-the-development-tools}

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

## Lister les points de terminaison {#list-the-endpoints}

Enregistrez ce fichier sous le nom `inspect.ts`.

```ts
import { endpoints, printEndpoints } from "@chojs/dev";
import { createApp, Library } from "./app.ts";

printEndpoints(Library);

const app = await createApp();
try {
  printEndpoints(app, { types: ["http"] });
  for (const endpoint of endpoints(app)) {
    console.log(endpoint.type, endpoint.method, endpoint.path, endpoint.handler);
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
HTTP
POST  /books      Books.create  Library  middleware
GET   /books/:id  Books.find    Library  middleware
HTTP
POST  /api/books      Books.create  Library  middleware
GET   /api/books/:id  Books.find    Library  middleware
http POST /api/books create
http GET /api/books/:id find
```

Chaque ligne indique ce qui est atteint, la méthode qui le traite, son module, et les noms des middlewares qui s'exécutent pour lui. Ici, `middleware` est le nom de la fonction que renvoie `validate()`.

Le premier tableau est lu à partir du seul module racine, rien n'est donc créé. Le second est lu à partir de l'application, qui ajoute ce qu'elle seule connaît : le préfixe `api` et, pour une application web, les routes déjà ajoutées avec `app.mount`. Vous pouvez donner une application web ou une application de messages. Pour une application en ligne de commande, donnez le module racine.

| Fonction | Donne |
| --- | --- |
| `printEndpoints(target, options?)` | Le tableau, écrit avec `console.log` |
| `formatEndpoints(target, options?)` | Le tableau, sous forme de chaîne |
| `endpoints(target)` | Les points de terminaison sous forme d'enregistrements de type `ChoDevEndpoint` |

La seule option est `types` : les types de points de terminaison à afficher, parmi `"http"`, `"sse"`, `"ws"`, `"message"` et `"command"`.

## Suivre une dépendance {#trace-a-dependency}

Enregistrez ce fichier sous le nom `graph.ts` et exécutez-le comme `inspect.ts`.

```ts
import { filterGraph, inspect, toMermaid } from "@chojs/dev";
import { Library } from "./app.ts";

const graph = inspect(Library);
if (graph.error) console.error(graph.error.code, graph.error.message);

for (const edge of graph.edges) {
  console.log(edge.kind + ": " + edge.from + " -> " + edge.to);
}

const controller = graph.nodes.find((node) => node.kind === "controller");
if (controller) {
  const nearby = filterGraph(graph, { around: controller.id, depth: 1 });
  console.log(toMermaid(nearby));
}
```

```text
injects: Library/Books -> Library/Catalog
flowchart LR
  subgraph n0["Library"]
    n1["Catalog"]
    n2(["Books"])
    n3[/"POST /books"/]
    n4[/"GET /books/:id"/]
  end
  n2 --> n1
  n2 --- n3
  n2 --- n4
```

La première ligne est l'unique dépendance du catalogue : le contrôleur `Books` injecte le fournisseur `Catalog`, tous deux déclarés dans `Library`. Le reste est la source Mermaid du contrôleur et de ce qui se trouve à un pas de lui. Collez-la dans un fichier Markdown sur GitHub, ou dans n'importe quelle visionneuse Mermaid, pour voir le dessin.

`inspect` prend un `ChoDevTarget` (un module racine, un injecteur, une application web ou de messages, ou un graphe existant) et renvoie un `ChoDevGraph` sérialisable. Le graphe contient l'identifiant de la racine, les nœuds, les arêtes et un diagnostic facultatif dans `error`. Une dépendance manquante ou ambiguë laisse un graphe partiel avec un diagnostic : cherchez un nœud de type `missing`, et suivez ses arêtes entrantes pour voir qui l'a demandé. Des métadonnées de module invalides, imports circulaires compris, lèvent une erreur avant qu'un graphe soit disponible.

`filterGraph` prend un `ChoDevFilter`. Combinez `kinds` avec une recherche `search`, insensible à la casse, sur un nom, une route, un topic ou une commande. Pour un voisinage, donnez l'identifiant d'un nœud dans `around`. La valeur par défaut de `depth` est un pas. Un point de terminaison qui correspond garde son contrôleur et son module pour le contexte. `toMermaid` et `toDot` acceptent le même filtre et renvoient la source d'un diagramme pour Mermaid ou Graphviz.

| Type du modèle | Ce qu'il faut lire |
| --- | --- |
| `ChoDevNode`, `ChoDevNodeKind` | Affinez selon `kind`. Chaque nœud a un identifiant, un nom d'affichage et un module propriétaire |
| `ChoDevModule`, `ChoDevController` | Les noms des middlewares et le gestionnaire d'erreurs attribué. Un module indique aussi s'il est la racine |
| `ChoDevProvider`, `ChoDevMissing` | Un jeton déclaré, ou une dépendance que le graphe n'a pas pu résoudre |
| `ChoDevEndpoint`, `ChoDevSocketEvent` | Le gestionnaire et son chemin, son topic ou sa commande. Un point de terminaison de socket liste aussi les événements qu'il traite |
| `ChoDevEdge` | `from` et `to` d'une relation `imports`, `exports` ou `injects` |
| `ChoDevInjector`, `ChoDevApplication` | Des interfaces structurelles pour inspecter un injecteur ou une application existants |
| `ChoDevErrorCode` | Les [codes du paquet](/fr/reference/error-codes#chojs-dev) : une cible invalide, une option invalide, un identifiant de nœud inconnu |

## Ouvrir le graphe dans un navigateur {#open-the-graph-in-a-browser}

`devRoutes` monte une page interactive sur une application web. Enregistrez ce fichier sous le nom `dev.ts`. C'est un second lanceur, à côté de `main.ts`, à utiliser sur votre machine.

```ts
import { devRoutes } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
devRoutes(app, { title: "Library application" });
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-env --allow-net dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

Il affiche `Graph on http://127.0.0.1:3000/__cho`. Ouvrez cette adresse pour le diagramme, ou `/__cho/graph.json` pour le graphe en JSON. La page charge ses bibliothèques de dessin depuis un CDN, le navigateur a donc besoin du réseau. Arrêtez le serveur avec Ctrl+C.

::: warning Ne la montez pas en production
La page montre les modules, les fournisseurs et les routes de l'application à quiconque peut atteindre la route. Gardez `devRoutes` dans un lanceur de développement, ou protégez ses deux routes avec un middleware d'authentification dans l'option `middlewares`. Lorsqu'il est monté sans `middlewares` et que `NODE_ENV` vaut `production`, `devRoutes` écrit un avertissement sur `console.error` et monte tout de même les routes.
:::

Les deux routes se trouvent hors du préfixe global de l'application : ici `/__cho`, et non `/api/__cho`. Définissez `route` pour changer leur base commune. Aucun middleware de module ou de contrôleur ne s'exécute pour elles. Elles n'ont que les `middlewares` des options. Le graphe est lu une seule fois, à l'appel de `devRoutes` : il liste les routes montées avant l'appel, appelez donc `openApi` d'abord si ses routes doivent apparaître.

Pour un rapport autonome, enregistrez la chaîne HTML renvoyée par `graphPage(Library, { title: "Library" })`. La page embarque le graphe et charge les bibliothèques de la visionneuse depuis un CDN. Pour les héberger vous-même, donnez à `assets`, dans `GraphPageOptions` ou `DevRoutesOptions`, un répertoire qui contient `cytoscape.min.js`, `elk.bundled.js` et `cytoscape-elk.js`. L'export `PAGE_VERSIONS` liste les versions que la visionneuse utilise.
