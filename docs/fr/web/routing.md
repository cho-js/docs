---
description: "Comment chō construit le chemin d'une route sur quatre niveaux, quelle route l'emporte quand deux correspondent, les règles et leurs codes d'erreur."
---

# Associer des méthodes à des URL

Une route identifie une méthode d'instance publique par un verbe HTTP et un chemin. Utilisez [`@Get`](/api/web#symbol-Get), [`@Post`](/api/web#symbol-Post), [`@Put`](/api/web#symbol-Put), [`@Patch`](/api/web#symbol-Patch), [`@Delete`](/api/web#symbol-Delete), [`@Head`](/api/web#symbol-Head) ou [`@Options`](/api/web#symbol-Options). Passez `""` pour le chemin courant. Quand tous les niveaux sont vides, `@Get("")` sert `/`.

Les exemples de cette page sont des fichiers complets. Il ne leur faut qu'un projet avec `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et ils ne modifient pas son `app.ts`. Enregistrez chacun sous le nom indiqué et exécutez-le :

::: code-group

```sh [Deno]
deno run --allow-env routing.ts
```

```sh [Node.js]
npx tsx routing.ts
```

```sh [Bun]
bun run routing.ts
```

:::

## Assembler le chemin complet {#assemble-the-full-path}

| Niveau | Exemple | Résultat à ce stade |
| --- | --- | --- |
| `prefix` de l'application | `"api"` | `/api` |
| `route` du module déclarant | `"v1"` | `/api/v1` |
| `route` du contrôleur | `"books"` | `/api/v1/books` |
| Route de la méthode | `":id"` | `/api/v1/books/:id` |

Le module déclarant est celui qui liste le contrôleur dans ses `controllers`. chō appelle un tel module un **module fonctionnel**. Seul ce module apporte un chemin : importer `BooksModule` depuis un autre module n'imbrique pas ses routes sous la `route` du module qui l'importe. Utilisez le préfixe de l'application pour un segment de chemin commun à toutes les fonctionnalités.

## Ordre de correspondance {#matching-order}

Enregistrez ce fichier sous le nom `routing.ts`. Il déclare un chemin fixe et une route voisine paramétrée, sous une route de module fonctionnel et un préfixe d'application, et envoie dix requêtes en mémoire.

```ts
import { Args, ChoWeb, Controller, Get, Module, Param } from "@chojs/web";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }

  @Get(":id")
  @Args(Param("id"))
  byId(id: string) { return { id }; }
}

@Module({ route: "v1", controllers: [Books] })
class BooksModule {}

@Module({ route: "admin", imports: [BooksModule] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api" });
const send = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  console.log(method, path, "->", response.status, await response.text());
};
await send("GET", "/api/v1/books/featured");
await send("GET", "/api/v1/books/42");
await send("GET", "/api/v1/Books/42");
await send("GET", "/api/v1/books/42/");
await send("POST", "/api/v1/books/42");
await send("HEAD", "/api/v1/books/42");
await send("GET", "/api/v1/books/First%20Edition");
await send("GET", "/api/v1/books/a%2Fb");
await send("GET", "/api/v1/books/%");
await send("GET", "/api/admin/v1/books/42");
await app.close();
```

```text
GET /api/v1/books/featured -> 200 ["42"]
GET /api/v1/books/42 -> 200 {"id":"42"}
GET /api/v1/Books/42 -> 404 Not Found
GET /api/v1/books/42/ -> 404 Not Found
POST /api/v1/books/42 -> 404 Not Found
HEAD /api/v1/books/42 -> 200 
GET /api/v1/books/First%20Edition -> 200 {"id":"First Edition"}
GET /api/v1/books/a%2Fb -> 200 {"id":"a/b"}
GET /api/v1/books/% -> 400 {"error":"The path parameter \"id\" cannot be decoded"}
GET /api/admin/v1/books/42 -> 404 Not Found
```

Déclarez les chemins fixes avant les routes voisines paramétrées. Le routeur intégré et Hono retiennent la première route déclarée qui correspond. Fastify donne la priorité à la route statique, où qu'elle soit déclarée. Avec l'ordre ci-dessus, `GET /books/featured` atteint `featured` sur les trois.

Ce que montrent les autres lignes, sur le routeur intégré :

- **La casse et la barre oblique finale comptent.** `/Books/42` et `/books/42/` ne correspondent à rien.
- **Un chemin connu sous un autre verbe donne `404`, pas `405`.** Le routeur fait correspondre le verbe et le chemin ensemble.
- **`HEAD` se rabat sur `GET`.** Sans route `@Head` explicite, la méthode `GET` répond et le corps n'est pas envoyé. Les trois linkers fournis se comportent ainsi.
- **La route du module importateur n'est pas ajoutée.** `Library` a `route: "admin"` et ne déclare aucun contrôleur, donc `/api/admin/v1/…` n'existe pas.

## Règles des routes et leurs codes d'erreur {#route-rules-and-their-error-codes}

Une route qui enfreint une règle arrête l'application avant qu'elle ne serve des requêtes : une route de méthode est vérifiée à la définition de sa classe, les autres niveaux à l'exécution de `ChoWeb.create`. Chaque échec est une `ChoError` avec un `code` stable.

| Règle | Code en cas d'infraction |
| --- | --- |
| Écrivez des segments relatifs tels que `"books/:id"` : pas de barre oblique initiale ni finale, pas de segment vide, pas de `.` ni de `..` | `CHO_WEB_INVALID_ROUTE` |
| Un paramètre est un segment entier, `:name`, composé de lettres, de chiffres ou de tirets bas. Il n'y a ni jokers, ni segments optionnels, ni motifs | `CHO_WEB_INVALID_ROUTE` |
| Un nom de paramètre apparaît une seule fois dans le chemin complet, sur l'ensemble des quatre niveaux : `:id` sur le contrôleur et `:id` sur la méthode est refusé | `CHO_WEB_INVALID_ROUTE` |
| Une méthode et un chemin appartiennent à un seul gestionnaire. Les noms de paramètres ne comptent pas : `books/:id` et `books/:isbn` sont le même chemin | `CHO_WEB_DUPLICATE_ROUTE` |
| `Param("name")` nomme un paramètre du chemin complet de la méthode | `CHO_WEB_UNKNOWN_PARAM` |

Enregistrez ce fichier sous le nom `route-errors.ts` et exécutez-le de la même façon pour en voir trois :

```ts
import { Args, ChoWeb, Controller, Get, isChoError, Module, Param } from "@chojs/web";

@Controller({ route: "shelves/:id" })
class Twice {
  @Get("books/:id")
  find() { return "never"; }
}
@Module({ controllers: [Twice] })
class TwiceModule {}

@Controller({ route: "books" })
class Same {
  @Get(":id")
  byId() { return "a"; }
  @Get(":isbn")
  byIsbn() { return "b"; }
}
@Module({ controllers: [Same] })
class SameModule {}

@Controller({ route: "books" })
class Unknown {
  @Get(":id")
  @Args(Param("isbn"))
  find(isbn: string) { return isbn; }
}
@Module({ controllers: [Unknown] })
class UnknownModule {}

for (const root of [TwiceModule, SameModule, UnknownModule]) {
  try {
    await ChoWeb.create(root);
  } catch (error) {
    if (!isChoError(error)) throw error;
    console.log(error.code + ": " + error.message);
  }
}
```

```text
CHO_WEB_INVALID_ROUTE: Invalid route "/shelves/:id/books/:id" of Twice.find: the parameter ":id" is there twice, at two levels of the route. Give one of them another name
CHO_WEB_DUPLICATE_ROUTE: Duplicate route "GET /books/:id": declared by Same.byId and Same.byIsbn
CHO_WEB_UNKNOWN_PARAM: @Args() of Unknown.find: Param("isbn") is not a parameter of the route "/books/:id"
```

Faites correspondre le code avec [`isChoError`](/api/core#symbol-isChoError), pas le message : sa formulation peut changer. [Diagnostiquer l'échec d'une application](/fr/reference/errors)

## Hériter des routes d'une classe de base {#inherit-routes-from-a-base-class}

Un contrôleur a les routes de sa classe de base en plus des siennes. La classe de base n'a pas besoin de décorateur propre ; chaque sous-classe `@Controller` reçoit les méthodes héritées sous sa propre `route`.

- Une redéfinition **conserve** la route héritée et les `@Args` hérités, sauf si elle déclare les siens.
- `@Middlewares` sur une redéfinition **s'ajoute** aux middlewares hérités, qui s'exécutent en premier.
- Un décorateur de méthode HTTP sur une redéfinition **remplace** la route héritée.

Enregistrez ce fichier sous le nom `inherit.ts` et exécutez-le de la même façon.

```ts
import {
  Args, ChoWeb, type ChoWebMiddlewareFn, Controller, Get, Middlewares, Module, Param,
} from "@chojs/web";

const label = (name: string): ChoWebMiddlewareFn => async (_ctx, next) => {
  const response = await next();
  response.headers.append("x-ran", name);
  return response;
};

class Records {
  @Get("")
  list() { return [this.kind()]; }

  @Middlewares(label("base"))
  @Get(":id")
  @Args(Param("id"))
  find(id: string) { return { kind: this.kind(), id }; }

  kind() { return "record"; }
}

@Controller({ route: "books" })
class Books extends Records {
  override kind() { return "book"; }

  @Middlewares(label("books"))
  override find(id: string) { return { kind: "book", id: id.toUpperCase() }; }
}

@Controller({ route: "maps" })
class Maps extends Records {
  override kind() { return "map"; }

  @Get("all")
  override list() { return ["every map"]; }
}

@Module({ controllers: [Books, Maps] })
class Library {}

const app = await ChoWeb.create(Library);
for (const path of ["/books", "/books/a1", "/maps", "/maps/all", "/maps/m7"]) {
  const response = await app.handler(new Request("http://library" + path));
  console.log(path, "->", response.status, await response.text(), response.headers.get("x-ran") ?? "");
}
await app.close();
```

```text
/books -> 200 ["book"] 
/books/a1 -> 200 {"kind":"book","id":"A1"} books, base
/maps -> 404 Not Found 
/maps/all -> 200 ["every map"] 
/maps/m7 -> 200 {"kind":"map","id":"m7"} base
```

`Books.find` a conservé la route `:id` et `Param("id")`, et s'est exécutée à l'intérieur des deux middlewares : `base` enveloppe `books`, donc `books` ajoute son en-tête en premier au retour. `Maps.list` a été déplacée vers `/maps/all`, et `/maps` n'existe plus.

## Trouver une route qui ne s'exécute jamais {#find-a-route-that-never-runs}

Face à un `404`, regardez ce qui a été enregistré avant de déboguer le gestionnaire. Deux outils le montrent.

**Le journal de débogage.** Définissez `CHO_DEBUGLOG=cho:web` et chō écrit sur stderr chaque route avec sa méthode, son chemin complet et son gestionnaire à la création de l'application. Pour le `routing.ts` ci-dessus :

::: code-group

```sh [Deno]
CHO_DEBUGLOG=cho:web deno run --allow-env routing.ts
```

```sh [Node.js]
CHO_DEBUGLOG=cho:web npx tsx routing.ts
```

```sh [Bun]
CHO_DEBUGLOG=cho:web bun run routing.ts
```

:::

```text
15:53:00.719 cho:web GET /api/v1/books/featured -> Books.featured
15:53:00.720 cho:web GET /api/v1/books/:id -> Books.byId
15:53:00.720 cho:web application Library created +3ms
```

Comparez le verbe, le préfixe, la casse et l'ordre des routes fixes et paramétrées avec la requête que vous avez envoyée. Le même journal signale chaque erreur reçue par un gestionnaire d'erreurs. [Tracer le routage, l'injection et la livraison](/fr/reference/debugging)

**Le tableau des endpoints.** `printEndpoints(app)` de `@chojs/dev` affiche les mêmes routes avec leur module et leurs middlewares. Appelez-le sans filtre `types`, afin que les routes `@Sse` et `@Ws` soient listées elles aussi. [Inspecter les routes avec `@chojs/dev`](/fr/web/mounted-routes) contient la commande d'installation et un exemple complet.

```ts
import { printEndpoints } from "@chojs/dev";

printEndpoints(app);
```

Si la méthode et le chemin attendus sont présents, envoyez la même requête via `app.handler` et inspectez la réponse. Quand une route fixe et une route paramétrée se chevauchent, vérifiez laquelle est déclarée en premier : c'est le routeur, et non chō, qui décide laquelle l'emporte.

## Paramètres de chemin encodés en pourcentage {#percent-encoded-path-parameters}

Pour le gestionnaire `byId` ci-dessus, `GET /books/First%20Edition` fournit `"First Edition"` à `Param("id")`. Le routeur intégré décode une seule fois le segment capturé, donc `/books/a%2Fb` fournit un seul identifiant, `"a/b"`. Passez cette valeur directement à la recherche.

Le traitement d'un encodage mal formé dépend du routeur. Avec le routeur intégré, `GET /books/%` produit une réponse HTTP 400 avant l'exécution du gestionnaire de la route. Un middleware de niveau routeur peut encore envelopper la réponse. Un appel direct à `ChoRouter.match` lève une `HttpError` de statut 400. Fastify répond lui aussi par 400. Hono transmet le paramètre mal formé tel qu'il l'a reçu.
