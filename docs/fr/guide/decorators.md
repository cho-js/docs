---
description: "Le mode de décorateurs que chō attend, ce dont chaque runtime a besoin pour exécuter du TypeScript décoré, et où placer lecteurs d'arguments et middlewares."
---

# Configurer les décorateurs

Les décorateurs enregistrent les classes, les méthodes et les dépendances que chō reliera au démarrage. Les types TypeScript vérifient que les déclarations correspondent au code. À l'exécution, chō utilise les jetons réellement passés aux décorateurs.

## Choisir un mode de compilation {#select-a-compiler-mode}

Pour les décorateurs standard, utilisez TypeScript 5 ou ultérieur et omettez `experimentalDecorators`. Si un projet existant active `experimentalDecorators`, chō accepte aussi cette ancienne convention d'appel. Les projets Deno, Bun et Node peuvent partager des classes décorées.

L'injection de dépendances fonctionne sans `emitDecoratorMetadata` ni import de `reflect-metadata`. Une interface disparaît à la compilation : donnez donc un jeton typé aux valeurs qui ont la forme d'une interface.

```ts
import { Injectable, token } from "@chojs/web";

export const SHELF = token<string>("default shelf");

@Injectable([SHELF])
export class LabelPrinter {
  constructor(readonly shelf: string) {}
}
```

Le décorateur relie `SHELF` à la position zéro du constructeur. Un module doit encore fournir une valeur pour ce jeton : [Fournir des valeurs avec des jetons et des fabriques](/fr/di/providers) complète cette imprimante et l'exécute.

## Ce dont chaque runtime a besoin {#what-each-runtime-needs}

| Runtime | Pour exécuter du TypeScript décoré |
| --- | --- |
| Deno | Rien. `deno run` exécute directement les décorateurs TypeScript. |
| Bun | Rien. `bun run` exécute directement les décorateurs TypeScript. |
| Node.js | Un outil qui les transforme. Exécutez les fichiers avec `tsx` (`npm install --save-dev tsx`, puis `npx tsx main.ts`), ou compilez l'application avec TypeScript 5 ou ultérieur. |
| Cloudflare Workers | Wrangler, qui assemble le point d'entrée TypeScript. |

C'est pour cette raison que les projets générés par `cho new` installent `tsx`, sur tous les runtimes : il exécute le projet et ses tests sur Node.js. [Exécuter chō sur votre plateforme](/fr/guide/runtimes) donne les commandes et le `tsconfig.json` pour Node.js.

## Pas de décorateurs de paramètres {#no-parameter-decorators}

Placez les lecteurs d'arguments web sur la méthode. Leur ordre est celui des valeurs fournies à la répartition. Une méthode peut aussi prendre le contexte après ces valeurs. Dans un projet où `@chojs/web` est installé, enregistrez ceci sous le nom `editions.ts` :

```ts
import { Args, ChoWeb, Controller, Get, Module, Param, Query } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"), Query("edition"))
  find(id: string, edition: string | undefined) {
    return { id, edition: edition ?? "first" };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  for (const path of ["/books/42?edition=second", "/books/42"]) {
    const response = await app.handler(new Request("http://library" + path));
    console.log(await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env editions.ts
```

```sh [Node.js]
npx tsx editions.ts
```

```sh [Bun]
bun run editions.ts
```

:::

```text
{"id":"42","edition":"second"}
{"id":"42","edition":"first"}
```

La méthode lit `GET /books/42?edition=second` comme la paire `"42"` et `"second"`. Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans ce flag, Deno s'arrête et demande la permission. [Lier les données de la requête aux arguments d'une méthode](/fr/web/arguments) traite des corps analysés et des lecteurs personnalisés.

## Ordre et héritage {#order-and-inheritance}

Utilisez un seul `@Middlewares(first, second)` lorsque l'ordre d'exécution compte. Regroupez les déclarations de routage et d'entrée sur des méthodes d'instance publiques. Un contrôleur dérivé peut réutiliser une méthode de base décorée. Une redéfinition peut garder la route héritée ou fournir un nouveau décorateur de route.

Après le remaniement d'une classe de base, utilisez `printEndpoints(app)` de `@chojs/dev` pour voir la méthode, le chemin et le contrôleur effectifs. Installez le paquet avec `deno add jsr:@chojs/dev`, `npx jsr add @chojs/dev` ou `bunx jsr add @chojs/dev`, enregistrez ceci sous le nom `inherit.ts` et exécutez-le comme ci-dessus.

```ts
import { ChoWeb, Controller, Get, Module } from "@chojs/web";
import { printEndpoints } from "@chojs/dev";

class Listing {
  @Get("")
  list() { return ["The Odyssey"]; }
}

@Controller({ route: "books" })
class Books extends Listing {}

@Controller({ route: "maps" })
class Maps extends Listing {
  @Get("all")
  override list() { return ["Ithaca"]; }
}

@Module({ controllers: [Books, Maps] })
class Library {}

const app = await ChoWeb.create(Library);
printEndpoints(app);
await app.close();
```

```text
HTTP
GET  /books     Books.list  Library
GET  /maps/all  Maps.list   Library
```

`Books` hérite de la route de `Listing.list`. `Maps` redéfinit la méthode et déclare la sienne. [Inspecter une application](/fr/advanced/inspect-application)

## Déplacer un contrôleur d'un runtime à l'autre {#move-a-controller-between-runtimes}

Gardez les décorateurs et la liste explicite des dépendances du constructeur dans le fichier source partagé. Placez dans le lanceur les API d'écoute ou de processus propres au runtime. Lorsque le lanceur passe de Deno à Node.js, assurez-vous que sa chaîne d'outils TypeScript transforme toujours la syntaxe de décorateurs choisie.
