---
description: "Donnez à un contrôleur HTTP et à un abonné de messages les mêmes instances avec ChoMessage.from, et fermez un écouteur et un consommateur dans l'ordre."
---

# Partager un magasin entre HTTP et les messages

Un contrôleur HTTP et un abonné de messages peuvent utiliser la même instance d'inventaire. Créez d'abord l'application web et passez son injecteur à `ChoMessage.from`. Une mise à jour faite par l'abonné est alors visible par le gestionnaire HTTP.

## Exécuter les deux points d'entrée dans un seul processus {#run-both-entry-points-in-one-process}

Dans un [projet mis en place pour votre runtime](/fr/guide/getting-started), ajoutez les deux paquets.

::: code-group

```sh [Deno]
deno add jsr:@chojs/web jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/web @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/web @chojs/message
```

:::

Enregistrez ce qui suit sous `main.ts`. Il n'a besoin ni de broker ni de port : il livre un message et envoie une requête HTTP en mémoire.

<<< @/examples/shared/app.ts

1. `providers: [Inventory]` enregistre un inventaire dans `Library`. Les deux contrôleurs le nomment dans les dépendances de leur constructeur.
2. `ChoWeb.create(Library)` initialise cet inventaire. `ChoMessage.from(web.injector)` résout le contrôleur de messages à partir de la même déclaration.
3. `messages.handle` attend l'insertion de `copy-17`. L'appel suivant à `web.handler` lit cette clé dans l'ensemble partagé.
4. Le `finally` intérieur ferme la réception des messages. Le `finally` extérieur ferme l'application web qui possède les instances partagées.

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

```json
{"received":true}
```

Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission. Répéter la même clé d'arrivage laisse l'ensemble inchangé.

## Essayez : deux magasins par erreur {#try-it-two-stores-by-mistake}

Dans `main.ts`, remplacez `ChoMessage.from(web.injector)` par `ChoMessage.create(Library)` et relancez-le.

```json
{"received":false}
```

`create` construit un second injecteur avec son propre `Inventory`. L'abonné a ajouté la clé à celui-ci, et le gestionnaire HTTP a lu le premier. Remettez `ChoMessage.from(web.injector)`.

## Limiter un middleware à son transport {#scope-middleware-to-its-transport}

Gardez les contrôleurs HTTP et les contrôleurs de messages séparés. Dans un module qui déclare les deux sortes, placez les [`@Middlewares`](/api/message#symbol-Middlewares) et les [`@Catch`](/api/message#symbol-Catch) propres à un transport sur les contrôleurs ou les méthodes. Une déclaration au niveau du module est visible par les deux pipelines, dont les contextes et les résultats diffèrent.

## Qui possède l'injecteur {#who-owns-the-injector}

Configurez les remplacements de fournisseurs sur `ChoWeb.create`. `ChoMessage.from` emprunte l'injecteur et accepte ses propres `prefix`, `linker` et `onError`. Lui donner `overrides` est rejeté avec `CHO_CORE_UNKNOWN_OPTION`. Fermer le consommateur termine ses livraisons en cours et laisse les dépendances partagées à la disposition du propriétaire.

## Exécuter ensemble un écouteur et un consommateur {#run-a-listener-and-a-consumer-together}

Un service déployé écoute sur un port et consomme depuis un broker dans un seul processus. Dans `main.ts`, gardez les classes et remplacez tout, de `const web` jusqu'à la fin, par ce qui suit. Ajoutez les imports qu'utilisent les nouvelles lignes : `process` depuis `node:process`, `serve` depuis `@chojs/web/serve` et `KafkaLinker` depuis `@chojs/vendor-kafka`.

<<< @/examples/message/with-web-server.ts#entry

L'ordre de `shutdown` compte. L'écouteur se ferme en premier, de sorte qu'aucune nouvelle requête n'arrive, et `closeTimeout` borne l'attente des requêtes en cours. Le consommateur se ferme en second : il arrête la réception et attend ses livraisons, qui peuvent encore écrire dans le magasin partagé. L'application web se ferme en dernier, parce qu'elle possède l'injecteur et libère les instances partagées. `messages.close()` ne les libère jamais.

Ce point d'entrée a besoin de `@chojs/vendor-kafka`, d'un broker en cours d'exécution et des deux topics `books.received` et `books.received.failed` : [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka) donne les commandes. Si son `worker.ts` est en cours d'exécution, arrêtez-le d'abord, car les deux utilisent le groupe `inventory` et se partageraient les enregistrements. Sur Deno, la commande d'exécution est `deno run --allow-read --allow-net --allow-env main.ts`. Sur Node.js et Bun, c'est celle ci-dessus.

Une fois le service lancé, `curl http://localhost:3000/shipments/copy-17` répond `{"received":false}`. Publiez un enregistrement avec la clé `copy-17`, par exemple avec le `publish.ts` de la [page Kafka](/fr/message/kafka#publish-with-the-linked-producer), et la même requête répond `{"received":true}`.
