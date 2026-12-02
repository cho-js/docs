---
description: "Quand l'injecteur crée les valeurs, comment il les libère en ordre inverse à la fermeture, et comment un test remplace un fournisseur avec overrides."
---

# Initialisation et libération des dépendances

L'injecteur met en cache un résultat par déclaration de fournisseur. Les recherches concurrentes partagent la même initialisation. L'injecteur résout les dépendances déclarées avant d'appeler une fabrique ou un constructeur. Il met aussi en cache les échecs d'initialisation. Pour retenter l'initialisation après un échec, créez une nouvelle application.

| Point d'entrée | Quand chō vérifie le graphe | Quand l'injecteur construit les valeurs |
| --- | --- | --- |
| `await ChoWeb.create(App)` | Pendant la création | Pendant l'initialisation, avant de servir |
| `ChoCommand.create(App)` | Pendant la création | À la demande, pour la commande sélectionnée |
| `await ChoMessage.create(App)` | Pendant la création | Pendant l'initialisation, avant de connecter un broker |
| `await ChoMessage.from(injector)` | Utilise le graphe fourni | Utilise l'injecteur existant et ses instances |

## Donner aux ressources une méthode de libération {#give-resources-a-disposer}

Une valeur prend part à l'arrêt en implémentant l'une des méthodes de libération standard, `[Symbol.asyncDispose]()` ou `[Symbol.dispose]()`. Il n'y a aucune interface chō à implémenter et rien à enregistrer. Lorsque l'application se ferme, l'injecteur appelle la méthode sur chaque valeur qu'il a créée et qui en possède une. Le cas courant est une classe injectable :

```ts
import { Injectable } from "@chojs/web";

@Injectable()
export class Pool {
  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}
```

Utilisez la méthode asynchrone pour un nettoyage qui doit se terminer avant l'arrêt. chō préfère la méthode asynchrone lorsqu'une valeur implémente les deux.

Ce qu'une fabrique renvoie est libéré de la même façon. Ici, la fabrique renvoie la promesse d'un fichier ouvert par `node:fs/promises`, que Deno, Node.js et Bun fournissent tous. Un consommateur de `AUDIT` reçoit le descripteur de fichier. Lorsque l'injecteur se ferme, il appelle le `[Symbol.asyncDispose]()` du descripteur lui-même, qui ferme le fichier.

```ts
import { type FileHandle, open } from "node:fs/promises";
import { provider, token } from "@chojs/web";

const AUDIT = token<FileHandle>("audit file");
const auditProvider = provider({
  provide: AUDIT,
  factory: () => open("audit.log", "a"),
});
```

Enregistrez `auditProvider` dans le module propriétaire. Sur Deno, accordez au processus l'accès au fichier avec `--allow-read` et `--allow-write`.

## Fermer dans l'ordre des dépendances {#close-in-dependency-order}

Arrêtez la source externe de travail, laissez les opérations en cours se terminer, puis libérez l'injecteur. chō libère les valeurs dans l'ordre inverse de leur création et libère un objet partagé une seule fois. Si une libération échoue, il continue avec les valeurs restantes et rapporte les échecs dans une `AggregateError`. Inspectez chaque entrée de `error.errors` à la recherche de `CHO_CORE_DISPOSE_FAILED`. Sa `cause` identifie ce que la méthode de libération a levé. [Diagnostiquer l'échec d'une application](/fr/reference/errors) Voir [Drainer les requêtes HTTP avant de libérer les ressources](/fr/recipes/shutdown) et [Partager un magasin entre HTTP et les messages](/fr/message/with-web).

Pour observer l'ordre, donnez à un service une dépendance, et à chacun une méthode de libération. Dans un [projet où `@chojs/web` est installé](/fr/guide/getting-started), enregistrez ce fichier sous `app.ts`.

```ts
import { Controller, Get, Injectable, Module } from "@chojs/web";

@Injectable()
export class Pool {
  constructor() {
    console.log("open pool");
  }

  loans() {
    return ["The Odyssey"];
  }

  async [Symbol.asyncDispose]() {
    console.log("close pool");
  }
}

@Injectable([Pool])
class Loans {
  constructor(readonly pool: Pool) {
    console.log("open loans");
  }

  list() {
    return this.pool.loans();
  }

  async [Symbol.asyncDispose]() {
    console.log("flush loans");
  }
}

@Controller({ route: "loans", dependencies: [Loans] })
class Desk {
  constructor(readonly loans: Loans) {}

  @Get("")
  list() {
    return this.loans.list();
  }
}

@Module({ providers: [Pool, Loans], controllers: [Desk] })
export class Library {}
```

Enregistrez celui-ci à côté, sous `main.ts`.

```ts
import { ChoWeb } from "@chojs/web";
import { Library } from "./app.ts";

const app = await ChoWeb.create(Library);
const response = await app.handler(new Request("http://library/loans"));
console.log(await response.text());
await app.close();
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

```text
open pool
open loans
["The Odyssey"]
flush loans
close pool
```

`Loans` dépend de `Pool` : le pool est donc créé en premier et libéré en dernier. `Loans` peut encore utiliser le pool pendant qu'il vide ses données. Sur Deno, `--allow-env` permet à chō de lire ses variables de débogage, `CHO_DEBUG` et `CHO_DEBUGLOG`. Sans ce flag, Deno s'arrête et demande l'autorisation.

L'injecteur ne libère jamais rien de lui-même. C'est `app.close()` qui le fait, pour les trois types d'application. Laissez l'injecteur se charger du nettoyage des ressources que ses fournisseurs créent, et fermez dans le lanceur ce que le lanceur a créé.

## Remplacements pour les tests {#overrides-for-tests}

Passez `overrides: [provider({ provide: TOKEN, factory: () => fake })]` à la création de l'application. Cela remplace toutes les déclarations de fournisseur pour ce jeton. Les dépendances d'un remplacement sont résolues dans la portée de la déclaration d'origine. Un jeton sans fournisseur correspondant est une erreur de configuration, `CHO_CORE_UNKNOWN_OVERRIDE` : un test périmé échoue donc bruyamment. Seuls les fournisseurs peuvent être remplacés : les contrôleurs et les modules ne le peuvent pas. Lorsque vous partagez un injecteur, appliquez les remplacements à l'application propriétaire.

Ce test remplace le pool de `app.ts`. Enregistrez-le à côté de ce fichier, sous `app_test.ts`. Il utilise `node:test` et `node:assert/strict`, qui fonctionnent sur Deno, Node.js et Bun.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library, Pool } from "./app.ts";

test("lists the loans of a fake pool", async () => {
  const fake = {
    loans: () => ["Ulysses"],
    [Symbol.asyncDispose]: async () => {},
  };
  const app = await ChoWeb.create(Library, {
    overrides: [provider({ provide: Pool, factory: () => fake })],
  });
  try {
    const response = await app.handler(new Request("http://library/loans"));
    assert.deepEqual(await response.json(), ["Ulysses"]);
  } finally {
    await app.close();
  }
});
```

::: code-group

```sh [Deno]
deno test --allow-env
```

```sh [Node.js]
npx tsx --test
```

```sh [Bun]
bun test
```

:::

Chaque lanceur de tests signale un test réussi. La sortie contient `open loans` et `flush loans` mais pas `open pool` : le vrai pool n'est jamais construit.

Une nouvelle application par test isole les instances en cache. Fermez-la dans `finally` afin que les assertions en échec libèrent aussi les ressources.
