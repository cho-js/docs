---
description: "Ce qu'une méthode @Subscribe lit dans ChoMessageContext, comment elle termine une livraison ou la met en échec, et comment elle publie un événement de suivi."
---

# Lire et traiter une livraison

Une méthode déclarée avec `@Subscribe("topic")` reçoit par défaut un [`ChoMessageContext`](/api/message#symbol-ChoMessageContext). Pour recevoir en paramètres des champs choisis, utilisez les [lecteurs d'arguments](/fr/message/arguments). Pour partager avec l'appelant une charge utile et une réplique typées, abonnez-vous à un [contrat](/fr/message/contracts). Attendez avec `await` toute écriture qui doit réussir avant qu'un consommateur durable n'acquitte l'événement.

| Membre | Valeur pour une livraison |
| --- | --- |
| `topic` | Le topic complet de l'abonnement, préfixe compris |
| `value` | Un `Uint8Array` brut. Une valeur absente ou nulle donne zéro octet |
| `key` | Une chaîne facultative |
| `headers` | Un dictionnaire de chaînes en lecture seule. Des en-têtes absents donnent un objet vide |
| `text()` | Le texte UTF-8, décodé à la demande et mis en cache |
| `json<T>()` | Le JSON analysé. Un corps vide donne `undefined` et un JSON invalide lève une erreur |
| `state` | Une nouvelle map partagée entre les middlewares et le gestionnaire |
| `native` | Les détails de livraison fournis par l'adaptateur, absents en livraison manuelle |

Le gestionnaire du [démarrage rapide](/fr/message/quick-start) lit `ctx.json<unknown>()` et `ctx.topic`. Son `app.ts` est le fichier complet dans lequel essayer n'importe quel membre de ce tableau.

## Choisir une représentation du corps {#pick-a-body-representation}

Pour une image ou une charge utile encodée, utilisez directement `ctx.value`. Pour du texte brut, utilisez `ctx.text()`. Pour des données structurées, partez de `ctx.json<unknown>()` et validez la forme avant de la persister. Fournir un type générique indique seulement à TypeScript ce que vous attendez. Traitez la clé du message comme une entrée distincte, même quand son texte ressemble à l'identifiant de l'enregistrement.

Avec un JSON invalide, `ctx.json()` lève une `SyntaxError`, qui met la livraison en échec comme toute erreur du gestionnaire. Un [argument validé](/fr/message/arguments) transforme la même entrée en `CHO_MESSAGE_INVALID_MESSAGE`, qu'un adaptateur de broker ne retente pas.

## Terminer, échouer ou publier {#finish-fail-or-publish}

Ne renvoyez rien pour terminer un événement, ou renvoyez une valeur pour répondre à l'appelant. Par exemple, renvoyer `false` depuis un abonnement envoie la valeur JSON `false`. Levez une erreur ou rejetez pour signaler un échec. Voir [Renvoyer une réplique depuis un abonnement](/fr/message/replies) pour l'encodage, et [Décider si une livraison en échec est réglée](/fr/message/error-handling) pour le sens, différent, d'un booléen renvoyé par [`@Catch`](/api/message#symbol-Catch).

`app.handle` appelle directement un gestionnaire local. Pour atteindre une autre application, publiez par le broker : avec un client typé comme ci-dessous, avec la [connexion NATS](/fr/message/nats#use-the-connection-directly) ou avec le [producteur Kafka](/fr/message/kafka#publish-with-the-linked-producer).

## Publier un événement de suivi depuis un gestionnaire {#publish-a-follow-up-event-from-a-handler}

Un linker a un `sender` dès sa construction, avant que l'application existe. Un fournisseur peut donc construire un [`ChoMessageClient`](/api/message#symbol-ChoMessageClient) sur ce `sender`, et un contrôleur peut dépendre de ce client comme de n'importe quel service. Le fichier ci-dessous est un worker Kafka dont le gestionnaire annonce où un livre reçu a été rangé. Enregistrez-le sous le nom `followup.ts`. Il est complet et n'importe aucun autre fichier du tutoriel.

<<< @/examples/message/followup.ts

1. `BookShelved` est un contrat avec un type et sans validateur. `client.publish` encode sa valeur en JSON.
2. `linker.sender` est lu dans la fabrique du fournisseur. Sur Kafka, il envoie une fois que `ChoMessage.create` s'est résolu, et sur NATS une fois que `app.start()` a été appelé. Un gestionnaire s'exécute après les deux : il trouve donc toujours le `sender` prêt.
3. Avec `await this.client.publish(...)`, une publication en échec met la livraison en échec, et Kafka la retente.

Il lui faut `@chojs/vendor-kafka`, un broker et les topics `books.received`, `books.received.failed` et `books.shelved`. Suivez les trois premières étapes de [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka), créez `books.shelved` avec la même commande et lancez `followup.ts` à la place de `worker.ts`. Pour chaque arrivage valide, il affiche `Shelved 9780140268867`.

Dans un test, aucun broker n'est nécessaire : remplacez le fournisseur `ChoMessageClient`, avec `overrides`, par un client construit sur un `sender` enregistreur, un objet dont la méthode `publish(topic, delivery)` conserve ce qu'elle reçoit. [Tester un abonnement sans broker](/fr/message/testing) montre l'option `overrides`.
