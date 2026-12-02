---
description: "Exécuter un worker chō comme groupe de consommateurs Kafka : topics à créer, nouvelles tentatives dans la partition, topic de dead letter et producteur typé."
---

# Consommer les événements d'inventaire depuis Kafka

`@chojs/vendor-kafka` abonne les topics d'une application de messages chō à Apache Kafka, en tant que groupe de consommateurs unique. Il commite un offset après chaque livraison réglée, retente un enregistrement en échec dans sa partition et publie sur un topic de dead letter un enregistrement qui échoue sans cesse.

L'adaptateur fonctionne avec Apache Kafka 3.5 à 4.2. Sa bibliothèque cliente, `@platformatic/kafka`, est écrite pour Node.js 22.22, ou 24.6 et suivants. Sur Deno 2.9 et Bun 1.4, l'adaptateur est testé face à un broker, sans garantie : [Vérifier la livraison et les nouvelles tentatives Kafka](/fr/message/kafka-check#check-the-adapter-on-your-runtime) exécute ces tests sur votre runtime. [Cloudflare Workers](/fr/guide/cloudflare-workers) n'exécute aucun consommateur Kafka.

Cette page exécute le gestionnaire d'inventaire du [démarrage rapide](/fr/message/quick-start) sur un broker local. Les étapes demandent Docker, ou un broker à vous sur le port 9092.

## Partir du modèle de la CLI {#start-with-the-cli-template}

Une fois la [commande `cho`](/fr/guide/create-workspace) installée, un projet généré est le chemin le plus court vers un consommateur qui tourne. Les étapes 1 à 5 ci-dessous construisent la même chose à la main.

```sh
cho new inventory --kind message --yes
cd inventory
```

Le projet par défaut est `apps/worker`. Démarrez un broker comme à l'étape 2 et créez le topic `worker.hello`, ou donnez à `KAFKA_BROKERS` une liste d'adresses de brokers séparées par des virgules. Lancez ensuite `cho serve worker`. Une fois que le worker indique qu'il lit, publiez `{"name":"Ada"}` sur `worker.hello` : il journalise `Hello, Ada!`.

Deux valeurs par défaut du modèle comptent à la première exécution :

- Son linker n'a pas d'option `from` : le groupe commence donc à `"latest"`. Un message publié avant le premier démarrage du worker est ignoré. Publiez une fois que le worker lit.
- Son linker n'a pas de topic `deadLetter`. Un message qui échoue sans cesse arrête le consommateur après ses nouvelles tentatives, et le processus se termine. Ajoutez `deadLetter` comme dans le `worker.ts` ci-dessous avant que le worker ne rencontre des données réelles.

Pour un espace de travail existant, utilisez `cho add events --kind message --yes` et `cho serve events`. Le nom du projet détermine à la fois le groupe de consommateurs (`events`) et le topic d'exemple (`events.hello`). L'abonnement se trouve dans `app.ts`. Le point d'entrée, dans `main.ts`, crée le linker Kafka, démarre le consommateur et le ferme sur SIGINT ou SIGTERM. Cette séparation permet au test généré de livrer des messages localement, sans broker. Pour ajouter un autre abonnement, [générez un contrôleur](/fr/guide/generate) dans le projet de messages.

## 1. Installer l'adaptateur {#_1-install-the-adapter}

::: code-group

```sh [Deno]
deno add jsr:@chojs/message jsr:@chojs/vendor-kafka
```

```sh [Node.js]
npx jsr add @chojs/message @chojs/vendor-kafka
```

```sh [Bun]
bunx jsr add @chojs/message @chojs/vendor-kafka
```

:::

La bibliothèque cliente est installée avec l'adaptateur.

## 2. Démarrer un broker et créer les topics {#_2-start-a-broker-and-create-the-topics}

Démarrez un broker à un seul nœud, lié à l'interface locale.

```sh
docker run -d --rm --name cho-docs-kafka -p 127.0.0.1:9092:9092 apache/kafka:4.1.0
```

Il est prêt quand `docker logs cho-docs-kafka` contient la ligne `Kafka Server started`. L'adaptateur ne crée aucun topic. Créez le topic du gestionnaire et celui de ses dead letters, depuis un shell POSIX :

```sh
for topic in books.received books.received.failed; do
  docker exec cho-docs-kafka /opt/kafka/bin/kafka-topics.sh \
    --bootstrap-server localhost:9092 --create --if-not-exists \
    --topic "$topic" --partitions 1 --replication-factor 1
done
```

## 3. Enregistrer le worker {#_3-save-the-worker}

Enregistrez ce fichier sous le nom `worker.ts`, à côté du `app.ts` du démarrage rapide. C'est le fichier sur lequel se termine le démarrage rapide.

<<< @/examples/message/worker.ts

1. `brokers` liste les adresses auxquelles se connecter d'abord. `groupId: "inventory"` est le groupe de consommateurs : toutes les instances du worker ont le même, et Kafka répartit les partitions entre elles.
2. `from: "earliest"` fait commencer un groupe sans offset commité au premier enregistrement conservé. Un redémarrage reprend après le dernier offset commité.
3. `retries: 2` et `retryDelay: 500` gardent un enregistrement en échec dans sa partition pour deux tentatives de plus, espacées de 500 ms. `deadLetter` nomme le topic qui reçoit un enregistrement qui les a épuisées.
4. `await app.start()` se connecte et rejoint le groupe. Si aucun broker ne répond, il rejette, et le bloc `catch` ferme l'application.

::: details `app.ts`, du démarrage rapide
<<< @/examples/message/app.ts
:::

## 4. Lancer le worker {#start-the-consumer}

::: code-group

```sh [Deno]
deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
npx tsx worker.ts
```

```sh [Bun]
bun run worker.ts
```

:::

```text
Reading books.received
```

Sur Deno, la bibliothèque cliente lit un fichier à son chargement : le worker a donc besoin de `--allow-read` en plus de `--allow-net`. `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission. La connexion maintient le processus en vie jusqu'à Ctrl+C.

## 5. Publier un message de test {#_5-publish-a-test-message}

Dans un second terminal, envoyez l'arrivage du démarrage rapide avec le producteur fourni avec le broker.

```sh
printf '%s\n' '{"isbn":"9780140268867"}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

Le terminal du worker affiche la ligne que `main.ts` affichait sans broker.

```text
Received 9780140268867 on books.received
```

L'adaptateur commite ensuite l'offset de l'enregistrement. [Vérifier la livraison et les nouvelles tentatives Kafka](/fr/message/kafka-check) continue à partir d'ici : il publie un enregistrement que le gestionnaire refuse, lit sa dead letter et inspecte les offsets du groupe. Quand vous avez fini, arrêtez le worker et exécutez `docker stop cho-docs-kafka`.

## Définir les options du linker {#set-the-linker-options}

| Option | Valeur par défaut | Effet |
| --- | --- | --- |
| `brokers` | Obligatoire | Les brokers auxquels se connecter d'abord, sous la forme `host:port` |
| `groupId` | Obligatoire | Le groupe de consommateurs, le nom de l'application pour Kafka |
| `clientId` | Le `groupId` | Le nom de ce client dans les journaux des brokers |
| `from` | `"latest"` | Où le groupe commence dans un topic qu'il n'a jamais lu : `"earliest"` ou `"latest"` |
| `retries` | `3` | Combien de fois un enregistrement en échec est retenté |
| `retryDelay` | `1000` | Millisecondes avant une nouvelle tentative : un nombre, ou une fonction du numéro de la tentative, `1` pour la première |
| `deadLetter` | Aucune | Le topic des dead letters : un nom, ou une fonction du topic source |
| `concurrency` | `1` | Combien de partitions ont un enregistrement en cours de traitement en même temps |
| `onFatal` | Lève l'erreur | Appelé après que le consommateur s'est arrêté de lui-même |
| `client` | Aucune | Les options de connexion de la bibliothèque cliente : `tls`, `sasl`, `connectTimeout` et d'autres |
| `consume` | Aucune | D'autres options de consommateur de la bibliothèque cliente : `sessionTimeout`, `maxBytes`, `maxWaitTime` et d'autres |

Une option manquante ou erronée lève [`CHO_KAFKA_INVALID_OPTION`](/fr/reference/error-codes#CHO_KAFKA_INVALID_OPTION) depuis le constructeur, et une option inconnue, `CHO_CORE_UNKNOWN_OPTION`. Avec `from: "latest"`, un groupe nouveau ne lit pas les enregistrements envoyés avant son premier démarrage.

TLS et SASL se règlent dans `client`. Les tests de chō utilisent une connexion en clair : TLS, SASL et la compression ne sont donc testés sur aucun runtime.

```ts
new KafkaLinker({
  brokers: ["kafka-1:9093", "kafka-2:9093"],
  groupId: "inventory",
  retryDelay: (retry) => 500 * 2 ** retry, // 1 s, 2 s, 4 s
  deadLetter: (topic) => topic + ".failed",
  concurrency: 8,
  client: {
    tls: {},
    sasl: { mechanism: "SCRAM-SHA-512", username: "inventory", password },
  },
  consume: { sessionTimeout: 30_000 },
});
```

## Choisir la politique d'échec {#choose-the-failure-policy}

Une livraison a échoué quand son gestionnaire a levé une erreur et qu'aucun gestionnaire d'erreurs ne l'a réglée. Kafka ne peut pas refuser un enregistrement isolé : un consommateur commite une position dans une partition, et tout ce qui la précède est terminé. L'adaptateur décide donc, dans cet ordre.

1. **Il retente l'enregistrement, sur place**, `retries` fois, à `retryDelay` d'intervalle. La partition attend pendant ce temps, ce qui préserve son ordre.
2. **Ensuite, l'enregistrement est mort.** Il est publié sur le topic `deadLetter` et son offset est commité. La partition continue.
3. **Sans `deadLetter`, le consommateur s'arrête** avec [`CHO_KAFKA_NO_DEAD_LETTER`](/fr/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER). L'offset n'est pas commité : l'enregistrement est donc livré de nouveau quand l'application redémarre. Il en va de même quand la dead letter ne peut pas être envoyée : [`CHO_KAFKA_DEAD_LETTER_FAILED`](/fr/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED).

Un enregistrement que [`validate()`](/fr/message/arguments) a refusé, c'est-à-dire une livraison qui rejette avec [`CHO_MESSAGE_INVALID_MESSAGE`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE), saute l'étape 1 et meurt aussitôt. Le gestionnaire d'inventaire de cette page lève sa propre `TypeError` : il passe donc par les nouvelles tentatives.

Un gestionnaire d'erreurs règle un enregistrement avant que l'adaptateur ne voie un échec. Un [`@Catch`](/api/message#symbol-Catch) qui renvoie `true` ou une réplique de repli termine la livraison comme traitée : l'offset est commité, sans nouvelle tentative ni dead letter. [Décider si une livraison en échec est réglée](/fr/message/error-handling) en donne les règles.

Une dead letter est l'enregistrement tel qu'il était, clé, valeur et en-têtes, auquel s'ajoutent ces en-têtes : `cho-topic`, `cho-partition`, `cho-offset`, `cho-group`, `cho-attempts` et `cho-error`. Leurs noms sont exportés dans `DEAD_LETTER_HEADERS`. Le topic de dead letter ne peut pas être le topic de l'enregistrement lui-même : cela arrête `ChoMessage.create` avec `CHO_KAFKA_INVALID_DEAD_LETTER`.

## Publier avec le producteur lié {#publish-with-the-linked-producer}

Kafka n'a pas de répliques. Ce qu'un gestionnaire renvoie est abandonné, et `client.request` rejette avec [`CHO_MESSAGE_NO_REPLIES`](/fr/reference/error-codes#CHO_MESSAGE_NO_REPLIES). Un résultat dont un autre service a besoin est un enregistrement à part entière.

Pour un [événement typé](/fr/message/contracts), gardez le `KafkaLinker` dans une constante et construisez un `ChoMessageClient` sur `linker.sender`. Enregistrez ce fichier sous le nom `publish.ts`. C'est un processus qui ne fait qu'envoyer.

<<< @/examples/message/kafka-publish.ts

Lancez-le comme le worker, avec `publish.ts` à la place de `worker.ts`. Il affiche la première ligne ci-dessous, et le worker en marche la seconde.

```text
Published copy-17
```

```text
Received 9780140268867 on books.received
```

- Le `sender` existe dès que le linker est construit, et envoie une fois l'application créée. Avant cela, il rejette avec [`CHO_KAFKA_NOT_LINKED`](/fr/reference/error-codes#CHO_KAFKA_NOT_LINKED).
- Le producteur se connecte à son premier enregistrement. `app.close()` le ferme, que l'application ait été démarrée ou non : un processus qui ne fait qu'envoyer doit donc quand même appeler `close()` pour se déconnecter.
- `key: "copy-17"` est la clé Kafka. Les enregistrements d'une même clé vont à une même partition : les mises à jour d'un exemplaire restent donc dans l'ordre.

Pour publier depuis un gestionnaire du worker, donnez le client à l'application comme fournisseur : [Lire et traiter une livraison](/fr/message/handlers#publish-a-follow-up-event-from-a-handler) contient ce fichier. Le producteur de la bibliothèque cliente est aussi disponible dans `app.linked.instance.producer`. Il écrit des octets : les clés, les valeurs et les en-têtes sont des `Buffer`.

```ts
import { Buffer } from "node:buffer";

await app.linked.instance.producer.send({
  messages: [{
    topic: "books.received",
    key: Buffer.from("copy-17"),
    value: Buffer.from(JSON.stringify({ isbn: "9780140268867" })),
  }],
});
```

Un `send` résolu signale la publication. Il ne dit pas qu'un consommateur a traité l'enregistrement.

## Concevoir pour la relivraison {#design-for-redelivery}

La livraison est « au moins une fois ». Un enregistrement est traité de nouveau quand l'application s'est arrêtée avant son commit, ou quand sa partition est passée entre-temps à une autre instance. Un commit qui échoue est journalisé et le consommateur continue : l'enregistrement peut donc être livré de nouveau. Utilisez un identifiant d'événement stable pour les écritures qui doivent tolérer une seconde livraison.

Les enregistrements d'une partition sont traités un par un, dans l'ordre de la partition, quelle que soit la valeur de `concurrency`. `concurrency` est le nombre d'enregistrements de partitions différentes traités en même temps. Avec `1`, la valeur par défaut, l'application traite un enregistrement à la fois, et un enregistrement qui attend sa nouvelle tentative retient les autres. Kafka remet ensemble les enregistrements d'une partition : avec plus de `1`, l'adaptateur lit donc en avance, jusqu'à 1024 enregistrements, pour trouver la partition suivante.

## Gérer un échec fatal du consommateur {#handle-a-fatal-consumer-failure}

Le consommateur s'arrête de lui-même dans trois cas : un enregistrement mort sans topic `deadLetter`, une dead letter qui ne peut pas être envoyée, et une connexion que la bibliothèque cliente n'a pas pu rétablir. Il termine alors les enregistrements en cours, ferme ses clients et appelle `onFatal` avec l'erreur. L'erreur des deux premiers cas, et celle d'un consommateur qui ne peut plus lire ses topics, est une [`ChoError`](/api/core#symbol-ChoError) munie d'un code : `CHO_KAFKA_NO_DEAD_LETTER`, `CHO_KAFKA_DEAD_LETTER_FAILED` ou `CHO_KAFKA_CONSUME_FAILED`. Sa `cause` est l'erreur du gestionnaire ou du client.

Sans `onFatal`, l'erreur est levée comme une exception non interceptée, ce qui termine le processus, pour que ce qui exécute le worker le relance. Pour faire autre chose, donnez `onFatal` au linker de `worker.ts`.

```ts
new KafkaLinker({
  brokers: ["localhost:9092"],
  groupId: "inventory",
  onFatal: async (error) => {
    console.error("The Kafka consumer stopped:", error);
    await app.close(); // the adapter is stopped already: this ends the rest
    process.exit(1);
  },
});
```

## Inspecter la partition et l'offset courants {#inspect-the-current-partition-and-offset}

Dans un gestionnaire, `ctx.key` et `ctx.headers` sont des chaînes. Une clé ou un en-tête qui n'est pas de l'UTF-8 valide est décodé avec des caractères de remplacement, et quand un en-tête est répété, le dernier l'emporte. Les octets, et tous les en-têtes, sont dans `ctx.native`, un [`KafkaNative`](/api/vendor-kafka#symbol-KafkaNative) : l'enregistrement de la bibliothèque cliente et le numéro de la tentative.

```ts
import type { KafkaNative } from "@chojs/vendor-kafka";

@Subscribe("received")
receive(ctx: ChoMessageContext) {
  const { message, attempt } = ctx.native as KafkaNative;
  attempt; //               1 the first time, 2 on the first retry
  message.partition; //     number
  message.offset; //        bigint
  message.timestamp; //     bigint, in milliseconds
  message.key; //           the bytes of the key
  message.headerEntries; // every header, as bytes, repeated ones included
}
```

Un gestionnaire qui lit `ctx.native` ne s'exécute que sur cet adaptateur. Avec `app.handle`, il n'y a pas d'enregistrement natif.

## À savoir {#things-to-know}

- **L'adaptateur ne crée aucun topic**, pas même le topic de dead letter. Créez-les, ou laissez le broker le faire avec son paramètre `auto.create.topics.enable`.
- **Un topic garde son nom.** Le topic chō `books.received` est le topic Kafka `books.received`. Un topic de plus de 249 caractères, la limite de Kafka, arrête `ChoMessage.create` avec `CHO_KAFKA_INVALID_TOPIC`.
- **Un tombstone arrive comme une valeur vide.** Pour un enregistrement sans valeur, `ctx.value` n'a aucun octet, `ctx.text()` vaut `""` et `ctx.json()` vaut `undefined`.
- **Un seul groupe de consommateurs lit tous les topics** de l'application, et un linker sert une seule application. Passer le même `KafkaLinker` à un second `ChoMessage.create` lève `CHO_KAFKA_ALREADY_LINKED`.
- **`app.close()`** arrête la lecture, attend les enregistrements en cours, quitte le groupe et se déconnecte. Un enregistrement qui n'a pas terminé n'est pas commité, et Kafka le livre de nouveau.

Pour trouver ce que signifie un code, consultez [Diagnostiquer l'échec d'une application](/fr/reference/errors). `CHO_DEBUGLOG=cho:kafka,cho:message` trace le consommateur et chaque livraison, comme le décrit [Tracer le routage, l'injection et la livraison](/fr/reference/debugging). Le [rapport de compatibilité](/fr/reference/compatibility#note-16) distingue la prise en charge officielle de Node.js du fonctionnement testé face à un broker sur Deno et Bun.
