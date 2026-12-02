---
description: "Enregistrez un service dans un module, injectez-le dans un contrôleur, exécutez le tout et lisez l'erreur que chō signale quand le câblage est incorrect."
---

# Injecter un service dans un contrôleur

L'injection de dépendances permet à un contrôleur de déclarer ce dont il a besoin dans son constructeur. Dans cet exemple, le module enregistre un fournisseur pour `Catalog`. L'injecteur, l'objet qui crée les instances de l'application, construit un catalogue et le passe à `Books`. À chaque requête HTTP correspondante, `Books.find` recherche l'identifiant demandé dans le catalogue.

Les pages de cette section utilisent `@chojs/web`. Dans un [projet où ce paquet est installé](/fr/guide/getting-started), enregistrez ce fichier sous le nom `app.ts`.

```ts
import { Args, ChoWeb, Controller, Get, Injectable, Module, Param } from "@chojs/web";

@Injectable()
class Catalog {
  readonly titles = new Map([["42", "The Odyssey"]]);
}

@Controller({ route: "books", dependencies: [Catalog] })
class Books {
  constructor(readonly catalog: Catalog) {}

  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    const title = this.catalog.titles.get(id);
    return title === undefined
      ? new Response("Unknown book", { status: 404 })
      : { id, title };
  }
}

@Module({ providers: [Catalog], controllers: [Books] })
export class Library {}

export const createApp = () => ChoWeb.create(Library);
```

Enregistrez celui-ci à côté, sous le nom `check.ts`. Il crée l'application et passe deux requêtes à son gestionnaire, sans ouvrir de port.

```ts
import { createApp } from "./app.ts";

const app = await createApp();
try {
  for (const id of ["42", "99"]) {
    const response = await app.handler(new Request("http://library/books/" + id));
    console.log(response.status, await response.text());
  }
} finally {
  await app.close();
}
```

::: code-group

```sh [Deno]
deno run --allow-env check.ts
```

```sh [Node.js]
npx tsx check.ts
```

```sh [Bun]
bun run check.ts
```

:::

```text
200 {"id":"42","title":"The Odyssey"}
404 Unknown book
```

Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`, lorsqu'il crée l'injecteur. Sans ce flag, Deno s'arrête et demande la permission. Les autres pages de cette section exécutent leurs fichiers avec les trois mêmes commandes.

## Suivre la dépendance {#trace-the-dependency}

- `providers: [Catalog]` enregistre la classe sous le jeton `Catalog`. [`@Injectable()`](/api/core#symbol-Injectable) déclare que le constructeur ne prend aucune dépendance.
- `dependencies: [Catalog]` indique à chō quel jeton résoudre pour le premier argument du constructeur. Le compilateur vérifie le constructeur par rapport à cette liste.
- `controllers: [Books]` enregistre le point d'entrée HTTP. Lorsqu'il crée `Books`, chō recherche `Catalog` dans le module qui déclare `Books`.

Au sein d'un même injecteur, les consommateurs d'un même enregistrement de classe reçoivent la même instance. Le catalogue peut contenir des titres partagés entre les requêtes. Gardez les données propres à une requête dans [le contexte de la requête](/fr/web/context).

## Lire une erreur de câblage {#read-a-wiring-error}

chō vérifie chaque déclaration à la création de l'application, avant qu'aucune instance n'existe. Pour voir à quoi ressemble une erreur, retirez le fournisseur du module dans `app.ts` :

```ts
@Module({ controllers: [Books] })
export class Library {}
```

Exécutez de nouveau `check.ts`. `createApp()` est maintenant rejetée, et le runtime signale l'erreur non interceptée. Sur Deno, la première ligne est :

```text
error: Uncaught (in promise) ChoError: Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.
```

Node.js et Bun affichent le même message de `ChoError`, suivi d'une trace de pile. Lisez le message de gauche à droite :

| Partie | Signification |
| --- | --- |
| `Cannot resolve Catalog` | Le jeton que rien ne fournit. Un jeton créé par `token("branch")` s'affiche ici sous la forme `InjectionToken(branch)`. |
| `(argument #0) of Books` | Le consommateur, et la position dans sa liste de dépendances. Les positions sont comptées à partir de zéro. |
| `in module Library` | Le module qui déclare le consommateur. chō cherche le jeton dans ce module et dans les exports de ses imports, nulle part ailleurs. |
| `Provide it there or import a module that exports it.` | Les deux corrections : ajouter `Catalog` aux `providers` de `Library`, ou importer un module qui le liste dans `exports`. |

Toute dépendance est obligatoire : une dépendance manquante arrête donc toujours l'application au démarrage. Voici les erreurs de câblage qu'une nouvelle application rencontre en premier. Les messages sont ceux que chō affiche pour l'exemple du catalogue :

| Erreur | Code | Message |
| --- | --- | --- |
| Une dépendance que rien ne fournit | `CHO_CORE_UNRESOLVED_DEPENDENCY` | `Cannot resolve Catalog (argument #0) of Books in module Library. Provide it there or import a module that exports it.` |
| Une classe dans `providers` sans `@Injectable` | `CHO_CORE_NOT_INJECTABLE` | `Class Catalog is not injectable. Did you forget @Injectable?` |
| Un contrôleur listé dans `providers` | `CHO_CORE_MISPLACED_PROVIDER` | `Class Books is a controller: declare it in "controllers", not in "providers".` |
| Un jeton listé deux fois dans un même module | `CHO_CORE_DUPLICATE_TOKEN` | `Catalog is declared more than once in module Library (as a provider and as a provider). Declare each token once.` |
| Deux fournisseurs qui ont besoin l'un de l'autre | `CHO_CORE_CIRCULAR_DEPENDENCY` | `Circular dependency detected in module Library: Catalog → InjectionToken(loans) → Loans → Catalog` |

Toute erreur levée par chō est une `ChoError` dotée d'un `code` stable. Le message s'adresse aux personnes et peut être reformulé d'une version à l'autre : le code qui réagit à une erreur vérifie donc son code avec `isChoError` :

```ts
import { isChoError } from "@chojs/web";
import { createApp } from "./app.ts";

try {
  await createApp();
} catch (error) {
  if (isChoError(error, "CHO_CORE_UNRESOLVED_DEPENDENCY")) {
    console.error("Wiring:", error.message);
  } else {
    throw error;
  }
}
```

Le fournisseur étant toujours retiré, ceci affiche `Wiring:` suivi du message ci-dessus. Rétablissez `providers: [Catalog]` avant de continuer. [Diagnostiquer l'échec d'une application](/fr/reference/errors) liste les codes par paquet.

## Choisir l'étape suivante {#choose-the-next-step}

| Besoin | Mécanisme |
| --- | --- |
| Injecter une chaîne, une interface ou un client construit de façon asynchrone | [Fournir des valeurs avec des jetons et des fabriques](/fr/di/providers) |
| Fournir une valeur fixe, choisir une implémentation ou donner un alias à un service existant | [Fournir une valeur, une classe, un alias ou une fabrique](/fr/di/recipes/bindings) |
| Créer un nouvel objet par opération ou le partager au sein d'une requête | [Partager une instance ou en créer une par opération](/fr/di/recipes/lifetimes) |
| Utiliser un même catalogue dans plusieurs modules | [Partager des fournisseurs entre modules](/fr/di/modules) |
| Libérer un client ou le remplacer pendant un test | [Initialisation et libération des dépendances](/fr/di/lifecycle) |
| Partager des instances entre les gestionnaires HTTP et les gestionnaires de messages | [Partager un magasin entre HTTP et les messages](/fr/message/with-web) |
