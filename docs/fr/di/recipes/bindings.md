---
description: "Recettes de fournisseurs pour une valeur fixe, l'implémentation d'une interface, un alias, une fabrique et une collection, dans un seul fichier exécutable."
---

# Fournir une valeur, une classe, un alias ou une fabrique

chō accepte directement une classe [`@Injectable`](/api/core#symbol-Injectable) dans `providers` lorsque les consommateurs la recherchent par sa classe. Pour une liaison explicite, chō n'a qu'une seule forme d'objet fournisseur. `provide` est le jeton que les consommateurs demandent, `deps` liste les entrées dans l'ordre et `factory` renvoie la valeur qu'ils reçoivent.

La colonne de gauche reprend les noms que NestJS et Angular donnent à ces liaisons. chō n'a pas ces options : chacune est une fabrique.

| Modèle de liaison | Dans chō |
| --- | --- |
| `useValue` | Renvoyer la valeur de configuration ou l'objet existant depuis une fabrique sans argument |
| `useClass` | Construire l'implémentation choisie dans la fabrique du jeton public |
| `useExisting` | Dépendre du jeton d'origine et renvoyer l'objet résolu |
| `useFactory` | Lister les jetons d'entrée et calculer le résultat ou le charger de façon asynchrone |
| Un multi-fournisseur, plusieurs fournisseurs sous un même jeton | Donner à chaque contribution son propre jeton et les rassembler avec une fabrique de tableau |

Les quatre premières recettes construisent une imprimante d'étiquettes pour une bibliothèque. Chaque extrait fait partie du même exemple exécutable, `labels.ts`, que la section [Assembler les recettes](#wire-the-recipes-together) exécute.

## Injecter une valeur fixe {#inject-a-fixed-value}

<<< @/examples/di/labels.ts#value

Un consommateur peut maintenant demander `BRANCH` sous forme de chaîne. Pour fournir un objet existant, capturez-le dans la fabrique, par exemple `factory: () => settings`. Chaque consommateur de cette déclaration reçoit l'objet que vous avez fourni.

## Choisir une implémentation pour une interface {#select-an-implementation-for-an-interface}

<<< @/examples/di/labels.ts#class

Les consommateurs demandent `PRINTER` et ne dépendent que de `LabelPrinter`. La construction appartient à la fabrique : `ShelfPrinter` peut donc être une classe TypeScript ordinaire. Pour utiliser une autre implémentation, modifiez la fabrique. Pour substituer une imprimante enregistreuse dans un test, remplacez `PRINTER` par `provider({ provide: PRINTER, factory: () => recordingPrinter })`. [Remplacements pour les tests](/fr/di/lifecycle#overrides-for-tests)

## Donner un second jeton à une instance existante {#give-an-existing-instance-a-second-token}

<<< @/examples/di/labels.ts#alias

Les deux guichets reçoivent le même objet. Construire un autre `ShelfPrinter` dans la fabrique de l'alias donnerait au guichet des retours une seconde instance. Si l'original est déjà enregistré comme classe `@Injectable`, placez cette classe dans `deps` et renvoyez son instance de la même façon.

## Construire une valeur à partir d'autres fournisseurs {#build-a-value-from-other-providers}

<<< @/examples/di/labels.ts#factory

chō résout l'imprimante avant d'appeler la fonction externe. Il met en cache la fonction de traitement par lot obtenue, que le guichet peut appeler avec des titres différents à chaque fois. Pour une initialisation asynchrone, une fabrique peut renvoyer une promesse. L'injecteur attend le résultat avant de le passer à un constructeur ou à une fabrique qui en dépend.

## Assembler les recettes {#wire-the-recipes-together}

<<< @/examples/di/labels.ts#consumer

Le contrôleur liste trois jetons dans `dependencies` et reçoit leurs valeurs dans le même ordre. Pour l'exécuter, copiez l'exemple complet ci-dessous dans `labels.ts`, dans un [projet où `@chojs/web` est installé](/fr/guide/getting-started).

::: details labels.ts complet
<<< @/examples/di/labels.ts
:::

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

```text
Central | The Odyssey
true
```

La première ligne est l'étiquette. La seconde confirme que les deux jetons d'imprimante se résolvent vers la même instance. Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans ce flag, Deno s'arrête et demande la permission.

## Rassembler plusieurs implémentations {#collect-several-implementations}

Pour un guichet qui imprime sur deux périphériques **différents**, donnez à chacun sa propre liaison. Demandez les deux dans la fabrique d'une collection typée. Dans `labels.ts`, placez ces déclarations avant le contrôleur et ajoutez les deux fournisseurs aux `providers` de `Library`.

```ts
const ARCHIVE_PRINTER = token<LabelPrinter>("archive printer");
const ALL_PRINTERS = token<readonly LabelPrinter[]>("all printers");

const archivePrinterProvider = provider({
  provide: ARCHIVE_PRINTER,
  deps: [BRANCH],
  factory: (branch) => new ShelfPrinter(branch + " archive"),
});
const allPrintersProvider = provider({
  provide: ALL_PRINTERS,
  deps: [PRINTER, ARCHIVE_PRINTER],
  factory: (desk, archive) => [desk, archive],
});
```

Injectez `ALL_PRINTERS` pour parcourir les périphériques dans l'ordre déclaré. Enregistrer deux fois le même jeton dans un module est une déclaration en double, que chō rejette au démarrage avec `CHO_CORE_DUPLICATE_TOKEN`. Lorsque les contributions se trouvent dans des modules distincts, exportez chaque jeton et importez ces modules là où vous déclarez la collection. [Partager des fournisseurs entre modules](/fr/di/modules)

## Essayez : un alias ou une seconde instance {#try-it-an-alias-or-a-second-instance}

Dans `labels.ts`, faites en sorte que l'alias construise sa propre imprimante. Remplacez les lignes `deps` et `factory` de `returnsPrinterProvider` par :

```ts
  factory: () => new ShelfPrinter("Returns"),
```

Exécutez de nouveau le fichier avec la même commande. La sortie devient :

```text
Central | The Odyssey
false
```

Les deux jetons contiennent maintenant deux imprimantes. Utilisez un alias, comme avant la modification, lorsque les deux noms doivent mener à un seul objet, et un second jeton avec sa propre fabrique lorsqu'ils ne le doivent pas.
