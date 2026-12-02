---
description: "Écrivez un linker qui enregistre les routes compilées d'une application web chō sur votre routeur, en appelant route.handle à chaque correspondance."
---

# Implémenter un linker HTTP

Un **linker** enregistre les routes compilées d'une application chō sur un routeur ; c'est ce que reçoit l'option `linker` de `ChoWeb.create`. Pour servir des routes chō depuis un routeur qui n'a pas d'adaptateur, écrivez-en un. Le linker ne fait aucune plomberie : chaque route qu'il reçoit est prête à être appelée. `route.handle` crée le contexte de requête, exécute le middleware, résout les arguments, appelle le contrôleur et convertit le résultat. Votre code se contente de faire correspondre une requête à une route et de transmettre les paramètres de chemin.

## Le contrat {#the-contract}

Les types viennent de `@chojs/web/linker`.

| Membre de `Route` | Contient |
| --- | --- |
| `method` | La méthode HTTP, en majuscules : `"GET"` |
| `path` | Le chemin complet, préfixe de l'application compris, avec des paramètres `:name` : `"/api/books/:id"` |
| `name` | L'endroit où la route est déclarée, pour les journaux : `"Books.find"` |
| `handle(req, params?, native?, state?)` | Répond à une requête correspondante par une `Promise<Response>` |
| `socket` | `true` pour une route `@Ws` ; absent sinon |

`Linker<T>` a une seule méthode, `link(routes)`, qui reçoit les routes dans l'ordre de déclaration et renvoie un `Linked<T>` :

| Membre de `Linked<T>` | Ce que c'est |
| --- | --- |
| `instance` | L'objet propre à votre routeur. L'application l'expose sous `app.linked.instance` |
| `handler` | Une fonction `(req: Request) => Promise<Response>`. Elle devient `app.handler` |
| `mount(route)` | Enregistre une route de plus après `link`. C'est ce qu'appelle `app.mount`, et avec lui `openApi` et `devRoutes` |

## Connecter un routeur {#connect-a-router}

Le routeur ci-dessous est écrit à la main, afin que chaque appel du contrat soit visible : une liste de routes, comparées segment par segment. Avec une bibliothèque HTTP existante, `add` devient son appel d'enregistrement et `fetch` son gestionnaire de requêtes. Enregistrez ce code sous le nom `table-linker.ts`.

```ts
import type { Linked, Linker, Route } from "@chojs/web/linker";

/** What handlers of an application on this router see as `ctx.native`. */
export type TableNative = { readonly matched: string };

/** A router written by hand: a list of routes, compared segment by segment. */
export class TableRouter {
  readonly #routes: Route[] = [];

  add(route: Route): void {
    this.#routes.push(route);
  }

  #find(method: string, pathname: string) {
    const actual = pathname.split("/");
    for (const route of this.#routes) {
      const expected = route.path.split("/");
      if (route.method !== method || expected.length !== actual.length) continue;
      const params: Record<string, string> = {};
      const matches = expected.every((segment, index) => {
        if (!segment.startsWith(":")) return segment === actual[index];
        if (actual[index] === "") return false;
        params[segment.slice(1)] = decodeURIComponent(actual[index]!);
        return true;
      });
      if (matches) return { route, params };
    }
    return undefined;
  }

  readonly fetch = async (req: Request): Promise<Response> => {
    const { pathname } = new URL(req.url);
    let found;
    try {
      // This router's choice: HEAD is answered by the GET route.
      found = this.#find(req.method, pathname) ??
        (req.method === "HEAD" ? this.#find("GET", pathname) : undefined);
    } catch {
      return new Response("Bad Request", { status: 400 }); // decodeURIComponent threw
    }
    if (!found) return new Response("Not Found", { status: 404 });

    const native: TableNative = { matched: found.route.name };
    const state = new Map<PropertyKey, unknown>([["router", "table"]]);
    try {
      // The contract: the same Request, the decoded parameters, and optionally
      // this router's own context and the state of the request.
      const response = await found.route.handle(req, found.params, native, state);
      return req.method === "HEAD" ? new Response(null, response) : response;
    } catch (error) {
      // The route rejected: it failed and no error handler answered.
      console.error(found.route.name, "failed:", (error as Error).message);
      return new Response("Internal Server Error", { status: 500 });
    }
  };
}

export class TableLinker implements Linker<TableRouter> {
  link(routes: readonly Route[]): Linked<TableRouter> {
    const instance = new TableRouter();
    const mount = (route: Route) => instance.add(route);
    routes.forEach(mount); // the declared routes, in declaration order
    return { instance, handler: instance.fetch, mount }; // mount: for app.mount, later
  }
}
```

Les quatre arguments de `route.handle` :

1. **`req`** : la `Request` que le routeur a reçue, le même objet et non une copie.
2. **`params`** : les paramètres de chemin de la correspondance, déjà décodés. `Param("id")` les lit.
3. **`native`**, facultatif : le contexte de requête propre au routeur. Les gestionnaires le voient sous `ctx.native`.
4. **`state`**, facultatif : une `Map` pour la requête, lorsque quelque chose s'est exécuté avant la route et a des valeurs à transmettre. Les gestionnaires la voient sous `ctx.state`. Sans elle, la route démarre avec un état vide.

`handle` se résout avec la réponse, y compris pour une `HttpError` : la route y répond elle-même. Elle n'est **rejetée** que lorsque la route a échoué et qu'aucun gestionnaire d'erreurs n'a répondu. Le routeur décide alors quoi envoyer ; les linkers fournis envoient `500`.

## L'exécuter {#run-it}

Enregistrez ce code sous le nom `table-check.ts`, à côté de `table-linker.ts`. Les deux fichiers n'ont besoin que de `@chojs/web`.

```ts
import {
  Args, ChoWeb, type ChoWebContext, Controller, Get, Module, Param,
} from "@chojs/web";
import { TableLinker, type TableNative } from "./table-linker.ts";

@Controller({ route: "books" })
class Books {
  @Get("featured")
  featured() { return ["42"]; }

  @Get("broken")
  broken() { throw new Error("shelf index is corrupt"); }

  @Get(":id")
  @Args(Param("id"))
  find(id: string, ctx: ChoWebContext) {
    const native = ctx.native as TableNative;
    return { id, matched: native.matched, router: ctx.state.get("router") };
  }
}

@Module({ controllers: [Books] })
class Library {}

const app = await ChoWeb.create(Library, { prefix: "api", linker: new TableLinker() });
app.mount("GET", "health", () => ({ status: "ok" })); // goes through Linked.mount

const send = async (method: string, path: string) => {
  const response = await app.handler(new Request("http://library" + path, { method }));
  console.log(method, path, "->", response.status, await response.text());
};
await send("GET", "/api/books/featured");
await send("GET", "/api/books/First%20Edition");
await send("GET", "/api/books/%");
await send("HEAD", "/api/books/42");
await send("GET", "/api/shelves");
await send("GET", "/api/books/broken");
await send("GET", "/health");
console.log(app.routes.map((route) => route.method + " " + route.path).join(", "));
await app.close();
```

::: code-group

```sh [Deno]
deno run --allow-env table-check.ts
```

```sh [Node.js]
npx tsx table-check.ts
```

```sh [Bun]
bun run table-check.ts
```

:::

```text
GET /api/books/featured -> 200 ["42"]
GET /api/books/First%20Edition -> 200 {"id":"First Edition","matched":"Books.find","router":"table"}
GET /api/books/% -> 400 Bad Request
HEAD /api/books/42 -> 200 
GET /api/shelves -> 404 Not Found
Books.broken failed: shelf index is corrupt
GET /api/books/broken -> 500 Internal Server Error
GET /health -> 200 {"status":"ok"}
GET /api/books/featured, GET /api/books/broken, GET /api/books/:id, GET /health
```

Ces sept requêtes sont les vérifications que tout nouveau linker devrait réussir : une route littérale déclarée avant une route voisine paramétrée, un paramètre encodé en pourcent, un paramètre mal formé, `HEAD`, un chemin inconnu, une méthode qui lève une erreur sans gestionnaire d'erreurs, et une route enregistrée tardivement par `mount`. Le gestionnaire a lu `ctx.native` et `ctx.state` tels que le routeur les a fournis. Ajoutez une route en streaming lorsque le routeur promet le streaming.

## Ce que le routeur décide {#what-the-router-decides}

chō laisse ces points au routeur, et les trois linkers fournis diffèrent sur certains d'entre eux. Indiquez vos choix là où les utilisateurs du linker les liront. [Choisir un adaptateur HTTP](/fr/adapters/) donne les réponses des linkers fournis.

- **Quelle route l'emporte** lorsqu'un chemin littéral et un chemin paramétré correspondent tous les deux. `TableRouter` prend le premier déclaré.
- **`HEAD` sans route `@Head`.** Les linkers fournis laissent la route `@Get` répondre, sans le corps.
- **La réponse à une requête sans correspondance**, et à un paramètre de chemin impossible à décoder.
- **Ce que devient un `handle` rejeté**, et où il est journalisé.
- **La syntaxe des paramètres.** Lorsque le routeur écrit les paramètres autrement, traduisez les segments `:name` de chō pendant l'enregistrement.
- **Le moment où `mount` cesse de fonctionner.** `mount` doit enregistrer une route exactement comme le fait `link` : même réponse à `HEAD`, même `ctx.native`, testée après les routes déjà présentes. Elle est synchrone. Si le routeur ne peut plus accepter de route, parce que son serveur est prêt ou qu'il a répondu à une requête, levez une erreur depuis `mount`, afin que `app.routes` reste exact.

## Routes qui passent à un WebSocket {#routes-that-upgrade-to-a-websocket}

Une route `@Ws` arrive avec `socket: true`. Enregistrez-la comme n'importe quelle route `GET`. chō effectue la mise à niveau (upgrade), dans `app.handler`, `app.upgrade` ou `serve(app)`, et le linker n'a rien d'autre à faire tant que deux règles sont respectées :

- **La route reçoit la `Request` que le routeur a reçue.** chō reconnaît une mise à niveau acceptée à cet objet. Un routeur qui passe à la route une copie de la requête refuse toutes les mises à niveau.
- **La réponse de la route part avec son statut.** Une route qui a accepté répond `426`, et celui qui effectue la mise à niveau remplace cette réponse. La réponse peut être copiée pour y ajouter un en-tête, tant que le statut reste le même.

`TableRouter` respecte les deux, et un contrôleur `@Ws` fonctionne avec lui sans modification. Un routeur qui détient lui-même le serveur ne peut pas laisser la mise à niveau à `serve` : il met à niveau la connexion avec `app.upgrade`, ou refuse une telle route dans `link`, comme le fait `FastifyLinker`. [Ajouter un point de terminaison WebSocket](/fr/web/websockets)
