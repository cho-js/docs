---
description: "Lister les routes d'une application HTTP chō dans le terminal et parcourir son graphe de modules avec printEndpoints et devRoutes de @chojs/dev."
---

# Inspecter les routes avec `@chojs/dev`

`@chojs/dev` lit ce que les décorateurs ont déclaré : il affiche chaque route avec sa méthode de contrôleur, son module et ses middlewares, et sert une page qui dessine l'application. Utilisez-le pour répondre à la question « quelle méthode traite cette URL ? » avant de lire le code.

Cette page s'appuie sur les fichiers `app.ts`, `catalog.ts` et `main.ts` de [Construire un catalogue de livres modifiable](/fr/web/example). Elle ajoute deux fichiers, `health.ts` et `dev.ts`, et deux lignes à `app.ts`.

## Déclarer un endpoint à rechercher {#declare-an-endpoint-to-look-for}

Un contrôle de santé est un endpoint de l'application. Placez-le sur un contrôleur, dans un module qui lui est propre, afin que chō lui applique le préfixe de l'application, injecte les dépendances et exécute les middlewares comme pour n'importe quelle autre route. Enregistrez ce fichier sous le nom `health.ts`, à côté de `app.ts`.

```ts
import { Controller, Get, Module } from "@chojs/web";

@Controller({ route: "health" })
class Health {
  @Get("")
  status() {
    return { status: "ok" };
  }
}

@Module({ controllers: [Health] })
export class HealthModule {}
```

`@Controller` déclare le chemin partagé. `@Get("")` traite un GET sur ce chemin. L'objet renvoyé devient le corps de la réponse. `HealthModule` possède le contrôleur : un module qui déclare des contrôleurs est ce que chō appelle un **module fonctionnel**.

Dans `app.ts`, ajoutez l'import, et ajoutez `imports: [HealthModule]` au `@Module` existant de `Library`. Conservez toutes les autres options du module : c'est la ligne `providers: [Catalog]` qui permet à `Books` de recevoir son magasin de données.

```ts
import { HealthModule } from "./health.ts"; // new

@Module({ imports: [HealthModule], providers: [Catalog], controllers: [Books] }) // imports is new
export class Library {}
```

Si votre `app.ts` est encore celui du démarrage rapide, son module n'a pas de `providers` ; ajoutez `imports: [HealthModule]` de la même façon.

## Installer `@chojs/dev` {#install-chojs-dev}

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

## Afficher les routes et servir le graphe {#print-the-routes-and-serve-the-graph}

Enregistrez ce point d'entrée de développement sous le nom `dev.ts`, à côté de `app.ts`. Il remplace `main.ts` pendant le développement.

```ts
import { devRoutes, printEndpoints } from "@chojs/dev";
import { serve } from "@chojs/web/serve";
import { createApp } from "./app.ts";

const app = await createApp();
printEndpoints(app);
devRoutes(app);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Graph on http://127.0.0.1:" + server.port + "/__cho");
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env dev.ts
```

```sh [Node.js]
npx tsx dev.ts
```

```sh [Bun]
bun run dev.ts
```

:::

```text
HTTP
POST  /api/books      Books.create   Library       middleware
GET   /api/books/:id  Books.find     Library       middleware
GET   /api/health     Health.status  HealthModule
Graph on http://127.0.0.1:3000/__cho
```

1. `printEndpoints(app)` affiche une ligne par endpoint : la méthode et le chemin complet, la méthode de contrôleur, le module qui le déclare, et les middlewares qui s'exécutent pour lui, désignés par leur nom de fonction (`middleware` est la fonction que renvoie `validate()`). Les routes déclarées avec `@Sse` et `@Ws` sont listées sous le même titre.
2. `devRoutes(app)` ajoute deux routes à l'application : la page à `/__cho` et son modèle JSON à `/__cho/graph.json`. Ouvrez la page et sélectionnez `Health` pour voir quel module le déclare.
3. `serve` ouvre l'écouteur une fois les outils enregistrés.

Vérifiez le nouvel endpoint et le modèle depuis un second terminal :

```console
$ curl http://127.0.0.1:3000/api/health
{"status":"ok"}
$ curl -s http://127.0.0.1:3000/__cho/graph.json | head -c 60
{"root":"Library","nodes":[{"id":"Library","kind":"module","
```

## Choisir où se trouve la page, et qui peut l'ouvrir {#choose-where-the-page-is-and-who-can-open-it}

`devRoutes` ajoute ses deux routes avec `app.mount` : ce sont des **routes montées**, ajoutées à une application déjà créée et non déclarées par un contrôleur. Une route montée n'est pas sous le préfixe de l'application, et aucun middleware de module ou de contrôleur ne s'exécute pour elle. [Monter une route](/fr/web/application#mount-a-route)

| Option | Valeur par défaut | Ce que c'est |
| --- | --- | --- |
| `route` | `"__cho"` | La route de base des deux routes, écrite comme la route d'un décorateur |
| `middlewares` | aucun | Des fonctions middleware `(ctx, next)` qui s'exécutent pour les deux routes |
| `title` | le nom du module racine | Le titre de la page |
| `assets` | le CDN jsDelivr | L'adresse d'un dossier contenant les trois fichiers de script de la page, pour les héberger vous-même |

La page montre la structure de l'application à quiconque peut atteindre la route. C'est un outil de développement : n'appelez pas `devRoutes` en production, ou donnez-lui un contrôle d'accès avec `middlewares`. Quand `NODE_ENV` vaut `production` et qu'aucun middleware n'est fourni, `devRoutes` écrit un avertissement avec `console.error` et monte quand même les routes.

```ts
import { devRoutes } from "@chojs/dev";
import { type ChoWebMiddlewareFn, env } from "@chojs/web";
import { createApp } from "./app.ts";

const withToken: ChoWebMiddlewareFn = (ctx, next) => {
  const token = env("DEV_TOKEN");
  return token !== undefined && ctx.req.headers.get("x-dev-token") === token
    ? next()
    : new Response("Not Found", { status: 404 });
};

const app = await createApp();
devRoutes(app, { route: "internal/graph", title: "Library", middlewares: [withToken] });
```

Avec `DEV_TOKEN=s3cret` dans l'environnement, `GET /internal/graph` répond `404` sans l'en-tête `x-dev-token: s3cret` et `200` avec lui.

## Lire les déclarations sans créer l'application {#read-the-declarations-without-creating-the-application}

Les outils acceptent aussi la classe du module racine. Rien n'est alors créé, de sorte qu'une base de données à laquelle l'application se connecterait n'est jamais sollicitée. Enregistrez ce fichier sous le nom `routes.ts`, à côté de `app.ts`.

```ts
import { printEndpoints } from "@chojs/dev";
import { Library } from "./app.ts";

printEndpoints(Library);
```

::: code-group

```sh [Deno]
deno run --allow-env routes.ts
```

```sh [Node.js]
npx tsx routes.ts
```

```sh [Bun]
bun run routes.ts
```

:::

```text
HTTP
POST  /books      Books.create   Library       middleware
GET   /books/:id  Books.find     Library       middleware
GET   /health     Health.status  HealthModule
```

Les chemins n'ont pas de `/api`, car le préfixe est une option de `ChoWeb.create` et ne fait pas partie des déclarations. Passez `{ types: ["http"] }` en second argument pour masquer les autres types d'endpoint (`"sse"`, `"ws"`, `"message"`, `"command"`).

Pour obtenir une liste lisible par une machine, utilisez `endpoints`. Pour produire un fichier de diagramme à partir des mêmes déclarations, utilisez `graphPage` ou `toMermaid`. [Inspecter une application](/fr/advanced/inspect-application)
