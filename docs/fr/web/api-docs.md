---
description: "Ce que @Doc enregistre sur une route, et comment routes, lecteurs d'arguments et validateurs deviennent les entrées d'un document OpenAPI."
---

# Décrire une API HTTP pour les outils

[`@Doc`](/api/web#symbol-Doc) enregistre ce que les clients doivent savoir au-delà de la route et de ses lecteurs d'arguments : un résumé, un identifiant d'opération, les réponses, les identifiants de sécurité. Il ne change rien au traitement d'une requête. `@chojs/openapi` réunit ces déclarations dans un document : [Publier un document OpenAPI](/fr/web/openapi) installe le paquet et sert ce document. Cette page est la référence de ce qui entre dans ce document.

## Documenter un contrôleur {#document-a-controller}

L'exemple est un fichier complet. Il lui faut un projet avec `@chojs/web` et `@chojs/openapi`, comme celui de [Publier un document OpenAPI](/fr/web/openapi), et il ne modifie pas son `app.ts`. Enregistrez-le sous le nom `describe.ts`.

```ts
import { openApiDocument } from "@chojs/openapi";
import {
  Args, ChoWeb, Controller, Delete, Doc, Get, Middlewares, Module, Param, Query, validate,
} from "@chojs/web";

const pageNumber = {
  parse(value: unknown): number {
    const page = Number(value ?? 1);
    if (!Number.isInteger(page) || page < 1) throw new Error("page is a positive integer");
    return page;
  },
};

@Doc({ tags: ["catalog"], security: [{ bearer: [] }] })
@Middlewares(validate())
@Controller({ route: "books" })
class Books {
  @Doc({ summary: "List the books", security: [] })
  @Get("")
  @Args(Query("page", pageNumber))
  list(page: number) { return { page, books: [] }; }

  @Doc({
    operationId: "findBook",
    summary: "Find a book by catalog ID",
    responses: { 200: { description: "Book record" }, 404: { description: "Unknown ID" } },
  })
  @Get(":id")
  @Args(Param("id"))
  find(id: string) { return { id }; }

  @Doc({
    deprecated: true,
    responses: { 200: { description: "The cover", contentType: "image/png" } },
  })
  @Get(":id/cover")
  cover() { return new Response(null, { status: 404 }); }

  @Doc({ hidden: true })
  @Delete(":id")
  remove() { return null; }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api" });
const document = openApiDocument(app, {
  info: { title: "Library catalog", version: "1.0.0" },
  securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
  toJsonSchema: (validator) =>
    validator === pageNumber ? { type: "integer", minimum: 1 } : undefined,
});
for (const [path, item] of Object.entries(document.paths)) {
  for (const [method, operation] of Object.entries(item)) {
    console.log(method.toUpperCase(), path, JSON.stringify(operation));
  }
}
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env describe.ts
```

```sh [Node.js]
npx tsx describe.ts
```

```sh [Bun]
bun run describe.ts
```

:::

```text
GET /api/books {"operationId":"Books.list","tags":["catalog"],"summary":"List the books","security":[],"parameters":[{"name":"page","in":"query","schema":{"type":"integer","minimum":1}}],"responses":{"200":{"description":"OK"},"400":{"description":"The request is not valid"}}}
GET /api/books/{id} {"operationId":"findBook","tags":["catalog"],"summary":"Find a book by catalog ID","security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"Book record"},"404":{"description":"Unknown ID"}}}
GET /api/books/{id}/cover {"operationId":"Books.cover","tags":["catalog"],"deprecated":true,"security":[{"bearer":[]}],"parameters":[{"name":"id","in":"path","required":true,"schema":{"type":"string"}}],"responses":{"200":{"description":"The cover","content":{"image/png":{}}}}}
```

Quatre routes sont déclarées et trois opérations sont affichées : `remove` est masquée. `list` a l'identifiant d'opération par défaut, le nom de la classe du contrôleur et celui de la méthode, et `security: []` la rend publique malgré l'exigence `bearer` du contrôleur. `cover` hérite du tag et de l'exigence, et est marquée comme obsolète. Toutes les routes continuent de servir les requêtes, y compris celle qui est masquée.

## Ce que fait chaque champ de `@Doc` {#what-each-doc-field-does}

| Champ de `@Doc` | Sur | Dans le document |
| --- | --- | --- |
| `summary` | Une méthode | Le `summary` de l'opération |
| `operationId` | Une méthode | L'`operationId` de l'opération. Par défaut : le nom de la classe et celui de la méthode, par exemple `Books.find`. Définissez-le quand un client doit garder le même nom après un refactoring. Chaque opération visible doit avoir un identifiant unique |
| `responses` | Une méthode | Par statut. Une entrée accepte `description` (par défaut : le libellé du statut), un validateur dans `schema`, et `contentType` pour un type de média tel que `"text/csv"` (par défaut : `application/json`) |
| `description` | Une méthode | La `description` de l'opération. La description d'un contrôleur ou d'un module fonctionnel ne figure pas dans le document |
| `tags` | Une méthode, un contrôleur, un module fonctionnel | Les tags des trois niveaux s'accumulent, chacun une seule fois. Une opération sans tag reçoit le nom de la classe de son contrôleur, sans suffixe `Controller` |
| `hidden` | Une méthode, un contrôleur, un module fonctionnel | `true` à n'importe quel niveau exclut l'opération |
| `deprecated` | Une méthode, un contrôleur, un module fonctionnel | `true` à n'importe quel niveau marque l'opération comme obsolète |
| `security` | Une méthode, un contrôleur, un module fonctionnel | La déclaration la plus proche l'emporte sur la valeur par défaut du document. `security: []` décrit une opération publique |

Enregistrez chaque schéma de sécurité que nomme un `security` dans l'option `securitySchemes`, comme le fait l'exemple pour `bearer`. Un schéma de sécurité manquant ou un identifiant d'opération en double arrête la génération avec `CHO_OPENAPI_UNKNOWN_SECURITY_SCHEME` ou `CHO_OPENAPI_DUPLICATE_OPERATION_ID`. Le `security` de tout le document, les URL des serveurs (`servers`), les descriptions des tags (`tags`) et l'URL d'une documentation complémentaire (`externalDocs`) sont des options du générateur, pas de `@Doc`.

## Comment les entrées et les réponses deviennent des entrées OpenAPI {#how-inputs-and-responses-become-openapi-entries}

| Déclaration du gestionnaire | Contrat généré |
| --- | --- |
| Segment de chemin `:id` | Paramètre `in: path` obligatoire nommé `id`, même quand aucun lecteur ne le consomme. Une chaîne, sauf si `Param("id", v)` donne un schéma |
| `Query("page", v)` ou `Header("x-branch", v)` | Paramètre nommé, avec le schéma d'entrée du validateur quand il est disponible, une chaîne sinon. Un paramètre lu par sa clé n'est pas marqué comme obligatoire |
| `Query(v)`, `Header(v)` ou `Param(v)` | Un paramètre par propriété du schéma d'objet du validateur, obligatoire quand le schéma l'exige |
| `Body(v)` ou `Form(v)` | Corps de requête obligatoire, en `application/json` ou en `application/x-www-form-urlencoded` |
| `Body("title", v)` ou `Form("title", v)` | Une propriété de l'objet de ce type de média. Ni la propriété ni le corps ne sont marqués comme obligatoires |
| Une fonction de lecture que vous écrivez | Rien : elle ne porte aucune source à décrire |
| Aucune réponse `2xx` déclarée | `200` avec la description `OK`. Documentez explicitement un `201` ou un `204` renvoyé |
| `@Sse` sans réponse `2xx` déclarée | `200` avec `text/event-stream` |
| `validate()` couvrant un lecteur doté d'un validateur | Une réponse `400`, sauf si une telle réponse est déclarée |
| `@Ws` | La route est exclue |

Les gestionnaires dont les chemins ne diffèrent que par le nom des paramètres, comme `@Get(":id")` et `@Delete(":isbn")`, partagent un seul élément de chemin sous les noms du premier : OpenAPI les traite comme un seul chemin.

Le JSON Schema d'un validateur vient du validateur lui-même quand il implémente Standard JSON Schema, et sinon de l'option `toJsonSchema` du générateur, comme pour `pageNumber` ci-dessus. Les définitions réutilisables (`$defs`) sont déplacées dans `components.schemas` et leurs références réécrites. [D'où vient un schéma](/fr/web/openapi#where-a-schema-comes-from) donne l'ordre suivi et ce qui se passe quand il n'y en a aucun.

Pour retrouver le contrôleur, le module et le middleware derrière une URL documentée pendant le développement, utilisez `printEndpoints(app)`. [Inspecter les routes avec `@chojs/dev`](/fr/web/mounted-routes)
