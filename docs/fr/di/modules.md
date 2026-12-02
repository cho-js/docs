---
description: "Comment un module exporte un jeton, ce qu'un module importateur peut injecter, et ce que chō signale pour un jeton privé, ambigu ou réexporté."
---

# Partager des fournisseurs entre modules

Un module contrôle quels jetons de dépendance les autres modules peuvent résoudre. Dans cet exemple, le module du catalogue exporte le jeton `Catalog` et garde privé son réglage de succursale. Le module des rapports importe le module du catalogue pour utiliser ce dernier.

## Règles de portée {#scope-rules}

Dans un [projet où `@chojs/web` est installé](/fr/guide/getting-started), enregistrez ce fichier sous `reports.ts`.

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("branch");

@Injectable([BRANCH])
class Catalog {
  constructor(readonly branch: string) {}
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Catalog],
  exports: [Catalog],
})
class CatalogModule {}

@Injectable([Catalog])
class Reports {
  constructor(readonly catalog: Catalog) {}
}

@Controller({ route: "reports", dependencies: [Reports] })
class ReportsDesk {
  constructor(readonly reports: Reports) {}

  @Get("branch")
  branch() {
    return this.reports.catalog.branch;
  }
}

@Module({ imports: [CatalogModule], providers: [Reports], controllers: [ReportsDesk] })
export class ReportsModule {}

const app = await ChoWeb.create(ReportsModule);
try {
  const response = await app.handler(new Request("http://library/reports/branch"));
  console.log(await response.text());
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env reports.ts
```

```sh [Node.js]
npx tsx reports.ts
```

```sh [Bun]
bun run reports.ts
```

:::

Il affiche `central`. Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans ce flag, Deno s'arrête et demande l'autorisation.

`Reports` peut injecter `Catalog` parce que son module importe directement `CatalogModule` et que ce module exporte le jeton. `BRANCH` reste privé. Le catalogue reçoit toujours le réglage de son propre module, même si le module des rapports déclare un autre fournisseur pour `BRANCH`.

Pour voir la frontière, demandez le jeton privé depuis l'extérieur. Changez `Reports` en `@Injectable([Catalog, BRANCH])` avec un second paramètre de constructeur, `readonly branch: string`, et relancez le fichier. L'application ne démarre pas :

```text
ChoError: Cannot resolve InjectionToken(branch) (argument #1) of Reports in module ReportsModule. Provide it there or import a module that exports it.
```

[Lire une erreur de câblage](/fr/di/overview#read-a-wiring-error) explique chaque partie de ce message.

## Suivre une recherche {#follow-a-lookup}

1. Partez du module qui déclare le consommateur. Une déclaration locale a la priorité.
2. Inspectez les exports de ses imports directs. Un module peut réexporter un jeton visible pour le rendre disponible un niveau plus loin.
3. Si deux imports exportent des déclarations différentes pour le jeton demandé, la résolution est ambiguë. Utilisez des jetons distincts pour des valeurs distinctes, ou déclarez un fournisseur local pour sélectionner la valeur voulue.

Importer le même module par deux chemins partage ses déclarations. Enregistrer la même classe de fournisseur dans deux modules crée deux instances. Cette distinction compte pour les pools de connexions et les stockages en mémoire.

Deux limites découlent de ces règles, et chacune a sa propre erreur au démarrage.

| Déclaration | Code | Message |
| --- | --- | --- |
| `exports: [CatalogModule]` dans un module qui importe `CatalogModule` | `CHO_CORE_INVALID_EXPORT` | `Module Shared exports the imported module CatalogModule. Re-exporting a module is not supported; export the tokens you need instead.` |
| Deux imports, `CatalogModule` et `Archive`, qui fournissent et exportent chacun `Catalog` | `CHO_CORE_AMBIGUOUS_TOKEN` | `Catalog is ambiguous in module Library: CatalogModule, Archive export different instances of it. Provide Catalog in Library to choose which one to use.` |

Un module réexporte des jetons, pas des modules : écrivez `exports: [Catalog]` dans le module qui importe `CatalogModule`. Un jeton ambigu n'est une erreur que lorsque quelque chose l'injecte ou l'exporte.

## Ajouter un contrôleur {#add-a-controller}

Enregistrez un contrôleur dans la liste `controllers` du module auquel appartiennent ses points d'entrée. Enregistrez ses services dans `providers` ou importez-les depuis un autre module. Un module peut lister des jetons visibles dans `dependencies` pour recevoir leurs valeurs résolues dans son propre constructeur.

Les imports de modules contrôlent la visibilité, pas les URL. Pour placer les routes d'un module sous un segment de chemin commun, donnez une route au module : avec `@Module({ route: "v1", controllers: [Books] })`, un contrôleur dont la route est `books` répond à `/v1/books`. Un module de messages prend de la même façon une option `topic`. Pour un segment commun à tous les modules de l'application, utilisez le `prefix` de l'application web, et pour un espace de noms de topics commun, le `prefix` de l'application de messages. [Associer des méthodes à des URL](/fr/web/routing) · [Nommer un topic](/fr/message/topics)

## Configurer deux instances d'un même client {#configure-two-instances-of-one-client}

Un jeton de classe identifie une seule déclaration visible. Lorsqu'un module a besoin de deux clients configurés différemment, donnez à chacun un jeton distinct et fournissez les deux depuis un même module. Les types restent les mêmes tandis que les identités distinguent les recherches. Ce module peut remplacer `CatalogModule` dans un fichier comme celui ci-dessus.

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

class CatalogClient {
  constructor(readonly base: URL) {}
}

const ARCHIVE = token<CatalogClient>("archive catalog");
const CURRENT = token<CatalogClient>("current catalog");

@Injectable([ARCHIVE, CURRENT])
class CompareEditions {
  constructor(readonly archive: CatalogClient, readonly current: CatalogClient) {}
}

@Module({
  providers: [
    provider({ provide: ARCHIVE, factory: () => new CatalogClient(new URL("https://archive.example")) }),
    provider({ provide: CURRENT, factory: () => new CatalogClient(new URL("https://catalog.example")) }),
    CompareEditions,
  ],
  exports: [CompareEditions],
})
class EditionsModule {}
```

Un module consommateur peut importer `EditionsModule` et injecter `CompareEditions`. Un contrôleur de ce module qui renvoie `[compare.archive.base.host, compare.current.base.host]` répond `["archive.example","catalog.example"]`. Garder privés les jetons des clients permet au module propriétaire de changer les détails de connexion sans modifier chaque importateur. Si un importateur a besoin d'une configuration différente, déclarez pour lui un fournisseur séparé et utilisez explicitement le jeton de ce fournisseur.

Lorsqu'un module de bibliothèque possède un fournisseur par défaut, utilisez la [configuration de module](/fr/di/configured-modules) pour fournir les réglages de déploiement et partager l'instance configurée entre consommateurs.
