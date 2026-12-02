---
description: "Comment les modules déterminent les dépendances qu'un contrôleur peut injecter, et ce que chō prépare au démarrage et pour chaque requête, commande ou message."
---

# Modules, dépendances et répartition

Les déclarations de modules déterminent quelles dépendances un contrôleur peut utiliser. L'injecteur résout ces dépendances lorsqu'il construit le contrôleur. À la répartition, la méthode et le chemin HTTP, le nom de la commande ou le topic du message sélectionnent la méthode de contrôleur à exécuter.

## Décider à qui appartient une dépendance {#decide-who-owns-a-dependency}

![Library importe CatalogModule et déclare le contrôleur Books. CatalogModule fournit et exporte Catalog. L'import rend ce jeton disponible pour l'injection dans Books.](/diagrams/module-scope.svg)

`Library` importe `CatalogModule`, qui exporte le jeton `Catalog`. Le catalogue devient ainsi disponible pour le contrôleur `Books` déclaré dans `Library`. Dans un [projet où `@chojs/web` est installé](/fr/guide/getting-started), enregistrez ce fichier sous le nom `library.ts`.

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
class Catalog {
  titles() { return ["The Odyssey"]; }
}

@Module({ providers: [Catalog], exports: [Catalog] })
class CatalogModule {}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(private readonly catalog: Catalog) {}

  @Get("")
  list() { return this.catalog.titles(); }
}

@Module({ imports: [CatalogModule], controllers: [Books] })
export class Library {}
```

1. `@Injectable()` déclare que `Catalog` n'a aucune dépendance de constructeur. Sa méthode `titles()` implémente l'opération du catalogue.
2. `providers: [Catalog]` est un raccourci qui utilise la classe à la fois comme jeton et comme constructeur. `exports: [Catalog]` rend le jeton visible pour les modules qui importent `CatalogModule`.
3. `dependencies: [Catalog]` indique à l'injecteur de passer l'instance résolue du catalogue comme premier argument au constructeur de `Books`. Le gestionnaire appelle `this.catalog.titles()` sur cette instance.
4. `@Get("")` lie `list` à la route de base du contrôleur. Une requête `GET /books` renvoie la liste en JSON.
5. `imports: [CatalogModule]` donne à `Library` l'accès au catalogue exporté. L'injecteur résout `Books` dans `Library` parce que ce module déclare le contrôleur.

Pour voir la route répondre, enregistrez ce fichier à côté, sous le nom `main.ts`. Il crée l'application et passe une requête à son gestionnaire, sans ouvrir de port.

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./library.ts";

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/books"));
  console.log(response.status, await response.text());
} finally {
  await app.close();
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

Il affiche `200 ["The Odyssey"]`. Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans ce flag, Deno s'arrête et demande la permission.

`Library` est un module fonctionnel : un module qui déclare des contrôleurs. Une seconde fonctionnalité qui importe `CatalogModule` peut utiliser la même instance du catalogue dans le même injecteur. Enregistrer de nouveau la classe dans la seconde fonctionnalité crée une déclaration distincte. Pour une interface, un nombre ou une connexion construite de façon asynchrone, enregistrez un jeton typé avec une fabrique. [Partager des fournisseurs entre modules](/fr/di/modules) · [Fournir des valeurs avec des jetons et des fabriques](/fr/di/providers)

## Tracer le graphe de dépendances à partir de ces classes {#draw-the-dependency-graph-from-these-classes}

Les outils de développement lisent les décorateurs de `library.ts` et affichent son graphe sous forme de source de diagramme Mermaid. Installez `@chojs/dev` :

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

Enregistrez ceci sous le nom `graph.ts`, à côté de `library.ts` :

```ts
import { toMermaid } from "@chojs/dev";
import { Library } from "./library.ts";

console.log(toMermaid(Library));
```

::: code-group

```sh [Deno]
deno run --allow-env graph.ts
```

```sh [Node.js]
npx tsx graph.ts
```

```sh [Bun]
bun run graph.ts
```

:::

```text
flowchart LR
  subgraph n0["Library"]
    n1(["Books"])
    n2[/"GET /books"/]
  end
  subgraph n3["CatalogModule"]
    n4["Catalog"]
  end
  n0 ==> n3
  n1 --> n4
  n1 --- n2
  classDef exported stroke-width:3px
  class n4 exported
```

Suivez l'import de `Library` vers `CatalogModule` (`n0 ==> n3`), puis l'injection de `Books` vers `Catalog` (`n1 --> n4`). L'outil ne crée aucune instance et ne démarre aucune application. Modifier les déclarations modifie le diagramme à l'exécution suivante. [Inspecter une application](/fr/advanced/inspect-application)

## Séparer le travail de démarrage du travail d'invocation {#separate-startup-work-from-invocation-work}

Dans ce tableau, `App` désigne le module racine de chaque application. `Library`, ci-dessus, est une racine web. Une application de commandes a besoin d'une racine dotée d'un contrôleur de commandes : `ChoCommand.create(Library)` lève `No @Main or @Action methods found in the application`.

| Frontière | Ce que chō prépare | Ce qui se passe pour chaque entrée |
| --- | --- | --- |
| HTTP | `await ChoWeb.create(App)` résout les dépendances et compile les routes | Le routeur fait correspondre la méthode et le chemin, crée un contexte et exécute le pipeline correspondant |
| Commande | `ChoCommand.create(App)` vérifie les déclarations et construit l'analyseur | `run(argv)` sélectionne une action et résout ses dépendances à la première utilisation. L'aide et la version empruntent un chemin plus court |
| Message | `await ChoMessage.create(App)` résout les dépendances et compile les topics. `start()` connecte le linker, l'objet qu'un adaptateur fournit pour atteindre son broker | Le topic exact sélectionne un pipeline. L'adaptateur interprète l'achèvement, une réplique ou un échec en fonction du broker |

Un contrôleur peut servir des entrées concurrentes. Ses dépendances appartiennent à l'injecteur. Le principal de la requête en cours, les flags d'une commande et les en-têtes d'une livraison appartiennent à cette invocation. Les middlewares et les gestionnaires peuvent échanger des valeurs dérivées par la table d'état du contexte. [Partager une instance ou en créer une par opération](/fr/di/recipes/lifetimes)

## Donner un propriétaire aux ressources {#give-resources-an-owner}

Pour une API HTTP et un consommateur de messages dans un même processus, créez l'application web et passez son injecteur à `ChoMessage.from(web.injector)`. Les deux contrôleurs peuvent alors appeler le même catalogue. Deux appels indépendants à `create` donnent à chaque application son propre injecteur. Entre processus, un état partagé nécessite un stockage externe.

À l'arrêt, cessez d'accepter des entrées, laissez se terminer le travail qui utilise le catalogue, et fermez en dernier le propriétaire de l'injecteur. L'injecteur libère les valeurs libérables dans l'ordre inverse de leur création : un service peut ainsi finir d'utiliser une connexion avant que celle-ci ne se ferme. [Partager un magasin entre HTTP et les messages](/fr/message/with-web) · [Initialisation et libération des dépendances](/fr/di/lifecycle)
