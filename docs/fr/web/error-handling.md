---
description: "Répondez à une requête avec HttpError, traduisez les autres échecs avec @Catch et onError, et sachez quel gestionnaire unique reçoit une erreur."
---

# Traduire les échecs d'une route en réponses HTTP

Levez une [`HttpError`](/api/web#symbol-HttpError) quand la route sait ce que le client doit recevoir. Dans le `app.ts` de [Construire un catalogue de livres modifiable](/fr/web/example), ajoutez `HttpError` à l'import depuis `@chojs/web` et remplacez le corps de `Books.find` par ces trois lignes.

```ts
const book = this.catalog.find(id);
if (book === undefined) throw new HttpError(404, "Book not found");
return book;
```

Démarrez le serveur avec le `main.ts` et la commande d'exécution de [Servir un livre en JSON](/fr/web/quick-start), puis :

```console
$ curl -i http://127.0.0.1:3000/api/books/missing
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error":"Book not found"}
```

Quand un catalogue est temporairement indisponible, une route ou un middleware peut indiquer au client quand réessayer.

```ts
throw new HttpError(503, "Catalog index rebuild in progress", {
  headers: { "Retry-After": "30" },
});
```

| Issue de la requête | Ce que le client reçoit |
| --- | --- |
| L'exemplaire est introuvable | Le statut `404` et `{"error":"Book not found"}` |
| Le catalogue est en reconstruction | Le statut `503`, `Retry-After: 30` et `{"error":"Service Unavailable"}` |

`new HttpError(status, message?, { headers?, cause? })` accepte les statuts entiers de 400 à 599. Rédigez les messages 4xx pour l'appelant. Pour une réponse 5xx, chō envoie le libellé du statut dans le corps et garde le message et la cause fournis pour les journaux. Si le message est omis, le libellé du statut est utilisé. Il y a une seule classe, et non une classe par statut : le code qui traite une erreur regarde `error.status`.

## Définir une politique pour une route ou une application {#set-a-policy-for-a-route-or-application}

![Pour une route correspondante, sélectionner le premier gestionnaire configuré dans l'ordre : @Catch de la méthode, @Catch du contrôleur, @Catch du module fonctionnel, puis onError de l'application. Un seul reçoit l'erreur.](/diagrams/http-errors.svg)

Pour une route de contrôleur, chō sélectionne le [`@Catch`](/api/web#symbol-Catch) le plus proche : sur la méthode, sinon sur le contrôleur, sinon sur le module fonctionnel (le module qui déclare le contrôleur), sinon le `onError` de l'application. **Un seul gestionnaire reçoit l'erreur**, y compris une `HttpError`. Un `@Catch` plus proche qui ne renvoie rien ne transmet pas l'erreur au niveau suivant.

Un gestionnaire d'erreurs prend deux formes :

- **Une fonction** `(error, ctx)`.
- **Une classe** avec une méthode `handle(error, ctx)`. L'injecteur la crée, elle peut donc avoir des dépendances. Marquez-la `@Injectable` et listez-la dans les `providers` du module qui la déclare, ou d'un module qui l'exporte vers celui-ci.

Ce que fait le gestionnaire décide de la réponse :

| Le gestionnaire | Le client reçoit |
| --- | --- |
| Renvoie une `Response`, ou une valeur convertie comme le [résultat](/fr/web/responses) d'un gestionnaire | Cette réponse |
| Ne renvoie rien (`undefined`) | L'erreur n'est pas traitée : une `HttpError` répond avec son propre statut, et le routeur répond `500` à toute autre erreur |
| Lève une `HttpError` | Le statut de celle qu'il a levée |

Un gestionnaire d'erreurs qui se contente de journaliser ne masque donc jamais un échec. Pour répondre avec un corps vide, renvoyez une `Response`.

L'exemple est un fichier complet avec les deux formes et un `onError`. Il lui faut seulement un projet avec `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et il ne modifie pas son `app.ts`. Enregistrez-le sous le nom `errors.ts`.

```ts
import {
  Args, Catch, ChoWeb, type ChoWebContext, Controller, Get, HttpError, Injectable,
  isHttpError, Module, Param, Post,
} from "@chojs/web";

class OnLoan extends Error {}

@Injectable()
class Incidents {
  readonly paths: string[] = [];
}

@Injectable([Incidents])
class LoanErrors {
  constructor(readonly incidents: Incidents) {}

  handle(error: unknown, ctx: ChoWebContext) {
    this.incidents.paths.push(ctx.url.pathname);
    if (error instanceof OnLoan) {
      throw new HttpError(409, "The book is on loan");
    }
    // Returning nothing leaves the error as it is.
  }
}

@Catch(LoanErrors) // class form, on the controller
@Controller({ route: "books" })
class Books {
  @Get(":id")
  @Args(Param("id"))
  find(id: string) {
    if (id === "rebuilding") {
      throw new HttpError(503, "Catalog index rebuild in progress", {
        headers: { "Retry-After": "30" },
      });
    }
    if (id !== "42") throw new HttpError(404, "Book not found");
    return { id, title: "The Odyssey" };
  }

  @Post(":id/loans")
  lend() {
    throw new OnLoan();
  }

  @Catch((error, ctx) => // function form, on the method
    Response.json({ error: String(error), book: ctx.params.id }, { status: 502 })
  )
  @Get(":id/cover")
  cover() {
    throw new Error("cover store offline");
  }
}

@Controller({ route: "shelves" })
class Shelves {
  @Get(":id")
  find() {
    throw new Error("shelf index offline");
  }
}

@Module({ providers: [Incidents, LoanErrors], controllers: [Books, Shelves] })
class Library {}

const app = await ChoWeb.create(Library, {
  onError(error, ctx) {
    if (isHttpError(error)) return error.toResponse();
    return Response.json({ error: "Internal error", path: ctx.url.pathname }, { status: 500 });
  },
});
const show = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  const retry = response.headers.get("retry-after");
  console.log(method, path, "->", response.status, await response.text(), retry ? "retry-after: " + retry : "");
};
await show("GET", "/books/42");
await show("GET", "/books/missing");
await show("GET", "/books/rebuilding");
await show("POST", "/books/42/loans");
await show("GET", "/books/42/cover");
await show("GET", "/shelves/B7");
console.log("LoanErrors saw:", (await app.injector.resolve(Incidents)).paths.join(" "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env errors.ts
```

```sh [Node.js]
npx tsx errors.ts
```

```sh [Bun]
bun run errors.ts
```

:::

```text
GET /books/42 -> 200 {"id":"42","title":"The Odyssey"} 
GET /books/missing -> 404 {"error":"Book not found"} 
GET /books/rebuilding -> 503 {"error":"Service Unavailable"} retry-after: 30
POST /books/42/loans -> 409 {"error":"The book is on loan"} 
GET /books/42/cover -> 502 {"error":"Error: cover store offline","book":"42"} 
GET /shelves/B7 -> 500 {"error":"Internal error","path":"/shelves/B7"} 
LoanErrors saw: /books/missing /books/rebuilding /books/42/loans
```

- `LoanErrors` a reçu les deux `HttpError` de `find` et n'a rien renvoyé, donc chacune a répondu pour elle-même.
- Il a transformé l'erreur métier `OnLoan` en `409` en levant une `HttpError`.
- Le `@Catch` propre à la méthode a répondu pour `cover` ; `LoanErrors` n'a pas vu cette erreur.
- `Shelves` n'a de `@Catch` à aucun niveau, donc le `onError` de l'application a répondu.

[`isHttpError`](/api/web#symbol-isHttpError) reconnaît une `HttpError` levée par une autre copie du paquet web, ce que `instanceof` ne fait pas. `toResponse()` construit une nouvelle réponse JSON avec le statut et les en-têtes de l'erreur : appelez-la pour répondre comme chō le ferait, après avoir fait ce que vous aviez à faire. Sans aucun gestionnaire, chō convertit lui-même une `HttpError` et passe les autres erreurs au routeur, qui répond `500`. Avec le routeur intégré, cette erreur est aussi écrite avec `console.error`.

Une **route montée** (une route ajoutée à une application déjà créée avec [`app.mount`](/fr/web/application#mount-a-route), comme la page OpenAPI) n'appartient à aucun contrôleur : aucun `@Catch` ne s'y applique, et seul le `onError` de l'application reçoit ses erreurs.

## Ce qui est journalisé {#what-is-logged}

chō journalise les erreurs de route dans le contexte de débogage `cho:web`, qui reste désactivé tant que `CHO_DEBUGLOG=cho:web` n'est pas défini. Exécuter l'exemple avec ce réglage ajoute ces lignes sur stderr (traces de pile retirées) :

```text
cho:web GET /books/missing answered 404: Book not found
cho:web ERROR GET /books/rebuilding failed: HttpError: Catalog index rebuild in progress
cho:web ERROR GET /books/rebuilding answered 503: HttpError: Catalog index rebuild in progress
cho:web ERROR POST /books/42/loans failed: OnLoan [Error]
cho:web POST /books/42/loans answered 409: The book is on loan
cho:web ERROR GET /books/42/cover failed: Error: cover store offline
cho:web ERROR GET /shelves/B7 failed: Error: shelf index offline
```

- Une `HttpError` **inférieure à 500** qui répond pour elle-même est ce que l'application a choisi d'envoyer : une ligne simple, avec son message, et sans `ERROR`.
- Une `HttpError` **à partir de 500** est journalisée comme une `ERROR`, avec l'objet d'erreur et sa `cause`. Le client n'a reçu que `Service Unavailable`.
- Une erreur donnée à un gestionnaire d'erreurs est journalisée comme `failed` avant l'exécution du gestionnaire, avec la méthode et le chemin de la requête. Une `HttpError` inférieure à 500 fait exception : ce n'est pas un échec, et elle n'y est pas journalisée.

Quand le contexte de débogage est désactivé, aucune de ces lignes n'est écrite : journalisez ce dont vous avez besoin dans `onError`. [Tracer le routage, l'injection et la livraison](/fr/reference/debugging)

## Traiter les échecs en dehors de la route {#handle-failures-outside-the-route}

| Échec | Où le traiter |
| --- | --- |
| Un lecteur d'arguments intégré rejette une entrée sous `validate()` | Personnalisez le [`onInvalid` de la validation](/fr/web/validation#on-invalid) |
| Aucune route ne correspond à l'URL et au verbe | Configurez la réponse « introuvable » du routeur : [Choisir un adaptateur HTTP](/fr/adapters/) |
| Un itérateur SSE échoue après l'envoi des en-têtes | Traitez l'échec dans le [producteur du flux](/fr/web/sse) |
| Une déclaration de route ou un fournisseur empêche le démarrage | Interceptez l'échec de `ChoWeb.create` et examinez son code d'erreur du framework : [Diagnostiquer l'échec d'une application](/fr/reference/errors) |
