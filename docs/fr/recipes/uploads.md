---
description: "Acceptez l'envoi d'un fichier multipart dans une route chō avec ctx.req.formData(), et limitez la taille de la requête avec bodyLimit de @chojs/vendor-cho."
---

# Accepter l'envoi d'un fichier multipart

L'envoi d'un fichier par un navigateur utilise `multipart/form-data`. Lisez-le avec `ctx.req.formData()`. Le lecteur d'arguments [`Form`](/api/web#symbol-Form) de chō est destiné aux champs de texte encodés en URL.

## Limiter la requête et inspecter le fichier {#limit-the-request-and-inspect-the-file}

Rien dans `@chojs/web` ne limite la taille du corps d'une requête ; une route d'envoi a donc besoin de [`bodyLimit`](/fr/adapters/middlewares#bodylimit), de `@chojs/vendor-cho`. Installez le paquet :

::: code-group

```sh [Deno]
deno add jsr:@chojs/vendor-cho
```

```sh [Node.js]
npx jsr add @chojs/vendor-cho
```

```sh [Bun]
bunx jsr add @chojs/vendor-cho
```

:::

L'exemple est un fichier complet, avec son propre module et son propre écouteur. Il ne demande qu'un projet avec `@chojs/web` et `@chojs/vendor-cho`, comme celui de [Servir un livre en JSON](/fr/web/quick-start), et n'utilise pas le fichier `app.ts` de ce projet. Enregistrez-le sous le nom `uploads.ts`.

```ts
import { ChoWeb, type ChoWebContext, Controller, Middlewares, Module, Post } from "@chojs/web";
import { serve } from "@chojs/web/serve";
import { bodyLimit } from "@chojs/vendor-cho";

@Controller()
class Imports {
  @Middlewares(bodyLimit({ maxSize: 2 * 1024 * 1024 }))
  @Post("imports")
  async upload(ctx: ChoWebContext) {
    let form: FormData;
    try {
      form = await ctx.req.formData();
    } catch {
      return new Response("Expected a multipart form", { status: 400 });
    }
    const file = form.get("catalog");
    if (!(file instanceof File) || file.size === 0) {
      return new Response("Supply a file in the catalog field", { status: 400 });
    }
    return Response.json({ filename: file.name, bytes: file.size });
  }
}

@Module({ controllers: [Imports] })
class Library {}

const app = await ChoWeb.create(Library);
const server = await serve(app, { hostname: "127.0.0.1", port: 3000 });
console.log("Listening on http://127.0.0.1:" + server.port);
```

::: code-group

```sh [Deno]
deno run --allow-net --allow-env uploads.ts
```

```sh [Node.js]
npx tsx uploads.ts
```

```sh [Bun]
bun run uploads.ts
```

:::

## Essayez : envoyer un fichier, puis trois requêtes qui sont refusées {#try-it-send-a-file-then-three-requests-that-are-refused}

```console
$ printf 'id,title\n42,The Odyssey\n' > books.csv
$ curl -F 'catalog=@books.csv' http://127.0.0.1:3000/imports
{"filename":"books.csv","bytes":24}
$ curl -F 'other=@books.csv' http://127.0.0.1:3000/imports
Supply a file in the catalog field
$ curl -H 'content-type: text/plain' -d 'plain text' http://127.0.0.1:3000/imports
Expected a multipart form
$ head -c 3000000 /dev/zero > big.csv
$ curl -s -o /dev/null -w '%{http_code}\n' -F 'catalog=@big.csv' http://127.0.0.1:3000/imports
413
```

La deuxième et la troisième réponse sont des `400`. La dernière requête déclare une longueur supérieure à la limite de 2 Mio ; `bodyLimit` la refuse donc avant que la méthode s'exécute. La limite compte tout le corps de la requête, y compris l'enveloppe multipart.

Une requête qui ne déclare pas sa longueur (`curl -H 'Transfer-Encoding: chunked' -F 'catalog=@big.csv' …`) est comptée pendant que `formData()` la lit. La lecture échoue alors à l'intérieur de la méthode, et le middleware répond quand même `413`, quoi que la méthode ait renvoyé. Avant de conserver un fichier envoyé, décidez donc d'après la réponse, et non d'après le fait d'avoir atteint une ligne de la méthode.

## Au-delà d'un seul petit fichier {#beyond-one-small-file}

Pour un champ à plusieurs fichiers, inspectez `form.getAll("catalog")` et validez chaque entrée. Traitez le nom de fichier fourni comme une métadonnée d'affichage, et générez une clé de stockage si vous conservez les octets. `formData()` garde tout le formulaire en mémoire. Pour de gros envois bruts, choisissez un format en flux et passez `ctx.req.body` à un écrivain de stockage qui prend en charge la contre-pression et l'annulation.
