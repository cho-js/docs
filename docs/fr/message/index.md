---
description: "Comment une application de messages chō mène une livraison d'un broker à une méthode @Subscribe, le vocabulaire de ces pages et le rôle de chaque paquet."
---

# Comment les messages circulent dans chō

Une application de messages distribue chaque livraison à la méthode enregistrée pour son topic avec `@Subscribe`. Un gestionnaire d'événement peut mettre à jour l'inventaire et ne rien renvoyer. Un gestionnaire de requête/réplique peut chercher un rayon et renvoyer son emplacement. Le transport détermine si les messages survivent à une panne et comment les répliques parviennent à l'appelant.

![L'adaptateur sélectionne un topic exact. Les middlewares du module fonctionnel, du contrôleur et de la méthode enveloppent l'abonné. Les lecteurs d'arguments s'exécutent avant l'appel. Une route réglée donne à l'adaptateur une réplique facultative, tandis qu'un échec non résolu rejette.](/diagrams/delivery.svg)

## Suivre une mise à jour de l'inventaire {#follow-one-inventory-update}

1. Un producteur publie sur `books.received`. Le broker décide quel abonné reçoit le message. L'appartenance à un groupe, l'historique conservé et l'ordre dépendent du transport.
2. L'adaptateur, le paquet qui connecte chō à un broker, trouve la route compilée pour ce topic exact. Il convertit l'enregistrement du broker en `Delivery` et transmet séparément les détails natifs. La route crée un nouveau contexte pour cette tentative.
3. Les middlewares s'exécutent avant la méthode. Le gestionnaire peut lire les octets bruts, décoder du texte ou du JSON, ou recevoir des arguments déclarés. Attendre l'écriture dans l'inventaire avec `await` permet à un échec du stockage d'atteindre la politique d'erreur de la route.
4. Une route qui réussit se résout avec une réplique ou avec `undefined`. L'adaptateur peut répondre à un demandeur Core NATS, acquitter une livraison JetStream ou commiter un offset Kafka. Un plantage entre une écriture réussie et son acquittement peut faire exécuter de nouveau un travail durable. Un identifiant d'événement enregistré avec l'écriture permet à un gestionnaire de reconnaître un doublon.

Pour la même route dans un seul processus, `app.handle(topic, delivery)` commence à l'étape 2 par une recherche locale et renvoie directement le résultat de la route. [Recevoir un message d'inventaire](/fr/message/quick-start) montre ce chemin, et [Comparer la prise en charge de la livraison et des répliques](/fr/message/transports) aide à choisir un broker.

## Termes utilisés dans cette section {#terms-used-in-this-section}

Chaque mot ci-dessous a un seul sens sur toutes les pages consacrées aux messages. Module, contrôleur, injecteur et les autres mots communs à toute application chō sont dans le [glossaire du guide](/fr/guide/introduction#glossary).

| Terme | Sens |
| --- | --- |
| Topic | Le nom exact, sensible à la casse, sur lequel un message est publié et que traite une méthode `@Subscribe`, comme `books.received`. NATS appelle ce même nom un sujet (« subject »). Ces pages ne disent « sujet » que pour ce qu'un serveur NATS fait correspondre, comme les sujets d'un flux |
| Livraison | Un message remis à un gestionnaire, une fois : une valeur en octets, une clé facultative et des en-têtes facultatifs. Un message tenté de nouveau est une nouvelle livraison |
| Gestionnaire | La méthode de contrôleur déclarée avec `@Subscribe`. Un topic a un seul gestionnaire |
| Route | Un gestionnaire compilé avec son topic complet, ses middlewares et son gestionnaire d'erreurs. Un adaptateur reçoit les routes d'une application |
| Adaptateur | Un paquet qui connecte chō à un broker : `@chojs/vendor-nats` ou `@chojs/vendor-kafka` |
| Linker | L'objet d'un adaptateur que vous passez à `ChoMessage.create`, comme `NatsLinker` ou `KafkaLinker`. Il abonne les routes au démarrage de l'application. Son `sender` publie des messages |
| Régler | Terminer une livraison comme traitée ou comme en échec. Un gestionnaire qui revient la règle comme traitée. Un gestionnaire qui lève une erreur la règle comme en échec, sauf si un gestionnaire d'erreurs renvoie `true` ou une réplique |
| Acquitter | Ce qu'un adaptateur dit à son broker pour une livraison traitée, afin que le broker ne la livre pas de nouveau : un `ack` sur JetStream, un commit d'offset sur Kafka. Core NATS n'a rien à acquitter |
| Contrat | Un objet qui contient le topic d'un message et les validateurs de sa requête et de sa réplique. Le gestionnaire et le client l'importent tous les deux |
| Dead letter | Une copie d'un message qui échouait sans cesse, publiée sur un topic ou un sujet distinct avec des en-têtes qui disent d'où elle vient, pour que le consommateur puisse continuer |
| Groupe de file | NATS : le nom que partagent les instances d'une application, dans l'option `queue`. Chaque message va à l'une d'elles |
| Flux | JetStream : un stockage sur le serveur NATS qui conserve les messages des sujets qu'il liste |
| Consommateur durable | JetStream : une position de lecture nommée que le serveur conserve pour un flux. L'adaptateur en crée une pour chaque route d'un flux, et chaque instance de l'application reprend à partir d'elle |
| Groupe de consommateurs | Kafka : les instances qui partagent un `groupId`. Kafka répartit entre elles les partitions d'un topic et conserve les offsets que le groupe a commités |
| Enregistrement | Kafka : son mot pour un message (« record »). Les pages sur Kafka disent « enregistrement » pour un message lu dans un topic Kafka ou écrit dans un topic Kafka |
| Partition | Kafka : une partie ordonnée d'un topic. Les messages d'une partition sont traités un par un, dans l'ordre |
| Offset | Kafka : la position d'un message dans sa partition. L'adaptateur le commite une fois la livraison réglée |

## Trouver le bon paquet ou sous-module {#find-the-right-package-or-submodule}

| Chemin d'import | Responsabilité | Exemple détaillé |
| --- | --- | --- |
| [`@chojs/message`](/api/message) | Définir les abonnements, lire et valider les livraisons, construire les répliques et utiliser un client typé. `ChoMessage` possède les routes et le cycle de vie de l'application | [Recevoir un message d'inventaire](/fr/message/quick-start) · [Partager un contrat de message entre services](/fr/message/contracts) |
| [`@chojs/message/linker`](/api/message-linker) | Connecter les routes compilées à un broker. `Linker` et `Linked` couvrent la réception et l'arrêt. `Sender` couvre la publication sortante et les requêtes facultatives | [Connecter un broker aux abonnements compilés](/fr/message/adapters) |
| [`@chojs/message/graph`](/api/message-graph) | Inspecter les déclarations de fonctionnalités, de contrôleurs et de méthodes compilées pour une application. Lire les métadonnées des routes pour construire des outils | [Inspecter les abonnements aux messages](/fr/message/graph) |
| [`@chojs/vendor-nats`](/api/vendor-nats) | Attacher une connexion NATS. Les abonnements Core prennent en charge les requêtes et les événements en direct. L'option JetStream ajoute une consommation durable pour les sujets correspondants | [Demander une réplique à un service via NATS](/fr/message/nats) · [Livrer les événements d'inventaire avec NATS JetStream](/fr/message/jetstream) |
| [`@chojs/vendor-kafka`](/api/vendor-kafka) | Consommer en groupe, commiter les offsets, retenter dans une partition et publier des enregistrements | [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka) |
| [`@chojs/asyncapi`](/api/asyncapi) | Transformer le graphe des messages et les contrats sortants facultatifs en une description d'API publiable | [Publier la documentation AsyncAPI des consommateurs de messages](/fr/message/asyncapi) |

## Construire l'abonné {#build-the-subscriber}

Partez d'un [topic exact](/fr/message/topics) et choisissez l'[accès par le contexte](/fr/message/handlers), les [lecteurs d'arguments](/fr/message/arguments) ou un [contrat partagé](/fr/message/contracts). Pour une requête, précisez la [forme de la réplique](/fr/message/replies). Pour un événement, décidez quels échecs un [gestionnaire d'erreurs de livraison](/fr/message/error-handling) doit régler. Ensuite, [démarrez le consommateur](/fr/message/application) ou [attachez-le à un injecteur web existant](/fr/message/with-web).

## Ce que le paquet laisse de côté {#what-the-package-leaves-out}

- Un topic est un nom : il n'y a ni joker ni paramètre, et un topic a un seul gestionnaire. Deux gestionnaires sur un même topic complet arrêtent `ChoMessage.create` avec `CHO_MESSAGE_DUPLICATE_TOPIC`.
- `app.close()` n'a pas de délai d'expiration. Il attend les livraisons en cours, quel que soit le temps que prennent leurs gestionnaires.
- Un contrat transporte du JSON. Un gestionnaire déclaré avec une chaîne de topic lit et renvoie des octets ou du texte.
- Un gestionnaire ne sait pas si son appelant attend une réplique. Il renvoie sa valeur dans les deux cas, et l'adaptateur l'envoie ou l'abandonne.

Quand quelque chose échoue, chaque erreur que chō lève porte un code. [Diagnostiquer l'échec d'une application](/fr/reference/errors) part du symptôme, et [Tracer le routage, l'injection et la livraison](/fr/reference/debugging) active les journaux `cho:message`, `cho:nats` et `cho:kafka`. Les exports des paquets sont listés dans la [Référence de l'API des messages](/fr/reference/message).
