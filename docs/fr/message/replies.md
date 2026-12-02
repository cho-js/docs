---
description: "Renvoyez une valeur d'une méthode @Subscribe comme réplique d'un message, joignez-y des en-têtes et signalez un échec au demandeur avec ReplyError."
---

# Renvoyer une réplique depuis un abonnement

Un abonnement peut renvoyer une valeur à son appelant. En livraison locale, `await app.handle(topic, delivery)` renvoie la réplique encodée, ou `undefined` si le gestionnaire se termine sans réplique. L'exemple ci-dessous est une recherche d'étagère sur le topic `books.locate`. Les pages suivantes gardent cette recherche et la complètent : [un contrat](/fr/message/contracts) avec un client typé, puis [une connexion NATS](/fr/message/nats).

## Exécuter une recherche d'étagère {#run-a-shelf-lookup}

Dans un projet doté de `@chojs/message`, comme celui du [démarrage rapide](/fr/message/quick-start), enregistrez l'exemple sous `replies.ts`. La requête transporte un identifiant d'exemplaire en texte brut, et la réplique est le libellé de l'étagère en texte brut. Un exemplaire inconnu est un échec dont le demandeur doit être informé : le gestionnaire lève donc une `ReplyError` avec un code et une description.

<<< @/examples/message/replies.ts

`ctx.text()` lit l'identifiant d'exemplaire, sans guillemets. Le chemin de succès renvoie une chaîne, que chō envoie sous forme d'octets UTF-8. L'appelant vérifie la présence d'une réplique avant d'en décoder les octets. Pour l'exemplaire inconnu, `handle` rejette avec la `ReplyError` elle-même, et l'appelant lit son `code` et sa `description`.

::: code-group

```sh [Deno]
deno run --allow-env replies.ts
```

```sh [Node.js]
npx tsx replies.ts
```

```sh [Bun]
bun run replies.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission.

## Choisir le format de la réplique {#choose-the-reply-format}

Ces règles s'appliquent à un abonnement déclaré avec une chaîne de topic. Un [abonnement à un contrat](/fr/message/contracts) encode en JSON la valeur de retour du gestionnaire, y compris une chaîne. Son client typé décode ce JSON et exécute le validateur de réplique s'il en a été fourni un.

| L'abonnement renvoie | Ce que l'appelant reçoit |
| --- | --- |
| Rien ou `undefined` | `undefined`. Le traitement a réussi sans réplique |
| Une chaîne | Ses octets UTF-8. À lire avec `new TextDecoder().decode(reply.value)` |
| Un `ArrayBuffer`, un tableau typé ou une `DataView` | Des données binaires. Pour une vue, seuls les octets de sa plage sont inclus |
| Une valeur JSON telle qu'un objet, un tableau, un booléen, un nombre ou `null` | Du JSON en UTF-8. À lire avec `JSON.parse(new TextDecoder().decode(reply.value))` |

Une [`Reply`](/api/message#symbol-Reply) transporte des octets encodés dans `value` et, facultativement, des `headers` de type chaîne. Un tableau d'octets de longueur nulle ou une chaîne vide produit une réplique de zéro octet. Vérifiez `reply === undefined` lorsque la distinction compte. Si la sérialisation échoue, par exemple parce qu'un objet renvoyé contient un cycle, chō envoie [`CHO_MESSAGE_INVALID_REPLY`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) au [gestionnaire d'erreurs](/fr/message/error-handling) sélectionné.

## Joindre des en-têtes à une réplique {#attach-headers-to-a-reply}

Importez [`ChoMessageReply`](/api/message#symbol-ChoMessageReply) depuis `@chojs/message` lorsque l'appelant a aussi besoin de métadonnées. Dans `replies.ts`, remplacez `return shelf;` par ce qui suit.

```ts
return new ChoMessageReply(shelf, {
  headers: { "Content-Type": "text/plain" },
});
```

L'appelant lit `reply.headers?.["Content-Type"]` et décode `reply.value` comme avant. Ajoutez cette expression au `console.log` de la recherche réussie et la première ligne de l'exécution devient `copy-17 B2 text/plain`. Cette enveloppe fonctionne aussi bien dans les abonnements que dans les gestionnaires [`@Catch`](/api/message#symbol-Catch). Pour un accusé de réception réduit à des en-têtes, renvoyez `new ChoMessageReply(undefined, { headers: { "X-Result": "accepted" } })`. L'appelant reçoit une réplique présente, avec une charge utile de zéro octet. Un objet simple tel que `{ value, headers }` est encodé comme du JSON ordinaire.

## Dire au demandeur ce qui a échoué {#tell-the-requester-what-failed}

Levez [`ReplyError`](/api/message#symbol-ReplyError) dans le gestionnaire pour un échec dont le demandeur doit être informé : `new ReplyError(404, "Unknown copy")`. Un adaptateur dont le broker gère les répliques répond avec ce code et cette description, et un client typé rejette avec la même `ReplyError`. Les règles de la classe :

- `code` est un nombre entier, supérieur ou égal à 1. Les codes de statut HTTP sont ceux qu'un demandeur attend, mais rien ne les impose.
- `description` est une chaîne non vide d'une seule ligne. Elle est envoyée. Une `cause` donnée en troisième argument est journalisée et jamais envoyée.
- Toute autre valeur lève [`CHO_MESSAGE_INVALID_REPLY_ERROR`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_REPLY_ERROR) à la construction de l'erreur.
- Ce n'est pas une `ChoError`. Reconnaissez-la avec `isReplyError(error)` ou `isReplyError(error, 404)`.
- Elle passe d'abord par le `@Catch` sélectionné, comme toute erreur. Pour un message qui ne demande pas de réplique, et sur Kafka, c'est une livraison échouée comme une autre.

Toute autre erreur ne dit rien d'elle-même au demandeur : le message d'origine reste dans les journaux du service. Sur NATS, le demandeur reçoit un `500` par défaut, ou un `400` pour une requête que la validation a refusée, et l'option `errorReply` du linker peut choisir une autre réponse pour ces erreurs. Levez donc `ReplyError` là où le gestionnaire sait quoi dire, et réservez `errorReply` aux erreurs qu'il n'a pas prévues.

Un [`@Catch`](/api/message#symbol-Catch) qui renvoie une valeur fait autre chose : il règle la livraison avec cette valeur comme une réplique ordinaire, réussie. Dans `replies.ts`, importez `Catch` et ajoutez cette ligne entre `@Subscribe("locate")` et la méthode.

```ts
@Catch((error) => isReplyError(error, 404) ? "unshelved" : false)
```

La seconde ligne de l'exécution devient `copy-99 unshelved`, et le demandeur ne peut plus distinguer un échec d'une étagère autrement que par le texte. Renvoyer `false` laisse tout autre échec visible pour l'appelant.

## Recevoir la réplique à travers un broker {#receive-the-reply-through-a-broker}

La livraison directe renvoie la réplique à l'appelant local. Avec l'[adaptateur NATS](/fr/message/nats), un appelant distant reçoit à la fois les octets et les en-têtes. L'[adaptateur Kafka](/fr/message/kafka) et une route consommée depuis un [flux JetStream](/fr/message/jetstream) ignorent les répliques renvoyées. Publiez un événement de suivi lorsqu'un autre consommateur a besoin du résultat : [Lire et traiter une livraison](/fr/message/handlers#publish-a-follow-up-event-from-a-handler) en montre le modèle.

Renvoyez une valeur simple lorsque l'appelant n'a besoin que du résultat décodé. Pour des métadonnées de transport, renvoyez une `ChoMessageReply` avec des en-têtes. Le `request` d'un client typé renvoie uniquement la charge utile décodée : un appelant qui a besoin des en-têtes lit donc la réplique brute du broker.
