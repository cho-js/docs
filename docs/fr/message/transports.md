---
description: "Choisissez entre livraison locale, Core NATS, NATS JetStream et Kafka selon les répliques, le stockage, les tentatives, l'ordre et le point de départ."
---

# Comparer la prise en charge de la livraison et des répliques

Choisissez un transport selon deux exigences : un appelant a-t-il besoin d'une réplique, et un consommateur doit-il recevoir les événements publiés pendant qu'il était hors ligne. Une recherche d'étagère a besoin de requête/réplique. Un journal des arrivages peut exiger un stockage durable et la relivraison. Les mots des tableaux sont définis dans [Termes utilisés dans cette section](/fr/message/#terms-used-in-this-section).

## Choisir un mode de livraison {#choose-a-delivery-mode}

| Mode | Qui reçoit l'entrée ? | Que peut attendre l'appelant ? | Après une panne du consommateur |
| --- | --- | --- | --- |
| [Livraison locale](/fr/message/quick-start) | Le gestionnaire correspondant de cette application | `handle` renvoie les octets de la réplique ou `undefined`. Une requête typée locale renvoie la réplique décodée | Ni stockage ni relecture |
| [Core NATS](/fr/message/nats) | Un abonné actif dans chaque groupe de file correspondant | Une requête reçoit une réplique ou une erreur de service. Une publication envoie un événement à sens unique | Au plus une fois. Un groupe qui était hors ligne manque l'événement |
| [NATS JetStream](/fr/message/jetstream) | Les réplicas partagent un consommateur durable pour chaque route correspondante | Un éditeur JetStream peut attendre l'accusé de stockage. Le consommateur traite un événement | Au moins une fois. Un consommateur durable reprend à sa position enregistrée |
| [Kafka](/fr/message/kafka) | Le membre du groupe qui possède actuellement la partition de l'enregistrement | La publication vers Kafka. L'émetteur Kafka de chō prend en charge les événements à sens unique | Au moins une fois. Le groupe reprend aux offsets validés, dans la limite du journal conservé |

Les deux modes NATS utilisent `NatsLinker`. Au démarrage, il compare chaque route aux sujets des flux configurés. Un topic hors de ces flux utilise un abonnement Core NATS.

::: warning N'envoyez pas de requête vers un sujet qu'un flux capture
Gardez les topics de recherche hors des sujets d'un flux. À une requête envoyée vers un sujet capturé, c'est JetStream qui répond, avec son **accusé de stockage**, tel que `{"stream":"INVENTORY","seq":7}`, et non le gestionnaire. L'émetteur ne refuse pas la requête. Utilisez `publish` pour ces topics.
:::

## Où commence un nouveau consommateur {#where-a-new-consumer-starts}

Les deux transports durables diffèrent au premier démarrage, et cette différence détermine si les messages publiés avant ce démarrage sont traités.

| Transport | Un groupe ou un consommateur qui n'a jamais lu le topic | Un redémarrage |
| --- | --- | --- |
| Kafka | Avec `from: "latest"`, la valeur par défaut, il ignore tous les enregistrements publiés avant sa première arrivée. Avec `from: "earliest"`, il lit le journal conservé depuis son début | Reprend après le dernier offset validé. `from` ne s'applique plus |
| JetStream | Lit le flux entier depuis son premier message, y compris ce qui a été publié avant l'existence de la route. C'est le comportement par défaut de JetStream | Reprend à la position que le serveur conserve pour le consommateur durable |
| Core NATS | Reçoit ce qui est publié pendant qu'il est abonné | De même. Rien n'est conservé |

Sur Kafka, un nouveau `groupId` est un nouveau groupe. Sur JetStream, le consommateur durable est nommé d'après l'option `queue` et le topic : changer `queue`, ou ajouter une route à un flux qui a un historique, fait donc traiter d'abord cet historique.

## Comparer les fonctionnalités des gestionnaires {#compare-handler-features}

| Capacité | Local | Core NATS | JetStream | Kafka |
| --- | --- | --- | --- | --- |
| Arguments, middlewares, validation, contrats | Oui | Oui | Oui | Oui |
| Répliques du gestionnaire et en-têtes de réplique | `handle` expose les deux | Oui | Ignorées | Ignorées |
| Clé et en-têtes dans le contexte | Tels que fournis | Pas de clé, première valeur d'en-tête | Pas de clé, première valeur d'en-tête | Clé UTF-8 et dernière valeur d'en-tête |
| Travail en parallèle | L'appelant contrôle les appels simultanés | Par topic | Par route durable, y compris les messages en attente d'une nouvelle tentative | Entre les partitions, séquentiel au sein de chacune |
| Échec ordinaire non géré | La promesse rejette | Erreur de service pour une requête. Un événement en échec est perdu | Relivraison après un délai | Nouvelle tentative dans la même partition |
| Tentatives épuisées | Une seule tentative | Une seule tentative | Publie une dead letter si elle est configurée, puis met fin à la livraison. Si la publication de la dead letter échoue, la livraison reste éligible à une autre tentative | Publie une dead letter puis valide l'offset. Une destination manquante ou une publication de dead letter en échec arrête le consommateur |
| Détails natifs de la livraison | Aucun avec `app.handle` | Le message NATS, y compris l'adresse de réplique | Le message du flux et la tentative | La partition, l'offset, l'enregistrement d'origine et la tentative |

La concurrence par défaut est de un par topic pour Core NATS, de un par route pour JetStream et d'une partition à la fois pour Kafka. Kafka et JetStream sautent les nouvelles tentatives ordinaires pour une [`CHO_MESSAGE_INVALID_MESSAGE`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) non gérée. Une simple exception du code de l'application suit la politique d'échec ordinaire. [Lire et valider les arguments d'un message](/fr/message/arguments) décrit la validation, et [Décider si une livraison en échec est réglée](/fr/message/error-handling) les règles d'échec.

## Comparer les appels du producteur {#compare-the-producer-calls}

Un client typé envoie le message d'un [contrat](/fr/message/contracts). Le contrat et les appels sont les mêmes sur tous les transports ; seul change l'émetteur sur lequel le client est construit. Le plus petit s'exécute dans le même processus, avec `LocateCopy` du `contracts.ts` de la page sur les contrats et `app`, une application créée qui s'y abonne.

```ts
import { ChoMessageClient, localSender } from "@chojs/message";
import { LocateCopy } from "./contracts.ts";

const client = new ChoMessageClient(localSender(app));
const shelf = await client.request(LocateCopy, "copy-17");
```

`localSender(app)` implémente l'interface d'envoi en appelant la méthode `handle` de l'application. `request` encode l'identifiant d'exemplaire en JSON et décode la réplique à l'aide du contrat. La livraison locale attend directement le gestionnaire et n'a pas d'échéance de transport. [Partager un contrat de message entre services](/fr/message/contracts#try-both-outcomes-in-memory) contient le fichier complet.

| Transport | L'émetteur devient utilisable | Quoi appeler | Fichier complet |
| --- | --- | --- | --- |
| Core NATS | Après `await app.start()`. Avant, il rejette avec `CHO_NATS_NOT_STARTED` | Utilisez `new ChoMessageClient(linker.sender)` et appelez `request(LocateCopy, "copy-17", { timeout: 2000 })`. Le délai est en millisecondes. Utilisez `publish` pour un événement à sens unique | [`client.ts`](/fr/message/contracts#send-through-a-broker) |
| JetStream | Après `await app.start()`, puisque c'est le même émetteur NATS | L'émetteur NATS publie sur la connexion et ne signale aucun stockage. Pour une preuve de stockage, utilisez `await jetstream(nc).publish(topic, bytes)` et lisez le flux et la séquence de l'accusé | [`publish.ts`](/fr/message/jetstream#publish-with-a-storage-acknowledgment) |
| Kafka | Après `await ChoMessage.create(Root, { linker })`. Avant, il rejette avec `CHO_KAFKA_NOT_LINKED` | Utilisez `client.publish(contract, value, { key })`. Le producteur se connecte au premier envoi. Une requête rejette avec `CHO_MESSAGE_NO_REPLIES` | [`publish.ts`](/fr/message/kafka#publish-with-the-linked-producer) |

Choisissez la livraison locale pour éprouver le routage et les gestionnaires sur n'importe quel runtime pris en charge. Pour un consommateur NATS connecté, fournissez le paquet de transport de Deno, ou celui que Node.js et Bun partagent. Le client Kafka cible Node.js, et chō a testé l'adaptateur contre un broker sur Deno et Bun. [Compatibilité des runtimes](/fr/reference/compatibility) donne les versions.
