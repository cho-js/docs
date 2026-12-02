---
description: "Lancez un worker de messages chō sur Core NATS, publiez un événement, demandez une réplique avec un client typé et adaptez un échec pour le demandeur."
---

# Demander une réplique à un service via NATS

Utilisez `@chojs/vendor-nats` lorsqu'un appelant a besoin d'une réponse d'un service de messages en cours d'exécution. Chaque topic complet de chō devient un sujet NATS du même nom. Si plusieurs instances s'abonnent dans le même groupe de file, NATS en choisit une pour traiter chaque message.

Cette page exécute dans un seul worker le gestionnaire d'inventaire du [démarrage rapide](/fr/message/quick-start) et la recherche d'étagère de [Partager un contrat de message entre services](/fr/message/contracts). Elle publie ensuite un arrivage vers le worker et lui demande une étagère. Les étapes nécessitent Docker, ou votre propre serveur NATS sur le port 4222.

## 1. Installer l'adaptateur et un transport {#_1-install-the-adapter-and-a-transport}

L'adaptateur n'importe aucun transport. L'application lui donne une connexion, créée par le paquet de transport de son runtime : `@nats-io/transport-deno` sur Deno, et `@nats-io/transport-node` sur Node.js et sur Bun.

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-nats jsr:@nats-io/transport-deno
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-nats
npm install @nats-io/transport-node
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-nats
bun add @nats-io/transport-node
```

:::

## 2. Démarrer un serveur NATS {#_2-start-a-nats-server}

Lancez un serveur dans son propre terminal et laissez-le tourner. Cette commande le lie à l'interface locale. Il est prêt lorsque son journal affiche `Server is ready`.

```sh
docker run --rm -p 127.0.0.1:4222:4222 nats:2
```

Core NATS n'a ni flux ni topic à créer avant le démarrage du worker.

## 3. Enregistrer le worker {#_3-save-the-worker}

Le transport est la seule ligne qui diffère entre les runtimes. Enregistrez-la sous `transport.ts` : tous les autres fichiers de cette page importent `connect` depuis ce fichier.

::: code-group

<<< @/examples/message/transport.deno.ts [Deno]

<<< @/examples/message/transport.ts [Node.js]

<<< @/examples/message/transport.ts [Bun]

:::

Enregistrez le worker sous `worker.ts`. Si le projet contient le `worker.ts` du démarrage rapide, qui utilise Kafka, ce fichier le remplace.

<<< @/examples/message/nats-worker.ts

1. `Worker` importe les deux modules fonctionnels, l'application a donc deux topics : `books.received`, un événement, et `books.locate`, une requête avec une réplique.
2. `connect` est une fonction que l'adaptateur appelle une fois, lors de `start()`. Les serveurs, les identifiants, TLS et la politique de reconnexion sont des options du `connect` du transport.
3. `queue: "library"` est le groupe de file. Donnez le même nom à chaque instance de ce worker et NATS remet chaque message à l'une d'elles.
4. `await app.start()` se connecte et se résout lorsque le serveur a les abonnements. Si le serveur est injoignable, l'appel rejette avec l'erreur du transport, et le bloc `catch` ferme l'application.

::: details Les trois fichiers que `worker.ts` importe
`app.ts`, du démarrage rapide :

<<< @/examples/message/app.ts

`contracts.ts` et `shelves.ts`, de la page sur les contrats :

<<< @/examples/message/contracts.ts

<<< @/examples/message/shelves.ts
:::

## 4. Lancer le worker {#_4-run-the-worker}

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

La connexion maintient le processus en vie jusqu'à Ctrl+C. Sur Deno, `--allow-net` autorise la connexion, et `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission.

## 5. Publier un message de test {#_5-publish-a-test-message}

Enregistrez ce fichier sous `publish.ts`. C'est un simple client NATS, sans chō, comme le serait un éditeur écrit dans un autre langage.

<<< @/examples/message/nats-publish.ts

Lancez-le dans un second terminal.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env publish.ts
```

```sh [Node.js]
npx tsx publish.ts
```

```sh [Bun]
bun run publish.ts
```

:::

L'éditeur affiche la première ligne ci-dessous, et le terminal du worker la seconde.

```text
Published {"isbn":"9780140268867"}
```

```text
Received 9780140268867 on books.received
```

Si l'outil en ligne de commande `nats` est installé, `nats pub books.received '{"isbn":"9780140268867"}'` publie le même message.

Publiez maintenant un arrivage que le gestionnaire refuse : ajoutez `'{"isbn":17}'` à la commande, comme dans `npx tsx publish.ts '{"isbn":17}'`. L'éditeur affiche sa ligne et le worker n'affiche rien. Le gestionnaire a levé une exception, personne n'a demandé de réplique, et Core NATS n'a rien à livrer de nouveau : le message est perdu. Démarrez le worker avec `CHO_DEBUGLOG=cho:nats` pour voir un tel échec dans son journal. Pour des événements qui ne doivent pas être perdus, poursuivez avec [Livrer les événements d'inventaire avec NATS JetStream](/fr/message/jetstream).

## 6. Demander une réplique {#_6-ask-for-a-reply}

Enregistrez ce fichier sous `client.ts`. C'est une seconde application, sans gestionnaire propre, qui possède une connexion et envoie par `linker.sender`.

<<< @/examples/message/nats-client.ts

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

Le gestionnaire de `shelves.ts` a renvoyé `"B2"` pour la première requête et levé `new ReplyError(404, "Unknown copy")` pour la seconde. L'adaptateur a envoyé ce code et cette description, et le client a rejeté avec la même `ReplyError`. [Partager un contrat de message entre services](/fr/message/contracts#send-through-a-broker) énumère tout ce qu'un demandeur peut encore observer.

### Essayez : personne ne répond {#try-it-nobody-answers}

Arrêtez le worker avec Ctrl+C et relancez `client.ts`.

```text
copy-17 CHO_MESSAGE_NO_RESPONDERS
copy-99 CHO_MESSAGE_NO_RESPONDERS
```

NATS indique aussitôt au demandeur qu'aucun abonnement n'écoute le sujet, et l'émetteur rejette avec [`CHO_MESSAGE_NO_RESPONDERS`](/fr/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS). Lorsqu'un abonné existe et ne répond pas à temps, le code est [`CHO_MESSAGE_REQUEST_TIMEOUT`](/fr/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT). Une requête attend 1000 ms, sauf si la requête ou le client définit `timeout`. Redémarrez le worker pour la suite de la page.

## Choisir entre une requête et un événement {#choose-between-a-request-and-an-event}

Un gestionnaire ne sait pas si son appelant attend. Le même gestionnaire sert `publish` et `request`.

| Résultat de l'abonnement | Le message demande une réplique | Le message n'en demande pas |
| --- | --- | --- |
| Renvoie une valeur | Le demandeur reçoit la charge utile encodée et les éventuels [en-têtes de réplique](/fr/message/replies#attach-headers-to-a-reply) | L'adaptateur abandonne la valeur. Le journal `cho:nats` le signale une fois pour ce gestionnaire |
| Ne renvoie rien | Le demandeur reçoit une réplique vide, il n'attend donc pas son délai d'expiration | Le traitement se termine |
| Échoue après la gestion d'erreurs de chō | Le demandeur reçoit une réplique d'erreur | L'événement est perdu. L'échec figure dans le journal `cho:nats` |

Core NATS livre au plus une fois. Un message publié alors qu'aucune instance n'écoute, ou pendant que la connexion est perdue, n'est pas reçu. Utilisez une requête lorsque l'appelant a besoin de connaître le résultat.

## Configurer le linker {#configure-the-linker}

| Option | Valeur par défaut | Ce qu'elle contrôle |
| --- | --- | --- |
| `connect` | Obligatoire | Une fonction qui ouvre la connexion lors de `start()`. Le linker possède cette connexion et la ferme à la fermeture de l'application |
| `queue` | Obligatoire | Le groupe de file. Donnez le même nom aux instances d'un service pour répartir le travail |
| `concurrency` | `1` | Gestionnaires en cours **pour un topic**. `1` conserve l'ordre au sein d'un topic. Les topics ne s'attendent pas entre eux |
| `errorReply` | `500 Internal Error` | Ce qui est dit à un demandeur pour une erreur qui n'est pas une `ReplyError` : `(error, message) => ({ code, description, value? })` |
| `onFatal` | Lève l'erreur | Appelée après que l'adaptateur s'est arrêté de lui-même |
| `jetstream` | Aucune | Les flux de l'application. [Livrer les événements d'inventaire avec NATS JetStream](/fr/message/jetstream) décrit ses options |

Une option manquante ou erronée lève [`CHO_NATS_INVALID_OPTION`](/fr/reference/error-codes#CHO_NATS_INVALID_OPTION) depuis le constructeur, et une option inconnue `CHO_CORE_UNKNOWN_OPTION`. Un `connect` qui renvoie autre chose qu'une connexion NATS fait rejeter `start()` avec `CHO_NATS_INVALID_CONNECTION`.

`@nats-io/nats-core` fournit aussi `wsconnect`, qui se connecte par WebSockets sur n'importe quel runtime. L'adaptateur accepte sa connexion, mais les tests de chō ne la couvrent pas.

## Adapter un échec pour l'appelant {#map-a-failure-for-the-caller}

Une requête qui a échoué reçoit une réplique d'erreur : une charge utile vide et les deux en-têtes avec lesquels un service NATS répond, `Nats-Service-Error-Code` et `Nats-Service-Error`. Leur contenu dépend de l'erreur.

| La livraison a échoué avec | Code | Description |
| --- | --- | --- |
| Une [`ReplyError`](/api/message#symbol-ReplyError) levée par le gestionnaire | Son `code` | Sa `description` |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE), une requête que `validate()` a refusée | `400` | `Bad Request` |
| Toute autre erreur | `500` | `Internal Error` |

Le message de l'erreur d'origine est journalisé et jamais envoyé, car il peut révéler à un demandeur ce qu'il ne doit pas savoir. La règle pour un gestionnaire se trouve dans [Renvoyer une réplique depuis un abonnement](/fr/message/replies#tell-the-requester-what-failed) : levez `ReplyError` là où le gestionnaire sait quoi dire. `errorReply` sert à toutes les autres erreurs. Elle n'est pas consultée pour une `ReplyError`. Elle reçoit l'erreur et le message NATS, et renvoie un code, une description et une charge utile facultative. Lorsqu'elle ne renvoie rien, la valeur par défaut du tableau est envoyée.

```ts
class IndexOffline extends Error {}

new NatsLinker({
  connect: () => connect({ servers: "127.0.0.1:4222" }),
  queue: "library",
  errorReply: (error) =>
    error instanceof IndexOffline
      ? { code: 503, description: "Shelf index offline" }
      : undefined, // the default answer
});
```

Un [`@Catch`](/api/message#symbol-Catch) qui renvoie une valeur n'est pas une réplique d'erreur. Sa valeur est envoyée comme une réplique ordinaire, réussie, sans en-têtes d'erreur. Une réplique qui ne peut pas être envoyée, par exemple parce qu'elle dépasse la taille que le serveur accepte ou qu'elle porte un en-tête que NATS refuse, est journalisée sous `CHO_NATS_REPLY_FAILED`, et le demandeur reçoit une réplique d'erreur à sa place.

## Utiliser la connexion directement {#use-the-connection-directly}

Un demandeur n'a pas besoin de chō. N'importe quel client NATS peut interroger le worker, et il lit l'erreur dans les deux en-têtes, dont `@chojs/vendor-nats` exporte les noms sous `ERROR_HEADERS`. Enregistrez ce fichier sous `request.ts` et lancez-le avec la commande de `publish.ts`, en y mettant le nouveau nom de fichier.

<<< @/examples/message/nats-request.ts

```text
copy-17 B2
copy-99 404 Unknown copy
```

La requête transporte `"copy-17"` en JSON, avec les guillemets, parce que l'abonné est déclaré avec un contrat. Avec l'outil `nats`, la même requête s'écrit `nats request books.locate '"copy-17"'`. Lisez l'en-tête d'erreur avant de décoder la charge utile : celle d'une réplique d'erreur est vide.

Dans une application chō, la même connexion est `app.linked.instance` une fois que `start()` s'est résolu. Elle a le type de ce que renvoie votre `connect`.

```ts
await app.start();
const nc = app.linked.instance;

nc.publish("books.received", JSON.stringify({ isbn: "9780140268867" }));
const reply = await nc.request("books.locate", JSON.stringify("copy-17"));
```

Lire `app.linked.instance` avant que `start()` se soit résolu lève [`CHO_NATS_NOT_STARTED`](/fr/reference/error-codes#CHO_NATS_NOT_STARTED). `linker.sender` rejette avec le même code lorsqu'il est utilisé avant l'appel de `start()`.

## Lire le message NATS natif {#read-the-native-nats-message}

Dans un gestionnaire, `ctx.headers` contient la première valeur de chaque en-tête et `ctx.key` vaut `undefined`, car NATS n'a pas de clé. Une clé donnée à `client.publish` n'est pas envoyée. Pour les en-têtes répétés ou l'adresse de réplique, lisez le message de la bibliothèque cliente dans `ctx.native`.

```ts
import type { NatsNative } from "@chojs/vendor-nats";

@Subscribe("audited")
audited(ctx: ChoMessageContext) {
  const { message } = ctx.native as NatsNative;
  message.subject; //                   "books.audited"
  message.reply; //                     where a reply goes, when one was asked
  message.headers?.values("Branch"); // every value of a repeated header
}
```

Un gestionnaire qui lit `ctx.native` ne fonctionne que sur cet adaptateur. Avec `app.handle`, il n'y a pas de message natif.

## Gérer une connexion fermée ou un abonnement refusé {#handle-a-closed-connection-or-a-refused-subscription}

L'adaptateur s'arrête de lui-même dans deux cas. La connexion s'est fermée et le client ne se reconnecte pas : `CHO_NATS_CONNECTION_CLOSED`. Ou un abonnement a échoué, comme celui que le serveur refuse : `CHO_NATS_SUBSCRIPTION_FAILED`. Il termine alors les messages en cours, ferme ce qui est encore ouvert et appelle `onFatal` avec l'erreur, dont la `cause` est l'erreur du client.

Sans `onFatal`, l'erreur est levée comme une exception non interceptée, ce qui met fin au processus, afin que ce qui exécute le worker le redémarre. Pour faire autre chose, donnez `onFatal` au linker de `worker.ts`.

```ts
new NatsLinker({
  connect: () =>
    connect({ servers: "127.0.0.1:4222", maxReconnectAttempts: -1 }),
  queue: "library",
  onFatal: async (error) => {
    console.error("The NATS adapter stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

nats.js se reconnecte de lui-même, 10 fois par défaut, à 2 secondes d'intervalle. Avec `maxReconnectAttempts: -1`, il n'abandonne jamais. Ce qui est publié pendant que la connexion est perdue n'est pas reçu.

## À savoir {#things-to-know}

- **Le gestionnaire ne répond pas à une requête envoyée vers un sujet d'un flux.** Avec l'option `jetstream`, une requête envoyée vers un sujet qu'un flux capture se résout avec l'accusé de stockage de JetStream, tel que `{"stream":"INVENTORY","seq":7}`. L'émetteur ne la refuse pas. Gardez hors des flux les topics que vous interrogez, et utilisez `publish` pour les autres.
- **Un linker sert une seule application.** Passer le même `NatsLinker` à un second `ChoMessage.create` lève `CHO_NATS_ALREADY_LINKED`.
- **Un gestionnaire lent accumule en mémoire.** NATS envoie les messages aussi vite qu'ils sont publiés, et le client garde ceux qui attendent dans la mémoire du worker. Un gestionnaire qui reste plus lent que ses éditeurs a besoin d'un [flux](/fr/message/jetstream), qui les conserve sur le serveur.
- **La fermeture répond à ce qui a été reçu.** `app.close()` dit au serveur de ne plus rien envoyer, traite chaque message déjà reçu et y répond, puis ferme la connexion. Une requête envoyée ensuite va à une autre instance du groupe de file, ou échoue aussitôt faute de répondant.
- **Un message sans charge utile** parvient à son gestionnaire avec une valeur vide : `ctx.text()` vaut `""` et `ctx.json()` vaut `undefined`.

Pour savoir ce que signifie un code, consultez [Diagnostiquer l'échec d'une application](/fr/reference/errors). `CHO_DEBUGLOG=cho:nats,cho:message` trace les abonnements et les livraisons, comme le décrit [Tracer le routage, l'injection et la livraison](/fr/reference/debugging).
