---
description: "Comment chō convertit ce que renvoie un gestionnaire en Response, et quand renvoyer vous-même une Response pour un statut ou un en-tête."
---

# Définir le statut, le corps et les en-têtes de la réponse

Renvoyez un objet pour une réponse JSON conventionnelle. Renvoyez une `Response` Fetch quand le client a besoin d'un statut ou d'un en-tête précis.

| Résultat du gestionnaire | Réponse |
| --- | --- |
| `{ id: "42" }`, un tableau, un nombre, un booléen, une date ou `null` | JSON, statut `200` |
| Une chaîne | Texte avec `text/plain;charset=UTF-8`, statut `200` |
| `undefined`, y compris une méthode sans valeur de retour | Corps vide, statut `204` |
| `Uint8Array`, `ArrayBuffer`, les autres vues de tableau, `Blob`, `FormData`, `URLSearchParams` ou `ReadableStream` | Corps Fetch avec les en-têtes applicables de la plateforme, statut `200` |
| Une `Response` | Son statut, ses en-têtes et son corps |

chō attend la résolution d'une promesse avant d'appliquer ces règles. Une valeur que JSON ne peut pas représenter (un `BigInt`, un cycle) fait échouer la requête avec le `TypeError` de `JSON.stringify`. Vérifiez explicitement l'absence d'un enregistrement : renvoyer `undefined` depuis une recherche enverrait `204` au client.

## Voir chaque conversion {#see-each-conversion}

L'exemple est un fichier complet. Il ne lui faut qu'un projet avec `@chojs/web`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et il ne modifie pas son `app.ts`. Enregistrez-le sous le nom `responses.ts`.

```ts
import { Args, ChoWeb, Controller, Delete, Get, Module, Param, Post } from "@chojs/web";

const books = new Map([["42", { id: "42", title: "The Odyssey" }]]);

@Controller({ route: "books" })
class Books {
  @Get("")
  list() { return [...books.values()]; }

  @Get("motto")
  motto() { return "Sing, O muse"; }

  @Get("cover")
  cover() { return new Uint8Array([0x89, 0x50, 0x4e, 0x47]); }

  @Post("")
  create() {
    const book = { id: "43", title: "The Iliad" };
    books.set(book.id, book);
    return Response.json(book, {
      status: 201,
      headers: { location: "/books/" + encodeURIComponent(book.id) },
    });
  }

  @Delete(":id")
  @Args(Param("id"))
  remove(id: string) {
    if (!books.delete(id)) {
      return Response.json({ error: "Book not found" }, { status: 404 });
    }
    // no return: 204
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library);
const show = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  const type = response.headers.get("content-type") ?? "(no content type)";
  const location = response.headers.get("location");
  const body = type.includes("json") || type.includes("text")
    ? await response.text()
    : (await response.arrayBuffer()).byteLength + " bytes";
  console.log(method, path, "->", response.status, "|", type, "|", body, location ? "| location: " + location : "");
};
await show("GET", "/books");
await show("GET", "/books/motto");
await show("GET", "/books/cover");
await show("POST", "/books");
await show("DELETE", "/books/43");
await show("DELETE", "/books/43");
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env responses.ts
```

```sh [Node.js]
npx tsx responses.ts
```

```sh [Bun]
bun run responses.ts
```

:::

```text
GET /books -> 200 | application/json | [{"id":"42","title":"The Odyssey"}] 
GET /books/motto -> 200 | text/plain;charset=UTF-8 | Sing, O muse 
GET /books/cover -> 200 | (no content type) | 4 bytes 
POST /books -> 201 | application/json | {"id":"43","title":"The Iliad"} | location: /books/43
DELETE /books/43 -> 204 | (no content type) | 0 bytes 
DELETE /books/43 -> 404 | application/json | {"error":"Book not found"} 
```

Bun écrit le type de contenu JSON sous la forme `application/json;charset=utf-8` ; le reste est identique sur les trois runtimes.

## Signaler une création {#report-creation}

`create` ci-dessus renvoie `Response.json` avec le statut `201` et un en-tête `Location`, car un objet renvoyé seul donnerait `200`. Donnez à `Location` le chemin public réel, préfixe d'application compris : la méthode `create` de [Construire un catalogue de livres modifiable](/fr/web/example) écrit `/api/books/…` pour cette raison.

## Renvoyer un résultat volontairement vide {#return-a-deliberate-empty-result}

`remove` ne renvoie rien après une suppression réussie, et le client reçoit `204` avec un corps vide. Pour un livre qui n'existe pas, elle renvoie une `Response` avec le statut `404`. Les deux dernières lignes de la sortie sont la même requête envoyée deux fois : cette distinction fait partie du contrat de l'endpoint, testez donc les deux cas.

## Diffuser en continu ou faire télécharger un corps {#stream-or-download-a-body}

Enveloppez un flux d'octets dans `new Response(stream, { headers })` pour choisir son type de média. Pour un téléchargement dans un navigateur, définissez aussi `Content-Disposition`. Pour les flux d'événements typés, [`@Sse`](/api/web#symbol-Sse) gère le format des événements et les en-têtes de réponse. [Diffuser une réponse à mesure que les enregistrements sont disponibles](/fr/recipes/streaming) · [Envoyer un fichier en téléchargement](/fr/recipes/downloads) · [Envoyer des événements depuis le serveur](/fr/web/sse)
