---
description: "Consommer les topics chō depuis un flux NATS JetStream : événements stockés, consommateur durable, nouvelles tentatives différées et sujet de dead letter."
---

# Livrer les événements d'inventaire avec NATS JetStream

Utilisez un flux quand un worker doit recevoir les événements publiés pendant qu'il était hors ligne. Dans la même application chō, une recherche de rayon peut continuer à répondre aux requêtes Core NATS pendant que les mises à jour de l'inventaire passent par un consommateur JetStream durable. Les sujets que capturent vos flux déterminent quelle route a quel comportement.

Cette page fait suite à [Demander une réplique à un service via NATS](/fr/message/nats). Elle utilise le projet de cette page : les paquets, `transport.ts`, `app.ts`, `contracts.ts` et `shelves.ts`. Le worker reçoit une option de plus, et `books.received` devient un événement stocké.

## 1. Installer le client JetStream {#_1-install-the-jetstream-client}

L'adaptateur n'importe aucun client JetStream, comme il n'importe aucun transport. Ajoutez celui de nats.js aux paquets de la page NATS.

::: code-group

```sh [Deno]
deno add jsr:@nats-io/jetstream
```

```sh [Node.js]
npm install @nats-io/jetstream
```

```sh [Bun]
bun add @nats-io/jetstream
```

:::

L'import est `@nats-io/jetstream` sur les trois runtimes.

## 2. Démarrer un serveur avec JetStream {#_2-start-a-server-with-jetstream}

Arrêtez le worker et le serveur de la page NATS, puis démarrez un serveur avec le flag `-js`. Il est prêt quand son journal contient `Server is ready`.

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2 -js
```

## 3. Créer les flux {#_3-create-the-streams}

Les flux sont les vôtres : l'adaptateur n'en crée aucun. Enregistrez ce fichier sous le nom `streams.ts`. Il crée `INVENTORY`, qui stocke le topic `books.received`, et `INVENTORY_DEAD`, qui stocke les dead letters de ce topic.

<<< @/examples/message/jetstream-streams.ts

::: code-group

```sh [Deno]
deno run --allow-net --allow-env streams.ts
```

```sh [Node.js]
npx tsx streams.ts
```

```sh [Bun]
bun run streams.ts
```

:::

```text
Created INVENTORY and INVENTORY_DEAD
```

`books.locate` n'est le sujet d'aucun flux : cette route reste donc un abonnement Core NATS et continue à répondre aux requêtes.

## 4. Enregistrer le worker {#_4-save-the-worker}

Remplacez `worker.ts` par celui-ci. L'option `jetstream` est le seul changement par rapport au worker de la page NATS.

<<< @/examples/message/jetstream-worker.ts

1. `client` crée le client JetStream à partir de la connexion que le linker a ouverte.
2. `streams: ["INVENTORY"]` nomme les flux sur lesquels le linker interroge le serveur. Une route dont le topic est un sujet de l'un d'eux est consommée depuis ce flux. Toute autre route est un abonnement Core NATS.
3. `retries: 2` autorise deux livraisons de plus après un échec, espacées de 200 ms avec `retryDelay: 200`.
4. `deadLetter` calcule le sujet d'un message qui a épuisé ses nouvelles tentatives : `dead.books.received`, que `INVENTORY_DEAD` stocke.

## 5. Lancer le worker {#_5-run-the-worker}

::: code-group

```sh [Deno]
deno run --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Listening on books.received, books.locate
```

Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission. Si `start()` rejette avec [`CHO_NATS_STREAM_NOT_FOUND`](/fr/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND), un flux de l'option `streams` n'existe pas ou le serveur tourne sans JetStream : refaites les étapes 2 et 3.

À ce premier démarrage, l'adaptateur a créé pour la route un consommateur durable, nommé d'après le groupe de file et le topic : `library_books_received`. Toutes les instances du worker le partagent, et chaque message va à l'une d'elles.

## 6. Publier un message de test {#publish-with-a-storage-acknowledgment}

Un éditeur qui a besoin d'une preuve de stockage utilise le client JetStream, qui se résout avec le flux et le numéro de séquence du message stocké. Enregistrez ce fichier sous le nom `publish.ts`, à la place de celui de la page NATS.

<<< @/examples/message/jetstream-publish.ts

Lancez-le dans un second terminal avec `deno run --allow-net --allow-env publish.ts`, `npx tsx publish.ts` ou `bun run publish.ts`. L'éditeur affiche la première ligne ci-dessous, et le terminal du worker la seconde.

```text
Stored in INVENTORY as sequence 1
```

```text
Received 9780140268867 on books.received
```

`linker.sender`, et un `ChoMessageClient` construit sur lui, publient sur la connexion. Le flux stocke aussi un tel message, et l'appelant ne reçoit aucun acquittement. Dans une application chō, le client JetStream de la même connexion est `jetstream(app.linked.instance)`, une fois que `start()` s'est résolu.

::: warning N'interrogez pas un sujet d'un flux
Une requête vers un sujet que capture un flux, avec `client.request` ou `nc.request`, se résout avec l'acquittement de stockage de JetStream, comme `{"stream":"INVENTORY","seq":7}`, et non avec ce que le gestionnaire a renvoyé. Le `sender` ne la refuse pas. Publiez sur les topics d'un flux, et gardez les topics que vous interrogez, comme `books.locate`, hors de tout flux.
:::

## 7. Essayez : une livraison pendant que le worker est arrêté {#_7-try-it-a-delivery-while-the-worker-is-down}

Arrêtez le worker avec Ctrl+C. Publiez un arrivage, puis redémarrez le worker.

```text
Stored in INVENTORY as sequence 2
```

```text
Listening on books.received, books.locate
Received 9780140268867 on books.received
```

Le flux a conservé le message, et le consommateur durable a repris après le dernier message qu'il avait acquitté. Sur Core NATS, le même message serait perdu.

## 8. Essayez : une nouvelle tentative et une dead letter {#_8-try-it-a-retry-and-a-dead-letter}

Publiez un arrivage que le gestionnaire refuse : ajoutez `'{"isbn":17}'` à la commande de publication, comme dans `npx tsx publish.ts '{"isbn":17}'`. Il est stocké avec le numéro de séquence 3. Le gestionnaire lève une erreur à chacune de ses trois livraisons, la première et les deux nouvelles tentatives, et n'affiche rien. L'adaptateur publie alors le message sur `dead.books.received` et y met fin.

Enregistrez ce fichier sous le nom `dead.ts`. Il lit le premier message de `INVENTORY_DEAD` avec ses en-têtes de diagnostic.

<<< @/examples/message/jetstream-dead.ts

Lancez-le avec `deno run --allow-net --allow-env dead.ts`, `npx tsx dead.ts` ou `bun run dead.ts`.

```text
dead letter: {"isbn":17} after 3 attempts: Expected a string isbn
```

## Définir les options du flux {#set-the-stream-options}

| Option de `jetstream` | Valeur par défaut | Ce qu'elle contrôle |
| --- | --- | --- |
| `client` | Obligatoire | Crée le client JetStream : `(nc) => jetstream(nc)` |
| `streams` | Obligatoire | Les noms des flux de l'application, au moins un. Un sujet d'un flux peut contenir les jokers de NATS, comme `books.>` |
| `retries` | `3` | Combien de fois un message en échec est livré de nouveau |
| `retryDelay` | `1000` | Millisecondes avant une nouvelle tentative : un nombre, ou une fonction du numéro de la tentative, `1` pour la première |
| `deadLetter` | Aucune | Le sujet des dead letters : un nom, ou une fonction du topic |
| `ackWait` | `30000` | Millisecondes dont dispose un gestionnaire avant que le serveur ne livre de nouveau son message |

Les autres options de `NatsLinker` sont dans [son tableau](/fr/message/nats#configure-the-linker). Pour une route d'un flux, `concurrency` est le nombre de ses messages qui ne sont pas encore réglés, y compris ceux qui attendent une nouvelle tentative. Avec `1`, la valeur par défaut, une route traite ses messages dans l'ordre, même quand l'un d'eux échoue. Avec plus, un autre message est traité pendant que l'un attend sa nouvelle tentative.

## Choisir la politique d'échec {#choose-the-failure-policy}

| Résultat | Ce que fait le consommateur |
| --- | --- |
| Le gestionnaire se termine ou `@Catch` règle la livraison | Acquitte le message. Une réplique renvoyée est abandonnée : un message d'un flux n'a personne à qui répondre |
| Échec ordinaire du gestionnaire | Demande au serveur de livrer de nouveau après `retryDelay`, jusqu'à `retries` fois |
| Nouvelles tentatives épuisées, ou validation en échec avec [`CHO_MESSAGE_INVALID_MESSAGE`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) | Publie la dead letter, puis met fin à la livraison. Sans `deadLetter`, il met fin à la livraison et la journalise : le message reste dans le flux et la route continue |
| La publication de la dead letter échoue | Journalise `CHO_NATS_DEAD_LETTER_FAILED` et laisse le message pour une autre livraison après `retryDelay`. Cette livraison ne fait que publier la dead letter : le gestionnaire n'est pas appelé de nouveau |

Une dead letter est le message tel qu'il était, charge utile et en-têtes, avec des en-têtes qui disent d'où il vient : `cho-topic`, `cho-stream`, `cho-sequence`, `cho-consumer`, `cho-attempts` et `cho-error`. Le paquet exporte leurs noms dans [`DEAD_LETTER_HEADERS`](/api/vendor-nats#symbol-DEAD_LETTER_HEADERS).

Le sujet de dead letter doit être un sujet d'un flux, pour que les dead letters soient conservées. Quand aucun flux ne le contient, l'adaptateur journalise une erreur au démarrage et l'application démarre quand même. Un `deadLetter` qui nomme le topic lui-même arrête `ChoMessage.create` avec `CHO_NATS_INVALID_DEAD_LETTER`, car un message mort serait traité de nouveau sans fin.

Dans un gestionnaire, `ctx.native` est un [`NatsStreamNative`](/api/vendor-nats#symbol-NatsStreamNative) : le message du client JetStream et le numéro de la livraison.

```ts
import type { NatsStreamNative } from "@chojs/vendor-nats";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as NatsStreamNative;
  attempt; //      1 the first time, 2 on the first retry
  message.seq; //  the sequence of the message in its stream
  message.time; // when the stream stored it
}
```

## Savoir ce qu'un redémarrage récupère {#know-what-a-restart-recovers}

- **Un nouveau consommateur durable lit son flux depuis le premier message**, y compris les messages publiés avant que la route existe. C'est le comportement par défaut de JetStream, et l'inverse d'un nouveau groupe Kafka, qui commence à la fin. Une route ajoutée à un flux qui a un historique, ou un worker dont le `queue` a changé, traite d'abord cet historique, car le nom du consommateur contient le groupe de file.
- **Un redémarrage avec le même groupe de file et le même topic reprend** à la position que le serveur conserve pour le consommateur. À chaque démarrage, l'adaptateur crée le consommateur, ou le modifie pour qu'il corresponde aux options.
- **La livraison est « au moins une fois ».** Un message est traité deux fois après un plantage, ou quand son gestionnaire dure plus longtemps que `ackWait` : l'adaptateur ne prolonge pas ce délai, et le serveur livre de nouveau le message, à cette instance ou à une autre, alors que le premier gestionnaire s'exécute encore. Réglez `ackWait` au-dessus du plus long temps de traitement normal, et enregistrez un identifiant d'événement stable avec l'écriture, pour qu'une seconde livraison ne change rien.
- **`app.close()` attend les gestionnaires en cours**, dont les messages sont acquittés. Un message reçu et pas encore traité est rendu au serveur et livré de nouveau aussitôt.

Trois codes rejettent `start()` à cause d'un consommateur. [`CHO_NATS_STREAM_NOT_FOUND`](/fr/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) désigne un flux qui n'existe pas. [`CHO_NATS_DUPLICATE_CONSUMER`](/fr/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) désigne deux topics qui ont le même nom de consommateur, comme `a.b_c` et `a_b.c`, car un `.` du topic devient un `_` du nom. `CHO_NATS_CONSUMER_FAILED` désigne un consommateur que le serveur a refusé. Une option `client` qui renvoie autre chose qu'un client JetStream rejette avec `CHO_NATS_INVALID_JETSTREAM`.

Pour trouver ce que signifie un code, consultez [Diagnostiquer l'échec d'une application](/fr/reference/errors). `CHO_DEBUGLOG=cho:nats` journalise chaque message mort et chaque réplique abandonnée, comme le décrit [Tracer le routage, l'injection et la livraison](/fr/reference/debugging).
