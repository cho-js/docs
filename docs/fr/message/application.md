---
description: "Créez une application ChoMessage, livrez-lui des messages à la main ou démarrez-la sur un broker, et fermez-la après la fin des livraisons en cours."
---

# Démarrer un consommateur, lui livrer des messages et le fermer

`await ChoMessage.create(Root, options)` valide les déclarations, résout les dépendances et compile les abonnements. Si un linker est fourni, la création prépare l'adaptateur. La connexion et l'abonnement ont lieu quand vous appelez `start`.

| Option | Effet |
| --- | --- |
| `prefix` | Ajoute un espace de noms devant chaque topic |
| `linker` | Attache un adaptateur de broker |
| `onError` | Définit le gestionnaire d'erreurs de livraison de repli |
| `overrides` | Remplace des fournisseurs déclarés dans une application qui possède son injecteur |

Une option absente de ce tableau est rejetée avec `CHO_CORE_UNKNOWN_OPTION`. Un topic erroné ou en double, un fournisseur manquant ou un middleware qui ne peut pas être créé font aussi échouer la création, et ce qui avait été créé jusque-là est libéré. L'application expose `start()`, `handle()` et `close()`, ainsi que quatre propriétés en lecture seule : `routes` (chaque topic complet avec le nom de son gestionnaire), `graph` (les mêmes abonnements sous forme d'arbre), `linked` (l'objet propre à l'adaptateur) et `injector`.

## Livrer un message à la main {#deliver-a-message-by-hand}

Le `main.ts` du [démarrage rapide](/fr/message/quick-start) est l'exemple complet : il importe `createApp` depuis `app.ts`, livre un envoi et ferme l'application.

<<< @/examples/message/main.ts

`handle` sélectionne le topic exact et attend son pipeline. En cas de succès, il renvoie une [réplique](/fr/message/replies) ou `undefined`. Un topic inconnu rejette avec [`CHO_MESSAGE_UNKNOWN_TOPIC`](/fr/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) avant qu'un gestionnaire s'exécute, et une valeur qui n'est ni des octets ni une chaîne avec `CHO_MESSAGE_INVALID_VALUE`. Ce chemin fonctionne sans `start` ni broker.

## Fermer, et ce que la fermeture refuse {#close-and-what-closing-refuses}

Enregistrez ce fichier sous `lifecycle.ts` à côté de `app.ts`. Il montre les deux codes d'une application utilisée dans le mauvais ordre.

<<< @/examples/message/lifecycle.ts

::: code-group

```sh [Deno]
deno run --allow-env lifecycle.ts
```

```sh [Node.js]
npx tsx lifecycle.ts
```

```sh [Bun]
bun run lifecycle.ts
```

:::

```text
Received 9780140268867 on books.received
start: CHO_MESSAGE_NO_LINKER
handle after close: CHO_MESSAGE_CLOSED
```

- `start()` sur une application sans linker rejette avec [`CHO_MESSAGE_NO_LINKER`](/fr/reference/error-codes#CHO_MESSAGE_NO_LINKER). La livraison manuelle ne nécessite aucun démarrage.
- Une fois `close()` appelé, `start()` et `handle()` rejettent avec [`CHO_MESSAGE_CLOSED`](/fr/reference/error-codes#CHO_MESSAGE_CLOSED).
- `await using app = …` ferme l'application à la fin du bloc, même quand le bloc lève une erreur. C'est le même appel que `await app.close()` dans un `finally`.

Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission.

## Gérer une application connectée {#manage-a-connected-application}

Un worker crée l'application avec un linker, la démarre et la ferme à la réception d'un signal. Voici le `worker.ts` du démarrage rapide, avec l'adaptateur Kafka. [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka) l'exécute avec un broker.

<<< @/examples/message/worker.ts

Attendez `start()` avant de signaler que le consommateur est prêt : la promesse est résolue une fois l'application abonnée, et rejetée quand le broker est injoignable. Des messages peuvent arriver avant sa résolution. Les démarrages répétés partagent la promesse du premier démarrage, échec compris. Fermez une instance en échec avant d'en créer une autre pour une nouvelle tentative de connexion.

`close()` attend un démarrage en cours et appelle le `stop()` du linker même si le consommateur n'a jamais démarré. Un producteur Kafka, par exemple, peut avoir déjà ouvert une connexion lors de sa première publication. Pendant l'arrêt du linker, les livraisons qu'il remet encore sont traitées. Ensuite, l'application refuse les nouvelles livraisons, attend que le travail suivi soit réglé et libère l'injecteur si elle le possède, dans l'ordre inverse de création. Les fermetures répétées partagent la promesse d'arrêt. Si l'arrêt du linker échoue, les instances sont libérées malgré tout et `close()` rejette avec l'erreur du linker.

`close()` n'a pas de délai d'expiration : il attend les gestionnaires en cours, quelle que soit leur durée. Un gestionnaire ne reçoit aucun signal indiquant que l'application se ferme. Bornez vous-même le travail d'un gestionnaire quand une plateforme accorde au processus un temps fixe pour s'arrêter.

`app.linked.instance` est le client de l'adaptateur : la connexion NATS, ou le `{ consumer, producer }` de Kafka. Sans linker, il vaut `undefined`. Sur NATS, le lire avant que `start()` soit résolu lève [`CHO_NATS_NOT_STARTED`](/fr/reference/error-codes#CHO_NATS_NOT_STARTED), car il n'y a pas encore de connexion. Pour lister les topics d'une application en cours d'exécution, lisez `app.routes` ou utilisez [`printEndpoints`](/fr/message/graph). Pour utiliser les instances de service d'une autre application, utilisez [`ChoMessage.from`](/fr/message/with-web).

## Accepter les livraisons qu'un broker pousse par HTTP {#accept-deliveries-a-broker-pushes-over-http}

Certains brokers appellent un point de terminaison HTTP pour chaque message. Aucun adaptateur n'est nécessaire pour eux : une route d'une application web appelle `messages.handle`, et le statut de la réponse indique le résultat au broker. Enregistrez ce fichier sous `push.ts` à côté de `app.ts`, avec `@chojs/web` installé en plus.

<<< @/examples/message/push.ts

Il s'envoie deux requêtes en mémoire et affiche leurs statuts, avec la ligne du gestionnaire entre les deux :

```text
Received 9780140268867 on books.received
204
500
```

Lancez-le avec `deno run --allow-env push.ts`, `npx tsx push.ts` ou `bun run push.ts`. Le statut qui amène un broker à livrer de nouveau relève des règles de ce broker. Pour écouter sur un port, passez `web` à `serve` comme dans [Partager un magasin entre HTTP et les messages](/fr/message/with-web#run-a-listener-and-a-consumer-together).
