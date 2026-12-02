---
description: "Comment chō joint un préfixe, un topic de module, un topic de contrôleur et un argument de @Subscribe en un topic exact, et les erreurs d'un nom incorrect."
---

# Nommer un topic

Les topics sont des noms exacts, sensibles à la casse. Choisissez des noms sur lesquels le producteur et le consommateur peuvent s'accorder indépendamment. Par exemple, le topic complet `prod.library.books.received` peut être assemblé à partir de quatre éléments facultatifs :

| Partie | Déclarée dans | Exemple |
| --- | --- | --- |
| Espace de noms du déploiement | L'option `prefix` de `ChoMessage.create` ou de `from` | `prod` |
| Espace de noms de la fonctionnalité | Le `topic` du module déclarant | `library` |
| Espace de noms du contrôleur | Le `topic` du contrôleur | `books` |
| Événement | L'argument de `@Subscribe` | `received` |

chō joint les parties non vides par un point. Un module qui importe une fonctionnalité n'ajoute aucun espace de noms aux abonnements de cette fonctionnalité. `@Subscribe("")` hérite des parties environnantes, à condition que le topic final ait au moins un segment.

## Voir le topic complet {#see-the-complete-topic}

Enregistrez ce fichier sous `topics.ts` dans un projet doté de `@chojs/message`, comme celui du [démarrage rapide](/fr/message/quick-start). Il déclare les quatre parties et affiche ce qu'elles donnent une fois réunies.

<<< @/examples/message/topics.ts

::: code-group

```sh [Deno]
deno run --allow-env topics.ts
```

```sh [Node.js]
npx tsx topics.ts
```

```sh [Bun]
bun run topics.ts
```

:::

```text
prod.library.books.received -> Inventory.receive
Received 9780140268867 on prod.library.books.received
```

`app.routes` énumère chaque topic complet avec le nom de son gestionnaire. Utilisez ce topic complet pour `app.handle` et pour votre producteur : `ctx.topic` montre que le gestionnaire voit le même nom. La clé de livraison peut identifier un livre ou un arrivage. Elle ne joue aucun rôle dans le choix de la méthode. Pour un tableau des topics avec leurs modules et leurs middlewares, consultez [Inspecter les abonnements aux messages](/fr/message/graph).

## Vérifier le contrat du producteur {#check-the-producer-s-contract}

Un [contrat de message](/fr/message/contracts) nomme le topic entier de l'application, avant le préfixe de déploiement. Par exemple, un contrat pour `library.books.received` peut être traité sous le module `library` et le contrôleur `books`. Un client et un serveur configurés avec `prefix: "prod"` s'adressent alors à `prod.library.books.received`. Lorsque le topic du module ou du contrôleur n'est pas le début du topic du contrat, `ChoMessage.create` rejette avec `CHO_MESSAGE_INVALID_TOPIC`.

## Résoudre les erreurs de déclaration {#resolve-declaration-errors}

Un segment accepte les lettres ASCII, les chiffres, le tiret bas et le trait d'union. Utilisez des points entre les segments. Les segments vides, un point initial ou final, les jokers et les paramètres sont invalides. Un nom qui enfreint une règle lève [`CHO_MESSAGE_INVALID_TOPIC`](/fr/reference/error-codes#CHO_MESSAGE_INVALID_TOPIC) : `@Subscribe` la lève à la définition de la classe, et `ChoMessage.create` rejette avec elle pour un préfixe, un module ou un contrôleur.

chō accepte un seul gestionnaire par topic entièrement assemblé. Deux gestionnaires sur le même topic font rejeter `ChoMessage.create` avec [`CHO_MESSAGE_DUPLICATE_TOPIC`](/fr/reference/error-codes#CHO_MESSAGE_DUPLICATE_TOPIC). Cela signifie souvent qu'un contrôleur a été enregistré par deux modules ou que deux fonctionnalités ont fourni le même préfixe.

Lorsque plusieurs systèmes indépendants ont besoin des mêmes événements, configurez leurs abonnements au broker ou leurs groupes de consommateurs. Au sein d'une application, la table de routes de chō associe toujours chaque topic à une seule méthode.

## Essayez : lire les deux erreurs {#try-it-read-the-two-errors}

Dans `topics.ts`, ajoutez une seconde méthode à `Inventory` et relancez le fichier.

```ts
  @Subscribe("received")
  again() {}
```

La création s'arrête avant toute livraison, avec le message de `CHO_MESSAGE_DUPLICATE_TOPIC` :

```text
Duplicate topic "prod.library.books.received": declared by Inventory.receive and Inventory.again
```

Supprimez la méthode et changez le préfixe en `"prod.*"`. Le message de `CHO_MESSAGE_INVALID_TOPIC` nomme la partie fautive :

```text
Invalid topic "prod.*" of the global prefix: "*" has a "*": wildcards are not part of the topic syntax
```

La formulation d'un message peut changer d'une version à l'autre. Comparez le `code` avec `isChoError`, comme le montre [Diagnostiquer l'échec d'une application](/fr/reference/errors).
