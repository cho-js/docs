---
description: "Ajoutez une bibliothèque et une deuxième application à un espace de travail chō avec cho add, et lancez chaque application avec cho serve."
---

# Ajouter et lancer des projets de l'espace de travail

Partez d'un espace de travail créé par [`cho new library`](/fr/guide/create-workspace). Les exemples ci-dessous supposent que sa première application s'appelle `api`. Cette page utilise deux commandes, `cho add` et `cho serve`. Lancez-les depuis la racine de l'espace de travail ou un sous-répertoire : toutes deux trouvent l'espace de travail en remontant l'arborescence à la recherche de `cho.json`.

## Partager une bibliothèque entre applications {#share-a-library-between-applications}

Prévisualisez les fichiers et les modifications des manifestes, puis ajoutez la bibliothèque et une deuxième application.

```console
$ cho add shared --type library --yes --dry-run
Dry run: nothing is written, and nothing is run.

  create  libs/shared/package.json
  create  libs/shared/tsconfig.json
  create  libs/shared/mod.ts
  create  libs/shared/mod_test.ts
  update  cho.json

$ cho add shared --type library --yes
$ cho add labels --kind cli --yes
```

Le générateur place la bibliothèque dans `libs/shared` et l'application CLI dans `apps/labels`. Il met à jour `cho.json` et ajoute au besoin le répertoire de l'espace de travail au `package.json` racine. Après chaque projet, il lance l'installeur du runtime de l'espace de travail et affiche ce qu'il faut lancer ensuite : la commande de test d'une bibliothèque, `cho serve labels -- hello` pour l'application CLI.

La bibliothèque exporte du TypeScript simple depuis `mod.ts` : une seule fonction, `greet`. Pour l'utiliser dans la CLI, ajoutez cette entrée aux `dependencies` existantes de `apps/labels/package.json` :

```json
"@library/shared": "*"
```

Le scope du paquet vient du nom du paquet racine. Remplacez `library` par le nom de votre espace de travail. Relancez l'installeur de l'espace de travail à la racine.

::: code-group

```sh [Deno]
deno install
```

```sh [Node.js]
npm install
```

```sh [Bun]
bun install
```

:::

Dans `apps/labels/app.ts`, importez la fonction et appelez-la depuis l'action `hello` générée :

```ts
import { greet } from "@library/shared";

// in HelloCommands
hello(ctx: ChoCommandContext) {
  const name = typeof ctx.args.name === "string" ? ctx.args.name : "world";
  console.log(greet(name));
}
```

Lancez la commande via `cho serve`. La première ligne est la commande qu'il exécute, ici sur Deno :

```console
$ cho serve labels -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada, from shared
```

| Option de `cho add [name]` | Effet |
| --- | --- |
| `--type application\|library` | Choisit un projet exécutable ou un paquet partagé. Par défaut, une application. |
| `--kind web\|cli\|message` | Choisit le modèle d'application. Par défaut, web. Les bibliothèques n'ont pas de genre. |
| `--no-install` | Écrit les fichiers et les manifestes et reporte l'installation des paquets. |
| `--yes`, `-y` | Accepte les valeurs par défaut restantes. Fournissez le nom pour une utilisation sans intervention. |
| `--dry-run` | Affiche les modifications proposées des fichiers et des manifestes sans écrire de fichiers ni lancer l'installeur. |

Choisissez un nom libre à la fois dans la configuration de l'espace de travail et dans le répertoire cible. La CLI lit les manifestes en JSON strict et annule ses modifications de fichiers si une écriture échoue. Un espace de travail a besoin d'un `package.json` racine nommé : les [notes de mise à niveau](/fr/guide/upgrade-notes) traitent des espaces de travail Deno créés par la CLI 3.7, qui n'en ont pas.

## Lancer la bonne application {#run-the-right-application}

```sh
cho serve api                       # restart the web app on file changes
cho serve api --no-watch            # start it once
cho serve api --runtime bun         # use Bun for this invocation
cho serve labels -- hello --name Ada
```

La CLI exécute le fichier d'entrée configuré dans le répertoire du projet. Les applications web et de messages surveillent les fichiers par défaut. L'[application de messages générée](/fr/message/kafka#start-with-the-cli-template) a besoin d'un broker Kafka joignable. Les applications CLI s'exécutent une fois et reçoivent les arguments placés après `--`, y compris des flags tels que `--name`. Un flag placé avant `--` appartient à `cho serve`, et un flag qu'il ne connaît pas est une erreur. Le lanceur affiche sa commande sur la sortie d'erreur standard sous la forme `Running <command>` et laisse la sortie standard à l'application.

### Ce que cho serve exécute {#what-cho-serve-runs}

| Genre de projet | Deno | Node.js | Bun |
| --- | --- | --- | --- |
| `web` | `deno run --allow-net --allow-env --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `message` | `deno run --allow-net --allow-env --allow-read --watch main.ts` | `npx tsx watch main.ts` | `bun --watch main.ts` |
| `cli` | `deno run --allow-env main.ts` | `npx tsx main.ts` | `bun main.ts` |

Sur Deno, chaque genre reçoit `--allow-env`, car chō lit ses variables de débogage dans l'environnement. Un genre qui utilise le réseau reçoit `--allow-net`. Un consommateur de messages reçoit aussi `--allow-read` : la bibliothèque cliente Kafka lit un fichier à son chargement. Si une application a besoin d'une autre permission, Deno la lui demande dans le terminal. Avec `--no-watch`, le flag de surveillance est omis. Une application CLI n'est jamais surveillée.

`--runtime` sélectionne un autre runtime pour une seule exécution. Ce runtime doit d'abord avoir installé l'espace de travail : lancez son installeur à la racine.

### Codes de sortie {#exit-codes}

`cho serve` se termine avec le code de sortie du projet qu'il a exécuté. `cho serve labels -- hello` sort avec `0`, et une action qui renvoie `1` fait sortir `cho serve` avec `1`. Pour un projet terminé par un signal, le code vaut 128 plus le numéro du signal. `cho serve` lui-même sort avec `1` avant d'exécuter quoi que ce soit quand il n'y a pas d'espace de travail, que le projet n'existe pas, que le projet est une bibliothèque, que le fichier d'entrée est manquant, que les paquets ne sont pas installés ou que le runtime n'est pas installé.

Sans nom de projet, `cho serve` sélectionne le projet qui contient le répertoire courant. Depuis la racine, il sélectionne l'unique application, ou vous demande d'en nommer une quand il y en a plusieurs. Une bibliothèque ne peut pas être servie. Si les dépendances de l'espace de travail sont manquantes, lancez la commande d'installation indiquée à la racine de l'espace de travail :

```console
$ cho serve api
Error: The packages of the workspace are not installed. Run deno install at its root, then cho serve again.
```

`cho help add` et `cho help serve` affichent les options disponibles. Pour générer une classe dans une application, voyez [Générer un contrôleur, un service ou un module](/fr/guide/generate).
