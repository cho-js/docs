---
description: "Abonnez une méthode à un topic avec @chojs/message, livrez un message en mémoire sur Deno, Node.js ou Bun, puis donnez un broker à la même application."
---

# Recevoir un message d'inventaire

Livrez un avis d'arrivage à un gestionnaire, inspectez sa charge utile JSON et fermez l'application. Les trois premières étapes s'exécutent dans un seul processus, sans broker. La dernière donne un broker à la même application. Commencez dans un répertoire de projet : [Mettre en place un projet chō](/fr/guide/getting-started) en crée un pour chaque runtime. Le seul paquet dont ce tutoriel a besoin est `@chojs/message` :

::: code-group

```sh [Deno]
deno add jsr:@chojs/message
```

```sh [Node.js]
npx jsr add @chojs/message
```

```sh [Bun]
bunx jsr add @chojs/message
```

:::

Sur Node.js, le projet doit aussi être un module ES (`"type": "module"` dans `package.json`) et avoir `tsx` installé, comme le fait la page de mise en place : les points d'entrée ci-dessous utilisent `await` au niveau supérieur, et `tsx` exécute les décorateurs TypeScript.

## 1. S'abonner à un topic {#_1-subscribe-to-a-topic}

Enregistrez ce qui suit sous `app.ts`. Les segments de topic des décorateurs se combinent pour former le topic littéral `books.received`. Le gestionnaire vérifie les données entrantes avant de les utiliser.

<<< @/examples/message/app.ts

1. `@Controller({ topic: "books" })` et `@Subscribe("received")` se joignent pour former `books.received`. La méthode peut être renommée sans changer cette adresse publique.
2. `ctx.json<unknown>()` décode le corps. La vérification de type le restreint à un objet doté d'un ISBN de type chaîne avant que le gestionnaire ne le journalise. Une exception levée fait échouer cette livraison.
3. `@Module({ controllers: [Inventory] })` rend l'abonnement découvrable. L'appel de la fabrique exportée construit sa table de routes.

## 2. Livrer un message {#_2-deliver-a-message}

Enregistrez le point d'entrée sous `main.ts`, à côté de `app.ts`. Le topic sélectionne le gestionnaire.

<<< @/examples/message/main.ts

`value` transporte l'arrivage sous forme de texte JSON. Une livraison peut aussi avoir une `key` et des `headers` : ce gestionnaire ne lit ni l'une ni les autres. `await app.handle(...)` attend que le gestionnaire ait terminé. Le bloc `finally` libère l'application même lorsque la livraison rejette.

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

Chacune affiche :

```text
Received 9780140268867 on books.received
```

Sur Deno, `--allow-env` est nécessaire parce que chō lit les variables `CHO_DEBUG` et `CHO_DEBUGLOG` lorsqu'il crée l'application ; sans ce flag, Deno s'arrête et demande la permission. La promesse renvoyée par `handle` se résout à `undefined` parce que cet abonnement ne renvoie rien. Pour répondre à une recherche, [renvoyez une réplique depuis l'abonnement](/fr/message/replies).

## 3. Essayez : deux échecs {#_3-try-it-two-failures}

Chacune des modifications ci-dessous fait rejeter `handle`. `main.ts` n'intercepte pas l'erreur : le runtime l'affiche donc avec une trace de pile et le processus se termine avec un statut non nul. Le bloc `finally` a déjà libéré l'application à ce moment-là.

| Modification dans `main.ts` | L'exécution se termine par |
| --- | --- |
| La valeur devient `'{"isbn":17}'` | `TypeError: Expected a string isbn`, levée par le gestionnaire |
| Le topic devient `"books.missing"` | `ChoError: ChoMessage.handle(): no handler for the topic "books.missing"`. Son code est [`CHO_MESSAGE_UNKNOWN_TOPIC`](/fr/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC), et aucun gestionnaire ne s'est exécuté |

Un appelant qui attend `handle` sait donc si une livraison a été traitée. Un adaptateur de broker utilise la même réponse pour acquitter le message ou pour appliquer sa politique d'échec. Rétablissez l'arrivage valide avant l'étape suivante.

## 4. Connecter un broker {#_4-connect-a-broker}

`main.ts` livre à la main. Un worker confie ce travail à un linker, l'objet d'un adaptateur de broker qui abonne les topics de l'application. Enregistrez ce fichier sous `worker.ts`, à côté de `app.ts`. Il utilise l'adaptateur Kafka.

<<< @/examples/message/worker.ts

1. `Library` est le module de `app.ts`, inchangé. L'option `linker` est la seule chose que le broker ajoute à `ChoMessage.create`, et la création ne se connecte toujours à rien.
2. `await app.start()` se connecte et s'abonne à `books.received`. Si le broker est injoignable, l'appel rejette, et le bloc `catch` ferme l'application avant que l'erreur ne mette fin au processus.
3. La connexion maintient le processus en vie. `SIGINT` (Ctrl+C) et `SIGTERM` appellent `app.close()`, qui arrête la réception, attend les livraisons en cours et se déconnecte.

Ce fichier a besoin du paquet de l'adaptateur et d'un broker en cours d'exécution. [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka) installe `@chojs/vendor-kafka`, démarre un broker, crée les deux topics, lance ce `worker.ts` et publie l'arrivage de l'étape 2. Le worker affiche alors le même `Received 9780140268867 on books.received`.

Les autres brokers changent les lignes du `linker` et rien dans `app.ts` :

| Mon besoin | À suivre |
| --- | --- |
| Choisir entre les brokers | [Comparer la prise en charge de la livraison et des répliques](/fr/message/transports) |
| Un appelant qui attend une réponse | [Demander une réplique à un service via NATS](/fr/message/nats) |
| Des événements conservés pendant que le worker est hors ligne, sur NATS | [Livrer les événements d'inventaire avec NATS JetStream](/fr/message/jetstream) |
| Un groupe de consommateurs avec nouvelles tentatives et dead letters | [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka) |

Sur [Cloudflare Workers](/fr/guide/cloudflare-workers), aucun adaptateur ne s'exécute : livrez avec `app.handle`. Pour valider chaque arrivage avant l'exécution du gestionnaire, poursuivez avec [Lire et valider les arguments d'un message](/fr/message/arguments). Pour vérifier le gestionnaire dans un test, consultez [Tester un abonnement sans broker](/fr/message/testing).
