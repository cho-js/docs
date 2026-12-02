---
description: "Transformez le lanceur d'une application chō en ligne de commande en un exécutable au nom de l'outil, compilé ou installé par une entrée bin."
---

# Distribuer un CLI

Les tutoriels lancent `deno run --allow-env cli.ts label …`. Un utilisateur de l'outil tape `library label …`. Cette page montre trois façons de passer de l'un à l'autre, avec les fichiers `app.ts` et `cli.ts` de [Construire un CLI d'étiquettes de rayon](/fr/command/quick-start) : un exécutable compilé, un lanceur exécutable, et une entrée `bin` d'un paquet npm.

Donnez à `ChoCommand.create` le nom qu'aura l'exécutable. Les lignes d'usage de l'aide et la sortie de `--version` affichent l'option `name`, et non le nom du fichier.

## Compiler un exécutable unique {#compile-one-executable}

Deno et Bun peuvent chacun écrire un fichier unique qui contient l'application et le runtime. L'utilisateur n'a besoin ni du runtime ni du projet.

::: code-group

```sh [Deno]
deno compile --allow-env --output library cli.ts
```

```sh [Bun]
bun build --compile cli.ts --outfile library
```

:::

```console
$ ./library label "The Odyssey" -s classics
[classics] The Odyssey
$ ./library label
Supply a book title.
$ echo $?
2
$ ./library --version
library version 1.0.0
```

Le fichier s'exécute depuis n'importe quel répertoire. Déplacez-le dans un répertoire du `PATH` pour taper `library` seul.

Avec Deno, les permissions données à `deno compile` sont les permissions de l'exécutable. `--allow-env` permet à chō de lire ses deux variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Ajoutez ce dont les commandes ont besoin, par exemple `--allow-read` pour un outil qui lit des fichiers.

## Rendre le lanceur exécutable {#make-the-launcher-executable}

Sur une machine qui dispose du runtime et du projet, une première ligne dans `cli.ts` indique au shell comment exécuter le fichier.

::: code-group

```ts [Deno]
#!/usr/bin/env -S deno run --allow-env
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Node.js]
#!/usr/bin/env -S npx tsx
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

```ts [Bun]
#!/usr/bin/env bun
import process from "node:process";
import { createApp } from "./app.ts";
// … the rest of cli.ts
```

:::

`-S` fait que `env` découpe le reste de la ligne en une commande et ses arguments. Marquez le fichier comme exécutable et lancez-le :

```console
$ chmod +x cli.ts
$ ./cli.ts label "The Odyssey" -s classics
[classics] The Odyssey
```

Le fichier reste dans son projet, où ses imports se résolvent.

- Avec Deno et avec Bun, le fichier peut être lancé par son chemin complet depuis n'importe quel répertoire.
- Avec Bun, un lien symbolique nommé `library` dans un répertoire du `PATH` fonctionne. Avec Deno, non : l'import de `./app.ts` est résolu à côté du lien, et échoue avec `Module not found`. Utilisez le chemin complet, un alias de shell ou l'exécutable compilé.
- Avec Node.js, lancez le fichier depuis le répertoire du projet, où `npx` trouve le `tsx` du projet. Pour installer l'outil et l'utiliser partout, regroupez-le en un bundle, comme le fait la section suivante.

## Installer par une entrée `bin` {#install-through-a-bin-entry}

npm, et les outils qui lisent ses paquets, installent une commande à partir de l'entrée `bin` d'un `package.json`. Le fichier qu'elle nomme doit être du JavaScript que `node` peut exécuter, et commencer par `#!/usr/bin/env node`. L'application est en TypeScript avec des décorateurs : il faut donc d'abord en faire un bundle. Le lanceur, l'application et le framework deviennent un seul fichier JavaScript sans dépendance.

::: code-group

```sh [Deno]
deno bundle --platform=node --output=dist/library.js cli.ts
printf '#!/usr/bin/env node\n' | cat - dist/library.js > dist/tmp && mv dist/tmp dist/library.js
chmod +x dist/library.js
```

```sh [Bun]
bun build cli.ts --target=node --outfile dist/library.js --banner '#!/usr/bin/env node'
chmod +x dist/library.js
```

:::

`deno bundle` est expérimental et le signale lorsqu'il s'exécute. Sa deuxième ligne place le shebang avant le bundle. Les imports de `node:process` restent tels quels : Node.js les fournit.

Nommez le fichier dans `package.json` :

```json
{
  "name": "library",
  "version": "1.0.0",
  "type": "module",
  "bin": { "library": "dist/library.js" },
  "files": ["dist/library.js"]
}
```

`"type": "module"` indique que le bundle est un module ES. Sans cela, Node.js affiche un avertissement avant d'exécuter le fichier. Vérifiez le bundle avec Node.js seul, puis installez le paquet depuis son répertoire :

```console
$ node dist/library.js label "The Odyssey" -s classics
[classics] The Odyssey
$ npm install --global .
$ library label "The Odyssey" -s classics
[classics] The Odyssey
$ library
Usage: library <command> [options] [args]

Library catalog:
  label  Print a label for a book

Options:
  --help     Show this help
  --version  Show the version

Run 'library <command> --help' for help on a command.
```

`npm pack --dry-run` liste ce que le paquet publierait : `dist/library.js` et `package.json`. La commande `cho` de chō est elle-même distribuée sur npm de cette façon, sous la forme d'un seul fichier en bundle derrière une entrée `bin`.

## Le code de sortie est préservé {#the-exit-code-survives}

Sous chaque forme, la dernière ligne du lanceur reste `process.exit(code)` : un script qui appelle `library` lit donc le statut de la commande :

```console
$ library shelve; echo $?
Error: Action 'shelve' not found. Use --help for usage information.
1
```

[Signaler les échecs et les codes de sortie](/fr/command/errors) liste tous les statuts.
