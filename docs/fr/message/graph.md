---
description: "Lister les topics d'une application de messages chō avec @chojs/dev, trouver le contrôleur d'un topic et lire les métadonnées de contrat du graphe."
---

# Inspecter les abonnements aux messages

Pour trouver le contrôleur d'un topic, passez le module racine à `@chojs/dev`. Il lit les déclarations `@Subscribe` sans créer l'application, sans appeler les fabriques des fournisseurs et sans se connecter à un broker.

## Trouver l'abonnement et son propriétaire {#find-the-subscription-and-its-owner}

Ajoutez `@chojs/dev` au projet du [démarrage rapide](/fr/message/quick-start).

::: code-group

```sh [Deno]
deno add jsr:@chojs/dev
```

```sh [Node.js]
npx jsr add @chojs/dev
```

```sh [Bun]
bunx jsr add @chojs/dev
```

:::

Enregistrez ce fichier sous le nom `inspect.ts`, à côté de `app.ts`.

<<< @/examples/message/inspect.ts

::: code-group

```sh [Deno]
deno run --allow-env inspect.ts
```

```sh [Node.js]
npx tsx inspect.ts
```

```sh [Bun]
bun run inspect.ts
```

:::

```text
MESSAGE
books.received  Inventory.receive  Library
[] null
```

`printEndpoints` affiche le tableau : le topic complet, le gestionnaire et le module qui le déclare. `endpoints` renvoie les mêmes lignes sous forme d'objets. La recherche sélectionne l'abonnement de `books.received` et lit les noms de ses middlewares et de son gestionnaire d'erreurs le plus proche. Le gestionnaire du démarrage rapide valide lui-même sa charge utile et ne déclare ni l'un ni l'autre : la dernière ligne est donc `[] null`. Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage sans demande de permission.

Un module racine n'a pas de préfixe de déploiement. Pour voir les topics tels qu'un broker les voit, passez une application créée aux mêmes fonctions : `printEndpoints(app, { types: ["message"] })`, pour une application créée avec `prefix: "prod"`, affiche `prod.books.received`. [Nommer un topic](/fr/message/topics) explique le préfixe, et [Inspecter une application](/fr/advanced/inspect-application) couvre les routes HTTP, le graphe de dépendances et la page de `@chojs/dev` pour le navigateur.

## Lire les métadonnées de contrat et de validateur {#read-contract-and-validator-metadata}

Le point d'entrée `@chojs/message/graph` expose les nœuds compilés qu'utilisent les extensions. Sur un `MethodRef`, `args` contient les lecteurs dans l'ordre, `validated` indique ce que `validate()` couvre, et `contract` contient le contrat passé à `@Subscribe`, s'il y en a un. Le générateur AsyncAPI lit ces informations pour décrire les charges utiles et les répliques : voir [Publier la documentation AsyncAPI des consommateurs de messages](/fr/message/asyncapi). Les exports sont listés dans l'[API de `@chojs/message/graph`](/api/message-graph).

## Choisir la représentation {#choose-the-representation}

| Représentation | Ce qu'elle contient | Usage typique |
| --- | --- | --- |
| `app.graph` | `AppRef.features`, `FeatureRef.controllers`, `ControllerRef.methods`, les middlewares locaux, les politiques d'erreur et la documentation | Attribuer un gestionnaire ou une politique au module ou au contrôleur qui l'a déclaré |
| `method.args` et `method.contract` | Les lecteurs dans l'ordre et leur `info` facultatif, plus un contrat partagé s'il est déclaré | Décrire une charge utile, une clé, un en-tête ou une réplique. Un lecteur personnalisé peut n'avoir aucune métadonnée |
| `app.routes` | Un topic complet, un nom de gestionnaire qualifié et un pipeline appelable par route | Lister les topics d'une application créée, ou fournir des routes exécutables au linker d'un broker |
| `@chojs/dev` | Les déclarations lues depuis un module racine, sans initialiser les fournisseurs | Inspecter le câblage quand créer de vrais clients serait indésirable |

`method.handler` représente la méthode liée et ses lecteurs d'arguments. Pour une livraison qui doit exécuter l'ensemble des middlewares et de la politique d'erreur, utilisez `app.handle` ou la route compilée. Pour publier un catalogue avec les tags hérités, les répliques déclarées et les schémas, utilisez l'intégration AsyncAPI. Pour donner les routes à un broker, voir [Connecter un broker aux abonnements compilés](/fr/message/adapters).
