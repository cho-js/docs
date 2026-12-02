---
description: "De quoi est faite une application chō, les termes employés sur le site, et où commence chacun des trois types d'application."
---

# Comment s'articulent les applications chō

chō relie les requêtes HTTP, les arguments de ligne de commande et les messages à des méthodes de contrôleur décorées. Un **contrôleur** est une classe dont les méthodes sont les points d'entrée d'une application. Un **module** est une classe qui enregistre des contrôleurs et déclare quelles dépendances leur sont accessibles.

Un **jeton** identifie une dépendance. Un **fournisseur** indique à l'injecteur comment obtenir la valeur de ce jeton. L'**injecteur** est l'objet, présent derrière chaque application, qui vérifie ces déclarations au démarrage et crée chaque valeur une seule fois. Par exemple, `providers: [Catalog]` enregistre la classe `Catalog` à la fois comme clé de recherche et comme constructeur. Un contrôleur qui déclare `dependencies: [Catalog]` reçoit l'instance dans son constructeur. Le [glossaire](#glossary) à la fin de cette page définit chaque terme en une ligne.

![Une méthode HTTP @Get, une @Action de CLI et une méthode de message @Subscribe appellent chacune Catalog.shelf à travers une dépendance déclarée. Chaque application créée indépendamment possède sa propre instance du catalogue.](/diagrams/catalog.svg)

Dans le diagramme, chaque contrôleur appelle la même méthode de service, `catalog.shelf(id)`. Le service recherche l'étagère. Le contrôleur HTTP renvoie une réponse HTTP, la commande renvoie un code de sortie et l'abonné renvoie une réplique. Chaque application créée indépendamment a sa propre instance du catalogue.

Consultez [Modules, dépendances et répartition](/fr/guide/architecture) pour le code d'enregistrement et d'injection.

## Suivre la recherche d'un livre, de la déclaration à la réponse {#follow-a-book-lookup-from-declaration-to-response}

Voici le fichier `app.ts` du premier tutoriel HTTP. [Servir un livre en JSON](/fr/web/quick-start) l'enregistre, le démarre sur Deno, Node.js ou Bun, puis envoie la requête.

<<< @/examples/web/app.ts

1. `@Controller({ route: "books" })` définit le chemin de base. `@Get(":id")` enregistre `find` pour les requêtes GET sur un chemin comportant un segment supplémentaire.
2. `@Args(Param("id"))` passe le segment reconnu à `find` sous forme de chaîne. La méthode renvoie un objet qui contient cet identifiant et un titre fixe.
3. `@Module({ controllers: [Books] })` enregistre le contrôleur. L'appel à `createApp()` construit l'application HTTP à partir de ce module et ajoute le préfixe `api`.
4. Une requête `GET /api/books/42` renvoie le corps JSON `{"id":"42","title":"The Odyssey"}`. L'application peut traiter les requêtes suivantes jusqu'à ce que son propriétaire [la ferme](/fr/recipes/shutdown).

Pour rechercher le vrai titre, enregistrez un service de catalogue dans le module, déclarez `Catalog` comme dépendance du constructeur de `Books`, et appelez le service depuis `find`. Le catalogue peut être partagé entre les requêtes. Passez l'identifiant du livre en argument de méthode pour que chaque recherche utilise l'identifiant de la requête en cours. [Injecter un service dans un contrôleur](/fr/di/overview)

## Choisir l'application selon son entrée {#choose-the-application-by-its-input}

| Application | Ce qui sélectionne le gestionnaire | Ce qu'observe l'appelant | Premier guide |
| --- | --- | --- | --- |
| Web | La méthode HTTP et le chemin, déclarés avec des décorateurs comme `@Get` | Une `Response` Fetch avec un statut, des en-têtes et un corps | [Servir un livre en JSON](/fr/web/quick-start) |
| Commande | Une liste d'arguments sélectionne `@Main` ou une `@Action` nommée | La sortie de l'action et un code de sortie numérique renvoyé par `run` | [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) |
| Message | Un topic exact sélectionne une méthode `@Subscribe` | L'achèvement, une réplique ou un échec de livraison traité selon le transport | [Recevoir un message d'inventaire](/fr/message/quick-start) |

Suivez [un même catalogue à travers les trois points d'entrée](/fr/guide/three-entry-points) pour voir comment un livre introuvable devient un statut HTTP, un code de sortie de CLI ou une réplique de service.

Essayez chaque point d'entrée avant de connecter un hôte. Passez une `Request` à `web.handler`, un tableau comme `["label", "Odyssey"]` à `command.run`, ou un topic et une livraison à `messages.handle`. Ces appels passent par le pipeline de dispatch de chō. Pour avoir HTTP et les messages dans un seul processus, créez l'application web et attachez le consommateur avec `ChoMessage.from(web.injector)`. [Partager un magasin entre HTTP et les messages](/fr/message/with-web) montre une livraison qui change le résultat d'une requête HTTP.

## Choisir d'où vient l'entrée {#choose-where-the-input-comes-from}

Deno, Node.js, Bun et Cloudflare Workers sont les quatre runtimes officiellement pris en charge. Un processus serveur ouvre un port d'écoute. Un Worker reçoit un événement Fetch de son hôte. Les arguments de CLI viennent d'un processus, tandis qu'un consommateur de broker a besoin d'un transport capable de maintenir sa connexion. [Exécuter chō sur votre plateforme](/fr/guide/runtimes)

- **HTTP.** Le routeur intégré et Hono servent des requêtes Fetch, y compris sur Cloudflare Workers. Choisissez Hono pour réutiliser ses middlewares. Choisissez Fastify pour un service Node.js qui a besoin de ses plugins, de ses hooks ou de son écoute native. Chacun des trois est un adaptateur, et l'objet qu'il donne à `ChoWeb.create` est son linker. [Choisir un adaptateur HTTP](/fr/adapters/)
- **Messagerie.** Commencez en local avec une livraison manuelle ou un client typé qui s'appuie sur [`localSender`](/api/message#symbol-localSender). Utilisez Core NATS pour le requête/réplique, JetStream pour des abonnements NATS durables, ou Kafka pour des événements partitionnés et des groupes de consommateurs. Kafka cible Node.js et passe aussi les tests de broker sur Deno et Bun grâce à leurs couches de compatibilité Node. [Partager un contrat de message entre services](/fr/message/contracts) · [NATS](/fr/message/nats) · [JetStream](/fr/message/jetstream) · [Kafka](/fr/message/kafka)
- **Ligne de commande.** Passez à `run` les arguments qui suivent l'exécutable et le script. Le lanceur est responsable du code de sortie du processus. Un appelant qui embarque la commande peut invoquer la même commande et inspecter le résultat. [Embarquer ou lancer une application de commandes](/fr/command/application)

Commencez par [Créer un espace de travail avec la CLI chō](/fr/guide/create-workspace) pour un nouveau projet, ou par [Mettre en place un projet chō](/fr/guide/getting-started) pour ajouter chō à la main dans un répertoire. Quand vous lisez du code existant, servez-vous du chemin d'import pour trouver son [API publique et des exemples d'utilisation](/api/).

Pour une application NestJS existante, [Migrer de NestJS vers chō](/fr/guide/migration-from-nestjs) suit une route depuis sa déclaration NestJS jusqu'à sa vérification dans chō.

## Glossaire {#glossary}

Le premier groupe s'applique à toutes les applications.

| Terme | Signification |
| --- | --- |
| Module | Une classe décorée avec `@Module`. Il regroupe des fournisseurs et des contrôleurs, et peut injecter ce qu'il déclare ainsi que ce qu'exportent les modules de ses `imports`. |
| Module fonctionnel, fonctionnalité | Un module qui déclare des contrôleurs. Dans une application web, son option `route` préfixe leurs chemins. Dans une application de messages, son option `topic` préfixe leurs topics. |
| Contrôleur | Une classe décorée avec `@Controller` et listée dans les `controllers` d'un module. Ses méthodes décorées sont des points d'entrée : une route HTTP, une commande ou un abonnement. |
| Jeton | Ce qui identifie une dépendance : une classe, une valeur créée par `token<T>()` ou un symbole. Une chaîne n'est pas un jeton. |
| Fournisseur | La façon dont la valeur d'un jeton est créée : une classe `@Injectable`, ou un objet `provider({ provide, deps, factory })`. |
| Injecteur | L'objet que chaque application crée à partir de son module racine. Il vérifie les déclarations au démarrage, crée une valeur par déclaration de fournisseur et les libère quand l'application se ferme. |
| Adaptateur | Un paquet qui connecte chō à une bibliothèque HTTP ou à un broker, comme `@chojs/vendor-hono` ou `@chojs/vendor-kafka`. |
| Linker | L'objet qu'un adaptateur donne à l'option `linker` de `ChoWeb.create` ou de `ChoMessage.create`. Sans linker, une application web utilise le routeur intégré et une application de messages ne se connecte à aucun broker. |

Les pages sur les messages ajoutent le vocabulaire des brokers.

| Terme | Signification |
| --- | --- |
| Topic | Le nom exact que traite une méthode `@Subscribe`. NATS l'appelle un « subject ». |
| Régler | Terminer une livraison comme traitée ou comme échouée. Un gestionnaire qui retourne la règle comme traitée, et le broker ne la livre plus. Un gestionnaire qui lève une exception la règle comme échouée, sauf si un gestionnaire d'erreurs renvoie `true`. |
| Groupe de file | NATS : le nom que partagent les instances d'une même application. Chaque message va à l'une d'elles. |
| Consommateur durable | JetStream : une position de lecture nommée que le serveur conserve pour un flux, de sorte que chaque instance de l'application reprend au même endroit. |
| Groupe de consommateurs | Kafka : les instances qui partagent un `groupId`. Kafka répartit entre elles les partitions d'un topic. |
| Partition | Kafka : une partie ordonnée d'un topic. Les messages d'une partition sont traités un par un, dans l'ordre. |
| Offset | Kafka : la position d'un message dans sa partition. L'adaptateur la valide (commit) une fois le message réglé. |
| Dead letter | Une copie d'un message qui a échoué à répétition, publiée sur un topic ou un subject distinct pour que le consommateur puisse continuer. |
