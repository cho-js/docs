---
description: "Donnez à l'injecteur une chaîne, l'implémentation d'une interface ou une valeur construite de façon asynchrone, avec un jeton typé et une fabrique."
---

# Fournir des valeurs avec des jetons et des fabriques

Un **fournisseur** déclare comment l'injecteur obtient la valeur d'un jeton. Enregistrez directement une classe pour qu'elle serve à la fois de jeton et de constructeur. Utilisez `provider({ provide, deps, factory })` pour fournir une valeur à partir d'une fabrique. L'appel à `provider()` crée la déclaration. L'injecteur appelle la fabrique lorsqu'il résout cette déclaration.

Utilisez un jeton typé pour des valeurs telles que des chaînes de configuration, des implémentations d'interface ou deux clients d'une même classe configurés séparément. Exportez et réutilisez le même objet jeton. Deux appels à `token()` produisent des clés différentes, même avec des descriptions identiques.

## Construire un fournisseur à partir de dépendances {#build-a-provider-from-dependencies}

Dans un [projet où `@chojs/web` est installé](/fr/guide/getting-started), enregistrez ce fichier sous le nom `labels.ts`.

```ts
import { ChoWeb, Controller, Get, Injectable, Module, provider, token } from "@chojs/web";

const BRANCH = token<string>("library branch");
const LABEL_PREFIX = token<string>("label prefix");

@Injectable([LABEL_PREFIX])
class Printer {
  constructor(readonly prefix: string) {}
  label(title: string) {
    return this.prefix + " " + title;
  }
}

@Module({
  providers: [
    provider({ provide: BRANCH, factory: () => "central" }),
    provider({
      provide: LABEL_PREFIX,
      deps: [BRANCH],
      factory: (branch) => "[" + branch.toUpperCase() + "]",
    }),
    Printer,
  ],
  exports: [Printer],
})
export class LabelsModule {}

@Controller({ dependencies: [Printer] })
class Desk {
  constructor(readonly printer: Printer) {}

  @Get("label")
  label() {
    return this.printer.label("The Odyssey");
  }
}

@Module({ imports: [LabelsModule], controllers: [Desk] })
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
deno run --allow-env labels.ts
```

```sh [Node.js]
npx tsx labels.ts
```

```sh [Bun]
bun run labels.ts
```

:::

Il affiche `[CENTRAL] The Odyssey`. Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans ce flag, Deno s'arrête et demande la permission.

1. `provide: BRANCH` lie le jeton de la succursale à une fabrique qui renvoie `"central"`. Cette fabrique n'a besoin d'aucune dépendance : la déclaration omet donc `deps`.
2. `provide: LABEL_PREFIX` déclare une seconde liaison. Son `deps: [BRANCH]` indique à l'injecteur de résoudre la succursale et de passer cette chaîne comme premier argument à la fabrique. Le résultat est `"[CENTRAL]"`.
3. `Printer`, dans la liste `providers` du module, enregistre la classe sous son propre jeton. `@Injectable([LABEL_PREFIX])` déclare l'argument de son constructeur. L'instance obtenue utilise le préfixe à chaque exécution de sa méthode `label(title)`.
4. `Desk` reçoit l'imprimante par `dependencies: [Printer]`. Son module importe `LabelsModule`, qui exporte l'imprimante et garde les deux jetons privés.

Une fabrique peut aussi renvoyer une promesse. L'injecteur attend la valeur résolue avant de la passer à une fabrique ou à un constructeur qui en dépend.

## Accorder la déclaration au consommateur {#match-the-declaration-to-the-consumer}

| Consommateur | Où déclarer ses entrées | Ce qui reçoit les valeurs |
| --- | --- | --- |
| Classe fournisseur | `@Injectable([A, B])` | Constructeur |
| Contrôleur ou module | `dependencies: [A, B]` dans les options du décorateur | Constructeur |
| Fournisseur à fabrique | `deps: [A, B]` dans `provider({...})` | Fonction fabrique |

Pour trois paramètres de constructeur, listez les trois jetons dans le même ordre. TypeScript peut détecter les types incompatibles. Deux jetons de chaîne ont le même type de valeur : leur ordre relatif doit donc tout de même être relu. Utilisez des jetons typés pour l'inférence des valeurs. Les symboles fonctionnent aussi comme clés à l'exécution.

Pour remplacer l'une de ces déclarations dans un test, passez un fournisseur avec le jeton `provide` d'origine dans [`overrides`](/fr/di/lifecycle#overrides-for-tests).

NestJS et Angular nomment leurs formes de fournisseur `useValue`, `useClass`, `useExisting` et `useFactory`, et appellent multi-fournisseur plusieurs fournisseurs sous un même jeton. chō n'a que la forme `factory`. [Fournir une valeur, une classe, un alias ou une fabrique](/fr/di/recipes/bindings) donne l'équivalent de chacune.

## Règles des jetons et des dépendances {#rules-of-tokens-and-dependencies}

- **Une chaîne n'est pas un jeton.** Deux paquets pourraient choisir la même chaîne. Un jeton est une classe, une valeur créée par `token<T>()` ou un symbole. `@Injectable(["branch"])` ne compile pas, et à l'exécution le décorateur lève `CHO_CORE_INVALID_OPTION` avec `all dependencies must be classes, symbols or injection tokens: "branch"`.
- **Toute dépendance est obligatoire.** Il n'existe pas de dépendance optionnelle. Un jeton que rien ne fournit arrête l'application au démarrage avec [`CHO_CORE_UNRESOLVED_DEPENDENCY`](/fr/di/overview#read-a-wiring-error). Pour une valeur qui peut être absente, fournissez une valeur par défaut.
- **Écrivez la liste dans le décorateur.** Le compilateur vérifie le constructeur par rapport à une liste écrite sous la forme `@Injectable([A, B])` ou `dependencies: [A, B]` : un mauvais ordre entre deux types différents ne compile donc pas. Une liste conservée dans une variable, comme dans `const deps = [B, A]` et `@Injectable(deps)`, n'est pas vérifiée.
- **Une valeur par déclaration.** L'injecteur appelle une fabrique ou un constructeur une seule fois et donne la même valeur à chaque consommateur. [Partager une instance ou en créer une par opération](/fr/di/recipes/lifetimes) montre comment obtenir un nouvel objet.

## Essayez : lire la succursale depuis l'environnement {#try-it-read-the-branch-from-the-environment}

Les consommateurs ne changent pas quand un fournisseur change. Ajoutez `env` à l'import depuis `@chojs/web` dans `labels.ts`, et remplacez le premier fournisseur par un autre qui lit un paramètre de déploiement :

```ts
provider({ provide: BRANCH, factory: () => env("BRANCH") ?? "central" }),
```

::: code-group

```sh [Deno]
BRANCH=east deno run --allow-env labels.ts
```

```sh [Node.js]
BRANCH=east npx tsx labels.ts
```

```sh [Bun]
BRANCH=east bun run labels.ts
```

:::

Il affiche `[EAST] The Odyssey`, et de nouveau `[CENTRAL] The Odyssey` sans la variable. Si l'obtention d'un paramètre nécessite des E/S, renvoyez une promesse depuis la fabrique. Les consommateurs reçoivent la valeur résolue.
