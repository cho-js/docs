---
description: "Exécutez une application HTTP chō comme Cloudflare Worker, avec un projet Wrangler, un binding lu par un fournisseur et un point d'entrée paresseux."
---

# Servir une application HTTP sur Cloudflare Workers

Cloudflare Workers est le quatrième runtime officiellement pris en charge par chō, aux côtés de Node.js, Deno et Bun. Un Worker reçoit de la plateforme une `Request` Fetch. Exportez `app.handler` en tant que `fetch` et Cloudflare se charge de l'écoute. Il n'y a pas de `serve()` sur un Worker. Le routeur intégré et Hono prennent tous deux en charge ce modèle.

## Créer un projet Worker {#create-a-worker-project}

Un projet Worker est un projet npm qui a Wrangler, l'outil en ligne de commande de Cloudflare, comme dépendance de développement. Wrangler assemble le point d'entrée TypeScript et l'exécute localement dans `workerd`, le runtime de Workers.

```sh
mkdir library-api
cd library-api
npm init -y
npm pkg set type=module
npm install --save-dev wrangler
npx jsr add @chojs/web
```

Aucun `tsconfig.json` n'est nécessaire pour exécuter le Worker.

## Relier un binding à un fournisseur {#connect-a-binding-to-a-provider}

Enregistrez ce point d'entrée sous le nom `src/index.ts`.

<<< @/examples/web/worker.ts

Enregistrez ceci sous le nom `wrangler.toml` à la racine du projet. Il nomme le point d'entrée et fournit le binding.

```toml
name = "library-api"
main = "src/index.ts"
compatibility_date = "2025-09-01"
keep_names = true

[vars]
BRANCH = "central"
```

Démarrez le Worker localement :

```sh
npx wrangler dev
```

Dans un second terminal, interrogez la route :

```console
$ curl http://localhost:8787/branch
{"branch":"central"}
```

Pendant `ChoWeb.create(Library)`, l'injecteur construit `BranchConfig`. Son champ `name` lit le binding `BRANCH`, et le contrôleur utilise cette valeur pour chaque réponse. Pour un travail qui doit se poursuivre après le renvoi d'une réponse, importez `waitUntil` depuis `cloudflare:workers` et passez-lui la promesse pendant le traitement de la requête. Avec Hono, le [contexte natif](/fr/adapters/hono#forward-worker-bindings) peut aussi exposer les bindings et le contexte d'exécution.

`keep_names` conserve les noms de classes et de fonctions lors de l'assemblage, ce qui préserve les noms des contrôleurs dans les journaux, les diagnostics et les tags OpenAPI générés. Pour la configuration de débogage de chō, passez les valeurs d'environnement concernées à [`setEnv`](/fr/guide/environment#supply-worker-bindings-before-startup) de `@chojs/web` avant de créer l'application. [Tracer le routage, l'injection et la livraison](/fr/reference/debugging)

## Créer l'application à la première requête {#create-the-application-on-the-first-request}

Un Worker n'effectue aucune E/S en dehors d'une requête. Le point d'entrée ci-dessus crée l'application au niveau du module, ce qui convient lorsque chaque constructeur et chaque fabrique se contentent de calculer des valeurs ou de lire des bindings. Si l'un d'eux ouvre une connexion ou effectue d'autres E/S, créez l'application dans le gestionnaire fetch et conservez sa promesse.

Ce point d'entrée le fait pour le fichier `app.ts` de [Servir un livre en JSON](/fr/web/quick-start), enregistré sous le nom `src/app.ts`. Enregistrez-le sous le nom `src/index.ts`.

```ts
import { createApp } from "./app.ts";

let ready: ReturnType<typeof createApp> | undefined;
export default {
  async fetch(request: Request) {
    ready ??= createApp().catch((error) => {
      ready = undefined;
      throw error;
    });
    return (await ready).handler(request);
  },
};
```

La première requête crée l'application. Les requêtes concurrentes partagent la promesse d'initialisation, et les requêtes suivantes dans le même isolat réutilisent l'application. Si la création échoue, la promesse est effacée pour que la requête suivante réessaie. Lorsque `npx wrangler dev` est en cours d'exécution, `curl http://localhost:8787/api/books/42` renvoie `{"id":"42","title":"The Odyssey"}`.

Un isolat peut être supprimé à tout moment. Un état durable qui doit lui survivre a sa place dans un binding ou un service externe.

## Exécuter l'exemple du dépôt {#run-the-example-of-the-repository}

Le dépôt du framework contient un Worker plus complet, sa configuration Wrangler et des chemins TypeScript qui pointent vers les paquets chō locaux. Depuis un clone du [dépôt chō](https://github.com/cho-js/cho), exécutez :

```sh
cd examples/worker
npx wrangler dev
```

Dans un second terminal, demandez la salutation. Le contrôleur lit le paramètre de requête `name` et utilise la salutation de son instance de `Config` injectée.

```console
$ curl 'http://localhost:8787/hello?name=Ada'
{"message":"Hello, Ada"}
```

Essayez `/hello?name=` pour obtenir une réponse `400`. L'exemple planifie aussi la mise à jour d'un compteur de visites avec `waitUntil`. Une fois le travail terminé, `GET /visits` affiche le compte dans l'isolat courant. Utilisez un binding persistant pour un compteur partagé entre les isolats. [Source de l'exemple et configuration Wrangler](https://github.com/cho-js/cho/tree/main/examples/worker)

## Ce qui s'exécute dans workerd {#what-runs-in-workerd}

Le job de CI dédié de chō exécute les tests du cœur, du web, des messages, des middlewares HTTP intégrés, de Hono et d'OpenAPI dans le runtime `workerd` de Cloudflare. La suite utilise la date de compatibilité `2025-09-01`. Le banc de test active `nodejs_compat` pour les assertions de Node. Des tests distincts d'application et de bindings s'exécutent sans ce flag, tout comme le Worker ci-dessus.

Sur Workers, livrez les messages localement avec `app.handle`. Exécutez les connexions aux brokers Kafka et NATS dans un processus Node.js, Deno ou Bun. La CLI, Fastify et les écouteurs de processus tels que [`serve()`](/api/web-serve#symbol-serve) ne font pas partie de la suite de tests de Workers. Pour reproduire les vérifications du runtime depuis une copie de travail de chō, exécutez `tools/workerd/run.sh`. [Banc de test du framework](https://github.com/cho-js/cho/tree/main/tools/workerd)
