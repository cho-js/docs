---
description: "Donnez ses réglages à un module de bibliothèque avec configure, partagez le module configuré entre consommateurs, et sachez ce que configure ne change pas."
---

# Configurer un module de bibliothèque pour une application

Utilisez [`configure`](/api/core#symbol-configure) pour fournir à un module des réglages propres à l'application. Dans cet exemple, `LabelsModule` enregistre une imprimante d'étiquettes et un nom de succursale par défaut. L'application remplace la succursale et réutilise la classe de l'imprimante.

## Publier une valeur par défaut {#publish-a-default}

Dans un [projet où `@chojs/web` est installé](/fr/guide/getting-started), enregistrez ce fichier sous `labels.ts`. C'est le côté bibliothèque.

```ts
import { Injectable, Module, provider, token } from "@chojs/web";

export const BRANCH = token<string>("branch");

@Injectable([BRANCH])
export class Labels {
  constructor(readonly branch: string) {}
  print(title: string) {
    return "[" + this.branch + "] " + title;
  }
}

@Module({
  providers: [provider({ provide: BRANCH, factory: () => "central" }), Labels],
  exports: [Labels],
})
export class LabelsModule {}
```

Le module exporte l'imprimante. Ses réglages restent privés, dans la portée de l'injecteur du module, même si le fichier TypeScript exporte le jeton pour que les appelants puissent le configurer.

## Fournir la succursale et utiliser l'imprimante {#supply-the-branch-and-use-the-printer}

Enregistrez l'application à côté, sous `main.ts`.

```ts
import { ChoWeb, configure, Controller, Get, Module, provider } from "@chojs/web";
import { BRANCH, Labels, LabelsModule } from "./labels.ts";

export const EastLabels = configure(LabelsModule, {
  name: "EastLabels",
  providers: [provider({ provide: BRANCH, factory: () => "east" })],
});

@Controller({ dependencies: [Labels] })
class Desk {
  constructor(readonly labels: Labels) {}

  @Get("label")
  label() {
    return this.labels.print("Odyssey");
  }
}

@Module({ imports: [EastLabels], controllers: [Desk] })
class Library {}

const app = await ChoWeb.create(Library);
try {
  const response = await app.handler(new Request("http://library/label"));
  console.log(await response.text());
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

Il affiche `[east] Odyssey`. Avec `imports: [LabelsModule]` à la place de `EastLabels`, il affiche `[central] Odyssey`. Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans ce flag, Deno s'arrête et demande l'autorisation.

Le remplacement correspond au fournisseur d'origine par son jeton. La classe configurée hérite des contrôleurs, des exports, des middlewares et des options du module. Si la fabrique de remplacement a besoin d'un service de réglages, incluez son module dans `imports` dans le même appel à `configure` et listez le jeton du service dans les `deps` du fournisseur. Le module importé doit exporter ce jeton.

## Décider quels consommateurs partagent l'instance {#decide-which-consumers-share-the-instance}

Importez la même constante `EastLabels` partout où les consommateurs doivent partager l'imprimante. Chaque appel à `configure` crée un module distinct, avec ses propres fournisseurs. Un module qui importe le `LabelsModule` d'origine reçoit toujours la succursale centrale. Donnez des noms parlants aux configurations distinctes, afin que les diagnostics de dépendances désignent la bonne.

Pour un test qui substitue un fournisseur dans tout le graphe d'une application, passez `overrides` à la création de l'application. Pour une configuration de production qui appartient à un seul module, importez le module configuré là où il est utilisé. [Initialisation et libération des dépendances](/fr/di/lifecycle) · [API de configuration](/api/core#symbol-configure)

## Ce que configure ne fait pas {#what-configure-does-not-do}

- **Il accepte `imports`, `providers` et `name`, et rien d'autre.** Les contrôleurs, les exports et les options telles que `route` restent tels que le module les déclare. Une autre clé ne compile pas, et à l'exécution elle lève `CHO_CORE_UNKNOWN_OPTION` : `configure(): unknown option "controllers". Known options: imports, name, providers`.
- **Il ne modifie pas le module d'origine.** Le résultat est un nouveau module qui l'étend. Un module qui importe l'original ne reçoit pas les fournisseurs configurés.
- **Le module d'origine et le module configuré ne se mélangent pas dans un même importateur.** Avec `imports: [LabelsModule, EastLabels]`, les deux exportent des imprimantes différentes sous un même jeton, et l'injection de `Labels` échoue au démarrage avec `CHO_CORE_AMBIGUOUS_TOKEN` :

  ```text
  Labels is ambiguous in module Library: LabelsModule, EastLabels export different instances of it. Provide Labels in Library to choose which one to use.
  ```

  Gardez le résultat de `configure` dans une seule constante exportée et importez cette constante partout.

## Exiger un réglage au lieu de lui donner une valeur par défaut {#require-a-setting-instead-of-defaulting-it}

`LabelsModule` est livré avec une succursale par défaut. Un module de bibliothèque qui n'a pas de valeur par défaut raisonnable déclare un fournisseur provisoire : un fournisseur dont la fabrique lève une erreur, avec un message qui dit quoi fournir. `configure` remplace ce fournisseur provisoire : il ne s'exécute donc jamais dans une application qui a configuré le module.

```ts
provider({
  provide: BRANCH,
  factory: (): string => {
    throw new Error("Give BRANCH to LabelsModule with configure()");
  },
}),
```

Une application qui importe le module sans le configurer ne démarre pas. Sa création est rejetée avec `CHO_CORE_CREATE_FAILED` et le message `Failed to create InjectionToken(branch) in module LabelsModule`. L'erreur levée par la fabrique en est la `cause`.
