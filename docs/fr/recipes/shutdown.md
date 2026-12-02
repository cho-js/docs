---
description: "Arrêtez un serveur HTTP chō sur SIGINT ou SIGTERM : server.close() draine les requêtes actives avant que app.close() libère les fournisseurs."
---

# Drainer les requêtes HTTP avant de libérer les ressources

L'écouteur HTTP gère les connexions des clients. L'injecteur de l'application gère la durée de vie des fournisseurs qu'il a créés, par exemple un pool de base de données. Arrêtez d'abord l'écouteur, afin qu'une requête qui utilise encore un store puisse se terminer avant la fermeture du store.

## Installer un gestionnaire d'arrêt {#install-a-shutdown-handler}

L'exemple est un fichier complet, avec son propre module et son propre écouteur. Il ne demande qu'un projet avec `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et n'utilise pas le fichier `app.ts` de ce projet. Enregistrez-le sous le nom `shutdown.ts`. Le point d'entrée s'exécute sans modification sur Deno, Node.js et Bun : `node:process` est disponible sur les trois. Il traite à la fois Ctrl+C (`SIGINT`) et le signal de terminaison d'un gestionnaire de services (`SIGTERM`). Le fournisseur `Store` et la route lente sont là pour rendre l'ordre visible.

```ts
import process from "node:process";
import { ChoWeb, Controller, Get, Injectable, Module } from "@chojs/web";
import { serve } from "@chojs/web/serve";

@Injectable()
class Store {
  open = true;
  read() {
    if (!this.open) throw new Error("the store is closed");
    return { id: "42", title: "The Odyssey" };
  }
  [Symbol.asyncDispose]() {
    this.open = false;
    console.log("store closed");
    return Promise.resolve();
  }
}

@Controller({ route: "books", dependencies: [Store] })
class Books {
  constructor(readonly store: Store) {}

  @Get("slow")
  async slow() {
    await new Promise((resolve) => setTimeout(resolve, 3000)); // a long lookup
    return this.store.read(); // still needs the store
  }
}

@Module({ providers: [Store], controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000, closeTimeout: 10_000 });
console.log("Listening on http://127.0.0.1:" + server.port);
let closing: Promise<void> | undefined;

async function shutdown() {
  console.log("draining");
  try {
    await server.close(); // 1. no new request, and the active ones finish
  } finally {
    await app.close(); //    2. then the providers are disposed of
  }
  console.log("stopped");
}

function stop() {
  closing ??= shutdown().catch((error) => {
    console.error("Shutdown failed", error);
    process.exitCode = 1;
  });
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env shutdown.ts
```

```sh [Node.js]
npx tsx shutdown.ts
```

```sh [Bun]
bun run shutdown.ts
```

:::

## Essayez : arrêter le processus pendant une requête {#try-it-stop-the-process-during-a-request}

Dans un second terminal, lancez la requête lente. Dans les trois secondes, appuyez sur Ctrl+C dans le premier terminal.

```console
$ curl http://127.0.0.1:3000/books/slow
{"id":"42","title":"The Odyssey"}
```

La requête se termine, et le premier terminal montre l'ordre :

```text
Listening on http://127.0.0.1:3000
draining
store closed
stopped
```

`store closed` vient après la réponse : `server.close()` a attendu la requête active, et c'est seulement ensuite que `app.close()` a libéré le store. Avec les deux appels dans l'ordre inverse, la requête lente aurait trouvé le store fermé. Le processus se termine ensuite de lui-même, car plus rien n'est ouvert.

Une nouvelle requête envoyée pendant le drainage n'est pas servie : Deno lui répond `503`, et sur Node.js et Bun la connexion est refusée.

## Choisir un délai de drainage {#choose-a-drain-timeout}

`closeTimeout` est le temps, en millisecondes, que le serveur accorde aux requêtes actives avant de couper les connexions encore ouvertes. Sans lui, `server.close()` attend aussi longtemps qu'une requête s'exécute, et un flux d'événements ouvert le laisse en attente indéfiniment. Choisissez-le d'après votre requête la plus longue attendue, et gardez-le sous le délai de terminaison de votre hébergeur, en laissant du temps à `app.close()` : un superviseur qui tue le processus avant saute la libération.

Pour les connexions de longue durée, faites observer `ctx.req.signal` par le gestionnaire, et libérez les abonnements ou les curseurs quand le client se déconnecte.

## Autres écouteurs {#other-listeners}

Avec Fastify, il n'y a pas de `serve` : attendez `app.linked.instance.close()` pour arrêter son écouteur natif, puis `app.close()`. Si un consommateur de messages emprunte l'injecteur de l'application web, fermez-le et attendez ses livraisons actives avant d'appeler `app.close()`. [Initialisation et libération des dépendances](/fr/di/lifecycle) · [Partager un magasin entre HTTP et les messages](/fr/message/with-web)
