---
description: "Lisez les variables d'environnement et détectez le runtime avec env, envBool, envNum et engine, sur Deno, Node.js, Bun et Cloudflare Workers."
---

# Lire la configuration sur tous les runtimes

Les applications web, de commandes et de messages peuvent importer les mêmes utilitaires d'environnement depuis leur propre paquet. Par exemple, un consommateur de messages peut lire l'URL de son broker et sa configuration au démarrage. Dans un projet où `@chojs/message` est installé, enregistrez ceci sous le nom `config.ts` :

```ts
import { engine, env, envBool, envNum } from "@chojs/message";

const broker = env("NATS_URL") ?? "localhost:4222";
const verbose = envBool("VERBOSE");
const configured = envNum("BATCH_SIZE");
const batchSize = Number.isInteger(configured) && configured > 0 ? configured : 50;
if (verbose) console.log(engine(), broker, batchSize);
```

Exécutez-le avec deux variables définies. Sur Deno, `--allow-env` accorde l'accès à l'environnement. chō lui-même y lit `CHO_DEBUG` et `CHO_DEBUGLOG` à la création d'une application : les commandes Deno de ce site passent donc toujours ce flag.

::: code-group

```sh [Deno]
VERBOSE=1 BATCH_SIZE=200 deno run --allow-env config.ts
```

```sh [Node.js]
VERBOSE=1 BATCH_SIZE=200 npx tsx config.ts
```

```sh [Bun]
VERBOSE=1 BATCH_SIZE=200 bun run config.ts
```

:::

La sortie est le runtime, le broker et la taille de lot : `deno localhost:4222 200` sur Deno, avec `node` ou `bun` comme premier mot sur les deux autres. Lorsque `BATCH_SIZE` est vide ou absente, la dernière valeur est la valeur de repli, `50`.

| Export | Comportement |
| --- | --- |
| `env(key)` | Renvoie une chaîne (y compris une chaîne vide), ou `undefined` si la variable est absente ou inaccessible. |
| `envBool(key)` | Accepte `1`, `true`, `yes` et `on`, sans tenir compte de la casse. Toute autre valeur donne `false`. |
| `envNum(key)` | Applique la conversion `Number` de JavaScript. Une valeur manquante, vide ou non numérique donne `NaN`. |
| `engine(): EngineType` | Identifie l'hôte courant comme `node`, `deno`, `bun`, `workerd`, `edge` ou `unknown`. Voir [Compatibilité des runtimes](/fr/reference/compatibility) pour choisir un adaptateur. |

Comme `envNum` renvoie `NaN` pour une variable qui n'est pas un nombre, vérifiez le résultat avant de l'utiliser, comme le fait `batchSize` ci-dessus.

## Fournir les bindings d'un Worker avant le démarrage {#supply-worker-bindings-before-startup}

Un Worker n'a pas de `process.env`. Dans le point d'entrée d'un [Worker](/fr/guide/cloudflare-workers), commencez par transmettre ses bindings à `setEnv` :

```ts
import { env as bindings } from "cloudflare:workers";
import { env, setEnv, type EnvSource } from "@chojs/web";

const source: EnvSource = bindings;
setEnv(source);
const branch = env("BRANCH") ?? "central";
```

Appelez `setEnv` avant de créer l'application pour que le code de démarrage et les loggers nouvellement créés voient les bindings. La source configurée est partagée par les trois paquets d'application pendant toute la durée du programme. Fournissez ici les réglages communs à tout le déploiement et gardez les valeurs propres à une requête dans le contexte de la requête.

Une `EnvSource` peut aussi être une fonction de recherche telle que `key => settings.get(key)`. chō y cherche en premier. Si le résultat n'est pas une chaîne ou si la recherche lève une erreur, il essaie `process.env` lorsqu'il est disponible. Utilisez `setEnv(undefined)` pour rétablir la recherche dans le processus. Les utilitaires sont aussi exportés par [`@chojs/core/utils`](/api/core-utils), le paquet interne depuis lequel les paquets du framework les importent. Une application les importe depuis son paquet d'application. Un projet dans une version antérieure à 3.8.0 n'a pas ces exports : voir les [notes de mise à niveau](/fr/guide/upgrade-notes).
