---
description: "Ce que @Catch et onError renvoient pour régler une livraison de message en échec ou la laisser en échec, et ce que fait ensuite chaque adaptateur de broker."
---

# Décider si une livraison en échec est réglée

Un gestionnaire qui lève une erreur produit une livraison rejetée, sauf si le gestionnaire d'erreurs sélectionné la règle explicitement. Cette décision détermine ce qu'un adaptateur de broker peut acquitter.

## Ce que l'appelant observe {#what-the-caller-observes}

| Résultat | `app.handle` ou `route.handle` | L'adaptateur de broker peut… |
| --- | --- | --- |
| L'abonnement se termine normalement | Se résout avec sa [réplique encodée](/fr/message/replies), ou `undefined` en l'absence de réplique | Transmettre une réplique si le transport le permet, puis acquitter |
| `@Catch` renvoie `true` | Se résout avec `undefined` | Acquitter sans réplique |
| `@Catch` renvoie une valeur encodable autre que `true`, `false` ou `undefined` | Se résout avec une réplique de repli, y compris pour `0`, `null` ou `""` | Transmettre une réplique si le transport le permet, puis acquitter |
| `@Catch` renvoie `false` ou `undefined`, ou aucun gestionnaire d'erreurs n'est configuré | Rejette avec l'erreur d'origine | Appliquer sa politique d'échec |
| `@Catch` lève une erreur ou renvoie une valeur qui ne peut pas être encodée | Rejette avec l'erreur d'origine. Le second échec est journalisé | Appliquer sa politique d'échec |

Un gestionnaire qui se contente de journaliser conserve donc l'échec, et aucun message n'est perdu par sa faute. Un middleware ne figure pas dans ce tableau : il [ne peut pas régler un échec](/fr/message/middlewares#a-middleware-cannot-settle-a-failure).

## Exécuter les trois résultats {#run-the-three-outcomes}

Un schéma retiré peut être écarté sans risque, alors qu'une écriture en échec demande une nouvelle tentative. Enregistrez ce fichier sous le nom `failures.ts` dans un projet qui a `@chojs/message`, comme celui du [démarrage rapide](/fr/message/quick-start).

<<< @/examples/message/failures.ts

1. Le `@Catch` posé sur `Inventory` est le gestionnaire le plus proche de son abonnement. Il renvoie `true` pour un schéma retiré, ce qui règle cette livraison, et `false` pour tout le reste.
2. `Returns` ne déclare aucun `@Catch` : son erreur atteint donc le `onError` de l'application. Cette fonction journalise et ne renvoie rien, ce qui laisse la livraison en échec.
3. Chaque livraison est attendue avec `await`. Une livraison réglée se résout, et une livraison en échec rejette avec l'erreur du gestionnaire lui-même.

::: code-group

```sh [Deno]
deno run --allow-env failures.ts
```

```sh [Node.js]
npx tsx failures.ts
```

```sh [Bun]
bun run failures.ts
```

:::

```text
skipped books.received copy-3
rejected books.received Expected a string isbn
onError books.returned Expected a copy key
rejected books.returned Expected a copy key
```

La première livraison s'est résolue : aucune ligne `rejected` ne suit `skipped`. La deuxième est allée au même `@Catch`, qui a renvoyé `false`. La troisième montre que `onError` a vu l'erreur et que la livraison a tout de même échoué. Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission.

## Choisir qui décide de la politique {#choose-the-policy-owner}

chō sélectionne le [`@Catch`](/api/message#symbol-Catch) le plus proche, sur la méthode, le contrôleur ou le module fonctionnel qui le déclare. À défaut, il utilise le `onError` de l'application. Un seul gestionnaire reçoit l'exception, et il est appelé une fois par livraison. L'erreur arrive telle qu'elle a été levée : celle de l'application, ou une `ChoError` munie d'un code pour une faute détectée par chō, comme `CHO_MESSAGE_INVALID_MESSAGE` ou `CHO_MESSAGE_INVALID_REPLY`.

Un gestionnaire d'erreurs est une fonction `(error, ctx)` ou une classe dotée d'une méthode `handle(error, ctx)`. Il peut être asynchrone. Une classe est créée par l'injecteur, comme une classe de middleware : elle doit donc être un fournisseur visible du module fonctionnel. Une classe qui ne peut pas être créée arrête `ChoMessage.create` avec `CHO_MESSAGE_CREATE_FAILED`, et un `onError` qui n'est ni une fonction ni une telle classe, avec `CHO_CORE_INVALID_ERROR_HANDLER`.

## Ce que chaque transport fait d'un échec {#what-each-transport-does-with-a-failure}

Pour une requête, levez `new ReplyError(404, "Unknown copy")` quand l'appelant doit recevoir un échec public précis. chō applique d'abord le `@Catch` sélectionné. Si l'échec atteint Core NATS, un demandeur typé peut le reconnaître avec `isReplyError(error, 404)`. Pour un événement durable, une [`ReplyError`](/api/message#symbol-ReplyError) suit la politique d'échec ordinaire. [Renvoyer une réplique depuis un abonnement](/fr/message/replies#tell-the-requester-what-failed) en donne les règles.

| Transport | Une livraison qui reste en échec |
| --- | --- |
| `app.handle` | Rejette avec l'erreur. La livraison manuelle fait une seule tentative |
| [Core NATS](/fr/message/nats#map-a-failure-for-the-caller) | Une requête reçoit une réplique d'erreur de service. Un événement publié sans adresse de réplique est perdu, et journalisé dans `cho:nats` |
| [JetStream](/fr/message/jetstream#choose-the-failure-policy) | Livrée de nouveau après un délai, puis publiée comme dead letter et terminée |
| [Kafka](/fr/message/kafka#choose-the-failure-policy) | Tentée de nouveau dans sa partition, puis publiée comme dead letter et commitée. Sans topic de dead letter, le consommateur s'arrête |

Une erreur [`CHO_MESSAGE_INVALID_MESSAGE`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) non gérée saute les nouvelles tentatives ordinaires sur Kafka et JetStream, et Core NATS y répond par `400 Bad Request`. Une réplique de repli renvoyée par `@Catch` est envoyée comme une réplique réussie sur Core NATS, et contourne les nouvelles tentatives et les dead letters sur les transports durables.

Pour trouver le code que porte une erreur, consultez [Diagnostiquer l'échec d'une application](/fr/reference/errors). Pour observer chaque livraison en échec, activez le journal `cho:message` comme le décrit [Tracer le routage, l'injection et la livraison](/fr/reference/debugging).
