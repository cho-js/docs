---
description: "Créez un nouveau type de point d'entrée sur chō, une tâche nommée, avec un décorateur de méthode et un runner au-dessus de l'injecteur."
---

# Créer un runner pour des méthodes décorées

::: warning Pour les auteurs de runners et d'extensions
Cette page s'adresse à qui ajoute un nouveau type de point d'entrée à chō. Une application n'en a pas besoin. Elle utilise `@chojs/core`, qui est interne : son API, et surtout ses fonctions en `snake_case`, peuvent changer à chaque version, sans version majeure. Fixez la version sur laquelle vous construisez, et vérifiez votre extension à chaque mise à jour.
:::

Un adaptateur de transport consomme des routes que chō comprend déjà. Un paquet qui introduit un nouveau type de point d'entrée doit en plus décrire et découvrir lui-même les méthodes. Cet exemple implémente une tâche nommée qui s'exécute à la demande.

## Déclarer une tâche {#declare-a-job}

Installez `@chojs/core` comme dans [Utiliser l'injecteur directement](/fr/advanced/core#resolve-a-service). Enregistrez le décorateur sous le nom `job.ts`.

<<< @/examples/jobs/job.ts

`@Job("refresh")` appelle [`decorated_method`](/api/core-di#symbol-decorated_method) pour normaliser les arguments des décorateurs standard et hérités. Il écrit un symbole propre au paquet dans les métadonnées de la méthode.

## Découvrir et exécuter les tâches {#discover-and-run-the-jobs}

Enregistrez le runner à côté, sous le nom `main.ts`.

<<< @/examples/jobs/main.ts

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

```text
Jobs: refresh, reindex
Catalog refreshed
```

1. `injector.controllers()` fournit chaque contrôleur avec le module qui le déclare. Le runner ne lit que les méthodes qui portent le symbole de tâche et rejette les noms publics en double.
2. La liste des noms est affichée avant la création du moindre contrôleur. Lister les tâches reste donc indépendant des ressources dont une tâche a besoin.
3. L'appel de la fonction enregistrée résout le contrôleur dans `node.owner` et invoque la méthode sur l'instance, en préservant `this`.
4. `finally` libère l'injecteur, en cas de succès comme en cas d'échec.

## Essayez {#try-it}

Remplacez `@Job("reindex")` par `@Job("refresh")` et exécutez de nouveau `main.ts`. La découverte échoue avant l'exécution de l'une ou l'autre tâche : le processus se termine sur l'erreur non interceptée `Error: Duplicate job: refresh`, et n'affiche ni la liste ni `Catalog refreshed`.

## Étendre le contrat {#extend-the-contract}

Pour prendre en charge les middlewares, décidez de ce que renvoie l'appel en aval. Rassemblez les middlewares du module déclarant, du contrôleur et de la méthode, dans cet ordre. Utilisez [`resolve_handle`](/api/core-di#symbol-resolve_handle) pour les classes de middleware injectables et [`compose`](/api/core-utils#symbol-compose) de `@chojs/core/utils` pour la distribution. Définissez si les erreurs se propagent, sont traduites ou sont considérées comme réglées. Publiez cette sémantique avec votre décorateur et vos types de contexte.

Testez l'extension avec des décorateurs standard et hérités, des méthodes héritées, des noms en double et une tâche asynchrone qui échoue.

## Exercer les deux conventions de décorateurs {#exercise-both-decorator-conventions}

Les utilitaires de test du cœur peuvent appliquer `Job` à une méthode ordinaire dans les deux formes d'appel prises en charge. Utilisez une méthode ou une classe neuve pour chaque cas, afin que les métadonnées d'un cas ne puissent pas satisfaire l'autre. Enregistrez ce fichier sous le nom `conventions.ts` à côté de `job.ts` et exécutez-le comme `main.ts`.

```ts
import { read_method_metadata } from "@chojs/core/di";
import { legacy, tc39, tc39_record } from "@chojs/core/utils/test_utils";
import { Job } from "./job.ts";

class OlderJobs { refresh() {} }
legacy(Job("refresh"), OlderJobs, "refresh");
console.log(read_method_metadata(OlderJobs, "refresh"));

class StandardJobs { refresh() {} }
const method = StandardJobs.prototype.refresh;
tc39(Job("refresh"), method, "refresh");
console.log(tc39_record(method, "refresh"));
```

Les deux enregistrements portent le symbole de la tâche et le nom `refresh`. Sur Deno, la sortie est :

```text
{ Symbol(library.jobs.name): "refresh" }
{ Symbol(library.jobs.name): "refresh" }
```

Node.js et Bun affichent les deux mêmes enregistrements dans leur propre format.

## Capturer la sortie d'une exécution {#capture-the-output-of-a-run}

Pour une extension CLI, capturez ensemble la sortie publique et le résultat numérique. Enregistrez ce fichier sous le nom `capture.ts` et exécutez-le de la même façon. Il affiche le résultat `0` et le tableau des lignes journalisées, `Catalog refreshed`.

```ts
import { capture } from "@chojs/core/utils/test_utils";

const { result, output } = await capture(async () => {
  console.log("Catalog refreshed");
  return 0;
});
console.log(result, output.log); // 0, ["Catalog refreshed"]
```

[`@chojs/core/utils/test_utils`](/api/core-utils-test_utils)
