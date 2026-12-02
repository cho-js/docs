---
description: "Déclarez les flags d'une commande, voyez comment @chojs/command lit chaque mot d'une ligne de commande, et comment il trouve la commande."
---

# Analyser les flags et les arguments positionnels

Déclarez les flags dont l'orthographe ou le type compte. Les identifiants de catalogue, par exemple, peuvent commencer par des zéros. Déclarer un flag comme `string` préserve ces caractères.

Enregistrez sous le nom `import.ts`, dans un projet où `@chojs/command` est installé ([Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) donne la commande d'installation). Les deux actions affichent la commande qui s'est exécutée et les arguments qu'elle a reçus.

<<< @/examples/command/import.ts

::: code-group

```sh [Deno]
deno run --allow-env import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Node.js]
npx tsx import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

```sh [Bun]
bun run import.ts import books.csv --branch 007 --tag new --tag fiction -p --no-color
```

:::

```text
import {"_":["books.csv"],"branch":"007","tag":["new","fiction"],"p":true,"preview":true,"color":false}
```

La commande reçoit l'argument positionnel `books.csv`, la succursale sous forme de chaîne `"007"`, les deux étiquettes dans un tableau, `true` sous les deux noms de l'alias, et `false` pour le flag nié. Sans `string`, la valeur d'un flag qui ressemble à un nombre peut devenir un nombre. Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`, sans que Deno s'arrête pour demander.

Avec `import books.csv` seul, les valeurs par défaut s'appliquent :

```text
import {"_":["books.csv"],"branch":"001","color":true,"preview":false,"p":false,"tag":[]}
```

## Choisir une déclaration de flag {#choose-a-flag-declaration}

Le second argument de `@Action`, et le premier de `@Main`, est un objet [`CommandFlags`](/api/command#symbol-CommandFlags).

| Réglage | Signification |
| --- | --- |
| `boolean` | Un interrupteur qui ne consomme pas le mot suivant |
| `string` | Préserve le texte fourni |
| `collect` | Rassemble les valeurs répétées dans un tableau |
| `negatable` | Accepte `--no-name` pour une option booléenne |
| `alias` | Associe d'autres noms, y compris des flags courts |
| `default` | Valeur à utiliser lorsque le flag est omis |
| `describe` | Texte affiché dans l'aide de la commande |

Les flags d'une commande s'appliquent lorsque cette commande s'exécute, et seulement alors : `list` ci-dessus ne sait rien de `--branch`. Une déclaration mal formée lève une erreur à la définition de la classe : `CHO_COMMAND_INVALID_FLAGS` pour une liste ou une table du mauvais type, `CHO_CORE_UNKNOWN_OPTION` pour une clé qui n'est pas dans le tableau (`strings`, par exemple), et `CHO_COMMAND_RESERVED_FLAG` pour un flag nommé `help` ou `version`.

Vérifiez les valeurs obligatoires et les combinaisons permises dans la commande ou dans un middleware. L'analyseur traite la syntaxe. Votre commande définit ce qui compte comme une entrée valide.

## Comment chaque mot est lu {#how-each-word-is-read}

Les flags non déclarés parviennent aussi au gestionnaire, typés d'après la seule ligne de commande. Le tableau donne les arguments écrits après `import.ts` et ce que la commande reçoit. Chaque ligne a été exécutée avec le fichier ci-dessus.

| Arguments | Résultat |
| --- | --- |
| `import 007 0x10 1e3` | `_: ["007", "0x10", "1e3"]`. Les arguments positionnels sont des chaînes, telles que saisies |
| `import --branch 7` | `branch: "7"`. Un `string` déclaré est gardé tel que saisi, et `007` reste `"007"` |
| `import --out dir --copies=007` | `out: "dir"`, `copies: 7`. Un flag non déclaré prend le mot suivant comme valeur, et une valeur qui ressemble à un nombre en devient un |
| `import -xp` | `x: true`, `p: true`, `preview: true`. Les flags courts peuvent s'écrire ensemble |
| `import -5 3` | `_: ["-5", "3"]`. Un nombre négatif est un argument positionnel. Un chiffre n'est un flag que s'il est déclaré (`boolean: ["1"]` pour `-1`) |
| `import --offset -5` | `offset: -5` |
| `import --branch ""` | `branch: ""`. Un mot vide est une valeur |
| `import -p=false`, `import --preview=false` | `preview: false`, sous les deux formes |
| `import --no-color`, `import --color=false` | `color: false` |
| `import a -- --branch b` | `_: ["a", "--branch", "b"]`, et `branch` garde sa valeur par défaut. Les mots après `--` sont des arguments positionnels |
| `-- import a` | Aucune commande : un mot après `--` n'en nomme jamais une. L'aide globale est affichée, avec le statut `0`. `bun run` prend pour lui un `--` initial, cette ligne exécute donc `import` sur Bun |
| `--help import` | L'aide de `import`. `--help` et `--version` ne prennent jamais de valeur, et ne sont jamais passés à une commande |
| `--no-help import x`, `--help=false import x` | Exécute `import` : les deux formes désactivent le flag réservé |
| `--profile list import books.csv` | Exécute `list` avec `profile: true` et `_: ["import", "books.csv"]`. La section suivante explique pourquoi |

## Trouver la commande {#finding-the-command}

En mode action, la commande est le premier mot qui nomme une action et qui n'est ni un flag, ni la valeur d'un flag que l'application déclare, ni placé après `--`. Seul un mot qui suit un flag que l'application déclare comme `string` ou `collect` est connu comme une valeur avant que la commande soit trouvée. C'est pourquoi `--profile list import books.csv` exécute `list` : rien ne dit que `--profile` prend une valeur, et `list` est un nom d'action.

Placez dans `parseOptions` les flags à valeur qui peuvent précéder la commande. Dans `import.ts`, modifiez l'appel qui crée l'application :

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  parseOptions: { string: ["profile"], boolean: ["verbose"] },
});
```

La même ligne de commande sélectionne maintenant `import` et fournit `"list"` comme profil :

```text
import {"_":["books.csv"],"profile":"list","branch":"001","color":true,"verbose":false,"preview":false,"p":false,"tag":[]}
```

Une fois l'action sélectionnée, ses déclarations de flags sont combinées avec les options d'analyse de l'application. [`ParserOptions`](/api/command#symbol-ParserOptions) accepte `boolean`, `string`, `collect`, `negatable`, `alias` et `default`, comme une commande, ainsi que les options propres à l'analyseur, `stopEarly`, `"--"` et `unknown`. Lorsqu'aucun mot ne nomme une action, le premier argument positionnel avant `--` est signalé comme une action inconnue, avec le statut `1`.

## Lire le contexte {#read-the-context}

Une méthode de commande, ses middlewares et son gestionnaire d'erreurs reçoivent un [`ChoCommandContext`](/api/command#symbol-ChoCommandContext) par exécution.

| Propriété | Contient |
| --- | --- |
| `args` | La ligne de commande analysée : les arguments positionnels dans `_`, et les flags. En mode action, `_` ne comprend pas le nom de l'action |
| `argv` | La ligne de commande, telle qu'elle a été donnée à `run` |
| `command` | La commande qui s'exécute : `"main"`, ou le nom de l'action |
| `state` | Une `Map` pour l'exécution : ce qu'un middleware y place, les suivants et la commande le lisent |

chō consomme les flags longs réservés `--help` et `--version` : ils ne sont jamais dans `args`. Les noms courts comme `-h` et `-v` restent disponibles pour l'application.

## Essayez : garder les zéros d'un identifiant {#try-it-keep-the-zeros-of-an-identifier}

Passez la même valeur à un flag déclaré `string` et à un flag non déclaré. Écrivez les arguments après la commande d'exécution de votre runtime, par exemple `deno run --allow-env import.ts` :

```console
$ deno run --allow-env import.ts import --branch 007 --copies 007
import {"_":[],"branch":"007","copies":7,"color":true,"preview":false,"p":false,"tag":[]}
```

`branch` a gardé ses zéros et `copies` est devenu le nombre `7`. Si `007` et `7` identifient des succursales différentes, c'est la déclaration `string` qui les distingue. Gardez-la dans `parseOptions` chaque fois que le flag peut précéder l'action.
