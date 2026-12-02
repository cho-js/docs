---
description: "Utilisez l'injecteur de chō sans répartiteur HTTP, CLI ou de messages. Pour les auteurs de runners et d'extensions."
---

# Utiliser l'injecteur directement

::: warning Pour les auteurs de runners et d'extensions
Cette page s'adresse à qui construit un nouveau type de point d'entrée ou une extension sur le graphe de dépendances de chō. Une application n'en a pas besoin : `@chojs/web`, `@chojs/command` et `@chojs/message` exportent tous les décorateurs et utilitaires de fournisseur qu'une application utilise. `@chojs/core` est interne. Son API, et surtout ses fonctions en `snake_case`, peuvent changer à chaque version, sans version majeure. Fixez la version sur laquelle vous construisez, et vérifiez votre extension à chaque mise à jour.
:::

Utilisez `@chojs/core` lorsqu'un runner a besoin du graphe de dépendances de chō sans répartiteur HTTP, CLI ou de messages.

## Résoudre un service {#resolve-a-service}

Installez `@chojs/core`.

::: code-group

```sh [Deno]
deno add jsr:@chojs/core
```

```sh [Node.js]
npx jsr add @chojs/core
```

```sh [Bun]
bunx jsr add @chojs/core
```

:::

Enregistrez ce fichier sous le nom `main.ts`.

```ts
import { Injectable, Injector, Module, provider, token } from "@chojs/core";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Stamp {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Stamp],
})
class Library {}

const injector = new Injector(Library);
try {
  const stamp = await injector.resolve(Stamp);
  console.log(stamp.branch); // central
} finally {
  await injector.dispose();
}
```

::: code-group

```sh [Deno]
deno run --allow-env main.ts
```

```sh [Node.js]
npx tsx main.ts
```

```sh [Bun]
bun run main.ts
```

:::

Il affiche `central`. Sur Deno, `--allow-env` permet à l'injecteur de lire `CHO_DEBUG` et `CHO_DEBUGLOG` sans demande de permission.

Le constructeur valide les déclarations et les arêtes de dépendance de façon synchrone. `resolve(token, owner?)` initialise les dépendances requises. Le propriétaire est par défaut le module racine. Appelez `await injector.init()` pour initialiser le graphe d'emblée. La libération relâche les valeurs dans l'ordre inverse de leur création.

## Inspecter ou étendre le graphe {#inspect-or-extend-the-graph}

| Point d'entrée | Usage |
| --- | --- |
| [`@chojs/core`](/api/core) | `Injector`, les décorateurs, les utilitaires de fournisseur et de jeton |
| [`@chojs/core/di`](/api/core-di) | Types du graphe, normalisation des décorateurs, enregistrements de métadonnées et utilitaires pour gestionnaires injectables |
| [`@chojs/core/utils`](/api/core-utils) | Composition de middlewares, détection du runtime, accès à l'environnement et journalisation de débogage |
| [`@chojs/core/utils/test_utils`](/api/core-utils-test_utils) | Utilitaires pour exercer les conventions d'appel des décorateurs et capturer la sortie de la console |

`injector.meta` décrit les déclarations et `injector.graph` décrit leurs liens résolus. `injector.modules()` fournit les modules importés avant ceux qui les importent. `injector.controllers()` énumère les contrôleurs dans la portée qui les déclare. Utilisez `node.owner` pour résoudre un contrôleur obtenu par cet itérateur.

## Résoudre dans la portée d'un module {#resolve-in-the-scope-of-a-module}

`resolve(token, owner)` cherche le jeton dans la portée de `owner` : ce que ce module fournit, et ce que ses imports exportent. Enregistrez ce fichier sous le nom `scope.ts` et exécutez-le comme `main.ts`. `Accounts` fournit `Ledger` sans l'exporter, le module racine ne peut donc pas le voir.

```ts
import { Injectable, Injector, isChoError, Module } from "@chojs/core";

@Injectable()
class Ledger {}

@Module({ providers: [Ledger] })
class Accounts {}

@Module({ imports: [Accounts] })
class Library {}

const injector = new Injector(Library);
try {
  const ledger = await injector.resolve(Ledger, Accounts);
  console.log(ledger instanceof Ledger);
  await injector.resolve(Ledger);
} catch (error) {
  if (!isChoError(error, "CHO_CORE_NOT_VISIBLE")) throw error;
  console.log(error.message);
} finally {
  await injector.dispose();
}
```

```text
true
Ledger is not visible in module Library
```

Ajoutez `exports: [Ledger]` à `Accounts` et le second `resolve` réussit. Un répartiteur sur mesure résout un contrôleur dans la portée qui le déclare avec `injector.resolve(controller.token, controller.owner)`. [`CHO_CORE_NOT_VISIBLE`](/fr/reference/error-codes#CHO_CORE_NOT_VISIBLE)

## Voir quel module possède un fournisseur {#see-which-module-owns-a-provider}

Les outils de développement lisent les mêmes déclarations sans rien créer. Installez `@chojs/dev` de la même façon que `@chojs/core`, ajoutez l'import en haut de `main.ts`, et ajoutez les deux autres lignes à la fin.

```ts
import { inspect, toMermaid } from "@chojs/dev";

const graph = inspect(Library);
console.log(toMermaid(graph));
```

Après `central`, l'exécution affiche le graphe sous forme de source Mermaid :

```text
flowchart LR
  subgraph n0["Library"]
    n1["InjectionToken(branch)"]
    n2["Stamp"]
  end
  n2 --> n1
```

`inspect(Library)` lit les déclarations de fournisseurs et les arêtes de dépendance sans exécuter la fabrique de `BRANCH`. La flèche va de `Stamp` vers le jeton de succursale qu'il injecte, à l'intérieur de `Library`. [Inspecter une application](/fr/advanced/inspect-application) · [`ModuleScope`](/api/core#symbol-ModuleScope)

## Composer des middlewares {#compose-middleware}

`compose(middlewares, endpoint)` construit une chaîne qui se termine sans résultat, comme dans un consommateur de messages. La surcharge qui accepte un descripteur de résultat vérifie aussi quelles valeurs un middleware peut renvoyer à la place du résultat en aval. HTTP s'en sert pour les réponses et la CLI pour les codes de sortie. Un second appel à `next()` depuis le même middleware est rejeté.

Un runner de tâches peut utiliser un résultat numérique pour distinguer une tâche terminée d'une tâche ignorée. Donnez à `compose` le type du contexte, le point de terminaison et un prédicat qui reconnaît les résultats valides. Enregistrez ce fichier sous le nom `skip.ts` et exécutez-le comme `main.ts`. Une tâche désactivée se termine avec le statut 2 avant l'exécution du point de terminaison, le fichier affiche donc `2`.

```ts
import { compose, type MiddlewareFn, type ResultKind } from "@chojs/core/utils";

type Job = { name: string; enabled: boolean };
const exitStatus: ResultKind<number> = {
  is: (value): value is number => typeof value === "number" && Number.isInteger(value),
  noun: "exit status",
  name: "an exit status",
};
const skipDisabled: MiddlewareFn<Job, number> = (job, next) =>
  job.enabled ? next() : 2;

const run = compose([skipDisabled], async (job: Job) => {
  console.log(job.name);
  return 0;
}, exitStatus);

console.log(await run({ name: "inventory", enabled: false })); // 2
```

Pour une livraison qui ne peut que réussir ou lever une erreur, omettez le descripteur de résultat et utilisez la surcharge sans valeur de retour. Un middleware peut alors terminer la livraison en retournant avant d'appeler `next`. Appelez `next` une seule fois par invocation. [`compose`](/api/core-utils#symbol-compose)

Pour un exemple fonctionnel de découverte de méthodes sur mesure, voir [Créer un runner pour des méthodes décorées](/fr/advanced/cho-module).
