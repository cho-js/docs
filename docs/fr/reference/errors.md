---
description: "Trouvez la cause d'un échec de chō à partir de son code d'erreur ou de son symptôme, et ce qu'il faut faire pour y remédier."
---

# Diagnostiquer l'échec d'une application

Partez de ce que vous voyez. Un échec que chō signale est une [`ChoError`](/api/core#symbol-ChoError) avec un `code` : cherchez le code dans la première colonne des tableaux ci-dessous. Si rien n'a été levé, cherchez plutôt le symptôme. Les tableaux regroupent les échecs les plus fréquents. [Codes d'erreur](/fr/reference/error-codes) liste tous les codes de tous les paquets.

## Trouver le code {#find-the-code}

Une `ChoError` non interceptée met fin au processus, et le runtime l'affiche. Node.js et Bun affichent le `code` sous le message. Deno n'affiche que le message. Pour lire le code sur tous les runtimes, interceptez l'erreur et affichez `error.code`, comme dans [Reconnaître un code](/fr/reference/error-codes#match-a-code).

Comparez le code dans les tests et dans la logique de reprise, avec [`isChoError(error, code)`](/api/core#symbol-isChoError). Journalisez le message pour la personne qui corrige le problème : sa formulation peut changer dans n'importe quelle version.

Une exception de votre propre code n'a pas de code. Elle vous parvient telle quelle, ou comme `cause` d'une erreur du framework. Une [`HttpError`](/fr/web/error-handling) levée décrit une réponse à un client. Un [code de sortie de commande](/fr/command/errors) est le statut numérique renvoyé au processus.

## Trouver l'étape qui a échoué {#find-the-step-that-failed}

Un appel à `create` rejeté, une requête HTTP sans route correspondante et une livraison de message en échec ont chacun un responsable différent. Identifiez l'étape avant de choisir où traiter l'échec.

| L'échec se produit pendant… | À inspecter d'abord | Reprise |
| --- | --- | --- |
| L'import d'un fichier source | La cible et les options du décorateur | Corrigez la déclaration ou la configuration du compilateur |
| La création de l'application | La portée des modules, les noms en double, le linker, les fabriques immédiates | Corrigez le graphe ou la configuration et créez une nouvelle application |
| L'exécution d'une route, d'une commande ou d'un abonnement | L'entrée, les middlewares et la politique d'erreur sélectionnée | Traitez l'échec au point d'entrée concerné |
| La fermeture d'une ressource | La fonction de libération et les erreurs imbriquées | Inspectez chaque cause dans l'erreur de nettoyage |

Interceptez un échec attendu à la frontière qui peut agir sur lui, et laissez les erreurs inattendues se propager. Conservez la `cause` d'origine dans les journaux du serveur quand une réponse n'expose qu'un message public.

## Injection de dépendances {#dependency-injection}

| Code ou symptôme | Cause | Que faire |
| --- | --- | --- |
| [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/fr/reference/error-codes#CHO_CORE_UNRESOLVED_DEPENDENCY) | Une dépendance n'est pas fournie dans le module de son consommateur, et aucun module importé ne l'exporte | Partez du module que le message nomme. Vérifiez ses fournisseurs et les exports de ses imports directs. Comparez l'identité des jetons : deux appels à `token()` avec la même description donnent deux jetons |
| [`CHO_CORE_AMBIGUOUS_TOKEN`](/fr/reference/error-codes#CHO_CORE_AMBIGUOUS_TOKEN) | Deux imports exportent des déclarations différentes du même jeton | Partagez la déclaration d'origine, utilisez des jetons distincts, ou fournissez le jeton dans le module consommateur pour en choisir un |
| [`CHO_CORE_NOT_INJECTABLE`](/fr/reference/error-codes#CHO_CORE_NOT_INJECTABLE), [`CHO_CORE_NOT_A_CONTROLLER`](/fr/reference/error-codes#CHO_CORE_NOT_A_CONTROLLER), [`CHO_CORE_NOT_A_MODULE`](/fr/reference/error-codes#CHO_CORE_NOT_A_MODULE) | Une classe figure dans un module sans son décorateur | Mettez `@Injectable()` sur une classe de `providers`, `@Controller()` sur une classe de `controllers` et `@Module()` sur une classe de `imports` |
| [`CHO_CORE_MISPLACED_PROVIDER`](/fr/reference/error-codes#CHO_CORE_MISPLACED_PROVIDER) | Un contrôleur ou un module figure dans `providers` | Déplacez un contrôleur dans `controllers` et un module dans `imports` |
| [`CHO_CORE_CIRCULAR_DEPENDENCY`](/fr/reference/error-codes#CHO_CORE_CIRCULAR_DEPENDENCY) | Des modules s'importent en cercle, ou des fournisseurs dépendent les uns des autres en cercle | Suivez la chaîne dans le message. Déplacez les valeurs partagées dans un module que les deux consommateurs peuvent importer sans dépendre l'un de l'autre |
| [`CHO_CORE_UNKNOWN_OPTION`](/fr/reference/error-codes#CHO_CORE_UNKNOWN_OPTION) | Un décorateur ou une fonction reçoit une option qui n'existe pas, souvent mal orthographiée | Utilisez l'une des options connues que le message liste |
| [`CHO_CORE_CREATE_FAILED`](/fr/reference/error-codes#CHO_CORE_CREATE_FAILED) | Une fabrique ou un constructeur a levé une erreur | Lisez `error.cause` pour obtenir l'exception d'origine. La déclaration en échec est mise en cache dans cet injecteur, donc créez une nouvelle application après la correction |
| [`CHO_CORE_UNKNOWN_OVERRIDE`](/fr/reference/error-codes#CHO_CORE_UNKNOWN_OVERRIDE) | Un remplacement vise un jeton qu'aucun module ne fournit | Remplacez un fournisseur existant, et importez le jeton exact utilisé dans sa déclaration |
| [`CHO_CORE_DISPOSED`](/fr/reference/error-codes#CHO_CORE_DISPOSED) | Quelque chose demande une valeur à l'injecteur après sa libération | Vérifiez que le propriétaire vit plus longtemps que tous ses consommateurs. Créez une nouvelle application pour le test suivant |
| `AggregateError` à la fermeture, avec des entrées [`CHO_CORE_DISPOSE_FAILED`](/fr/reference/error-codes#CHO_CORE_DISPOSE_FAILED) | Une ou plusieurs valeurs ont levé une erreur pendant leur libération | Comparez le code de chaque entrée de `error.errors` et lisez sa `cause`. Les autres ressources sont libérées malgré tout |

[Partager des fournisseurs entre modules](/fr/di/modules) · [Initialisation et libération des dépendances](/fr/di/lifecycle)

## HTTP {#http}

| Code ou symptôme | Cause | Que faire |
| --- | --- | --- |
| [`CHO_WEB_INVALID_ROUTE`](/fr/reference/error-codes#CHO_WEB_INVALID_ROUTE) | Une route enfreint la syntaxe des routes | Utilisez `""` pour la racine, ou des segments relatifs comme `"books/:id"`. Retirez les barres obliques initiales et finales et les caractères génériques |
| [`CHO_WEB_DUPLICATE_ROUTE`](/fr/reference/error-codes#CHO_WEB_DUPLICATE_ROUTE) | Deux gestionnaires, ou un gestionnaire et une route montée, ont le même verbe et le même chemin complet | Inspectez les chemins complets et les verbes. Les noms de paramètres sont ignorés : `books/:id` et `books/:isbn` sont une seule route |
| [`CHO_WEB_UNKNOWN_PARAM`](/fr/reference/error-codes#CHO_WEB_UNKNOWN_PARAM) | `Param("x")` nomme un paramètre qui n'est pas dans le chemin de sa route | Utilisez le nom écrit après `:` dans la route du gestionnaire, de son contrôleur ou de son module |
| [`CHO_WEB_NO_URL_PATTERN`](/fr/reference/error-codes#CHO_WEB_NO_URL_PATTERN) | Le routeur intégré a besoin de `URLPattern`, et le runtime ne l'a pas | Vérifiez `typeof URLPattern` dans le runtime qui sert l'application, ou donnez à `ChoWeb.create` le linker de l'adaptateur [Hono](/fr/adapters/hono) |
| [`CHO_CORE_MISSING_MIDDLEWARE_RESULT`](/fr/reference/error-codes#CHO_CORE_MISSING_MIDDLEWARE_RESULT), [`CHO_CORE_NEXT_CALLED_TWICE`](/fr/reference/error-codes#CHO_CORE_NEXT_CALLED_TWICE) | Un middleware n'a rien renvoyé sans appeler `next()`, ou il a appelé `next()` deux fois | Renvoyez une `Response`, ou renvoyez `next()` exactement une fois |
| [`CHO_FASTIFY_MOUNT_TOO_LATE`](/fr/reference/error-codes#CHO_FASTIFY_MOUNT_TOO_LATE) | `app.mount` est appelée après que l'application Fastify est prête | Montez avant `listen()`, `ready()` et la première requête. Avec Hono, montez avant la première requête : Hono y lève sa propre erreur, sans code |
| [`CHO_OPENAPI_DUPLICATE_OPERATION_ID`](/fr/reference/error-codes#CHO_OPENAPI_DUPLICATE_OPERATION_ID), [`CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME`](/fr/reference/error-codes#CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME) | Deux opérations partagent un `operationId`, ou un `security` nomme un schéma de sécurité qui n'est pas déclaré | Donnez à chaque opération visible un identifiant unique, et déclarez chaque schéma référencé dans `securitySchemes`. [Décrire une API HTTP pour les outils](/fr/web/api-docs) |
| Un argument validé arrive sous forme de texte brut | Le middleware de validation ne couvre pas la route | Mettez `validate()` sur la route, son contrôleur ou son module. Inspectez `method.validated` dans `app.graph`, ou activez `cho:web` |
| Un `@Catch` journalise une erreur mais le client reçoit `500` | Le gestionnaire d'erreurs n'a rien renvoyé, donc l'erreur reste non traitée | Renvoyez une `Response` explicite pour traiter l'erreur |
| Un `404` a le corps par défaut de l'adaptateur | Aucune route n'a été sélectionnée | Comparez le verbe et le chemin complet demandés avec le tableau de `printEndpoints(app, { types: ["http"] })` dans [`@chojs/dev`](/fr/advanced/inspect-application) |
| Un flux d'événements se termine avec le statut `200` après une erreur du producteur | Les en-têtes ont été envoyés avant l'échec du producteur | Traitez les échecs attendus avant de renvoyer l'itérateur, et tracez séparément les échecs du producteur |

### WebSocket {#websocket}

| Code ou symptôme | Cause | Que faire |
| --- | --- | --- |
| [`CHO_WEB_INVALID_SOCKET`](/fr/reference/error-codes#CHO_WEB_INVALID_SOCKET) | Le socket d'un contrôleur est mal déclaré | Donnez à chaque contrôleur avec des événements de socket une route `@Ws` et au plus une méthode par événement. Mettez `@Middlewares`, `@Catch` et `@Args` sur la méthode `@Ws` |
| [`CHO_WEB_INVALID_SOCKET_RESULT`](/fr/reference/error-codes#CHO_WEB_INVALID_SOCKET_RESULT) | Une méthode de socket a renvoyé, ou `socket.send` a reçu, une valeur qui ne peut pas être envoyée | Envoyez une chaîne, des octets ou une valeur que JSON peut contenir |
| [`CHO_FASTIFY_NO_SOCKET`](/fr/reference/error-codes#CHO_FASTIFY_NO_SOCKET) | L'adaptateur Fastify ne met pas à niveau les connexions | Choisissez le linker intégré ou celui de Hono pour une application avec des routes `@Ws` |
| Un client WebSocket est refusé avec `426` sur Node.js ou Bun | Le serveur a reçu `app.handler`, qui ne peut pas mettre à niveau une connexion sur ces runtimes | Appelez `serve(app)` avec l'application. [Ajouter un point de terminaison WebSocket](/fr/web/websockets) |

[Associer des méthodes à des URL](/fr/web/routing) · [Valider et transformer les entrées](/fr/web/validation) · [Traduire les échecs d'une route en réponses HTTP](/fr/web/error-handling)

## Consommateurs de messages et brokers {#message-consumers-and-brokers}

| Code ou symptôme | Cause | Que faire |
| --- | --- | --- |
| [`CHO_MESSAGE_INVALID_TOPIC`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC), [`CHO_MESSAGE_DUPLICATE_TOPIC`](/fr/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC) | Un topic est vide ou enfreint la syntaxe des topics, ou deux gestionnaires ont le même topic complet | Inspectez le topic assemblé et le module qui le déclare. Enregistrez chaque abonnement une seule fois |
| [`CHO_MESSAGE_NO_LINKER`](/fr/reference/error-codes#CHO_MESSAGE_NO_LINKER) | `app.start()` est appelée sur une application sans linker | Pour une livraison manuelle, appelez directement `app.handle`. Pour un broker, donnez un linker à `ChoMessage.create` |
| [`CHO_MESSAGE_UNKNOWN_TOPIC`](/fr/reference/error-codes#CHO_MESSAGE_UNKNOWN_TOPIC) | `app.handle` est appelée pour un topic qui n'a pas de gestionnaire | Utilisez `printEndpoints(app, { types: ["message"] })` de `@chojs/dev` pour comparer le topic complet, préfixe de déploiement compris |
| [`CHO_MESSAGE_INVALID_MESSAGE`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_MESSAGE) | Un argument d'un gestionnaire validé n'est pas valide | Inspectez `error.cause` et le lecteur d'argument ou le validateur de requête du contrat. Un échec de validation non traité va directement à la politique de messages invalides du broker |
| [`CHO_MESSAGE_INVALID_REPLY`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_REPLY) | Ce qu'un gestionnaire a renvoyé ne peut pas être une réplique | Vérifiez l'encodage de la charge utile. Si vous avez renvoyé une `ChoMessageReply`, cherchez des répliques imbriquées, des noms d'en-tête vides et des valeurs d'en-tête qui ne sont pas des chaînes. [Renvoyer une réplique depuis un abonnement](/fr/message/replies) |
| [`CHO_MESSAGE_UNEXPECTED_REPLY`](/fr/reference/error-codes#CHO_MESSAGE_UNEXPECTED_REPLY) | La réplique à une requête n'est pas du JSON, ou le validateur de réplique l'a refusée | Vérifiez l'encodage JSON du service qui répond et le validateur de réplique dans le contrat partagé |
| [`CHO_MESSAGE_NO_RESPONDERS`](/fr/reference/error-codes#CHO_MESSAGE_NO_RESPONDERS), [`CHO_MESSAGE_REQUEST_TIMEOUT`](/fr/reference/error-codes#CHO_MESSAGE_REQUEST_TIMEOUT) | Personne n'écoute le topic d'une requête, ou aucune réponse n'est arrivée à temps | Vérifiez que le service qui répond est démarré, et que le client et le service utilisent le même préfixe. Augmentez `timeout` pour un gestionnaire lent |
| [`CHO_MESSAGE_NO_REPLIES`](/fr/reference/error-codes#CHO_MESSAGE_NO_REPLIES) | `client.request()` est appelée sur un émetteur dont le broker n'a pas de répliques, comme Kafka | Publiez le message, ou utilisez un adaptateur dont le broker a des répliques, comme NATS |
| [`CHO_KAFKA_NO_DEAD_LETTER`](/fr/reference/error-codes#CHO_KAFKA_NO_DEAD_LETTER), [`CHO_KAFKA_DEAD_LETTER_FAILED`](/fr/reference/error-codes#CHO_KAFKA_DEAD_LETTER_FAILED) dans `onFatal` | Un message a échoué à chaque tentative et n'a pas pu être mis de côté. Le consommateur s'est arrêté, et l'offset n'est pas validé | Définissez l'option `deadLetter`, vérifiez que son topic est accessible en écriture, et décidez dans `onFatal` si le processus se termine. [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka) |
| [`CHO_KAFKA_NOT_LINKED`](/fr/reference/error-codes#CHO_KAFKA_NOT_LINKED) | `linker.sender` est utilisé avant la création de l'application | Publiez après la résolution de `ChoMessage.create` |
| [`CHO_NATS_NOT_STARTED`](/fr/reference/error-codes#CHO_NATS_NOT_STARTED) | La connexion est utilisée avant le démarrage de l'application | Attendez `app.start()` avant de lire la connexion NATS depuis `app.linked.instance` ou d'envoyer avec `linker.sender` |
| [`CHO_NATS_STREAM_NOT_FOUND`](/fr/reference/error-codes#CHO_NATS_STREAM_NOT_FOUND) | Un flux nommé ne peut pas être lu, ou JetStream est injoignable | Activez JetStream sur le serveur et créez chaque flux nommé avant de démarrer l'application. L'adaptateur ne crée pas de flux |
| [`CHO_NATS_DUPLICATE_CONSUMER`](/fr/reference/error-codes#CHO_NATS_DUPLICATE_CONSUMER) | Deux topics donnent le même nom de consommateur durable | Inspectez les noms dérivés de la file et du topic. Les points deviennent des tirets bas, donc des topics différents peuvent produire le même nom. Renommez l'un des topics |
| [`CHO_NATS_REPLY_FAILED`](/fr/reference/error-codes#CHO_NATS_REPLY_FAILED) | Une réplique n'a pas pu être envoyée au demandeur | Vérifiez la limite de charge utile du serveur et les en-têtes de la réplique. Utilisez des noms d'en-tête en ASCII imprimable, sans espaces ni deux-points, et des valeurs sur une seule ligne |
| Le consommateur acquitte un enregistrement que vous pensiez voir retenté | Rien n'a indiqué à l'adaptateur que la livraison a échoué | Cherchez un gestionnaire qui retourne normalement, un middleware qui n'appelle pas `next()`, ou un `@Catch` qui renvoie `true` ou une réplique de secours |
| Un groupe de consommateurs Kafka existant ignore `from: "earliest"` | L'adaptateur reprend à partir des offsets validés | `from` ne s'applique qu'à un topic que le groupe n'a jamais lu. Utilisez un nouveau `groupId` pour lire depuis le début |

[Décider si une livraison en échec est réglée](/fr/message/error-handling) · [Demander une réplique à un service via NATS](/fr/message/nats) · [Consommer les événements d'inventaire depuis Kafka](/fr/message/kafka)

## Ligne de commande {#command-line}

| Code ou symptôme | Cause | Que faire |
| --- | --- | --- |
| [`CHO_COMMAND_NO_COMMANDS`](/fr/reference/error-codes#CHO_COMMAND_NO_COMMANDS) | Aucun contrôleur atteignable n'a de méthode `@Main` ou `@Action` | Listez le contrôleur d'une méthode décorée dans les `controllers` d'un module que la racine importe |
| [`CHO_COMMAND_MIXED_COMMANDS`](/fr/reference/error-codes#CHO_COMMAND_MIXED_COMMANDS), [`CHO_COMMAND_DUPLICATE_MAIN`](/fr/reference/error-codes#CHO_COMMAND_DUPLICATE_MAIN), [`CHO_COMMAND_DUPLICATE_ACTION`](/fr/reference/error-codes#CHO_COMMAND_DUPLICATE_ACTION) | L'application mélange `@Main` et `@Action`, a deux méthodes `@Main`, ou a deux actions du même nom | Choisissez un seul mode pour tout le graphe de modules. Donnez à chaque action un nom unique |
| [`CHO_COMMAND_RESERVED_FLAG`](/fr/reference/error-codes#CHO_COMMAND_RESERVED_FLAG) | Une commande déclare le flag `help` ou `version` | Renommez le flag. L'application répond elle-même à `--help` et à `--version` |
| [`CHO_COMMAND_NOT_VISIBLE`](/fr/reference/error-codes#CHO_COMMAND_NOT_VISIBLE) | Une classe de middleware ou de gestionnaire d'erreurs n'est pas fournie là où elle est utilisée | Fournissez la classe dans le module qui l'utilise, ou importez un module qui l'exporte |
| L'aide fonctionne, mais l'exécution de l'action affiche `Error: Failed to create …` et se termine avec `1` | Un fournisseur est créé quand sa commande s'exécute, et sa fabrique ou son constructeur a levé une erreur : [`CHO_CORE_CREATE_FAILED`](/fr/reference/error-codes#CHO_CORE_CREATE_FAILED) | Lisez la ligne `Caused by:`, et inspectez le fournisseur ou la classe de middleware de cette action |
| Une action inconnue se termine avec `1` | Le premier mot n'est pas le nom d'une action. Rien n'est levé, et il n'y a pas de code | Ne passez à `run` que les mots des arguments. Comparez avec le `--help` global |
| Un flag consomme le nom de l'action ou perd ses zéros initiaux | L'analyseur ne sait pas que le flag prend une valeur, ou il lit la valeur comme un nombre | Déclarez dans `parseOptions` les flags globaux qui prennent une valeur, et les valeurs d'identifiant comme `string` |
| L'échec d'une commande se termine avec `2` de façon inattendue | Le gestionnaire d'erreurs a lui-même levé une erreur, ou un gestionnaire a renvoyé `2` | Cherchez dans le gestionnaire d'erreurs sélectionné une exception levée, et des retours explicites de `2` |

[Choisir une organisation des commandes](/fr/command/commands) · [Analyser les flags et les arguments positionnels](/fr/command/flags) · [Tracer le routage, l'injection et la livraison](/fr/reference/debugging)

## CLI de l'espace de travail {#workspace-cli}

`cho` affiche `Error:` suivi du message, et se termine avec `1`. Il n'affiche pas le code : trouvez donc la ligne par sa cause.

| Code | Cause | Que faire |
| --- | --- | --- |
| [`CHO_CLI_NO_WORKSPACE`](/fr/reference/error-codes#CHO_CLI_NO_WORKSPACE) | Il n'y a pas de `cho.json` dans le dossier courant ni au-dessus | Lancez `cho add`, `cho serve` et `cho generate` sous le répertoire qui contient `cho.json` |
| [`CHO_CLI_INVALID_CONFIG`](/fr/reference/error-codes#CHO_CLI_INVALID_CONFIG), [`CHO_CLI_INVALID_MANIFEST`](/fr/reference/error-codes#CHO_CLI_INVALID_MANIFEST) | `cho.json` ou le `package.json` racine est inutilisable | Lisez le champ nommé dans le message. Utilisez du JSON strict. `cho add` a besoin d'un `package.json` racine avec un `name` et un tableau `workspaces` |
| [`CHO_CLI_INVALID_NAME`](/fr/reference/error-codes#CHO_CLI_INVALID_NAME), [`CHO_CLI_INVALID_OPTION`](/fr/reference/error-codes#CHO_CLI_INVALID_OPTION) | Un nom enfreint sa règle, ou un flag ou une valeur ne fait pas partie de ceux de la commande | Vérifiez les règles de nommage et l'aide de la commande. Passez les flags de l'application après `--` quand vous la servez |
| [`CHO_CLI_TARGET_EXISTS`](/fr/reference/error-codes#CHO_CLI_TARGET_EXISTS), [`CHO_CLI_PROJECT_EXISTS`](/fr/reference/error-codes#CHO_CLI_PROJECT_EXISTS) | Le dossier, le fichier ou le nom de projet est déjà pris | Choisissez un dossier d'espace de travail inutilisé, ou un nom de projet et un répertoire inutilisés |
| [`CHO_CLI_UNKNOWN_PROJECT`](/fr/reference/error-codes#CHO_CLI_UNKNOWN_PROJECT), [`CHO_CLI_NOT_AN_APPLICATION`](/fr/reference/error-codes#CHO_CLI_NOT_AN_APPLICATION) | Le projet n'est pas dans `cho.json`, ou c'est une bibliothèque | Nommez une application exécutable de `cho.json`. Une bibliothèque expose des modules que d'autres projets importent |
| [`CHO_CLI_NOT_INSTALLED`](/fr/reference/error-codes#CHO_CLI_NOT_INSTALLED), [`CHO_CLI_NOT_STARTED`](/fr/reference/error-codes#CHO_CLI_NOT_STARTED) | Les paquets ne sont pas installés, ou le programme du runtime n'a pas pu être démarré | Installez les dépendances à la racine de l'espace de travail, et vérifiez que l'exécutable du runtime sélectionné est disponible |
| [`CHO_CLI_WRITE_FAILED`](/fr/reference/error-codes#CHO_CLI_WRITE_FAILED) | Un fichier n'a pas pu être écrit | Inspectez l'opération sur fichier signalée, et corrigez le répertoire ou ses permissions avant de réessayer |

Si l'installateur échoue après l'écriture des fichiers, le projet généré reste en place. Relancez à la racine de l'espace de travail la commande d'installation affichée. [Ajouter et lancer des projets de l'espace de travail](/fr/guide/workspace-projects)
