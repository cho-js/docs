---
description: "Le code de sortie de chaque issue d'une commande, ce qu'un échec affiche, et comment @Catch et onError transforment une erreur en statut."
---

# Signaler les échecs et les codes de sortie

La valeur de retour d'une commande est le statut observé par `await app.run(argv)`. Le point d'entrée du processus transmet ce nombre au système d'exploitation. Écrivez la sortie des commandes sur stdout et les diagnostics sur stderr, afin qu'un appelant puisse les rediriger séparément.

## Codes de sortie {#exit-codes}

| Issue | Code |
| --- | --- |
| Une commande ne renvoie rien, ou une autre valeur qui n'est pas un code | `0` |
| Une commande ou un middleware renvoie un entier non négatif | L'entier, plafonné à `255` |
| Aide, version ou entrée vide en mode action | `0` |
| Action inconnue ou exception de commande non gérée | `1` |
| Le gestionnaire d'erreurs renvoie un entier non négatif | L'entier, plafonné à `255` |
| Le gestionnaire d'erreurs ne renvoie aucun code utilisable | `1` |
| Le gestionnaire d'erreurs sélectionné échoue lui-même | `2` |

Un processus rapporte les codes de sortie modulo 256, `256` se lirait donc comme un succès : c'est pourquoi un code plus grand est plafonné.

## Ce qu'affiche un échec non géré {#what-an-unhandled-failure-prints}

Enregistrez sous le nom `errors.ts`, dans un projet où `@chojs/command` est installé ([Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) donne la commande d'installation). Il n'a aucun gestionnaire d'erreurs. `label` lève une erreur quand le titre manque, et `overdue` dépend d'un fournisseur dont la fabrique lève une erreur.

<<< @/examples/command/errors.ts

::: code-group

```sh [Deno]
deno run --allow-env errors.ts label
```

```sh [Node.js]
npx tsx errors.ts label
```

```sh [Bun]
bun run errors.ts label
```

:::

Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`, sans que Deno s'arrête pour demander. Les sessions ci-dessous écrivent `errors.ts` à la place de cette commande d'exécution, jusqu'au nom du fichier inclus. Elles montrent ce qui est affiché sur stderr, et le statut.

```console
$ errors.ts label
Error: label needs a title
$ echo $?
1
```

Sans gestionnaire à aucun niveau, `run` affiche `Error: <message>` et se résout à `1`. Une erreur qui a une `cause` est suivie d'une ligne par cause, cinq au plus :

```console
$ errors.ts overdue
Error: Failed to create InjectionToken(loans) in module Library
  Caused by: loans.json is missing
$ echo $?
1
```

La première ligne vient de chō : une `ChoError` avec le code `CHO_CORE_CREATE_FAILED`, pour une dépendance de la commande qui n'a pas pu être créée. La cause est l'erreur que la fabrique a levée. `errors.ts --help` affiche toujours l'aide avec le statut `0` : l'aide ne crée rien, la fabrique défaillante n'est donc jamais appelée.

Une action inconnue n'est pas l'erreur d'une commande. L'application la signale, aucun gestionnaire d'erreurs ne s'exécute, et rien n'est levé :

```console
$ errors.ts shelve
Error: Action 'shelve' not found. Use --help for usage information.
$ echo $?
1
```

## Attribuer un code à une erreur récupérable {#assign-a-code-to-a-recoverable-error}

`onError` est le gestionnaire de l'application : le recours pour toute commande qu'aucun `@Catch` ne couvre. Dans `errors.ts`, modifiez l'appel qui crée l'application :

```ts
const app = ChoCommand.create(Library, {
  name: "library",
  onError(error, ctx) {
    if (error instanceof MissingTitle) {
      console.error(ctx.command + ": supply a title");
      return 2;
    }
    console.error(ctx.command + ": " + error);
    return 1;
  },
});
```

```console
$ errors.ts label
label: supply a title
$ echo $?
2
$ errors.ts overdue
overdue: ChoError: Failed to create InjectionToken(loans) in module Library
$ echo $?
1
```

Un gestionnaire est appelé avec l'erreur, telle qu'elle a été levée, et le contexte de l'exécution. Un entier non négatif qu'il renvoie est le code de sortie, et toute autre valeur donne `1`. Le gestionnaire est désormais responsable de la sortie : chō n'affiche rien pour une erreur qu'un gestionnaire a reçue.

## Gérer une erreur près de sa commande {#handle-an-error-near-its-command}

Pour une politique locale, attachez [`@Catch`](/api/command#symbol-Catch) à une méthode, à un contrôleur ou à un module. chō choisit le gestionnaire le plus proche dans cet ordre, puis `onError`. Le gestionnaire sélectionné voit aussi les échecs dans les middlewares de la commande et dans la création de ce dont la commande a besoin. Une classe ou une méthode a au plus un `@Catch`.

Un gestionnaire est une fonction `(error, ctx)`, ou une classe avec une méthode `handle(error, ctx)`. L'injecteur crée la classe dès qu'il a une première erreur à gérer, elle peut donc avoir des dépendances. Elle doit être un fournisseur visible dans le module qui déclare le contrôleur. `onError` accepte aussi une classe, qui doit être visible dans le module racine.

Enregistrez sous le nom `handlers.ts` :

<<< @/examples/command/handlers.ts

Exécutez-le comme `errors.ts` ci-dessus, avec `handlers.ts` comme fichier. Chaque ligne du tableau est une ligne de commande :

| Arguments | Géré par | Affiché sur stderr | Statut |
| --- | --- | --- | --- |
| `label` | La fonction sur la méthode | `label: supply a title` | `2` |
| `overdue` | `ReportError`, la classe sur le contrôleur | `journal: overdue failed: Failed to create InjectionToken(loans) in module Library` | `3` |
| `shelve` | `onError` : `shelve` n'a de `@Catch` à aucun niveau | `shelve: Error: Shelf C is full` | `70` |
| `label` avec un titre de plus de 40 caractères | La fonction sur la méthode, qui lève une erreur | `Error: The title does not fit on a label` | `2` |

La dernière ligne est un gestionnaire qui échoue. Lorsque le gestionnaire sélectionné lève une erreur, ou que sa classe ne peut pas être créée, `run` affiche l'erreur d'origine, comme il affiche une erreur non gérée, et se résout à `2`. Aucun autre gestionnaire n'est essayé : le gestionnaire de la méthode a échoué, et `onError` ne s'est pas exécuté.

## Échouer au démarrage {#fail-at-startup}

Un graphe de modules mal formé échoue pendant `ChoCommand.create`, avant la lecture de toute ligne de commande. Les codes d'erreur du framework sont des chaînes, et `isChoError(error, code)` de `@chojs/command` en teste un. Les codes de sortie numériques ci-dessus s'appliquent lorsque vous exécutez une commande.

Enregistrez sous le nom `startup.ts` :

<<< @/examples/command/startup.ts

Exécutez-le comme les fichiers ci-dessus (`deno run --allow-env startup.ts`, `npx tsx startup.ts` ou `bun run startup.ts`). Il affiche :

```text
CHO_COMMAND_DUPLICATE_ACTION: Duplicate @Action("label"): declared on Catalog.label and Labels.print
```

Les gestionnaires et les middlewares sont vérifiés au même moment, sans rien créer :

| Erreur | Code |
| --- | --- |
| Une classe de gestionnaire ou de middleware que le module du contrôleur ne fournit pas et n'importe pas | `CHO_COMMAND_NOT_VISIBLE` |
| Une classe de gestionnaire ou de middleware que deux imports du module exportent | `CHO_COMMAND_AMBIGUOUS_CLASS` |
| Une classe de gestionnaire d'erreurs sans méthode `handle`, ou un `onError` qui n'est ni une fonction ni une classe | `CHO_CORE_INVALID_ERROR_HANDLER` |
| Une classe de middleware sans méthode `handle` | `CHO_CORE_INVALID_MIDDLEWARE` |
| Un second `@Catch` sur une même classe ou méthode | `CHO_CORE_DUPLICATE_CATCH` |

Le message dit quoi faire : `Error handler class ReportError is not visible in module Library. Provide it there or import a module that exports it.` Faites correspondre le code, et non le texte d'un message, qui peut changer à chaque version. [Choisir une organisation des commandes](/fr/command/commands#named-actions) liste les codes des commandes, et [Diagnostiquer l'échec d'une application](/fr/reference/errors) les codes du framework. Ni un échec au démarrage ni une action inconnue n'appellent le `@Catch` d'une commande.

## Après `close()` {#after-close}

Une fois l'application fermée, une commande ne s'exécute plus. `run` affiche `Error: The injector is disposed` et se résout à `1`, pour une commande qui s'est exécutée avant `close()` comme pour une qui ne l'a pas fait. [Embarquer ou lancer une application de commandes](/fr/command/application#release-resources) traite de la libération. Pour vérifier le contrat de cette page dans un test, voir [Tester le contrat du CLI](/fr/command/testing).

## Essayez : lire le statut dans le shell {#try-it-read-the-status-in-the-shell}

Avec `handlers.ts`, exécutez un succès et chaque échec, et affichez le statut après chacun. Le lanceur passe le résultat de `await app.run(argv)` à `process.exit`, le shell voit donc le nombre que le gestionnaire a renvoyé.

```console
$ deno run --allow-env handlers.ts label "The Odyssey"; echo $?
[general] The Odyssey
0
$ deno run --allow-env handlers.ts label; echo $?
label: supply a title
2
$ deno run --allow-env handlers.ts shelve; echo $?
shelve: Error: Shelf C is full
70
```

Avec Node.js, écrivez `npx tsx handlers.ts`, et avec Bun `bun run handlers.ts`. Dans un appelant qui embarque l'application, inspectez le nombre auquel `run` se résout et laissez le processus englobant continuer.
