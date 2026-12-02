---
description: "Déclarez ce que reçoit un gestionnaire avec @Args et les lecteurs Param, Query, Header, Body et Form, ou avec votre propre fonction de lecture."
---

# Lier les données de la requête aux arguments d'une méthode

[`@Args`](/api/web#symbol-Args) décrit les entrées d'une méthode dans l'ordre de ses paramètres. Pour `PUT /books/42?notify=yes`, le gestionnaire `update` ci-dessous reçoit `"42"`, `"yes"` et le corps de la requête analysé. Un dernier paramètre de contexte, facultatif, donne toujours accès à la requête.

L'exemple est un fichier complet. Il lui faut seulement un projet avec `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et il ne modifie pas son `app.ts`. Enregistrez-le sous le nom `arguments.ts`.

```ts
import {
  Args, Body, ChoWeb, type ChoWebContext, Controller, Get, Module, Param, Put, Query,
} from "@chojs/web";

const tags = (ctx: ChoWebContext) => ctx.url.searchParams.getAll("tag");

@Controller({ route: "books" })
class Books {
  @Put(":id")
  @Args(Param("id"), Query("notify"), Body())
  update(id: string, notify: string | undefined, body: unknown, ctx: ChoWebContext) {
    return { id, notify, body, path: ctx.url.pathname };
  }

  @Get("search")
  @Args(tags)
  search(values: string[]) { return { tags: values }; }

  @Put(":id/title")
  @Args(Body("title"), Body("constructor"))
  retitle(title: unknown, inherited: unknown) {
    return { title, inherited: inherited === undefined ? "undefined" : "set" };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (request: Request) => {
  const response = await app.handler(request);
  console.log(response.status, await response.text());
};
await show(new Request("http://library/books/42?notify=yes", {
  method: "PUT",
  body: JSON.stringify({ title: "The Odyssey" }),
}));
await show(new Request("http://library/books/search?tag=epic&tag=greek"));
await show(new Request("http://library/books/42/title", {
  method: "PUT",
  body: JSON.stringify({ title: "The Iliad" }),
}));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env arguments.ts
```

```sh [Node.js]
npx tsx arguments.ts
```

```sh [Bun]
bun run arguments.ts
```

:::

```text
200 {"id":"42","notify":"yes","body":{"title":"The Odyssey"},"path":"/books/42"}
200 {"tags":["epic","greek"]}
200 {"title":"The Iliad","inherited":"undefined"}
```

## Choisir un lecteur {#choose-a-reader}

| Lecteur | Source entière | Valeur nommée |
| --- | --- | --- |
| `Param` | Les paramètres de chemin décodés | Une chaîne. chō vérifie le nom par rapport au chemin complet pendant la création |
| `Query` | Les clés de la query string associées à leur première valeur | La première valeur ou `undefined` |
| `Header` | Les en-têtes de la requête, avec des noms en minuscules | Une recherche insensible à la casse ou `undefined` |
| `Body` | Le JSON analysé, ou `undefined` pour une entrée vide | Une propriété de l'objet ou `undefined` |
| `Form` | Les champs encodés en URL associés à leur première valeur | La première valeur du champ ou `undefined` |

Appelez un lecteur sans argument pour obtenir la source entière. Passez une clé de type chaîne pour un seul champ. Pour transformer le résultat, passez un validateur en dernier argument et placez [`validate()`](/fr/web/validation) sur la route.

`Body("key")` et `Form("key")` lisent les clés que le corps possède lui-même, jamais les clés héritées. La troisième requête ci-dessus le montre : `Body("constructor")` vaut `undefined` pour un corps sans cette clé, alors que `body.constructor` en JavaScript serait la fonction `Object`.

## Travailler avec des valeurs répétées et des corps {#work-with-repeated-values-and-bodies}

Utilisez `ctx.url.searchParams.getAll("tag")` pour obtenir toutes les valeurs d'une clé de la query string. Pour les formulaires multipart, utilisez `await ctx.req.formData()`. [`Form`](/api/web#symbol-Form) analyse du texte encodé en URL. Le lecteur de corps choisi détermine la façon dont chō interprète le corps, indépendamment du type de contenu de la requête.

Plusieurs arguments [`Body`](/api/web#symbol-Body) peuvent utiliser la même analyse JSON mise en cache. `Body` et `Form` partagent la lecture du texte sous-jacent et mettent en cache chacun leur propre représentation analysée. Choisissez le lecteur qui correspond à l'entrée que votre endpoint accepte. Un gestionnaire qui en déclare un ne doit pas lire `ctx.req` lui-même : appeler `req.json()` après que `Body()` a consommé le flux échoue.

**Le corps est lu en entier, quelle que soit sa taille.** Rien dans `@chojs/web` ne fixe de limite. Placez [`bodyLimit`](/fr/adapters/middlewares#bodylimit) de `@chojs/vendor-cho` sur les routes qui acceptent un corps, ou comptez sur la limite du proxy placé devant l'application.

## Définir un lecteur personnalisé {#define-a-custom-reader}

Un lecteur est n'importe quelle fonction `(ctx) => value`. `tags`, dans l'exemple ci-dessus, en est un : il renvoie toutes les valeurs d'une clé répétée de la query string, ce que `Query("tag")` ne fait pas.

```ts
const tags = (ctx: ChoWebContext) => ctx.url.searchParams.getAll("tag");
```

Les lecteurs peuvent renvoyer des promesses. chō les évalue dans l'ordre, après que le middleware de la route a appelé la suite et juste avant la méthode. Un échec antérieur empêche les lectures suivantes et le gestionnaire n'est pas appelé. TypeScript vérifie chaque paramètre par rapport au type que donne son lecteur, si bien que `search(values: number[])` ci-dessus ne compilerait pas. Deux paramètres de même type peuvent toutefois être intervertis par erreur.

Un gestionnaire avec `@Args` reçoit toujours le [contexte de la requête](/fr/web/context) en dernier argument, comme le fait `update`. Utilisez-le pour ce qu'aucun lecteur ne couvre, par exemple pour transmettre la requête d'origine.
