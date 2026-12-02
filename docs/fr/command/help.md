---
description: "Décrivez les commandes avec @Help et les déclarations de flags, et lisez le texte exact qu'affichent --help et --version."
---

# Écrire une aide fidèle au CLI

L'aide est générée à partir des métadonnées des contrôleurs et des méthodes. Un utilisateur peut inspecter une commande installée même lorsqu'un service dont son gestionnaire a normalement besoin est hors ligne. chō vérifie les déclarations au démarrage et construit les dépendances d'une commande au moment où elle s'exécute réellement.

## Décrire une opération une seule fois {#describe-an-operation-once}

Enregistrez ce fichier sous `help.ts`, dans un projet où `@chojs/command` est installé ([Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) donne la commande d'installation).

<<< @/examples/command/help.ts

::: code-group

```sh [Deno]
deno run --allow-env help.ts --help
deno run --allow-env help.ts label --help
```

```sh [Node.js]
npx tsx help.ts --help
npx tsx help.ts label --help
```

```sh [Bun]
bun run help.ts --help
bun run help.ts label --help
```

:::

Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`, sans que Deno s'arrête pour demander l'autorisation. L'aide est écrite sur stdout, et le statut est `0`.

## L'aide globale {#the-global-help}

`help.ts --help`, et `help.ts` sans argument, affichent toutes les actions :

```text
Usage: library <command> [options] [args]

Catalog:
  label   Print a shelf label
  import  Import books from a file

Commands:
  overdue

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

- La ligne d'usage commence par le `name` passé à `ChoCommand.create`.
- Les actions sont regroupées sous la première ligne du `@Help` de leur contrôleur. Les actions d'un contrôleur sans `@Help` figurent sous `Commands`.
- Chaque action affiche la première ligne de son propre `@Help`. Une action qui n'en a pas, comme `overdue`, est listée par son seul nom.
- Les groupes et les actions conservent l'ordre de leur déclaration.
- Une action inconnue avec `--help` affiche aussi ce texte : `help.ts nope --help`. Sans `--help`, une action inconnue est une erreur avec le statut `1`.

## L'aide d'une action {#the-help-of-one-action}

`help.ts label --help` affiche la description complète et les flags que l'action déclare :

```text
Usage: library label [options] [args]

Print a shelf label
Pass the book title as one quoted argument.

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

`help.ts import --help` montre les autres façons d'écrire un flag :

```text
Usage: library import [options] [args]

Import books from a file

Options:
  -p, --preview     Read the file and change nothing
  --tag <value>...  Attach a tag
  --[no-]color
  --help            Show this help
  --version         Show the version
```

| Dans les options | Signification |
| --- | --- |
| `-p, --preview` | Un flag avec ses autres noms issus de `alias`, le plus court en premier |
| `--shelf <value>` | Un flag `string` : il prend une valeur |
| `--tag <value>...` | Un flag `collect` : il peut être répété |
| `--[no-]color` | Un flag `negatable` : `--color` ou `--no-color` |
| `(default: general)` | L'entrée du flag dans `default`, après sa description |
| `--help`, `--version` | Les deux flags réservés, listés en dernier dans chaque aide |

Un flag est listé lorsque `boolean`, `string`, `collect` ou `negatable` le nomme. Un flag que seul `negatable` déclare, comme `color` ci-dessus, est listé sous la forme `--[no-]color`, sans valeur. Un flag nommé seulement dans `alias`, `default` ou `describe` n'est pas listé : une entrée `describe` seule n'ajoute pas de ligne. La table `describe` est une clé de [`CommandFlags`](/api/command#symbol-CommandFlags). Les flags suivent l'ordre `boolean`, `string`, `collect`, `negatable`.

## Une commande unique {#a-single-command}

En mode `@Main`, il n'y a qu'un texte d'aide : l'usage, le `@Help` du contrôleur, le `@Help` de la méthode, puis les options. Le `count.ts` de [Choisir une organisation des commandes](/fr/command/commands#one-implicit-command) a les deux textes et un flag. `deno run --allow-env count.ts --help` affiche :

```text
Usage: count [options] [args]

Count words

Print the number of arguments
Quote an argument to keep its spaces.

Options:
  -q, --quiet  Print nothing
  --help       Show this help
  --version    Show the version
```

Utilisez l'aide du contrôleur pour décrire le programme et l'aide de la méthode pour les détails d'usage. En mode action, donnez à chaque méthode une première ligne qui a du sens dans la liste des commandes.

## Vérifier l'interface publique {#check-the-public-interface}

| Invocation | Sortie |
| --- | --- |
| `library` avec des actions nommées | Usage global et groupes de commandes |
| `library --help` | Aide globale, ou aide de la commande unique en mode `@Main` |
| `library label --help`, `library --help label` | Usage, description et flags de `label` |
| `library nope --help` | Aide globale |
| `library --version` | `library version 1.0.0` lorsque cette version est configurée |
| `library --version` sans option `version` | `library (no version)` |

Le texte de `@Help` doit être une chaîne non vide. `--help` l'emporte sur `--version` lorsqu'une ligne de commande contient les deux. Lancez la véritable commande d'aide lorsque vous relisez les alias, les valeurs par défaut et les exemples d'arguments.

## Essayez : décrire le flag sans description {#try-it-describe-the-flag-without-a-description}

`--[no-]color` n'a aucun texte dans l'aide de `import`. Dans `help.ts`, ajoutez une entrée à la table `describe` de cette action :

```ts
describe: {
  preview: "Read the file and change nothing",
  tag: "Attach a tag",
  color: "Colour the report",
},
```

Relancez `import --help`. La ligne devient :

```text
  --[no-]color      Colour the report
```
