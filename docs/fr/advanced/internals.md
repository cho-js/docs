---
description: "Les quatre étapes entre un décorateur et un appel distribué dans chō, pour les auteurs d'adaptateurs et d'extensions."
---

# Suivre un point d'entrée de la déclaration à la distribution

::: warning Pour les auteurs d'adaptateurs et d'extensions
Cette page décrit le fonctionnement interne de chō, pour qui écrit un adaptateur ou étend le framework. Une application n'en a pas besoin. Le code derrière ces étapes est `@chojs/core`, qui est interne : son API peut changer à chaque version, sans version majeure.
:::

Utilisez cette page pour déboguer un nouvel adaptateur ou étendre chō. Un échec de câblage d'un fournisseur, une route en double et une exception dans un gestionnaire surviennent à des étapes différentes, même s'ils mentionnent le même contrôleur.

## 1. Enregistrer les déclarations {#_1-record-declarations}

Les décorateurs de classe enregistrent les fournisseurs, les dépendances du constructeur et les options de module. Les décorateurs de méthode attachent des métadonnées propres au transport. Les utilitaires de décorateurs de chō gèrent les conventions standard et héritée. Les gestionnaires restent des méthodes d'instance ordinaires et les métadonnées décrivent comment le runner peut les atteindre.

## 2. Résoudre l'appartenance {#_2-resolve-ownership}

En partant de la racine, le graphe de métadonnées normalise les déclarations. Le graphe de dépendances calcule ce que chaque module peut voir et relie chaque dépendance à la déclaration qui la possède. Un jeton manquant, un export ambigu ou une dépendance circulaire arrête la construction du graphe.

À ce stade, chō peut valider le câblage avant d'exécuter les constructeurs. Pendant la résolution, l'injecteur met en cache la promesse de création de chaque déclaration. Les consommateurs concurrents attendent le même résultat de fabrique. Un fournisseur dépend de la déclaration visible dans son propre module.

## 3. Construire l'application propre au transport {#_3-build-the-transport-specific-application}

| Paquet | Résultat de la compilation | Première distribution |
| --- | --- | --- |
| Web | Un arbre de modules, de contrôleurs et de méthodes, et une liste à plat de routes complètes méthode/chemin | Le linker fait correspondre une requête et appelle sa route composée |
| Command | Un graphe à commande unique ou à actions nommées, et un pipeline par commande | L'analyseur sélectionne une action. Le pipeline résout ses dépendances à la demande |
| Message | Un graphe de topics et une fonction de traitement suivie par topic complet | Une livraison manuelle ou l'adaptateur invoque la route. Sa promesse détermine l'issue de la livraison |

`ChoWeb.create` et `ChoMessage.create` initialisent leurs injecteurs d'emblée. La compilation HTTP ou celle des topics peut encore échouer après l'initialisation des fournisseurs. Ces fabriques nettoient les instances créées en cas d'échec. `ChoMessage.from` utilise l'injecteur d'un autre propriétaire et lui laisse la gestion de sa durée de vie.

## 4. Distribuer dans un seul contexte {#_4-dispatch-within-one-context}

Une opération qui correspond crée un contexte neuf avec sa propre table d'état. La chaîne de middlewares compilée entoure le point de terminaison. Le point de terminaison HTTP évalue les arguments de la requête et convertit la valeur de retour de la méthode en réponse. Le pipeline de commande produit un statut. Un pipeline de messages se résout avec une réplique encodée facultative ou est rejeté avec l'erreur de livraison. Garder le contexte local permet à une instance de service partagée de servir des opérations concurrentes.

## Localiser l'implémentation {#locate-the-implementation}

Les paquets de `extras/` consomment des éléments internes du framework, comme le graphe de déclarations, et sont maintenus avec le framework. Par exemple, `extras/openapi` parcourt `app.graph` pour générer un contrat d'API, puis utilise `app.mount` pour le servir. Les deux points de terminaison montés apparaissent dans la liste des routes à l'exécution, alors que le graphe décrit toujours les contrôleurs d'origine. Les applications y adhèrent en installant l'extra. [Publier un document OpenAPI](/fr/web/openapi)

Les spécifications des paquets se trouvent à côté des constructeurs de graphe et des tests. Suivez le paquet le plus proche de la frontière en échec. [Core](https://github.com/cho-js/cho/blob/main/core/specs.md) · [Web](https://github.com/cho-js/cho/blob/main/web/specs.md) · [Command](https://github.com/cho-js/cho/blob/main/command/specs.md) · [Message](https://github.com/cho-js/cho/blob/main/message/specs.md)

Une extension commence à la première étape dont elle modifie l'entrée. Un nouveau routeur HTTP ou un nouveau broker consomme les routes compilées de l'étape 3 par l'interface du linker : [Implémenter un linker HTTP](/fr/adapters/custom) · [Connecter un broker aux abonnements compilés](/fr/message/adapters). Un nouveau type de point d'entrée, comme une tâche planifiée, a besoin d'un format de déclaration et d'une étape de découverte qui lui sont propres, dès l'étape 1 : [Créer un runner pour des méthodes décorées](/fr/advanced/cho-module).
