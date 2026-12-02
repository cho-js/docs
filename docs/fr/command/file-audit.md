---
description: "Créez une CLI à commande unique qui vérifie qu'un fichier de catalogue n'a pas d'identifiants en double, et testez-la sans lire le disque."
---

# Créer une commande d'audit de catalogue

L'import d'un catalogue doit s'arrêter si deux enregistrements utilisent le même identifiant. Écrivez une CLI qui vérifie un fichier et renvoie un statut adapté à un script shell. Testez ensuite la détection des doublons sans lire le système de fichiers. Les mêmes fichiers s'exécutent sur Deno, Node.js et Bun.

Ce tutoriel réunit ce que les pages précédentes présentent un élément à la fois. Si un terme est nouveau, lisez d'abord sa page :

| Utilisé ici | Présenté dans |
| --- | --- |
| `@Main`, une commande implicite | [Choisir une organisation des commandes](/fr/command/commands) |
| `token` et `provider`, une valeur qui n'est pas une classe | [Fournir des valeurs avec des jetons et des fabriques](/fr/di/providers) |
| `overrides`, le remplacement d'un fournisseur dans un test | [Tester le contrat du CLI](/fr/command/testing) |
| Le lanceur `cli.ts` et la commande d'installation | [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) |

## 1. Injecter l'opération de lecture {#_1-inject-the-input-operation}

Dans un répertoire où `@chojs/command` est installé, enregistrez ce qui suit sous le nom `app.ts`. Le fichier d'entrée contient un identifiant par ligne non vide. La commande reçoit une fonction de lecture de ces identifiants par le jeton `READ_CATALOG`.

<<< @/examples/audit/app.ts

1. `READ_CATALOG` nomme une fonction qui renvoie un tableau d'identifiants de façon asynchrone. Le contrôleur déclare ce jeton comme dépendance de son constructeur.
2. Dans `factory: () => async () => …`, l'injecteur appelle la fonction externe une fois pour obtenir le lecteur. Chaque appel à `this.read()` ouvre le fichier actuel et lit un contenu à jour. `readFile` vient de `node:fs/promises`, que les trois runtimes fournissent.
3. `@Main()` sélectionne `check` lorsque l'exécutable s'exécute. `seen` appartient à cette invocation, deux exécutions de la même application partent donc d'ensembles indépendants.
4. La branche du doublon écrit un diagnostic et renvoie `1`. Atteindre la fin affiche le décompte et renvoie `0`, que le lanceur transmet au shell.

## 2. Exposer le statut au shell {#_2-expose-the-status-to-the-shell}

Enregistrez le lanceur sous le nom `cli.ts` à côté de `app.ts`. C'est le lanceur du tutoriel des étiquettes de rayon, inchangé : les deux exemples exportent une fonction `createApp`.

<<< @/examples/audit/cli.ts

Exécutez ce qui suit dans un shell POSIX :

::: code-group

```sh [Deno]
printf 'A17\nB21\n' > catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
printf 'A17\n' >> catalog.txt
deno run --allow-env --allow-read=catalog.txt cli.ts
echo $?
```

```sh [Node.js]
printf 'A17\nB21\n' > catalog.txt
npx tsx cli.ts
printf 'A17\n' >> catalog.txt
npx tsx cli.ts
echo $?
```

```sh [Bun]
printf 'A17\nB21\n' > catalog.txt
bun run cli.ts
printf 'A17\n' >> catalog.txt
bun run cli.ts
echo $?
```

:::

```text
Checked 2 identifiers
Duplicate identifier: A17
1
```

La première invocation affiche `Checked 2 identifiers`. La seconde signale `Duplicate identifier: A17` sur stderr et se termine avec le statut `1`. [`@Main`](/api/command#symbol-Main) reçoit l'invocation directement, il n'y a donc pas de mot d'action `audit`.

Sur Deno, `--allow-read=catalog.txt` permet au lecteur d'ouvrir ce seul fichier, et `--allow-env` permet à chō de lire ses deux variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans l'un ou l'autre flag, Deno s'arrête et demande la permission.

## 3. Remplacer l'accès au disque dans un test {#_3-replace-disk-access-in-a-test}

Enregistrez sous le nom `audit_test.ts`. Le remplacement fournit le contenu du fichier en mémoire, le test ne lit donc aucun fichier de catalogue et n'a besoin d'aucune permission de lecture.

<<< @/examples/audit/audit_test.ts

::: code-group

```sh [Deno]
deno test audit_test.ts
```

```sh [Node.js]
npx tsx --test audit_test.ts
```

```sh [Bun]
bun test audit_test.ts
```

:::

Deux tests réussissent. Seules les données du faux lecteur diffèrent entre le cas en échec et le cas réussi, et les deux exécutent la vraie méthode `check` par `run([])`, l'appel que fait le lanceur. Ni la détection des doublons ni le test ne dépendent d'une API de système de fichiers.

## Essayez : auditer un fichier manquant {#try-it-audit-a-missing-file}

Supprimez `catalog.txt` et exécutez de nouveau le lanceur. Le lecteur rejette sa promesse, aucun gestionnaire d'erreurs n'est déclaré, et chō affiche l'erreur avec le statut `1` :

```console
$ rm catalog.txt
$ deno run --allow-env --allow-read=catalog.txt cli.ts
Error: ENOENT: no such file or directory, open 'catalog.txt'
$ echo $?
1
```

Avec Node.js, écrivez `npx tsx cli.ts`, et avec Bun `bun run cli.ts`. Pour donner à cet échec son propre statut et son propre message, ajoutez `onError` à `ChoCommand.create`, comme le montre [Signaler les échecs et les codes de sortie](/fr/command/errors).
