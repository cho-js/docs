---
description: "Testez une application en ligne de commande avec node:test sur Deno, Node.js et Bun : appelez run, vérifiez le code de sortie et capturez la sortie."
---

# Tester le contrat du CLI

Appelez `run` avec les mêmes mots qu'un shell fournirait, vérifiez le code de sortie et fermez l'application. Cela exerce la sélection de l'action et l'analyse sans lancer de processus.

Les tests de cette page utilisent `node:test` et `node:assert/strict`, que Deno, Node.js et Bun fournissent tous. Un même fichier de test s'exécute sur les trois.

## Tester l'application d'étiquettes de rayon {#test-the-shelf-label-application}

Enregistrez ce fichier sous `cli_test.ts` à côté du `app.ts` de [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start).

<<< @/examples/command/cli_test.ts

::: code-group

```sh [Deno]
deno test cli_test.ts
```

```sh [Node.js]
npx tsx --test cli_test.ts
```

```sh [Bun]
bun test cli_test.ts
```

:::

Chaque lanceur de tests signale un test réussi. La sortie des quatre exécutions apparaît avec lui : l'étiquette, `Supply a book title.`, l'erreur d'action inconnue et l'aide de `label`. La section suivante retire cette sortie du rapport et la vérifie.

Le test importe `app.ts`, et non `cli.ts` : le lanceur lirait les arguments du lanceur de tests et terminerait le processus. Créez l'application dans le test et fermez-la dans `finally`, afin qu'une assertion en échec libère tout de même ce que l'application a créé.

## Capturer ce qu'une commande affiche {#capture-what-a-command-prints}

Une commande affiche avec `console.log`. Remplacez la fonction le temps d'une exécution, collectez les lignes et restaurez-la. Enregistrez ce fichier sous `output_test.ts` à côté de `app.ts` :

<<< @/examples/command/output_test.ts

Lancez-le comme ci-dessus, avec `output_test.ts` comme fichier. Trois tests réussissent, et rien n'est affiché en dehors du rapport.

- `run("label", "The Odyssey", "-s", "classics")` donne le titre comme un seul élément du tableau, comme le fait un shell pour un argument entre guillemets.
- `run("label", "The", "Odyssey")` est ce que le shell passe pour un titre sans guillemets. La commande affiche `[general] The` : le deuxième mot est un autre argument positionnel. Le test sépare ce qui relève du découpage par le shell de ce qui relève de la commande.
- Les diagnostics passent par `console.error`. Capturez-le de la même façon pour vérifier `Supply a book title.`.

L'utilitaire remplace une fonction globale au processus : gardez donc ces tests séquentiels. `node:test` exécute les tests d'un fichier l'un après l'autre.

## Vérifier les effets de bord séparément {#verify-side-effects-separately}

Lorsque l'affichage ou la persistance fait partie du contrat, injectez dans l'action un objet d'écriture ou de stockage. Dans le test, remplacez son jeton par une fabrique qui renvoie une implémentation en mémoire, puis inspectez ce que cette implémentation a enregistré. Les tests s'exécutent ainsi sans modifier une console globale au processus. L'option `overrides` de `ChoCommand.create` remplace des fournisseurs déclarés, où qu'ils soient dans le graphe des modules. Un remplacement qui ne remplace rien est une erreur : un test périmé échoue donc bruyamment. [Créer une commande d'audit de catalogue](/fr/command/file-audit#_3-replace-disk-access-in-a-test) remplace un lecteur de fichiers de cette façon.

Utilisez un sous-processus lorsque le comportement testé est l'exécutable lui-même, y compris la façon dont il transmet un statut au shell.

## Vérifier ce que l'aide crée {#check-what-help-creates}

L'aide doit aboutir sans toucher à aucune fabrique, et une commande doit créer ses dépendances une seule fois. Un remplacement qui compte ses appels vérifie les deux. Enregistrez ce fichier sous `lazy_test.ts` :

<<< @/examples/command/lazy_test.ts

`overdue --help` renvoie `0` et le compteur reste à zéro. Deux exécutions de `overdue` appellent la fabrique une seule fois. Une commande réelle qui dépend d'une fabrique en échec suit la politique d'erreurs de [Signaler les échecs et les codes de sortie](/fr/command/errors).

## Essayez : exécuter tous les tests du dossier {#try-it-run-every-test-of-the-folder}

Sans nom de fichier, chaque lanceur de tests trouve les fichiers dont le nom se termine par `_test.ts`.

::: code-group

```sh [Deno]
deno test
```

```sh [Node.js]
npx tsx --test
```

```sh [Bun]
bun test
```

:::

Avec les trois fichiers de cette page, le rapport se termine par cinq tests réussis :

```text
ok | 5 passed | 0 failed (76ms)
```

C'est la dernière ligne sur Deno, où le temps varie. Node.js affiche `ℹ pass 5`, et Bun `5 pass`.
