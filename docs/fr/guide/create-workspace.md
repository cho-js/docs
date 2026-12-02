---
description: "Installez la commande cho, créez un espace de travail avec cho new, lancez sa première application et lisez ce que le générateur a écrit."
---

# Créer un espace de travail avec la CLI chō

Utilisez `cho new` pour créer un espace de travail et sa première application. Choisissez `web` pour un service HTTP, `cli` pour un outil en ligne de commande ou `message` pour un [consommateur Kafka](/fr/message/kafka#start-with-the-cli-template). Pour un déploiement sur Cloudflare Workers, suivez [Servir une application HTTP sur Cloudflare Workers](/fr/guide/cloudflare-workers).

L'exécutable `cho` a cinq commandes : `new`, `add`, `serve`, [`generate`](/fr/guide/generate) et `help`. Il fonctionne sur Deno, sur Node.js 24 ou ultérieur et sur Bun 1.3.4 ou ultérieur.

## Installer la commande {#install-the-command}

Installez l'exécutable `cho` avec le runtime que vous utilisez pour le développement. Choisissez une seule commande.

::: code-group

```sh [Deno]
deno install --global --allow-env --allow-read --allow-write --allow-run --name cho jsr:@chojs/cli
```

```sh [Node.js]
npm install --global @chojs/cli
```

```sh [Bun]
bun add --global @chojs/cli
```

:::

Sur Deno, les quatre flags sont les permissions dont les commandes ont besoin : elles lisent et écrivent l'espace de travail, et exécutent `git` et l'installateur. `cho --version` affiche la version installée, sous la forme `cho version 3.9.1`.

Pour exécuter une commande sans installer l'outil, placez devant elle le lanceur de votre runtime. Tout ce qui suit le nom du paquet constitue la ligne de commande de `cho`.

::: code-group

```sh [Deno]
deno run --allow-env jsr:@chojs/cli --help
```

```sh [Node.js]
npx @chojs/cli --help
```

```sh [Bun]
bunx @chojs/cli --help
```

:::

## Créer et démarrer un projet web {#create-and-start-a-web-project}

Depuis le répertoire parent de votre nouvel espace de travail, exécutez `cho new library`. La commande pose six questions. Appuyez sur Entrée à chacune pour accepter la réponse affichée ici.

```console
$ cho new library
✔ What are you building? · A web application
✔ Runtime · Deno
✔ Project name · api
✔ Folder of the projects · apps
✔ Initialize a git repository? · Yes
✔ Install the dependencies? · Yes
Created library (10 files)
Running git init --quiet
Running deno install

  cd library
  cho serve api
```

Le runtime proposé est celui sur lequel `cho` s'exécute lui-même, et l'installateur est celui de ce runtime : `deno install`, `npm install` ou `bun install`. Sa sortie apparaît sous sa ligne. Dans un dépôt Git existant, la question sur Git n'est pas posée. Les dernières lignes sont les commandes à exécuter ensuite :

```console
$ cd library
$ cho serve api
Running deno run --allow-net --allow-env --watch main.ts
api is listening on http://localhost:3000
```

La première ligne est la commande que `cho serve` exécute pour le runtime de l'espace de travail : `npx tsx watch main.ts` sur Node.js, `bun --watch main.ts` sur Bun. Dans un second terminal, interrogez la route générée :

```console
$ curl http://localhost:3000/
{"message":"Hello from api"}
```

Modifiez le gestionnaire dans `apps/api/app.ts` pour changer la réponse JSON. Le serveur redémarre lorsque vous enregistrez. Arrêtez-le avec Ctrl+C.

## Démarrer un projet en ligne de commande {#start-a-command-line-project}

Pour un modèle de départ CLI, sélectionnez **A command-line tool** à la première question, ou passez `--kind cli`. Son nom de projet par défaut est `cli` et sa première commande est `hello`. `cho serve` passe à l'outil les mots qui suivent `--`, l'exécute une fois et se termine avec son code de sortie.

```console
$ cho serve cli -- hello --name Ada
Running deno run --allow-env main.ts hello --name Ada
Hello, Ada!
```

## Ce que le générateur a écrit {#what-the-generator-wrote}

```text
library/
  cho.json           the settings of the workspace, read by cho
  package.json       the workspace: its name, and the folders of its projects
  .npmrc             the JSR registry, for the @chojs packages
  .gitignore
  README.md          the commands of each runtime, for running without cho
  apps/
    api/
      package.json   the project: its name and its dependencies
      tsconfig.json  the TypeScript settings, for the editor and a type check
      main.ts        the entry point: creates the application and serves it
      app.ts         the application: a controller and the root module, AppModule
      app_test.ts    its tests
```

- **L'espace de travail est le même sur Deno, Node.js et Bun.** Tous trois lisent `package.json` et ses `workspaces`, et les paquets chō proviennent de JSR par son registre npm. Il n'y a pas de `deno.json`.
- **Un projet n'a pas de scripts.** Aucune commande unique n'exécute un projet sur les trois runtimes : il n'y a donc pas de `npm start`. `cho serve` est cette commande. Le `README.md` généré liste les commandes de chaque runtime pour exécuter un projet sans `cho`.
- **Chaque projet installe `tsx` et `@types/node`.** Node.js n'exécute pas les décorateurs TypeScript : c'est donc `tsx` qui y exécute le projet et ses tests. Les tests importent `node:test`, et les types servent à cet import.
- **Aucun linter ni formateur n'est installé.**

Pour utiliser un autre runtime le temps d'une exécution, passez `--runtime`, comme dans `cho serve api --runtime bun`. Ce runtime doit d'abord avoir installé l'espace de travail : chaque installateur organise `node_modules` à sa manière, exécutez donc `bun install` à la racine avant la première exécution avec Bun.

### Exécuter l'application et ses tests sans cho {#run-the-application-and-its-tests-without-cho}

Exécutez ces commandes depuis `apps/api`. Ce sont celles que `cho serve` utilise, et celles du `README.md` généré.

::: code-group

```sh [Deno]
deno run --allow-net --allow-env main.ts
deno test --allow-env
```

```sh [Node.js]
npx tsx main.ts
npx tsx --test
```

```sh [Bun]
bun main.ts
bun test
```

:::

Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans lui, Deno s'arrête et demande la permission. Le test généré appelle le gestionnaire de l'application avec une `Request` : il n'ouvre donc aucun port. Il utilise `node:test`, qui fonctionne sur les trois runtimes.

## Choisir tous les réglages sur la ligne de commande {#choose-all-settings-on-the-command-line}

Par exemple, ceci crée un projet en ligne de commande Bun dans `library-tools/tools/catalog` et saute l'installation et l'initialisation de Git.

```console
$ cho new library-tools --kind cli --runtime bun --apps-dir tools --project catalog --no-install --no-git --yes
Created library-tools (10 files)

  cd library-tools
  bun install
  cho serve catalog -- hello
```

| Argument ou flag | Signification | Valeur par défaut |
| --- | --- | --- |
| `[name]` | Dossier du nouvel espace de travail | Demandé de façon interactive |
| `--kind` | Modèle du premier projet, `web`, `cli` ou `message` | `web` |
| `--runtime` | Runtime de l'espace de travail, `deno`, `node` ou `bun` | Runtime qui héberge la CLI |
| `--project` | Nom du premier projet | `api` pour le web, `cli` pour les commandes, `worker` pour les messages |
| `--apps-dir` | Répertoire qui contient les projets | `apps` |
| `--no-git` | Sauter l'initialisation de Git | Initialiser en dehors d'un dépôt existant |
| `--no-install` | Sauter l'installation des dépendances | Installer les dépendances |
| `--dry-run` | Prévisualiser les fichiers et les étapes sans écrire ni installer | Appliquer les modifications |
| `--yes`, `-y` | Accepter les valeurs par défaut pour les questions sans réponse | Demander les réponses manquantes |

Le nom de l'espace de travail, le nom du projet et le dossier des projets suivent une même règle : une lettre minuscule, puis des lettres minuscules, des chiffres ou des traits d'union, 64 caractères au plus. Les noms que Windows réserve aux périphériques sont refusés : `con`, `prn`, `aux`, `nul`, `com1` à `com9` et `lpt1` à `lpt9`. Choisissez un nouveau nom de dossier, même si un dossier existant est vide. Le nom de l'espace de travail n'a pas de valeur par défaut : pour une utilisation sans surveillance, passez-le donc avec `--yes`. Sans terminal, une question restée ouverte est une erreur et aucune valeur par défaut n'est prise silencieusement. Ctrl+C pendant une question quitte avec le statut 130 avant l'écriture des fichiers. Si l'installation ou l'initialisation de Git échoue ensuite, la CLI conserve l'espace de travail généré, quitte avec le statut 1 et affiche la commande à relancer.

Utilisez `cho help new` pour voir les options et `cho --version` pour identifier l'exécutable installé.

## Lire le manifeste de l'espace de travail {#read-the-workspace-manifest}

À la racine de l'espace de travail, `cho.json` consigne le runtime, les répertoires des applications et des bibliothèques, et l'emplacement de chaque projet. Les chemins de projet dans `root` sont relatifs à l'espace de travail. Les chemins du point d'entrée et du module sont relatifs à ce projet.

```json
{
  "$schema": "https://chojs.io/schema/cho.v1.json",
  "version": 1,
  "runtime": "node",
  "appsDir": "apps",
  "libsDir": "libs",
  "projects": {
    "api": { "type": "application", "kind": "web", "root": "apps/api", "entry": "main.ts", "module": "app.ts" }
  }
}
```

Les entrées d'application existantes peuvent omettre `type`. Une entrée de bibliothèque utilise `type: "library"` et a `mod.ts` comme point d'entrée par défaut. Suivez [Ajouter et lancer des projets de l'espace de travail](/fr/guide/workspace-projects) pour ajouter une bibliothèque partagée et l'utiliser depuis une autre application.

Les éditeurs peuvent utiliser le [schéma de l'espace de travail](/schema/cho.v1.json) pour la complétion et la validation. Pour ajouter une route ou une commande à l'application générée, suivez [Servir un livre en JSON](/fr/web/quick-start) ou [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start).
