---
description: "Choisissez entre une commande implicite @Main et des commandes nommées @Action, et apprenez les règles des noms, des groupes et des commandes héritées."
---

# Choisir une organisation des commandes

Utilisez [`@Main`](/api/command#symbol-Main) lorsque l'exécutable accepte directement des arguments, comme dans `library "The Odyssey"`. Utilisez `@Action("label")` lorsque le premier mot sélectionne une sous-commande, comme dans `library label "The Odyssey"`.

## Une commande implicite {#one-implicit-command}

Enregistrez sous le nom `count.ts`, dans un projet où `@chojs/command` est installé ([Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) donne la commande d'installation).

<<< @/examples/command/count.ts

::: code-group

```sh [Deno]
deno run --allow-env count.ts a b
```

```sh [Node.js]
npx tsx count.ts a b
```

```sh [Bun]
bun run count.ts a b
```

:::

Chacune affiche `main: 2`. `Count` est enregistré dans la liste `controllers` du module, et c'est le module que `ChoCommand.create` reçoit. Le contexte identifie la commande comme `"main"`. Tous les arguments positionnels restent disponibles pour le gestionnaire : aucun mot n'est pris pour un nom de commande, `count.ts label x` affiche donc aussi `main: 2`. Le premier argument de `@Main` déclare les flags de la commande, comme le fait le second argument de `@Action` : `count.ts -q a b` n'affiche rien. [Écrire une aide fidèle au CLI](/fr/command/help#a-single-command) montre ce que `count.ts --help` affiche. Sur Deno, `--allow-env` permet à chō de lire ses deux variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`, sans que Deno s'arrête pour demander.

## Actions nommées {#named-actions}

Utilisez `@Action(name, flags?)` sur chaque méthode d'instance publique et enregistrez son contrôleur. Une action reçoit ses arguments sans le nom qui a correspondu. [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) montre une action, un module et un point d'entrée de processus complets.

Une application de commandes doit déclarer soit un seul `@Main`, soit une ou plusieurs actions nommées. chō vérifie le graphe de modules complet à la création, un second `@Main` dans un module importé échoue donc aussi. Les méthodes utilitaires ordinaires d'un contrôleur restent privées à son implémentation, sauf si elles sont décorées comme commandes.

Les règles pour un nom et pour la méthode qui le porte :

- Un nom est une chaîne non vide, sans espace blanc, qui ne commence pas par `-`. Tout autre caractère est permis : `x-y`, `v1.2` et `42` sont des noms.
- Les noms partagent un seul espace de noms dans toute l'application. Deux actions de même nom, quels que soient les contrôleurs ou les modules, sont une erreur.
- Il n'y a pas de sous-commandes imbriquées. `library shelf add` est l'action `shelf` avec l'argument positionnel `add`, et non une action `add` dans un groupe `shelf`.
- Une méthode de commande est une méthode publique, non statique, dont le nom est une chaîne, et elle porte au plus un `@Main` ou un `@Action`.

Chaque règle enfreinte est une `ChoError` avec un code. Une erreur dans un décorateur est levée à la définition de la classe. Une erreur dans l'application prise dans son ensemble est levée par `ChoCommand.create`.

| Erreur | Levée par | Code |
| --- | --- | --- |
| Un nom vide, qui contient un espace blanc ou qui commence par `-` | Le décorateur | `CHO_COMMAND_INVALID_ARGUMENT` |
| `@Main` ou `@Action` sur une méthode statique, `#private` ou nommée par un symbole | Le décorateur | `CHO_COMMAND_INVALID_TARGET` |
| Un second `@Main` ou `@Action` sur une même méthode | Le décorateur | `CHO_COMMAND_DUPLICATE_DECORATOR` |
| Aucune commande dans l'application | `ChoCommand.create` | `CHO_COMMAND_NO_COMMANDS` |
| `@Main` et `@Action` ensemble | `ChoCommand.create` | `CHO_COMMAND_MIXED_COMMANDS` |
| Plus d'un `@Main` | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_MAIN` |
| Deux actions de même nom | `ChoCommand.create` | `CHO_COMMAND_DUPLICATE_ACTION` |

Le message d'un doublon nomme les deux méthodes : `Duplicate @Action("label"): declared on Catalog.label and Labels.print`. [Signaler les échecs et les codes de sortie](/fr/command/errors#fail-at-startup) montre comment tester un code.

## Grouper et étendre les commandes {#group-and-extend-commands}

Les contrôleurs peuvent regrouper des actions, par exemple l'inventaire et les rapports. Donnez à chaque contrôleur un titre [`@Help`](/api/command#symbol-Help) pour regrouper ces actions dans l'aide globale. Les actions d'un contrôleur qui n'en a pas sont listées sous `Commands`. [Écrire une aide fidèle au CLI](/fr/command/help) affiche les deux. Des modules distincts peuvent posséder leurs fournisseurs tout en apportant des commandes au même exécutable.

Une sous-classe hérite des commandes décorées de sa classe de base. Une redéfinition conserve la commande héritée, sauf si elle en déclare une elle-même : `@Help` ou `@Middlewares` sur la redéfinition s'ajoutent à ce que le parent a déclaré, et `@Action(…)` sur celle-ci remplace la commande. Enregistrez sous le nom `archive.ts` :

<<< @/examples/command/archive.ts

Seul `Archive` est un contrôleur. Sa méthode `list` redéfinit la méthode de base et répond toujours à l'action `list` :

```console
$ deno run --allow-env archive.ts list classics
Archive
Books on shelf classics
$ deno run --allow-env archive.ts
Usage: library <command> [options] [args]

Commands:
  list   List the books of a shelf
  count

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

Avec Node.js, écrivez `npx tsx archive.ts`, et avec Bun `bun run archive.ts`. Consultez l'aide globale après avoir déplacé des commandes entre contrôleurs pour vérifier les noms publics et le regroupement.

## Trouver le module derrière une commande {#find-the-module-behind-a-command}

Dans [Créer une commande d'audit de catalogue](/fr/command/file-audit), le module racine est exporté sous le nom `AuditModule`. L'inspecteur qui liste ses commandes se trouve dans `@chojs/dev`, un paquet destiné au développement :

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

Enregistrez sous le nom `inspect.ts` à côté du `app.ts` de l'audit :

<<< @/examples/audit/inspect.ts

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
COMMAND
main  Audit.check  AuditModule
```

Le tableau identifie `Audit.check` et le module qui le possède. Passez la classe du module pour inspecter une CLI. Le lecteur de fichier et l'action ne s'exécutent pas lorsque chō lit leurs déclarations. [Inspecter une application](/fr/advanced/inspect-application)

## Essayez : mélanger les deux organisations {#try-it-mix-the-two-layouts}

Dans `count.ts`, importez `Action` et ajoutez une seconde méthode à `Count` :

```ts
@Action("total")
total() {}
```

Exécutez de nouveau le fichier. `ChoCommand.create` lève une erreur avant la lecture de toute ligne de commande, et le runtime affiche l'erreur avec sa pile d'appels :

```text
ChoError: Mixing @Main and @Action methods in the same application is not allowed
```

Son `code` est `CHO_COMMAND_MIXED_COMMANDS`. Retirez `@Main()` de `count`, ou retirez `total`, pour choisir une organisation.
