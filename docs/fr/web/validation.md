---
description: "Donnez à un lecteur d'argument un Standard Schema ou un objet parse et placez validate() sur la route : l'entrée invalide reçoit 400 avant le gestionnaire."
---

# Valider et transformer les entrées

Le corps d'une requête ou un paramètre de requête est d'abord une donnée externe. Donnez un validateur à son lecteur, puis placez [`validate()`](/api/web#symbol-validate) sur la route. La valeur que renvoie le validateur devient l'argument de la méthode ; un validateur peut donc aussi convertir.

Un validateur est l'une de ces deux choses :

- **Un Standard Schema**, la forme principale : les schémas de Zod, Valibot, ArkType et des autres bibliothèques qui implémentent [Standard Schema](https://standardschema.dev/) sont passés tels quels. `@chojs/web` ne dépend d'aucune d'elles.
- **Un objet doté d'une méthode `parse(value)`** qui renvoie la valeur ou lève une exception, pour une vérification que vous écrivez vous-même.

[Utiliser un seul schéma à la frontière de l'application](/fr/guide/standard-schema) explique les deux formes et leurs types, pour les applications web comme pour les applications de messages.

## Valider un corps avec un schéma, et un paramètre de requête avec `parse` {#validate-a-body-with-a-schema-and-a-query-with-parse}

Cet exemple utilise [Zod](https://zod.dev) 4 pour le corps et un objet `parse` écrit à la main pour le paramètre de requête. Installez Zod dans un projet qui dispose de `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start) :

::: code-group

```sh [Deno]
deno add npm:zod
```

```sh [Node.js]
npm install zod
```

```sh [Bun]
bun add zod
```

:::

Enregistrez ce fichier complet sous `validation.ts`. Il ne modifie pas le `app.ts` du projet.

```ts
import { z } from "zod";
import {
  Args, Body, ChoWeb, Controller, Get, Middlewares, Module, Post, Query, validate,
} from "@chojs/web";

const NewBook = z.object({
  title: z.string().trim().min(1),
  year: z.number().int().optional(),
});

const pageNumber = {
  parse(value: unknown): number {
    if (value === undefined) return 1;
    if (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value) ||
        !Number.isSafeInteger(Number(value))) {
      throw new Error("page must be a positive integer");
    }
    return Number(value);
  },
};

@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Post("")
  @Args(Body(NewBook))
  create(book: z.infer<typeof NewBook>) { return book; }

  @Get("")
  @Args(Query("page", pageNumber))
  list(page: number) { return { page }; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (path: string, body?: unknown) => {
  const response = await app.handler(new Request("http://library" + path, {
    method: body === undefined ? "GET" : "POST",
    body: body === undefined ? null : JSON.stringify(body),
  }));
  console.log(response.status, await response.text());
};
await show("/books", { title: "  The Odyssey ", year: -700 });
await show("/books", { title: " ", year: "old" });
await show("/books");
await show("/books?page=2");
await show("/books?page=zero");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env validation.ts
```

```sh [Node.js]
npx tsx validation.ts
```

```sh [Bun]
bun run validation.ts
```

:::

```text
200 {"title":"The Odyssey","year":-700}
400 {"error":"Invalid request","source":"body","issues":[{"message":"Too small: expected string to have >=1 characters","path":["title"]},{"message":"Invalid input: expected number, received string","path":["year"]}]}
200 {"page":1}
200 {"page":2}
400 {"error":"Invalid request","source":"query","key":"page","issues":[{"message":"page must be a positive integer"}]}
```

| Requête | Statut | Résultat |
| --- | --- | --- |
| `POST /books` avec un titre entouré d'espaces | 200 | Le gestionnaire reçoit le titre sans ses espaces : le schéma l'a converti |
| `POST /books` avec un titre vide et une année sous forme de texte | 400 | Un problème par champ, avec son `path` |
| `GET /books` | 200 | `parse` a fourni la valeur par défaut, `{"page":1}` |
| `GET /books?page=2` | 200 | Le gestionnaire reçoit le nombre `2`, pas la chaîne |
| `GET /books?page=zero` | 400 | `source` vaut `"query"` et `key` vaut `"page"` |

La réponse par défaut à une entrée invalide est `400` avec `error: "Invalid request"`, `source` (`param`, `query`, `header`, `body` ou `form`), `key` lorsque le lecteur en a une, et un tableau `issues`. Chaque problème a un `message`, et un `path` de clés textuelles ou numériques lorsqu'il concerne une partie de la valeur. Le corps a cette forme pour toutes les bibliothèques : les autres champs qu'une bibliothèque écrit dans un problème ne sont pas envoyés. Les messages des problèmes sont ceux de la bibliothèque, et leur formulation peut changer avec sa version.

## Placer le middleware {#place-the-middleware}

Attachez `validate()` avec [`@Middlewares`](/api/web#symbol-Middlewares) à une méthode, à un contrôleur ou à un module fonctionnel (le module qui déclare le contrôleur). Il couvre les gestionnaires situés en dessous. Il n'existe pas d'interrupteur pour toute l'application.

- **La validation s'exécute à un seul moment, où que `validate()` soit déclaré** : après tous les middlewares de la route, juste avant le gestionnaire. Un middleware d'authentification peut donc rejeter une requête avant que chō ne lise son corps.
- **Sans `validate()` sur la route, les validateurs ne s'exécutent pas.** Le gestionnaire reçoit chaque valeur telle que son lecteur l'extrait, sans conversion, bien que le type TypeScript du paramètre provienne toujours du validateur. Une annotation TypeScript ou `Body<T>()` seul n'effectue pas non plus de vérification à l'exécution.
- **Un corps qui ne peut pas être analysé** (JSON invalide) reçoit de `validate()` la réponse d'une entrée invalide. Sans le middleware, c'est une erreur comme une autre, qui passe par la [gestion des erreurs de route](/fr/web/error-handling).
- **Les validateurs asynchrones sont pris en charge.** Un validateur qui renvoie une promesse est attendu.

## Définir le format d'erreur, et distinguer une entrée invalide d'une défaillance {#on-invalid}

`validate({ onInvalid })` remplace la réponse par défaut. La fonction reçoit ce qui a échoué et le contexte de la requête, et ce qu'elle renvoie est la réponse. Renvoyer `undefined` sélectionne la réponse par défaut.

| Propriété du premier argument | Contient |
| --- | --- |
| `source` | D'où lit le lecteur : `"param"`, `"query"`, `"header"`, `"body"` ou `"form"` |
| `key` | La clé du lecteur, lorsqu'il en a une |
| `issues` | Ce qui n'est pas valide, comme dans le corps par défaut |
| `error` | Ce qui a été levé, le cas échéant : par une méthode `parse`, ou par un corps qui ne peut pas être analysé. Un Standard Schema signale une entrée invalide dans son résultat et ne lève rien ; `error` est donc absent dans son cas |

**Un schéma qui lève une exception n'est pas un `400`.** Un Standard Schema dit ce qui est invalide dans son résultat. Ce que lève sa fonction `validate` (une recherche qui a échoué, par exemple) est une erreur comme une autre : elle va au gestionnaire d'erreurs de la route, répond `500` par défaut, et `onInvalid` n'est pas appelé. Un objet `parse` n'a qu'une seule façon de refuser ; tout ce qu'il lève est donc une entrée invalide.

Enregistrez ce fichier complet sous `invalid.ts`. Son schéma est écrit à la main, pour montrer les deux issues sans bibliothèque.

```ts
import {
  Args, ChoWeb, Controller, Get, Middlewares, Module, Query, type StandardSchemaV1, validate,
} from "@chojs/web";

const shelf: StandardSchemaV1<unknown, string> = {
  "~standard": {
    version: 1,
    vendor: "library",
    validate(value) {
      if (value === "offline") throw new Error("the shelf index is offline");
      return typeof value === "string" && /^[A-Z][0-9]+$/.test(value)
        ? { value }
        : { issues: [{ message: "a shelf is a letter and a number" }] };
    },
  },
};

@Controller({ route: "shelves" })
class Shelves {
  @Middlewares(validate({
    onInvalid: ({ source, key, issues, error }, ctx) =>
      Response.json({
        field: key ?? source,
        problems: issues.map((issue) => issue.message),
        path: ctx.url.pathname,
        threw: error !== undefined,
      }, { status: 422 }),
  }))
  @Get("")
  @Args(Query("shelf", shelf))
  find(shelf: string) { return { shelf }; }

  @Get("unchecked")
  @Args(Query("shelf", shelf))
  unchecked(shelf: string) { return { shelf }; }
}

@Module({ controllers: [Shelves] })
class Library {}

const app = await ChoWeb.create(Library);
for (const path of ["/shelves?shelf=B7", "/shelves?shelf=7", "/shelves/unchecked?shelf=7", "/shelves?shelf=offline"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(response.status, await response.text());
}
await app.close();
```

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web deno run --allow-env invalid.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web npx tsx invalid.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web bun run invalid.ts
```

:::

```text
15:55:27.230 cho:web Shelves.unchecked has an argument with a validator and no validate() middleware: it is not validated
15:55:27.230 cho:web GET /shelves -> Shelves.find
15:55:27.230 cho:web GET /shelves/unchecked -> Shelves.unchecked
15:55:27.231 cho:web application Library created +2ms
200 {"shelf":"B7"}
422 {"field":"shelf","problems":["a shelf is a letter and a number"],"path":"/shelves","threw":false}
200 {"shelf":"7"}
Error: the shelf index is offline
    at Object.validate (…)
500 Internal Server Error
```

La trace de la pile est abrégée ici. Ce que montre la sortie :

1. La première ligne est le journal de débogage, qui nomme un gestionnaire ayant un validateur et pas de `validate()`. Exécutez avec `CHO_DEBUGLOG=cho:web` lorsqu'un validateur semble ignoré. [Tracer le routage, l'injection et la livraison](/fr/reference/debugging)
2. `shelf=7` est une entrée invalide : `onInvalid` répond `422`.
3. La même valeur sur `unchecked` atteint le gestionnaire telle qu'elle a été envoyée, car rien ne couvre cette route.
4. `shelf=offline` fait lever une exception au schéma. Aucun gestionnaire d'erreurs n'est déclaré ; le routeur intégré journalise donc l'erreur et répond `500`.

## Valider un document entier {#validate-an-entire-document}

Un lecteur de champ tel que `Body("title", validator)` convient à un champ indépendant. Utilisez un validateur sur [`Body`](/api/web#symbol-Body) lui-même lorsque plusieurs champs doivent concorder. Cet exemple normalise les espaces et valide la relation entre deux quantités.

```ts
import type { ChoParseValidator } from "@chojs/web";

type Stock = { isbn: string; copies: number; reserved: number };

const stock: ChoParseValidator<Stock> = {
  parse(input) {
    if (typeof input !== "object" || input === null) throw new Error("Expected stock data");
    const { isbn, copies, reserved } = input as Record<string, unknown>;
    if (typeof isbn !== "string" || !isbn.trim()) throw new Error("Supply an ISBN");
    if (typeof copies !== "number" || !Number.isSafeInteger(copies) || copies < 0) {
      throw new Error("copies must be a non-negative integer");
    }
    if (typeof reserved !== "number" || !Number.isSafeInteger(reserved) ||
        reserved < 0 || reserved > copies) {
      throw new Error("reserved must be between zero and copies");
    }
    return { isbn: isbn.trim(), copies, reserved };
  },
};
```

Attachez `@Args(Body(stock))` à un gestionnaire POST sous `@Middlewares(validate())`. Une requête avec deux exemplaires et trois réservations échoue désormais avant l'écriture. Une bibliothèque de schémas peut fournir le même contrat `parse`. Si son API asynchrone s'appelle `parseAsync`, adaptez-la ainsi : `{ parse: (value) => schema.parseAsync(value) }`.
