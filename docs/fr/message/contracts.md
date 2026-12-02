---
description: "Déclarez un topic, sa requête et sa réplique dans un contrat de message, traitez-le avec @Subscribe et appelez-le avec un client typé, en mémoire ou via NATS."
---

# Partager un contrat de message entre services

Un contrat de message définit le topic et les types de la requête et de la réplique. Les deux services importent le même contrat. Cette page donne un contrat à la recherche de rayon de [Renvoyer une réplique depuis un abonnement](/fr/message/replies) : le même topic `books.locate`, le même identifiant d'exemplaire en entrée et la même étiquette de rayon en sortie, la même `ReplyError` pour un exemplaire inconnu. Le client s'exécute d'abord sur un émetteur local, puis via NATS, sans modification du contrat ni de l'abonné.

Les fichiers vont dans un projet avec `@chojs/message`, comme celui du [démarrage rapide](/fr/message/quick-start).

## Définir la recherche {#define-the-lookup}

Enregistrez le contrat sous `contracts.ts`. Il n'importe rien d'une application, les deux services peuvent donc l'importer, comme fichier ou comme paquet. Cette recherche accepte un identifiant d'exemplaire et renvoie une étiquette de rayon. Les deux sont des chaînes non vides encodées en JSON, guillemets compris sur le réseau.

<<< @/examples/message/contracts.ts

`nonemptyText.parse` accepte une entrée inconnue, rejette une valeur vide et renvoie le texte sans espaces superflus. L'utiliser à la fois pour `request` et `reply` définit le format d'échange dans les deux sens. Le gestionnaire qui reçoit et le client qui demande exécutent chacun leurs vérifications.

Un Standard Schema peut décrire des types d'entrée et de sortie différents. Pour un validateur limité à parse, chō déduit les deux du résultat obtenu après attente. Pour un événement, omettez `reply` et utilisez `client.publish`. Si vous n'avez besoin que de types à la compilation, utilisez `contract<Request, Reply>({ topic })`. Les paramètres de type seuls n'effectuent aucune vérification à l'exécution.

Un contrat parle JSON dans les deux sens. C'est la seule chose qui a changé sur le réseau depuis la recherche de la page précédente : un gestionnaire déclaré avec un topic sous forme de chaîne lit le texte `copy-17` et répond le texte `B2`, et celui-ci reçoit `"copy-17"` et répond `"B2"`, avec les guillemets.

## Implémenter l'abonné {#implement-the-subscriber}

Enregistrez l'abonné sous `shelves.ts` à côté du contrat.

<<< @/examples/message/shelves.ts

`@Subscribe(LocateCopy)` fournit la requête décodée, suivie d'un contexte de livraison facultatif. Il déclare déjà comment lire la charge utile, ajouter [`@Args`](/api/message#symbol-Args) à la même méthode est donc une erreur. [`validate()`](/api/message#symbol-validate) exécute le validateur de requête sur la route qui reçoit. Un client applique le validateur de réplique quand il lit la réponse.

Utilisez le topic entier dans le contrat. Les topics du module fonctionnel et du contrôleur qui le déclarent doivent correspondre à ses premiers segments. Si l'application utilise un préfixe de déploiement tel que `staging`, mettez ce préfixe dans les options de l'application et dans celles du client. Les deux s'adressent alors à `staging.books.locate` avec le même contrat.

Pour indiquer au demandeur qu'une recherche a échoué, le gestionnaire lève une [`ReplyError`](/api/message#symbol-ReplyError) avec un code et une description d'une ligne. C'est la règle sur toutes les pages de cette section. Ce qu'un gestionnaire d'erreurs renvoie à la place est une réplique ordinaire, et le client essaierait de la lire comme une étiquette de rayon.

## Essayer les deux issues en mémoire {#try-both-outcomes-in-memory}

Enregistrez l'appelant sous `lookup.ts`. [`localSender(app)`](/api/message#symbol-localSender) est un émetteur qui livre à l'application dans le même processus, le client typé s'exécute donc sans broker.

<<< @/examples/message/lookup.ts

::: code-group

```sh [Deno]
deno run --allow-env lookup.ts
```

```sh [Node.js]
npx tsx lookup.ts
```

```sh [Bun]
bun run lookup.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

L'exécution passe par l'encodage JSON, la validation, le gestionnaire et le décodage de la réplique. Avec un émetteur local, une livraison échouée rejette la requête avec l'erreur elle-même : la `ReplyError` ici, et l'erreur d'origine pour tout autre chose que le gestionnaire lève. Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission.

## Envoyer par un broker {#send-through-a-broker}

Avec un broker, le client est construit sur l'émetteur d'un linker. `linker.sender` existe dès que le linker est construit. Sur NATS, il envoie une fois `app.start()` appelé, et rejette avant avec [`CHO_NATS_NOT_STARTED`](/fr/reference/error-codes#CHO_NATS_NOT_STARTED). Un processus qui ne fait que demander n'a pas de gestionnaire : il crée tout de même un `ChoMessage` avec le linker et le démarre, car c'est l'application qui possède la connexion.

Enregistrez ce fichier sous `client.ts`. C'est tout le service demandeur.

<<< @/examples/message/nats-client.ts

`contracts.ts` est le fichier de cette page, inchangé, tout comme l'abonné dans `shelves.ts`. `transport.ts` et le worker qui répond viennent de [Demander une réplique à un service via NATS](/fr/message/nats) : suivez d'abord ses étapes 1 à 4, afin qu'un serveur NATS et le worker soient en cours d'exécution. Lancez ensuite `client.ts` dans un second terminal.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env client.ts
```

```sh [Node.js]
npx tsx client.ts
```

```sh [Bun]
bun run client.ts
```

:::

```text
copy-17 B2
copy-99 404 Unknown copy
```

Fournissez `prefix` et un délai d'expiration de requête par défaut au client. Chaque appel accepte `headers` et `key`, et les requêtes peuvent redéfinir `timeout` en millisecondes. Sans cela, l'émetteur NATS attend 1000 ms. Kafka conserve une clé et prend en charge `publish`. Core NATS prend en charge à la fois `publish` et `request` et ignore les clés. Pour un acquittement de stockage sur NATS, utilisez l'[éditeur JetStream](/fr/message/jetstream#publish-with-a-storage-acknowledgment).

| Ce que le demandeur observe | Comment le traiter |
| --- | --- |
| Le gestionnaire a levé une `ReplyError` | Testez `isReplyError(error, 404)` ou lisez ses champs publics `code` et `description` |
| Le gestionnaire a levé une autre erreur | Avec un broker, une `ReplyError` de code `500`, sans détail de l'erreur d'origine. Avec `localSender`, l'erreur d'origine |
| La requête n'a pas passé le validateur de l'abonné | Avec un broker, une `ReplyError` de code `400`. Avec `localSender`, `CHO_MESSAGE_INVALID_MESSAGE` |
| Aucun abonné Core NATS, ou la requête expire | Testez [`CHO_MESSAGE_NO_RESPONDERS`](/fr/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS) ou [`CHO_MESSAGE_REQUEST_TIMEOUT`](/fr/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) avec `isChoError` |
| L'émetteur ne prend en charge que la publication | `request` rejette avec [`CHO_MESSAGE_NO_REPLIES`](/fr/reference/error-codes#CHO_MESSAGE_NO_REPLIES) |
| La réponse est un JSON mal formé ou le validateur de réplique la rejette | Examinez [`CHO_MESSAGE_UNEXPECTED_REPLY`](/fr/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) et sa cause |

Une réponse vide est décodée en `undefined` avant l'exécution du validateur de réplique. Pour les appelants qui ont besoin des octets bruts ou des en-têtes de réplique, utilisez la [connexion NATS](/fr/message/nats#use-the-connection-directly). Pour voir la quatrième ligne, arrêtez le worker et relancez `client.ts` : les deux lignes se terminent par `CHO_MESSAGE_NO_RESPONDERS`.

## Utiliser des types différents sur le réseau et dans le gestionnaire {#use-different-types-on-the-wire-and-in-the-handler}

Pour un RPC qui accepte un identifiant décimal, utilisez un schéma dont l'entrée est une chaîne et la sortie un nombre. Les deux côtés importent le même contrat. Ici, la réplique traverse aussi le réseau sous forme de chaîne. L'exemple utilise Zod 4, qui est une bibliothèque Standard Schema. Ajoutez-la au projet.

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

Enregistrez ce fichier sous `next-id.ts` et lancez-le avec `deno run --allow-env next-id.ts`, `npx tsx next-id.ts` ou `bun run next-id.ts`.

<<< @/examples/message/next-id.ts

Il affiche `number 42` : l'appelant a envoyé la chaîne `"41"` et a reçu un nombre.

Les quatre paramètres d'un contrat sont `Contract<Request, Reply, Sent, Returned>`. Ici, ce sont `number, number, string, string`. Le client sérialise la valeur envoyée ; l'abonné valide la requête décodée. Le gestionnaire renvoie l'entrée du schéma de réplique ; l'appelant valide et transforme la réplique décodée. Une valeur de réplique rejetée donne `CHO_MESSAGE_UNEXPECTED_REPLY`. Une exception levée dans la fonction de validation de Standard Schema se propage à l'appelant. Pour les validateurs limités à parse ou un type d'entrée non précisé, l'inférence du contrat utilise la sortie comme type sur le réseau.
