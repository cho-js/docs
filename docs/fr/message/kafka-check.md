---
description: "Vérifier sur un broker Kafka local ce que l'adaptateur chō fait d'un enregistrement en échec, lire sa dead letter et inspecter les offsets commités du groupe."
---

# Vérifier la livraison et les nouvelles tentatives Kafka

Utilisez un broker local pour vérifier ce qu'un test d'abonnement en mémoire ne peut pas couvrir : les nouvelles tentatives, la dead letter et les offsets commités. Ce pas-à-pas fait suite à [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka). Il envoie un enregistrement que le gestionnaire accepte et un autre qu'il refuse, puis inspecte ce que l'adaptateur a commité.

## 1. Partir de la page Kafka {#_1-start-from-the-kafka-page}

Faites les étapes 1 à 4 de la page Kafka. Elles laissent trois choses en marche ou en place :

- le broker `cho-docs-kafka` sur `127.0.0.1:9092`, dont le journal contient la ligne `Kafka Server started` ;
- les topics `books.received` et `books.received.failed`, chacun avec une seule partition, pour que les offsets ci-dessous soient faciles à suivre ;
- `worker.ts`, lancé avec le groupe `inventory`, `retries: 2` et `deadLetter: (topic) => topic + ".failed"`, après qu'il a affiché `Reading books.received`.

Les nombres de cette page sont ceux d'un topic neuf. Si vous avez publié à l'étape 5 de la page Kafka, chaque offset ci-dessous est augmenté du nombre d'enregistrements déjà envoyés.

## 2. Publier un arrivage valide et un arrivage invalide {#_2-publish-a-valid-and-an-invalid-shipment}

```sh
printf '%s\n' '{"isbn":"9780140268867"}' '{"isbn":17}' | \
  docker exec -i cho-docs-kafka /opt/kafka/bin/kafka-console-producer.sh \
    --bootstrap-server localhost:9092 --topic books.received
```

Le worker affiche une ligne, pour le premier enregistrement.

```text
Received 9780140268867 on books.received
```

Le second enregistrement échoue au contrôle du gestionnaire. Avec `retries: 2`, il a droit à une première tentative et à deux nouvelles, espacées de 500 ms, et n'affiche rien. L'adaptateur le publie ensuite sur `books.received.failed`. Lisez cette dead letter :

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-console-consumer.sh \
  --bootstrap-server localhost:9092 --topic books.received.failed \
  --from-beginning --max-messages 1 --property print.headers=true
```

Attendez-vous à la charge utile d'origine `{"isbn":17}` et aux en-têtes de diagnostic, dont `cho-topic:books.received`, `cho-group:inventory`, `cho-attempts:3` et `cho-error:Expected a string isbn`. L'adaptateur commite l'enregistrement source une fois la dead letter publiée.

## 3. Inspecter la progression du groupe {#_3-inspect-the-group-s-progress}

```sh
docker exec cho-docs-kafka /opt/kafka/bin/kafka-consumer-groups.sh \
  --bootstrap-server localhost:9092 --describe --group inventory
```

Pour un topic neuf qui contient ces deux enregistrements, attendez que `CURRENT-OFFSET` atteigne `2` et `LAG` `0`. Arrêtez le worker avec Ctrl+C, puis relancez-le avec le même groupe. Il affiche `Reading books.received` et aucune ligne `Received` : les deux enregistrements ont des offsets commités, et `from: "earliest"` ne s'applique qu'à un groupe qui n'en a aucun. Un nouvel enregistrement valide est traité dès qu'il arrive.

Un offset qui avance vous dit qu'un enregistrement a été réglé, comme traité ou comme dead letter. Il ne peut pas vous dire si l'écriture du gestionnaire a réussi. Vérifiez l'effet de bord, ou le topic de dead letter, en plus de la position commitée.

## 4. Quand la dead letter n'arrive pas {#_4-when-the-dead-letter-does-not-arrive}

Si le consommateur de dead letter attend sans rien afficher, vérifiez ces points dans l'ordre :

- L'adresse `brokers` du worker et son `groupId`.
- Un gestionnaire d'erreurs. Un [`@Catch`](/api/message#symbol-Catch) ou un `onError` qui règle l'erreur avec `true` ou une réplique de repli contourne les nouvelles tentatives et la dead letter : l'enregistrement est commité comme traité.
- Le terminal du worker. Sans option `deadLetter`, ou quand la dead letter ne peut pas être envoyée, le consommateur s'arrête avec [`CHO_KAFKA_NO_DEAD_LETTER`](/fr/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER) ou [`CHO_KAFKA_DEAD_LETTER_FAILED`](/fr/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED), et le processus se termine avec cette erreur.

Pour voir chaque tentative, lancez le worker avec le journal de débogage activé. [Tracer le routage, l'injection et la livraison](/fr/reference/debugging) donne la variable.

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:message,cho:kafka deno run --allow-read --allow-net --allow-env worker.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:message,cho:kafka npx tsx worker.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:message,cho:kafka bun run worker.ts
```

:::

Arrêtez le worker et exécutez `docker stop cho-docs-kafka` pour supprimer le broker local et ses données.

## Vérifier l'adaptateur sur votre runtime {#check-the-adapter-on-your-runtime}

Cette section est facultative et demande le dépôt de chō, car les tests de l'adaptateur ne font pas partie du paquet publié. Ils couvrent les offsets commités, les nouvelles tentatives, l'ordre d'une partition et le rééquilibrage d'un groupe, face à un vrai broker. La CI de chō les exécute sur Node.js. Exécutez-les vous-même avant de compter sur l'adaptateur sur Deno ou Bun, ou après une mise à niveau de la bibliothèque cliente.

```sh
git clone https://github.com/cho-js/cho.git
cd cho
deno install
tools/brokers.sh start kafka
```

`tools/brokers.sh` a besoin de Docker et du port 9092 libre. Il démarre un broker nommé `cho-kafka` et attend qu'il soit prêt. Définir `KAFKA_BROKERS` active les tests avec broker. La commande Node.js a besoin de `tsx` dans le path.

::: code-group

```sh [Deno]
KAFKA_BROKERS=localhost:9092 deno test --allow-all vendor/kafka/kafka_test.ts
```

```sh [Node.js]
KAFKA_BROKERS=localhost:9092 npx tsx --test vendor/kafka/kafka_test.ts
```

```sh [Bun]
KAFKA_BROKERS=localhost:9092 bun test --timeout 120000 vendor/kafka/kafka_test.ts
```

:::

Exécutez `tools/brokers.sh stop` pour supprimer le broker de test. Les tests qui n'ont pas besoin de broker, ainsi que les tests NATS et JetStream face à un vrai serveur, s'exécutent en CI sur Node.js, Deno et Bun. Cloudflare Workers a son propre [job de test workerd](/fr/guide/cloudflare-workers#what-runs-in-workerd).
