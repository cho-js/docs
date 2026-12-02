---
description: "Déclarez une commande avec @chojs/command, exécutez-la sur Deno, Node.js ou Bun, et lisez sa sortie, son aide et son code de sortie."
---

# Construire un CLI d'étiquettes de rayon

La commande `library label "The Odyssey" --shelf classics` affichera une étiquette. Elle indiquera aussi à un script shell que le titre est manquant. Commencez dans un répertoire de projet : [Mettre en place un projet chō](/fr/guide/getting-started) en crée un pour chaque runtime. Le seul paquet dont ce tutoriel a besoin est `@chojs/command` :

::: code-group

```sh [Deno]
deno add jsr:@chojs/command
```

```sh [Node.js]
npx jsr add @chojs/command
```

```sh [Bun]
bunx jsr add @chojs/command
```

:::

Sur Node.js, le projet doit aussi être un module ES (`"type": "module"` dans `package.json`) et avoir `tsx` installé, comme le fait la page de mise en place : le lanceur ci-dessous utilise un `await` de premier niveau, et `tsx` exécute les décorateurs TypeScript.

## 1. Déclarer la commande {#_1-declare-the-command}

Enregistrez ce fichier sous `app.ts`.

<<< @/examples/command/app.ts

1. `@Help` décrit l'outil et son action. `@Action("label", …)` fait que le premier argument `label` sélectionne cette méthode.
2. `string: ["shelf"]` conserve la valeur du rayon sous forme de texte. `alias` permet à l'appelant d'écrire `-s`. `default` fournit `general` lorsque l'option est absente, et `describe` l'explique dans l'aide.
3. `const [title] = args._` lit le premier argument positionnel. S'il manque, l'action écrit sur stderr et renvoie le statut `2`. En cas de succès, elle affiche l'étiquette et se termine sans valeur, ce qui donne le statut `0`.
4. `@Module` enregistre le contrôleur. `ChoCommand.create` donne à l'analyseur un nom de programme et une version à afficher.

## 2. Raccorder le processus {#_2-connect-the-process}

Enregistrez ce fichier sous `cli.ts` à côté de `app.ts`. Seul ce point d'entrée sait où le processus conserve ses arguments et comment il rapporte un code de sortie.

<<< @/examples/command/cli.ts

`node:process` existe sur Deno, Node.js et Bun : un seul lanceur sert donc les trois. `process.argv.slice(2)` est la liste des arguments sans le runtime ni le nom du script. `run` se résout en un code de sortie et ne termine jamais le processus lui-même. `finally` ferme l'application, ce qui libère ce qu'elle a créé, et `process.exit(code)` rapporte ensuite le statut au shell.

## 3. Essayer le succès, l'aide et l'échec {#_3-try-success-help-and-failure}

::: code-group

```sh [Deno]
deno run --allow-env cli.ts label "The Odyssey" -s classics
deno run --allow-env cli.ts label --help
deno run --allow-env cli.ts label
```

```sh [Node.js]
npx tsx cli.ts label "The Odyssey" -s classics
npx tsx cli.ts label --help
npx tsx cli.ts label
```

```sh [Bun]
bun run cli.ts label "The Odyssey" -s classics
bun run cli.ts label --help
bun run cli.ts label
```

:::

Sur Deno, `--allow-env` est nécessaire parce que chō lit les variables `CHO_DEBUG` et `CHO_DEBUGLOG` lorsqu'il crée l'application ; sans ce flag, Deno s'arrête et demande l'autorisation. `--allow-env=CHO_DEBUG,CHO_DEBUGLOG` accorde ces deux variables et aucune autre.

La première invocation affiche l'étiquette :

```text
[classics] The Odyssey
```

La deuxième affiche l'aide que chō construit à partir de la déclaration :

```text
Usage: library label [options] [args]

Print a label for a book

Options:
  -s, --shelf <value>  Shelf printed on the label (default: general)
  --help               Show this help
  --version            Show the version
```

La dernière écrit `Supply a book title.` sur stderr. Dans un shell POSIX, lancez `echo $?` immédiatement après pour voir le statut `2`.

## Essayez : les réponses que chō donne lui-même {#try-it-the-answers-cho-gives-itself}

Trois lignes de commande n'atteignent jamais `label`. L'application y répond, et le statut indique à un script laquelle il a rencontrée. Écrivez-les après la commande d'exécution de votre runtime (`deno run --allow-env cli.ts`, `npx tsx cli.ts` ou `bun run cli.ts`) :

| Arguments | Sortie | Statut |
| --- | --- | --- |
| aucun | L'aide globale, ci-dessous | `0` |
| `--version` | `library version 1.0.0` | `0` |
| `shelve` | `Error: Action 'shelve' not found. Use --help for usage information.` sur stderr | `1` |

```text
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

## Et ensuite {#next}

- [Choisir une organisation des commandes](/fr/command/commands) : une commande implicite avec `@Main`, ou plusieurs actions nommées.
- [Analyser les flags et les arguments positionnels](/fr/command/flags) et [Écrire une aide fidèle au CLI](/fr/command/help) pour les déclarations utilisées ci-dessus.
- [Tester le contrat du CLI](/fr/command/testing) : appelez `run` avec une liste d'arguments et vérifiez le statut.
- [Créer une commande d'audit de catalogue](/fr/command/file-audit) : un projet complet à commande unique, avec un lecteur de fichiers injecté.
- [Distribuer un CLI](/fr/command/shipping) : comment `cli.ts` devient un exécutable nommé `library`.
