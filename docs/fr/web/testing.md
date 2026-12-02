---
description: "Testez une application HTTP chō sans port en envoyant une Request à app.handler, avec node:test sur Deno, Node.js et Bun."
---

# Tester une application HTTP en mémoire

Envoyez une `Request` standard directement à `app.handler`. Cela met à l'épreuve le routage, les middlewares, la validation des arguments, l'injection de dépendances et la conversion des réponses. Le test peut examiner le même statut, les mêmes en-têtes et le même corps que ceux qu'un client réseau recevrait.

Les tests de cette page utilisent `node:test` et `node:assert/strict`, que Deno, Node.js et Bun exécutent tous. Ils s'appuient sur les fichiers `app.ts` et `catalog.ts` de [Construire un catalogue de livres modifiable](/fr/web/example).

## Tester une écriture suivie d'une lecture {#test-a-write-followed-by-a-read}

Enregistrez ce fichier sous `catalog_test.ts`, à côté de `app.ts`.

<<< @/examples/catalog/catalog_test.ts

::: code-group

```sh [Deno]
deno test catalog_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts
```

```sh [Bun]
bun test catalog_test.ts
```

:::

Chaque lanceur de tests signale un test réussi. Sur Deno :

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)

ok | 1 passed | 0 failed (12ms)
```

Le test lit la ressource à l'URL renvoyée par le serveur. Un `Location` erroné fait donc échouer le test, même si le stockage a bien inséré le livre. Le corps d'une réponse ne peut être lu qu'une fois ; le test conserve donc la valeur analysée. Une application neuve par test garde les données isolées, et `app.close()` dans `finally` libère ses fournisseurs lorsqu'une assertion échoue.

## Remplacer une dépendance externe {#replace-an-external-dependency}

Pour substituer un stockage ou un client d'API, remplacez le fournisseur enregistré pour son jeton lors de la création de l'application. Ici, la fabrique de remplacement renvoie un catalogue qui contient déjà un livre. Le contrôleur demande toujours `Catalog` et reçoit ce jeu de données de test. Enregistrez ce fichier sous `fixture_test.ts`, à côté de `app.ts`.

```ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { ChoWeb, provider } from "@chojs/web";
import { Library } from "./app.ts";
import { Catalog } from "./catalog.ts";

test("a book of the fixture is found, another is not", async () => {
  const fixture = new Catalog();
  const book = fixture.add("The Iliad");
  const app = await ChoWeb.create(Library, {
    prefix: "api",
    overrides: [provider({ provide: Catalog, factory: () => fixture })],
  });
  try {
    const found = await app.handler(new Request("http://library/api/books/" + book.id));
    assert.equal(found.status, 200);
    assert.deepEqual(await found.json(), book);

    const missing = await app.handler(new Request("http://library/api/books/missing"));
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: "Book not found" });
  } finally {
    await app.close();
  }
});
```

Exécutez les deux fichiers ensemble :

::: code-group

```sh [Deno]
deno test catalog_test.ts fixture_test.ts
```

```sh [Node.js]
npx tsx --test catalog_test.ts fixture_test.ts
```

```sh [Bun]
bun test catalog_test.ts fixture_test.ts
```

:::

```text
running 1 test from ./catalog_test.ts
a created book is readable at its Location ... ok (11ms)
running 1 test from ./fixture_test.ts
a book of the fixture is found, another is not ... ok (10ms)

ok | 2 passed | 0 failed (53ms)
```

`overrides` remplace un fournisseur n'importe où dans le graphe de modules ; le test n'a donc besoin d'aucun module réservé aux tests.

## Choisir la frontière du test {#select-the-test-boundary}

| Pour vérifier | Utilisez |
| --- | --- |
| Les routes, les middlewares, la validation, les gestionnaires d'erreurs, la réponse « introuvable » | `app.handler`, comme ci-dessus. Il passe par le routeur avec lequel l'application a été créée |
| Une route WebSocket | `app.upgrade(request)` avec une connexion qui enregistre : [Ajouter un point de terminaison WebSocket](/fr/web/websockets#test-a-socket-without-a-connection) |
| Un flux d'événements fini | `app.handler`, puis lisez le corps comme du texte : [Envoyer des événements depuis le serveur](/fr/web/sse#test-individual-events) |
| Les plugins et les hooks de Fastify | Le `inject` de Fastify : [Servir des routes chō avec Fastify](/fr/adapters/fastify#test-without-a-socket) |
| Les déconnexions de clients, le drainage des connexions, un flux d'événements ouvert | Un serveur à l'écoute sur le port `0` : [Drainer les requêtes HTTP avant de libérer les ressources](/fr/recipes/shutdown) |

Pour voir pourquoi une requête n'a pas atteint la méthode attendue, exécutez le test avec `CHO_DEBUGLOG=cho:web` dans l'environnement (sur Deno, ajoutez `--allow-env` à `deno test`) : chō journalise alors sur stderr chaque route enregistrée et chaque erreur de route. [Tracer le routage, l'injection et la livraison](/fr/reference/debugging)
