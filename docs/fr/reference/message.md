---
description: "Résumé en un écran de l'API @chojs/message, avec un lien vers la page du guide et l'entrée d'API de chaque partie."
---

# Référence de l'API des messages

Un résumé en un écran de `@chojs/message`. Chaque ligne nomme ce qui existe et renvoie à la page qui l'explique. Les signatures, les options et les types se trouvent sur les pages d'API.

| Point d'entrée et sa page d'API | Contenu |
| --- | --- |
| [`@chojs/message`](/api/message) | L'application, les décorateurs, les lecteurs d'arguments, les contrats, le client, les erreurs |
| [`@chojs/message/linker`](/api/message-linker) | `Linker`, `Linked`, `Route`, `Delivery`, `Reply`, `Sender` : le contrat d'un adaptateur de broker |
| [`@chojs/message/graph`](/api/message-graph) | Les nœuds de `app.graph` |

## Application {#application}

| API | Ce qu'elle fait | En savoir plus |
| --- | --- | --- |
| [`await ChoMessage.create(Root, options?)`](/api/message#symbol-ChoMessage) | Crée les dépendances et prépare les routes de topics. [Options](/api/message#symbol-ChoMessageOptions) : `prefix`, `linker`, `onError`, `overrides` | [Démarrer un consommateur, lui livrer des messages et le fermer](/fr/message/application) |
| [`await ChoMessage.from(injector, options?)`](/api/message#symbol-ChoMessageFromOptions) | Prépare les routes sur l'injecteur d'une autre application, qui en reste propriétaire. Options : `prefix`, `linker`, `onError` | [Partager un magasin entre HTTP et les messages](/fr/message/with-web) |
| `await app.start()` | Se connecte et s'abonne par l'intermédiaire du linker. Les appels répétés partagent le premier démarrage | [Démarrer un consommateur, lui livrer des messages et le fermer](/fr/message/application) |
| `await app.handle(topic, delivery?)` | Livre un message à une route locale, sans broker. Se résout avec la `Reply` encodée ou `undefined`, et est rejetée quand la livraison échoue | [Tester un abonnement sans broker](/fr/message/testing) |
| `await app.close()` | Arrête la réception, attend les livraisons en cours et libère un injecteur dont l'application est propriétaire | [Démarrer un consommateur, lui livrer des messages et le fermer](/fr/message/application) |
| `app.routes`, `app.graph` | Les topics complets avec leurs gestionnaires, et l'arbre des modules, des contrôleurs et des méthodes | [Inspecter les abonnements aux messages](/fr/message/graph) |
| `app.linked.instance`, `app.injector` | Le client de l'adaptateur (`undefined` sans linker), et l'injecteur | [Comparer la prise en charge de la livraison et des répliques](/fr/message/transports) |

## Déclarations {#declarations}

| API | Déclare | En savoir plus |
| --- | --- | --- |
| [`@Subscribe(topic)`](/api/message#symbol-Subscribe), `topic` sur [`@Controller`](/api/message#symbol-Controller) et [`@Module`](/api/message#symbol-Module) | Le gestionnaire d'un topic, et les segments de topic qu'ajoutent son contrôleur et son module | [Nommer un topic](/fr/message/topics) |
| [`@Args(...readers)`](/api/message#symbol-Args) avec `Value`, `Key`, `Header` | Les arguments ordonnés d'un gestionnaire, suivis du contexte facultatif | [Lire et valider les arguments d'un message](/fr/message/arguments) |
| [`validate({ onInvalid? })`](/api/message#symbol-validate) | Le middleware qui exécute les validateurs des lecteurs | [Lire et valider les arguments d'un message](/fr/message/arguments) |
| [`contract({ topic, request?, reply? })`](/api/message#symbol-contract), `@Subscribe(contract)` | Un contrat JSON partagé, et le gestionnaire lié à ses types de requête et de réplique | [Partager un contrat de message entre services](/fr/message/contracts) |
| [`@Middlewares(...items)`](/api/message#symbol-Middlewares) | Le middleware d'un module, d'un contrôleur ou d'une méthode | [Envelopper le traitement des messages](/fr/message/middlewares) |
| [`@Catch(handler)`](/api/message#symbol-Catch) | Le gestionnaire d'erreurs d'une portée. Il renvoie `true` pour régler la livraison, rien ou `false` pour la laisser en échec, ou une valeur pour une réplique de secours | [Décider si une livraison en échec est réglée](/fr/message/error-handling) |
| [`@Doc(options)`](/api/message#symbol-Doc) | La description d'une opération pour AsyncAPI | [Publier la documentation AsyncAPI des consommateurs de messages](/fr/message/asyncapi) |
| [`@Injectable`](/api/core#symbol-Injectable), [`token`](/api/core#symbol-token), [`provider`](/api/core#symbol-provider), [`configure`](/api/core#symbol-configure) | Les fournisseurs et les modules configurés | [Injecter un service dans un contrôleur](/fr/di/overview) |

## Contexte, répliques et clients {#context-replies-and-clients}

| API | Ce que c'est | En savoir plus |
| --- | --- | --- |
| [`ChoMessageContext`](/api/message#symbol-ChoMessageContext) | `topic`, `key`, `headers`, `value` en octets, `text()`, `json<T>()`, `state` pour une seule livraison, `native` | [Lire et traiter une livraison](/fr/message/handlers) |
| [`ChoMessageReply`](/api/message#symbol-ChoMessageReply) | `new ChoMessageReply(value?, { headers }?)` : une réplique avec des en-têtes de type chaîne. Un gestionnaire qui ne renvoie rien n'envoie aucune réplique | [Renvoyer une réplique depuis un abonnement](/fr/message/replies) |
| [`ReplyError`](/api/message#symbol-ReplyError), [`isReplyError(error, code?)`](/api/message#symbol-isReplyError) | L'échec qu'un service signale à l'appelant d'une requête, et sa garde de type | [Partager un contrat de message entre services](/fr/message/contracts) |
| [`new ChoMessageClient(sender, { prefix?, timeout? })`](/api/message#symbol-ChoMessageClient) | `client.publish(contract, value, options?)` envoie un événement. `client.request(contract, value, options?)` attend une réplique typée | [Partager un contrat de message entre services](/fr/message/contracts) |
| [`localSender(app)`](/api/message#symbol-localSender) | Un émetteur qui livre aux routes d'une application locale, pour tester un client | [Tester un abonnement sans broker](/fr/message/testing) |
| `ChoMessageMiddlewareFn`, `ChoMessageMiddleware`, `ChoMessageNext`, `ChoMessageErrorHandlerFn`, `ChoMessageErrorHandler` | Les types des middlewares et des gestionnaires d'erreurs | [Envelopper le traitement des messages](/fr/message/middlewares) |
| `ChoError`, `isChoError`, `ChoMessageErrorCode`, `ChoCoreErrorCode` | L'erreur du framework et ses codes | [Codes d'erreur](/fr/reference/error-codes#chojs-message) |
| `env`, `envNum`, `envBool`, `setEnv`, `engine` | Les variables d'environnement et le nom du runtime | [Lire la configuration sur tous les runtimes](/fr/guide/environment) |

## Brokers {#brokers}

| API | Ce que c'est | En savoir plus |
| --- | --- | --- |
| [`Linker<T>`](/api/message#symbol-Linker), [`Linked<T>`](/api/message#symbol-Linked), [`Route`](/api/message#symbol-Route) | `link(routes)` renvoie un `Linked` avec `instance`, `start()` et `stop()`. Une `Route` a `topic`, `name` et `handle(delivery, native?)` | [Connecter un broker aux abonnements compilés](/fr/message/adapters) |
| [`Sender`](/api/message#symbol-Sender) | `publish(topic, delivery)` et un `request(topic, delivery, options?)` facultatif. NATS a les deux, Kafka a `publish` | [Comparer la prise en charge de la livraison et des répliques](/fr/message/transports) |
| [`NatsLinker`](/api/vendor-nats#symbol-NatsLinker) de `@chojs/vendor-nats` | NATS de base, avec requête et réplique. Avec son option `jetstream`, des consommateurs durables | [Demander une réplique à un service via NATS](/fr/message/nats) · [Livrer les événements d'inventaire avec NATS JetStream](/fr/message/jetstream) |
| [`KafkaLinker`](/api/vendor-kafka#symbol-KafkaLinker) de `@chojs/vendor-kafka` | Un groupe de consommateurs avec des nouvelles tentatives et un topic de dead letter | [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka) |
