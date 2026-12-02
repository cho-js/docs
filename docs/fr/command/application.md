---
description: "Créez une application de commandes, exécutez plusieurs lignes de commande, préparez les dépendances, lisez l'environnement, libérez les ressources."
---

# Embarquer ou lancer une application de commandes

`ChoCommand.create(Root, options)` retourne de façon synchrone après avoir vérifié le câblage des modules et les déclarations de commandes. `run` est asynchrone. Réutiliser l'application pour plusieurs exécutions réutilise aussi les services que ces exécutions ont initialisés.

## Configurer l'exécutable {#configure-the-executable}

| Option | Rôle |
| --- | --- |
| `name` | Nom du programme dans l'usage et la sortie de version. Par défaut `chojs` |
| `version` | Version indiquée par `--version`. Si elle est omise, chō affiche `<name> (no version)` |
| `parseOptions` | Options d'analyse partagées par toutes les commandes |
| `onError` | Gestionnaire d'erreurs utilisé lorsqu'une commande n'a pas de `@Catch` plus proche |
| `overrides` | Remplacements de fournisseurs déclarés, en général des doublures de test |

Toutes les options sont facultatives. [Analyser les flags et les arguments positionnels](/fr/command/flags#finding-the-command) traite de `parseOptions`, [Signaler les échecs et les codes de sortie](/fr/command/errors) traite de `onError`, et [Tester le contrat du CLI](/fr/command/testing) traite de `overrides`.

## Préparer avant une commande {#set-up-before-a-command}

Pour exécuter du code de préparation avant une commande, comme ouvrir une connexion ou lire un fichier de configuration, placez-le dans un fournisseur et faites dépendre le contrôleur de celui-ci. La fabrique peut être asynchrone. L'injecteur crée la valeur avant le contrôleur, une fois par application, et seulement lorsqu'une commande qui en a besoin s'exécute.

Enregistrez sous le nom `loans.ts`, dans un projet où `@chojs/command` est installé ([Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) donne la commande d'installation). `LEDGER` est un jeton : un nom pour une valeur qui n'est pas une classe. Son fournisseur ouvre le registre avec une fabrique asynchrone, et `Desk` en dépend.

<<< @/examples/command/loans.ts

[Fournir des valeurs avec des jetons et des fabriques](/fr/di/providers) explique `token` et `provider`.

## Passer une liste d'arguments {#pass-an-argument-list}

Enregistrez sous le nom `embed.ts` à côté. Il exécute quatre lignes de commande avec une seule application, la ferme, puis en tente une cinquième.

<<< @/examples/command/embed.ts

::: code-group

```sh [Deno]
deno run --allow-env embed.ts
```

```sh [Node.js]
npx tsx embed.ts
```

```sh [Bun]
bun run embed.ts
```

:::

Après l'aide globale, que le premier `run` affiche, la sortie est :

```text
0 after help
open ledger.json
open desk
0 after lend
0 after lend
The Odyssey, The Iliad
0 after list
close desk
close ledger
Error: The injector is disposed
1 after close
```

- L'affichage de l'aide n'a rien ouvert. Le registre est ouvert par la première commande qui en a besoin, après `0 after help`.
- Le registre et le guichet ont été créés une seule fois. Le second `lend` et le `list` les réutilisent, c'est pourquoi `list` voit les deux livres.
- `close()` a libéré le guichet, puis le registre : l'inverse de leur création.
- Après `close()`, une commande ne s'exécute pas : `run` affiche `Error: The injector is disposed` et se résout à `1`.

Fournissez une chaîne par argument du shell. Un titre entre guillemets est un seul élément du tableau. Omettez le runtime et le nom du script. Dans un point d'entrée de processus, passez `process.argv.slice(2)` de `node:process`, que Deno, Node.js et Bun possèdent tous. Voir le lanceur dans [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start#_2-connect-the-process). Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`, sans que Deno s'arrête pour demander.

## Lire l'environnement {#read-the-environment}

`loans.ts` lit le chemin du registre avec `env("LIBRARY_LEDGER")`. `@chojs/command` exporte cinq utilitaires qui lisent l'environnement de la même façon sur tous les runtimes :

| Fonction | Donne |
| --- | --- |
| [`env(key)`](/api/command#symbol-env) | La variable, ou `undefined` si elle n'est pas définie |
| [`envNum(key)`](/api/command#symbol-envNum) | La variable sous forme de nombre. `NaN` si elle n'est pas définie, est vide ou n'est pas un nombre |
| [`envBool(key)`](/api/command#symbol-envBool) | `true` pour `1`, `true`, `yes` et `on`, quelle que soit la casse. `false` sinon |
| [`setEnv(source)`](/api/command#symbol-setEnv) | Indique où lire en premier : un enregistrement de variables, ou une fonction. `process.env` est lu ensuite |
| [`engine()`](/api/command#symbol-engine) | Le runtime : `"deno"`, `"node"`, `"bun"`, `"workerd"`, `"edge"` ou `"unknown"` |

Comme `envNum` donne `NaN` pour une variable manquante, testez la variable avant d'utiliser le nombre : `env("COPIES") ? envNum("COPIES") : 1`.

```console
$ LIBRARY_LEDGER=archive.json deno run --allow-env embed.ts
…
open archive.json
```

Sur Deno, une variable n'est lisible qu'avec une permission. `--allow-env` accorde toutes les variables. Si vous le restreignez à `--allow-env=CHO_DEBUG,CHO_DEBUGLOG`, ajoutez chaque variable que l'application lit, ici `LIBRARY_LEDGER`. `setEnv` s'applique à tout le programme, un test peut donc fournir un enregistrement de variables avant de créer l'application. [Lire la configuration sur tous les runtimes](/fr/guide/environment)

## Libérer les ressources {#release-resources}

Fermez l'application une fois la dernière exécution terminée. `run` ne le fait jamais : les instances sont conservées entre les exécutions.

- `close()` libère chaque valeur créée qui possède une méthode `[Symbol.asyncDispose]()` ou, à défaut, une méthode `[Symbol.dispose]()` : les fournisseurs, ce que renvoient les fabriques de fournisseurs, les contrôleurs et les modules. Ce sont les méthodes standard de la gestion explicite des ressources, il n'y a donc aucune interface chō à implémenter. `Ledger` a la première et `Desk` la seconde.
- Les valeurs sont libérées dans l'ordre inverse de leur création : une valeur avant ce dont elle dépend.
- Une valeur qui n'a jamais été créée n'est pas libérée. L'affichage de l'aide n'ouvre pas une connexion dont la fabrique n'est requise que par une action, il n'y a donc rien à fermer.
- Après `close()`, `run` affiche `Error: The injector is disposed` et se résout à `1`. `--help` et `--version` répondent toujours.
- L'application possède elle-même `[Symbol.asyncDispose]()`, qui appelle `close()`.

Là où le runtime et la chaîne d'outils TypeScript prennent en charge la gestion explicite des ressources, `await using` ferme l'application à la fin du bloc. Enregistrez sous le nom `using.ts` à côté de `loans.ts` :

<<< @/examples/command/using.ts

```text
open ledger.json
open desk
close desk
close ledger
done
```

Un échec n'arrête pas les autres libérations. `close()` est alors rejeté avec une `AggregateError` qui contient une erreur par échec, chacune avec l'erreur d'origine comme `cause`. Enregistrez sous le nom `close.ts` :

<<< @/examples/command/close.ts

```text
Failed to dispose Printer in module Library: The printer is jammed
```

Chaque échec est une `ChoError` avec le code `CHO_CORE_DISPOSE_FAILED`. Appeler de nouveau `close()` ne libère rien deux fois : il renvoie la même libération, et est rejeté de nouveau si le premier appel l'a été.

Utilisez `CHO_DEBUGLOG=cho:command` pour voir la sélection des commandes et les codes de sortie, et `CHO_DEBUGLOG=cho:*` pour y ajouter la création et la libération de chaque instance. [Tracer le routage, l'injection et la livraison](/fr/reference/debugging) · [Initialisation et libération des dépendances](/fr/di/lifecycle)

## Essayez : choisir ce qui survit à plusieurs exécutions {#try-it-choose-what-survives-multiple-runs}

Dans `embed.ts`, créez une seconde application pour le `list` :

```ts
const other = createApp();
console.log(await other.run(["list"]) + " after list, in another application");
await other.close();
```

Ajoutez les trois lignes à la fin du bloc `try` et exécutez le fichier. Après `0 after list`, la seconde application ouvre son propre registre, et sa liste est une ligne vide :

```text
open ledger.json
open desk

0 after list, in another application
close desk
close ledger
```

Un fournisseur a une instance par application, partagée par toutes les commandes et toutes les exécutions de cette application. Une valeur propre à une exécution, comme un flag de verbosité, a sa place dans les arguments de cette exécution ou dans `ctx.state`.
