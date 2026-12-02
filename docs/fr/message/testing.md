---
description: "Testez des abonnements de messages sans broker sur Deno, Node.js et Bun, avec node:test, app.handle, un client typé local et des remplacements de fournisseurs."
---

# Tester un abonnement sans broker

Testez un consommateur en vérifiant ce qu'il est advenu d'un enregistrement livré. Utilisez la même frontière `app.handle` pour une entrée valide, une entrée invalide et la recherche du topic. Elle exécute les véritables middlewares et la véritable politique d'erreurs.

Les tests de cette page utilisent `node:test` et `node:assert/strict`, que Deno, Node.js et Bun fournissent tous. Un même fichier de test s'exécute sur les trois runtimes avec ces commandes.

::: code-group

```sh [Deno]
deno test inventory_test.ts
```

```sh [Node.js]
npx tsx --test inventory_test.ts
```

```sh [Bun]
bun test inventory_test.ts
```

:::

Chaque lanceur signale un test réussi et aucun échec. Un test qui n'affiche rien n'a besoin d'aucun flag de permission sur Deno. Sans nom de fichier, `deno test` et `bun test` exécutent tous les fichiers dont le nom se termine par `_test.ts`.

## Éprouver l'analyse et le routage {#exercise-parsing-and-routing}

Enregistrez ce fichier sous `inventory_test.ts`, à côté du `app.ts` du [démarrage rapide](/fr/message/quick-start).

<<< @/examples/message/inventory_test.ts

Une assertion de rejet doit correspondre à la cause attendue. Sinon, une faute de frappe dans le topic pourrait faire passer un test de validation. Passez `new TextEncoder().encode(payload)` comme valeur pour éprouver la livraison binaire. Fournissez explicitement `headers` et `key` lorsqu'un middleware en dépend.

Pour un abonnement qui répond à son appelant, vérifiez que la réplique existe, puis décodez `reply.value` selon le format du topic. Testez un résultat manquant séparément d'une réplique vide réussie. [Renvoyer une réplique depuis un abonnement](/fr/message/replies) présente un tel appelant.

## Tester à travers un contrat {#test-through-a-contract}

Lorsque le producteur et le gestionnaire partagent un contrat, créez un `ChoMessageClient(localSender(app))` et faites porter l'assertion sur `await client.request(contract, payload)`. Cela éprouve les deux conversions JSON et le validateur de réplique. Enregistrez ce fichier sous `shelves_test.ts`, à côté des `contracts.ts` et `shelves.ts` de [Partager un contrat de message entre services](/fr/message/contracts), et lancez-le avec les trois mêmes commandes.

<<< @/examples/message/shelves_test.ts

Un topic local manquant rejette avec [`CHO_MESSAGE_UNKNOWN_TOPIC`](/fr/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC), et une requête que le validateur refuse avec [`CHO_MESSAGE_INVALID_MESSAGE`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE). Les délais d'expiration, la conversion d'une erreur en réplique distante et la relivraison durable nécessitent le broker correspondant.

## Vérifier un effet de bord {#assert-a-side-effect}

Utilisez `overrides` pour remplacer un service de courrier, un rédacteur ou un magasin déclaré par une implémentation qui enregistre ses appels. Attendez la livraison, puis vérifiez ces appels. Enregistrez ce fichier sous `stock_test.ts`. Le `Stock` déclaré écrirait dans une base de données, et le test met à sa place une version qui enregistre.

<<< @/examples/message/stock_test.ts

Un remplacement nomme un jeton que l'application déclare, ici la classe `Stock`, et `provider({ provide, factory })` construit son substitut. Le contrôleur, ses middlewares et ses gestionnaires d'erreurs restent les vrais. Une application créée avec `ChoMessage.from` n'accepte pas d'`overrides` : définissez-les sur l'application qui possède l'injecteur. Pour tester que HTTP voit l'écriture, [partagez l'injecteur web](/fr/message/with-web) et interrogez le point de terminaison HTTP après la livraison.

## Ce qu'un test local ne couvre pas {#what-a-local-test-does-not-cover}

Un test local avec `handle` éprouve une seule tentative. Vérifiez les comportements propres à un broker, comme les commits, la relivraison et l'attribution des partitions, avec l'adaptateur choisi et un broker en cours d'exécution : [Vérifier la livraison et les nouvelles tentatives Kafka](/fr/message/kafka-check) et [Livrer les événements d'inventaire avec NATS JetStream](/fr/message/jetstream) en donnent les étapes.
